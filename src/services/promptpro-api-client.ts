import type { OptimizationApiResponse } from './ai-optimization-engine.ts'

const PROMPTPRO_OPTIMIZE_ENDPOINT = 'https://prompt-pro-psi.vercel.app/api/optimize'
const PROMPTPRO_REFINE_QUESTIONS_ENDPOINT = 'https://prompt-pro-psi.vercel.app/api/refine/questions'
const PROMPTPRO_REFINE_ENDPOINT = 'https://prompt-pro-psi.vercel.app/api/refine'
const API_TIMEOUT_MS = 16_000

function logApiRequest(
  endpoint: string,
  result: unknown,
  status: number | undefined,
  startedAt: number,
): void {
  const isSuccess = typeof result === 'object'
    && result !== null
    && 'ok' in result
    && result.ok === true
  const errorCode = !isSuccess
    && typeof result === 'object'
    && result !== null
    && 'error' in result
    && typeof result.error === 'object'
    && result.error !== null
    && 'code' in result.error
    && typeof result.error.code === 'string'
    ? result.error.code
    : undefined

  console.info(JSON.stringify({
    source: 'promptpro-api-client',
    endpoint,
    success: isSuccess,
    ...(status === undefined ? {} : { status }),
    ...(errorCode ? { errorCode } : {}),
    durationMs: Date.now() - startedAt,
  }))
}

function errorResponse(
  code: 'invalid-input' | 'network-error' | 'service-error' | 'timeout' | 'malformed-response',
  message: string,
): OptimizationApiResponse {
  return { ok: false, error: { code, message } }
}

async function requestPromptProEndpoint(
  endpoint: string,
  endpointLabel: string,
  payload: Readonly<Record<string, unknown>>,
): Promise<unknown> {
  const controller = new AbortController()
  const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT_MS)
  const startedAt = Date.now()
  let status: number | undefined

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
    status = response.status

    let body: unknown
    try {
      body = await response.json()
    } catch {
      const result = errorResponse('malformed-response', 'PromptPro API returned invalid JSON.')
      logApiRequest(endpointLabel, result, status, startedAt)
      return result
    }

    if (!response.ok) {
      if (
        typeof body === 'object'
        && body !== null
        && 'error' in body
        && typeof body.error === 'object'
        && body.error !== null
        && 'code' in body.error
        && 'message' in body.error
        && typeof body.error.code === 'string'
        && typeof body.error.message === 'string'
      ) {
        const supportedCodes = ['invalid-input', 'service-error', 'timeout', 'malformed-response']
        const code = supportedCodes.includes(body.error.code)
          ? body.error.code as 'invalid-input' | 'service-error' | 'timeout' | 'malformed-response'
          : 'service-error'
        const result = errorResponse(code, body.error.message)
        logApiRequest(endpointLabel, result, status, startedAt)
        return result
      }
      const result = errorResponse('service-error', 'PromptPro API could not optimize this prompt.')
      logApiRequest(endpointLabel, result, status, startedAt)
      return result
    }

    const result = body as OptimizationApiResponse
    logApiRequest(endpointLabel, result, status, startedAt)
    return result
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') {
      const result = errorResponse('timeout', 'PromptPro API request timed out.')
      logApiRequest(endpointLabel, result, status, startedAt)
      return result
    }
    const result = errorResponse('network-error', 'Could not reach the PromptPro API.')
    logApiRequest(endpointLabel, result, status, startedAt)
    return result
  } finally {
    clearTimeout(timeoutId)
  }
}

export async function requestPromptProOptimization(
  payload: Readonly<Record<string, unknown>>,
): Promise<OptimizationApiResponse> {
  return requestPromptProEndpoint(
    PROMPTPRO_OPTIMIZE_ENDPOINT,
    '/api/optimize',
    payload,
  ) as Promise<OptimizationApiResponse>
}

export function requestPromptProRefineQuestions(
  payload: Readonly<Record<string, unknown>>,
): Promise<unknown> {
  return requestPromptProEndpoint(
    PROMPTPRO_REFINE_QUESTIONS_ENDPOINT,
    '/api/refine/questions',
    payload,
  )
}

export function requestPromptProRefinement(
  payload: Readonly<Record<string, unknown>>,
): Promise<unknown> {
  return requestPromptProEndpoint(
    PROMPTPRO_REFINE_ENDPOINT,
    '/api/refine',
    payload,
  )
}
