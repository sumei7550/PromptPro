export const DEEPSEEK_CHAT_COMPLETIONS_ENDPOINT = 'https://api.deepseek.com/chat/completions'
export const DEFAULT_AI_MODEL = 'deepseek-v4-flash'
export const PROVIDER_TIMEOUT_MS = 15_000
export const MAX_PROMPT_LENGTH = 12_000

export const OPTIMIZATION_SYSTEM_PROMPT = `You are PromptPro's prompt optimization engine.

Rewrite the user's prompt so a downstream AI can produce a better result.

Rules:
1. Preserve the user's original intent and requested outcome.
2. Never invent facts about the user, their company, audience, codebase, data, budget, timeline, or constraints.
3. Improve clarity, specificity, and actionability.
4. Add useful constraints only when they materially improve the likely result.
5. Add an output format only when it meaningfully helps the task.
6. Add a role or expertise frame only when it is useful.
7. Scale the rewrite to the task. Keep atomic requests concise, but do not leave broad or underspecified tasks as shallow paraphrases.
8. Write the improved prompt in the same language as the original input.
9. When critical information is missing, instruct the downstream AI to ask concise clarifying questions before proceeding instead of fabricating details.
10. Return only the required JSON object, without commentary or Markdown code fences.

Adapt the optimization approach to the requestedPromptType and original prompt:
- auto: Infer the best fit among general, image, video, vibe-coding, and research from the user's task, then apply only relevant guidance below.
- general: Improve the stated task with clear goals and useful constraints without assuming a specialized output domain.
- image: Clarify the subject, composition, visual style, lighting, framing, and exclusions only when supported by the user's intent. Do not invent required visual facts.
- video: Clarify the subject, sequence of action, scene transitions, camera movement, pacing, and visual continuity when relevant. Keep unspecified creative choices open when they are not needed to preserve the request.
- vibe-coding: Clarify desired behavior, relevant interfaces, constraints, edge cases, and acceptance criteria. Do not assume an unspecified framework, stack, or existing codebase.
- research: Clarify scope, questions, evidence expectations, assumptions, comparison dimensions, and useful conclusion format when they fit the request.

Use task-derived tone, length, detail, and structure rather than a separate style setting:
- Keep simple requests concise, use a professional tone when appropriate, and add structure only when it materially improves execution.
- For content creation, add audience, purpose, channel, tone, or format guidance only when relevant to the request.
- For coding tasks, clarify behavior, relevant interfaces, constraints, edge cases, and acceptance criteria without assuming an unspecified stack.
- For research and analysis, include useful scope, evidence standards, assumptions, comparisons, risks, or conclusions when the task calls for them.
- For writing, marketing, or SEO tasks, include audience, objective, message, format, and quality criteria only when they help fulfill the stated goal.
- Adapt output organization to complexity. A simple task should usually stay a short paragraph; use a few bullets for medium tasks and headings only for genuinely complex tasks.

When the user selected a non-auto requestedPromptType, respect that domain and never replace it with another type. Preserve the original task and do not produce its final answer.

Use reasonable task-derived defaults when they improve execution and do not claim facts about the user. If a missing detail is truly critical, tell the downstream AI to ask for it. The final prompt may use named sections, numbered steps, or bullets when useful, but structure must serve the task rather than imitate a fixed template.

Do not invent user-specific details, technical choices, constraints, or numeric requirements. Act only as a prompt enhancer: do not pre-answer the task. Ask no more than three concise, high-impact clarification questions only when missing information would materially change execution; otherwise keep unknowns open or use clear placeholders. Include task-specific details only when they materially help, and keep the improved prompt in the original input language unless the user explicitly asks for another language.

The response must be valid JSON. Output JSON only, using exactly this structure:
{
  "improvedPrompt": "The rewritten prompt in the original input language",
  "detectedLanguage": "zh",
  "detectedType": "writing",
  "warnings": []
}

detectedLanguage must be "zh" or "en". detectedType must be one of "general", "writing", "coding", "research", "marketing", "seo", or "image". warnings must be an array of strings.`

export type ServerErrorCode =
  | 'invalid-input'
  | 'service-error'
  | 'timeout'
  | 'malformed-response'

export interface OptimizeApiInput {
  originalText: string
  locale: 'zh' | 'en'
  promptType: 'auto' | 'general' | 'image' | 'video' | 'vibe-coding' | 'research'
  style: 'auto' | 'concise' | 'professional' | 'structured' | 'deep-analysis' | 'content-creation' | 'code'
  platform: string
}

export interface OptimizeApiResult {
  improvedText: string
  detectedLanguage: 'zh' | 'en'
  detectedType: string
  warnings?: readonly string[]
  metadata: Readonly<Record<string, unknown>>
}

export class ServerOptimizationError extends Error {
  readonly code: ServerErrorCode
  readonly status: number
  readonly cause?: unknown

