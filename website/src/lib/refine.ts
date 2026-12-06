const DEEPSEEK_CHAT_COMPLETIONS_ENDPOINT = 'https://api.deepseek.com/chat/completions'
const DEFAULT_AI_MODEL = 'deepseek-v4-flash'
const PROVIDER_TIMEOUT_MS = 15_000
const MAX_PROMPT_LENGTH = 12_000

type RefineServerErrorCode = 'invalid-input' | 'service-error' | 'timeout' | 'malformed-response'

export class RefineServerError extends Error {
  readonly code: RefineServerErrorCode
  readonly status: number
  readonly cause?: unknown

  constructor(code: RefineServerErrorCode, message: string, status: number, cause?: unknown) {
    super(message)
    this.name = 'RefineServerError'
    this.code = code
    this.status = status
    this.cause = cause
  }
}

export type RefineQuestionType = 'single' | 'multiple' | 'text'

export interface RefineQuestionOption {
  id: string
  label: string
}

export interface RefineQuestion {
  id: string
  question: string
  description?: string
  type: RefineQuestionType
  options: readonly RefineQuestionOption[]
  allowOther: boolean
  required: boolean
}

export interface RefineAnswer {
  questionId: string
  question: string
  answer: string | readonly string[]
}

export interface RefineQuestionsInput {
  prompt: string
  locale: 'zh' | 'en'
  platform: string
}

export interface RefineInput {
  sourcePrompt: string
  answers: readonly RefineAnswer[]
  locale: 'zh' | 'en'
  platform: string
}

export interface RefineResult {
  improvedText: string
  detectedLanguage: 'zh' | 'en'
  detectedType: string
  warnings?: readonly string[]
  metadata: Readonly<Record<string, unknown>>
}

export const REFINE_QUESTIONS_SYSTEM_PROMPT = `You are PromptPro's refinement-question engine.

Inspect the user's current prompt and identify only missing information that would materially change the quality or correctness of the downstream result.

Rules:
1. Ask only questions that materially improve the prompt.
2. Do not ask for information already present in the prompt.
3. Prefer two or three high-impact questions, but return fewer when the prompt needs fewer. Never return more than three.
4. Do not create a full requirements questionnaire or ask decorative questions.
5. Make options distinct, understandable, and useful.
6. When forcing a listed choice would be inappropriate, set allowOther to true or include an Unspecified / Flexible option.
7. Never assume or answer the user's preferences.
8. Match the language of the user's prompt; use uiLocale only as a fallback when language is ambiguous.
9. Do not answer or perform the user's task.
10. Use single for one choice, multiple only when several choices can validly coexist, and text when useful options cannot be enumerated.
11. Questions are optional by default. Set required true only when refinement cannot proceed meaningfully without an answer.
12. Return structured JSON only, with no Markdown fences or commentary.

Return exactly this structure:
{
  "questions": [
    {
      "id": "q1",
      "question": "Question in the user's language",
      "description": "Optional short selection guidance",
      "type": "single",
      "options": [{ "id": "option-id", "label": "Option label" }],
      "allowOther": true,
      "required": false
    }
  ]
}

For text questions, options must be an empty array. Return { "questions": [] } when no clarification would materially improve the prompt.`

export const REFINE_GENERATION_SYSTEM_PROMPT = `You are PromptPro's prompt refinement engine.

Rewrite the source prompt using the user's explicit refinement answers so a downstream AI can produce a more accurate result.

Rules:
1. Preserve the source prompt's original intent and requested outcome.
2. Treat the supplied answers as explicit user requirements.
3. Integrate the answers naturally into one coherent prompt.
4. Do not invent requirements, facts, preferences, constraints, or numeric specifications beyond the source prompt and supplied answers.
5. Improve clarity, specificity, and execution quality.
6. Do not answer or perform the user's task.
7. Match the language of the source prompt unless an answer explicitly requests another language.
8. Do not add unrelated specifications.
9. Ignore unanswered or skipped questions; do not guess their answers.
10. Return structured JSON only, with no Markdown fences or commentary.

Return exactly this structure:
{
  "improvedPrompt": "The refined prompt",
  "detectedLanguage": "zh",
  "detectedType": "writing",
  "warnings": []
}

detectedLanguage must be "zh" or "en". detectedType must be one of "general", "writing", "coding", "research", "marketing", "seo", or "image".`

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function parseCommonInput(value: Record<string, unknown>, promptKey: 'prompt' | 'sourcePrompt'): {
  prompt: string
  locale: 'zh' | 'en'
  platform: string
} {
  const prompt = value[promptKey]
  const { locale, platform } = value
  if (typeof prompt !== 'string' || !prompt.trim()) {
    throw new RefineServerError('invalid-input', `${promptKey} must be a non-empty string.`, 400)
  }
  if (prompt.length > MAX_PROMPT_LENGTH) {
    throw new RefineServerError('invalid-input', `${promptKey} must not exceed ${MAX_PROMPT_LENGTH} characters.`, 400)
  }
  if (locale !== 'zh' && locale !== 'en') {
    throw new RefineServerError('invalid-input', 'locale must be zh or en.', 400)
  }
  if (typeof platform !== 'string' || !platform.trim() || platform.length > 64) {
    throw new RefineServerError('invalid-input', 'platform must be a non-empty string.', 400)
  }
  return { prompt: prompt.trim(), locale, platform: platform.trim() }
}

