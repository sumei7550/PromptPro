import { generateQuestionsWithDeepSeek, parseRefineQuestionsInput, RefineServerError } from '@/lib/refine'

export const runtime = 'nodejs'

const allowedOrigins = () => new Set((process.env.PROMPTPRO_ALLOWED_ORIGINS ?? '').split(',').map(value => value.trim()).filter(Boolean))
const isAllowed = (origin: string | null) => origin !== null && allowedOrigins().has(origin)
const headers = (origin: string | null): HeadersInit => ({
  'Content-Type': 'application/json', 'Cache-Control': 'no-store', Vary: 'Origin',
  ...(origin && isAllowed(origin) ? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' } : {}),
})
const json = (body: unknown, status: number, origin: string | null) => new Response(JSON.stringify(body), { status, headers: headers(origin) })

export function OPTIONS(request: Request): Response {
  const origin = request.headers.get('origin')
  return isAllowed(origin) ? new Response(null, { status: 204, headers: headers(origin) }) : json({ ok: false, error: { code: 'service-error', message: 'Origin is not allowed.' } }, 403, origin)
}

export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get('origin')
  const requestId = crypto.randomUUID()
  const startedAt = Date.now()
  if (!isAllowed(origin)) return json({ ok: false, error: { code: 'service-error', message: 'Origin is not allowed.' } }, 403, origin)
  try {
    const apiKey = process.env.DEEPSEEK_API_KEY
    if (!apiKey) throw new RefineServerError('service-error', 'AI service is not configured.', 503)
    let body: unknown
    try { body = await request.json() } catch (error) { throw new RefineServerError('invalid-input', 'Request body must be valid JSON.', 400, error) }
    const result = await generateQuestionsWithDeepSeek(parseRefineQuestionsInput(body), { apiKey, model: process.env.AI_MODEL, requestId })
    console.info(JSON.stringify({ source: 'promptpro-refine-questions-api', requestId, durationMs: Date.now() - startedAt, success: true, questionCount: result.questions.length }))
    return json({ ok: true, result }, 200, origin)
  } catch (error) {
    const controlled = error instanceof RefineServerError ? error : new RefineServerError('service-error', 'Question generation failed.', 500, error)
    console.info(JSON.stringify({ source: 'promptpro-refine-questions-api', requestId, durationMs: Date.now() - startedAt, success: false, errorCode: controlled.code }))
    return json({ ok: false, error: { code: controlled.code, message: controlled.message } }, controlled.status, origin)
  }
}