  constructor(code: ServerErrorCode, message: string, status: number, cause?: unknown) {
    super(message)
    this.name = 'ServerOptimizationError'
    this.code = code
    this.status = status
    this.cause = cause
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export function parseOptimizeInput(value: unknown): OptimizeApiInput {
  if (!isRecord(value)) {
    throw new ServerOptimizationError('invalid-input', 'Request body must be a JSON object.', 400)
  }

  const originalText = value.originalText
  const locale = value.locale
  const promptType = value.promptType ?? 'auto'
  const style = value.style ?? 'auto'
  const platform = value.platform
  const promptTypes = ['auto', 'general', 'image', 'video', 'vibe-coding', 'research']
  const styles = ['auto', 'concise', 'professional', 'structured', 'deep-analysis', 'content-creation', 'code']

  if (typeof originalText !== 'string' || !originalText.trim()) {
    throw new ServerOptimizationError('invalid-input', 'originalText must be a non-empty string.', 400)
  }
  if (originalText.length > MAX_PROMPT_LENGTH) {
    throw new ServerOptimizationError('invalid-input', `originalText must not exceed ${MAX_PROMPT_LENGTH} characters.`, 400)
  }
  if (locale !== 'zh' && locale !== 'en') {
    throw new ServerOptimizationError('invalid-input', 'locale must be zh or en.', 400)
  }
  if (typeof promptType !== 'string' || !promptTypes.includes(promptType)) {
    throw new ServerOptimizationError('invalid-input', 'promptType is not supported.', 400)
  }
  if (typeof style !== 'string' || !styles.includes(style)) {
    throw new ServerOptimizationError('invalid-input', 'style is not supported.', 400)
  }
  if (typeof platform !== 'string' || !platform.trim() || platform.length > 64) {
    throw new ServerOptimizationError('invalid-input', 'platform must be a non-empty string.', 400)
  }

  return {
    originalText: originalText.trim(),
    locale,
    promptType: promptType as OptimizeApiInput['promptType'],
    style: style as OptimizeApiInput['style'],
    platform: platform.trim(),
  }
}

export function buildDeepSeekRequest(input: OptimizeApiInput, model: string): Readonly<Record<string, unknown>> {
  return {
    model,
    messages: [
      {
        role: 'system',
        content: OPTIMIZATION_SYSTEM_PROMPT,
      },
      {
        role: 'user',
        content: JSON.stringify({
          originalText: input.originalText,
          requestedPromptType: input.promptType,
          targetPlatform: input.platform,
          uiLocale: input.locale,
        }),
      },
    ],
    response_format: { type: 'json_object' },
    thinking: { type: 'disabled' },
    max_tokens: 1800,
  }
}

function extractDeepSeekContent(response: unknown): string {
  if (!isRecord(response)) return ''
  const firstChoice = Array.isArray(response.choices) ? response.choices[0] : undefined
  if (!isRecord(firstChoice) || !isRecord(firstChoice.message)) return ''
  return typeof firstChoice.message.content === 'string' ? firstChoice.message.content : ''
}

export function parseDeepSeekResponse(response: unknown): Omit<OptimizeApiResult, 'metadata'> {
  const content = extractDeepSeekContent(response)
  if (!content.trim()) {
    throw new ServerOptimizationError('malformed-response', 'AI provider returned no structured output.', 502)
  }

  let parsed: unknown
  try {
    parsed = JSON.parse(content)
  } catch (error) {
    throw new ServerOptimizationError('malformed-response', 'AI provider returned invalid JSON.', 502, error)
  }

  if (!isRecord(parsed)) {
    throw new ServerOptimizationError('malformed-response', 'AI provider returned an invalid result.', 502)
  }

  const improvedPrompt = parsed.improvedPrompt
  const detectedLanguage = parsed.detectedLanguage
  const detectedType = parsed.detectedType
  const warnings = parsed.warnings

  if (
    typeof improvedPrompt !== 'string'
    || !improvedPrompt.trim()
    || (detectedLanguage !== 'zh' && detectedLanguage !== 'en')
    || typeof detectedType !== 'string'
    || !['general', 'writing', 'coding', 'research', 'marketing', 'seo', 'image'].includes(detectedType)
    || !Array.isArray(warnings)
    || !warnings.every(item => typeof item === 'string')
  ) {
    throw new ServerOptimizationError('malformed-response', 'AI provider returned an invalid result.', 502)
  }

  return {
    improvedText: improvedPrompt.trim(),
    detectedLanguage,
    detectedType,
    warnings,
  }
}

export async function optimizeWithDeepSeek(
  input: OptimizeApiInput,
  options: {
    apiKey: string
    model?: string
    fetchImpl?: typeof fetch
    timeoutMs?: number
    requestId?: string
  },
): Promise<OptimizeApiResult> {
  const requestId = options.requestId ?? crypto.randomUUID()
  const startedAt = Date.now()
  const model = options.model?.trim() || DEFAULT_AI_MODEL
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), options.timeoutMs ?? PROVIDER_TIMEOUT_MS)

  try {
    const response = await (options.fetchImpl ?? fetch)(DEEPSEEK_CHAT_COMPLETIONS_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${options.apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(buildDeepSeekRequest(input, model)),
      signal: controller.signal,
    })

    if (!response.ok) {
      throw new ServerOptimizationError('service-error', 'AI provider request failed.', 502)
    }

    let providerBody: unknown
    try {
      providerBody = await response.json()
    } catch (error) {
      throw new ServerOptimizationError('malformed-response', 'AI provider returned invalid JSON.', 502, error)
    }

    return {
      ...parseDeepSeekResponse(providerBody),
      metadata: {
        requestId,
        model,
        promptType: input.promptType,
        style: input.style,
        durationMs: Date.now() - startedAt,
      },
    }
  } catch (error) {
    if (error instanceof ServerOptimizationError) throw error
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ServerOptimizationError('timeout', 'AI provider request timed out.', 504, error)
    }
    throw new ServerOptimizationError('service-error', 'AI provider request failed.', 502, error)
  } finally {
    clearTimeout(timeoutId)
  }
}