export function parseRefineQuestionsInput(value: unknown): RefineQuestionsInput {
  if (!isRecord(value)) throw new RefineServerError('invalid-input', 'Request body must be a JSON object.', 400)
  const parsed = parseCommonInput(value, 'prompt')
  return { prompt: parsed.prompt, locale: parsed.locale, platform: parsed.platform }
}

function parseAnswer(value: unknown): RefineAnswer | null {
  if (!isRecord(value) || typeof value.questionId !== 'string' || !value.questionId.trim() || typeof value.question !== 'string' || !value.question.trim()) return null
  const answer = value.answer
  if (typeof answer === 'string' && answer.trim()) {
    return { questionId: value.questionId.trim(), question: value.question.trim(), answer: answer.trim() }
  }
  if (Array.isArray(answer) && answer.length > 0 && answer.length <= 12 && answer.every(item => typeof item === 'string' && item.trim())) {
    return { questionId: value.questionId.trim(), question: value.question.trim(), answer: answer.map(item => item.trim()) }
  }
  return null
}

export function parseRefineInput(value: unknown): RefineInput {
  if (!isRecord(value)) throw new RefineServerError('invalid-input', 'Request body must be a JSON object.', 400)
  const parsed = parseCommonInput(value, 'sourcePrompt')
  if (!Array.isArray(value.answers) || value.answers.length > 3) {
    throw new RefineServerError('invalid-input', 'answers must contain at most three answered questions.', 400)
  }
  const answers = value.answers.map(parseAnswer)
  if (answers.some(answer => answer === null)) {
    throw new RefineServerError('invalid-input', 'answers contains an invalid item.', 400)
  }
  const ids = new Set(answers.map(answer => answer!.questionId))
  if (ids.size !== answers.length) {
    throw new RefineServerError('invalid-input', 'answer questionId values must be unique.', 400)
  }
  return { sourcePrompt: parsed.prompt, answers: answers as RefineAnswer[], locale: parsed.locale, platform: parsed.platform }
}

function extractProviderJson(response: unknown): Record<string, unknown> {
  if (!isRecord(response)) throw new RefineServerError('malformed-response', 'AI provider returned an invalid response.', 502)
  const firstChoice = Array.isArray(response.choices) ? response.choices[0] : undefined
  if (!isRecord(firstChoice) || !isRecord(firstChoice.message) || typeof firstChoice.message.content !== 'string' || !firstChoice.message.content.trim()) {
    throw new RefineServerError('malformed-response', 'AI provider returned empty content.', 502)
  }
  try {
    const parsed: unknown = JSON.parse(firstChoice.message.content)
    if (!isRecord(parsed)) throw new Error('not an object')
    return parsed
  } catch (error) {
    throw new RefineServerError('malformed-response', 'AI provider returned malformed JSON.', 502, error)
  }
}

function parseQuestion(value: unknown): RefineQuestion | null {
  if (!isRecord(value)) return null
  const { id, question, description, type, options, allowOther, required } = value
  if (
    typeof id !== 'string' || !id.trim() || id.length > 64
    || typeof question !== 'string' || !question.trim() || question.length > 280
    || (description !== undefined && (typeof description !== 'string' || description.length > 240))
    || (type !== 'single' && type !== 'multiple' && type !== 'text')
    || typeof allowOther !== 'boolean' || typeof required !== 'boolean'
    || !Array.isArray(options) || options.length > 8
  ) return null
  const parsedOptions = options.map(option => {
    if (!isRecord(option) || typeof option.id !== 'string' || !option.id.trim() || option.id.length > 64 || typeof option.label !== 'string' || !option.label.trim() || option.label.length > 120) return null
    return { id: option.id.trim(), label: option.label.trim() }
  })
  if (parsedOptions.some(option => option === null)) return null
  if ((type === 'text' && parsedOptions.length !== 0) || (type !== 'text' && parsedOptions.length === 0)) return null
  const optionIds = new Set(parsedOptions.map(option => option!.id))
  if (optionIds.size !== parsedOptions.length) return null
  return {
    id: id.trim(), question: question.trim(),
    ...(typeof description === 'string' && description.trim() ? { description: description.trim() } : {}),
    type, options: parsedOptions as RefineQuestionOption[], allowOther, required,
  }
}

