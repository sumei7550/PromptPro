import type { Locale, Platform } from '../shared/types.ts'
import {
  OptimizationEngineError,
  type OptimizationErrorCode,
  type OptimizationResult,
} from './optimization-engine.ts'

export type RefineQuestionType = 'single' | 'multiple' | 'text'

export interface RefineOption {
  id: string
  label: string
}

export interface RefineQuestion {
  id: string
  question: string
  description?: string
  type: RefineQuestionType
  options: readonly RefineOption[]
  allowOther: boolean
  required: boolean
}

export interface RefineAnswer {
  questionId: string
  question: string
  answer: string | readonly string[]
}

export interface RefineQuestionsRequest {
  prompt: string
  locale: Locale
  platform: Platform
}

export interface RefineGenerationRequest {
  sourcePrompt: string
  answers: readonly RefineAnswer[]
  locale: Locale
  platform: Platform
}

type RefineTransport = (payload: Readonly<Record<string, unknown>>) => Promise<unknown>

const REFINE_TIMEOUT_MS = 18_000
const MAX_QUESTIONS = 3

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isErrorCode(value: unknown): value is OptimizationErrorCode {
  return ['invalid-input', 'network-error', 'service-error', 'timeout', 'malformed-response', 'engine-failed', 'cancelled'].includes(String(value))
}

function readApiResult(response: unknown): Record<string, unknown> {
  if (isRecord(response) && response.ok === false && isRecord(response.error)) {
    const code = isErrorCode(response.error.code) ? response.error.code : 'service-error'
    const message = typeof response.error.message === 'string' ? response.error.message : 'Refine is temporarily unavailable.'
    throw new OptimizationEngineError(code, message)
  }
  if (!isRecord(response) || response.ok !== true || !isRecord(response.result)) {
    throw new OptimizationEngineError('malformed-response', 'PromptPro API returned an invalid Refine response.')
  }
  return response.result
}

function parseQuestion(value: unknown): RefineQuestion | null {
  if (!isRecord(value)) return null
  const { id, question, description, type, options, allowOther, required } = value
  if (
    typeof id !== 'string' || !id.trim()
    || typeof question !== 'string' || !question.trim()
    || (type !== 'single' && type !== 'multiple' && type !== 'text')
    || typeof allowOther !== 'boolean'
    || typeof required !== 'boolean'
    || (description !== undefined && typeof description !== 'string')
    || !Array.isArray(options)
  ) return null

  const parsedOptions = options.map(option => {
    if (!isRecord(option) || typeof option.id !== 'string' || !option.id.trim() || typeof option.label !== 'string' || !option.label.trim()) return null
    return { id: option.id.trim(), label: option.label.trim() }
  })
  if (parsedOptions.some(option => option === null)) return null
  if (type === 'text' && parsedOptions.length > 0) return null
  if (type !== 'text' && parsedOptions.length === 0) return null

  return {
    id: id.trim(),
    question: question.trim(),
    ...(typeof description === 'string' && description.trim() ? { description: description.trim() } : {}),
    type,
    options: parsedOptions as RefineOption[],
    allowOther,
    required,
  }
}

export function parseRefineQuestionsResponse(response: unknown): readonly RefineQuestion[] {
  const result = readApiResult(response)
  if (!Array.isArray(result.questions) || result.questions.length > MAX_QUESTIONS) {
    throw new OptimizationEngineError('malformed-response', 'Refine questions must contain at most three items.')
  }
  const questions = result.questions.map(parseQuestion)
  if (questions.some(question => question === null)) {
    throw new OptimizationEngineError('malformed-response', 'PromptPro API returned malformed Refine questions.')
  }
  const ids = new Set(questions.map(question => question!.id))
  if (ids.size !== questions.length) {
    throw new OptimizationEngineError('malformed-response', 'Refine question ids must be unique.')
  }
  return questions as RefineQuestion[]
}

export function parseRefinementResponse(
  sourcePrompt: string,
  response: unknown,
): OptimizationResult {
  const result = readApiResult(response)
  const { improvedText, detectedLanguage, detectedType, warnings, metadata } = result
  if (
    typeof improvedText !== 'string' || !improvedText.trim()
    || (detectedLanguage !== 'zh' && detectedLanguage !== 'en')
    || typeof detectedType !== 'string' || !detectedType.trim()
    || (warnings !== undefined && (!Array.isArray(warnings) || !warnings.every(item => typeof item === 'string')))
    || (metadata !== undefined && !isRecord(metadata))
  ) {
    throw new OptimizationEngineError('malformed-response', 'PromptPro API returned an invalid refined prompt.')
  }
  return {
    originalText: sourcePrompt,
    improvedText: improvedText.trim(),
    detectedLanguage,
    detectedType: detectedType.trim(),
    engineId: 'promptpro-ai-refine-v1',
    ...(warnings ? { warnings: [...warnings] } : {}),
    metadata: { ...(metadata ?? {}), operation: 'refine' },
  }
}

async function withTimeout<T>(operation: Promise<T>): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new OptimizationEngineError('timeout', 'Refine request timed out.')), REFINE_TIMEOUT_MS)
  })
  try {
    return await Promise.race([operation, timeout])
  } catch (error) {
    if (error instanceof OptimizationEngineError) throw error
    throw new OptimizationEngineError('network-error', 'Could not reach the PromptPro API.', error)
  } finally {
    if (timeoutId !== undefined) clearTimeout(timeoutId)
  }
}

const questionsRuntimeTransport: RefineTransport = payload => chrome.runtime.sendMessage({ type: 'PROMPTPRO_REFINE_QUESTIONS', payload })
const refinementRuntimeTransport: RefineTransport = payload => chrome.runtime.sendMessage({ type: 'PROMPTPRO_REFINE', payload })

export async function generateRefineQuestions(
  request: Readonly<RefineQuestionsRequest>,
  transport: RefineTransport = questionsRuntimeTransport,
): Promise<readonly RefineQuestion[]> {
  if (!request.prompt.trim()) throw new OptimizationEngineError('invalid-input', 'A non-empty prompt is required.')
  const response = await withTimeout(transport({ prompt: request.prompt, locale: request.locale, platform: request.platform }))
  return parseRefineQuestionsResponse(response)
}

export async function generateRefinedPrompt(
  request: Readonly<RefineGenerationRequest>,
  transport: RefineTransport = refinementRuntimeTransport,
): Promise<OptimizationResult> {
  if (!request.sourcePrompt.trim()) throw new OptimizationEngineError('invalid-input', 'A non-empty sourcePrompt is required.')
  const response = await withTimeout(transport({
    sourcePrompt: request.sourcePrompt,
    answers: request.answers,
    locale: request.locale,
    platform: request.platform,
  }))
  return parseRefinementResponse(request.sourcePrompt, response)
}