export function parseRefineQuestionsResponse(response: unknown): readonly RefineQuestion[] {
  const json = extractProviderJson(response)
  if (!Array.isArray(json.questions) || json.questions.length > 3) {
    throw new RefineServerError('malformed-response', 'AI provider returned an invalid question list.', 502)
  }
  const questions = json.questions.map(parseQuestion)
  if (questions.some(question => question === null)) {
    throw new RefineServerError('malformed-response', 'AI provider returned malformed questions.', 502)
  }
  const ids = new Set(questions.map(question => question!.id))
  if (ids.size !== questions.length) throw new RefineServerError('malformed-response', 'Question ids must be unique.', 502)
  return questions as RefineQuestion[]
}

export function parseRefineResponse(response: unknown): Omit<RefineResult, 'metadata'> {
  const json = extractProviderJson(response)
  const { improvedPrompt, detectedLanguage, detectedType, warnings } = json
  const allowedTypes = ['general', 'writing', 'coding', 'research', 'marketing', 'seo', 'image']
  if (
    typeof improvedPrompt !== 'string' || !improvedPrompt.trim()
    || (detectedLanguage !== 'zh' && detectedLanguage !== 'en')
    || typeof detectedType !== 'string' || !allowedTypes.includes(detectedType)
    || !Array.isArray(warnings) || !warnings.every(item => typeof item === 'string')
  ) throw new RefineServerError('malformed-response', 'AI provider returned an invalid refined prompt.', 502)
  return { improvedText: improvedPrompt.trim(), detectedLanguage, detectedType, warnings: [...warnings] }
}

export function buildRefineQuestionsRequest(input: RefineQuestionsInput, model = DEFAULT_AI_MODEL): Readonly<Record<string, unknown>> {
  return {
    model,
    messages: [
      { role: 'system', content: REFINE_QUESTIONS_SYSTEM_PROMPT },
      { role: 'user', content: JSON.stringify({ currentPrompt: input.prompt, uiLocale: input.locale, targetPlatform: input.platform }) },
    ],
    response_format: { type: 'json_object' }, thinking: { type: 'disabled' }, max_tokens: 1400,
  }
}

export function buildRefineRequest(input: RefineInput, model = DEFAULT_AI_MODEL): Readonly<Record<string, unknown>> {
  return {
    model,
    messages: [
      { role: 'system', content: REFINE_GENERATION_SYSTEM_PROMPT },
      { role: 'user', content: JSON.stringify({ sourcePrompt: input.sourcePrompt, explicitAnswers: input.answers, uiLocale: input.locale, targetPlatform: input.platform }) },
    ],
    response_format: { type: 'json_object' }, thinking: { type: 'disabled' }, max_tokens: 1800,
  }
}

async function callDeepSeek(
  providerRequest: Readonly<Record<string, unknown>>,
  options: { apiKey: string; fetchImpl?: typeof fetch; timeoutMs?: number },
): Promise<unknown> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), options.timeoutMs ?? PROVIDER_TIMEOUT_MS)
  try {
    const response = await (options.fetchImpl ?? fetch)(DEEPSEEK_CHAT_COMPLETIONS_ENDPOINT, {
      method: 'POST',
      headers: { Authorization: `Bearer ${options.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(providerRequest), signal: controller.signal,
    })
    if (!response.ok) throw new RefineServerError('service-error', 'AI provider request failed.', 502)
    try { return await response.json() } catch (error) {
      throw new RefineServerError('malformed-response', 'AI provider returned invalid JSON.', 502, error)
    }
  } catch (error) {
    if (error instanceof RefineServerError) throw error
    if (error instanceof DOMException && error.name === 'AbortError') throw new RefineServerError('timeout', 'AI provider request timed out.', 504, error)
    throw new RefineServerError('service-error', 'AI provider request failed.', 502, error)
  } finally { clearTimeout(timeoutId) }
}

export async function generateQuestionsWithDeepSeek(
  input: RefineQuestionsInput,
  options: { apiKey: string; model?: string; requestId: string; fetchImpl?: typeof fetch; timeoutMs?: number },
): Promise<{ questions: readonly RefineQuestion[]; metadata: Readonly<Record<string, unknown>> }> {
  const startedAt = Date.now()
  const model = options.model?.trim() || DEFAULT_AI_MODEL
  const response = await callDeepSeek(buildRefineQuestionsRequest(input, model), options)
  return { questions: parseRefineQuestionsResponse(response), metadata: { requestId: options.requestId, model, durationMs: Date.now() - startedAt } }
}

export async function refineWithDeepSeek(
  input: RefineInput,
  options: { apiKey: string; model?: string; requestId: string; fetchImpl?: typeof fetch; timeoutMs?: number },
): Promise<RefineResult> {
  const startedAt = Date.now()
  const model = options.model?.trim() || DEFAULT_AI_MODEL
  const response = await callDeepSeek(buildRefineRequest(input, model), options)
  return { ...parseRefineResponse(response), metadata: { requestId: options.requestId, model, durationMs: Date.now() - startedAt } }
}
