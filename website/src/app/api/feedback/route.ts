export const runtime = 'nodejs'

const allowedOrigins = new Set(
  (process.env.PROMPTPRO_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map(value => value.trim())
    .filter(Boolean),
)
const supportedLocales = new Set(['en', 'zh'])
const supportedPlatforms = new Set([
  'chatgpt', 'claude', 'gemini', 'deepseek', 'doubao', 'perplexity',
  'copilot', 'grok', 'google-ai-studio', 'cursor', 'v0', 'lovable',
])

function responseHeaders(origin: string | null): HeadersInit {
  return {
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
    Vary: 'Origin',
    ...(origin && allowedOrigins.has(origin) ? {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    } : {}),
  }
}

function json(body: unknown, status: number, origin: string | null): Response {
  return new Response(JSON.stringify(body), { status, headers: responseHeaders(origin) })
}

export function OPTIONS(request: Request): Response {
  const origin = request.headers.get('origin')
  if (!origin || !allowedOrigins.has(origin)) {
    return json({ ok: false, error: { code: 'origin-denied' } }, 403, origin)
  }
  return new Response(null, { status: 204, headers: responseHeaders(origin) })
}

export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get('origin')
  if (!origin || !allowedOrigins.has(origin)) {
    return json({ ok: false, error: { code: 'origin-denied' } }, 403, origin)
  }

  let body: unknown
  try {
    const raw = await request.text()
    if (raw.length > 4_096) return json({ ok: false, error: { code: 'invalid-input' } }, 413, origin)
    body = JSON.parse(raw)
  } catch {
    return json({ ok: false, error: { code: 'invalid-input' } }, 400, origin)
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return json({ ok: false, error: { code: 'invalid-input' } }, 400, origin)
  }

  const { message, locale, extensionVersion, platform, source } = body as Record<string, unknown>
  const normalizedMessage = typeof message === 'string' ? message.trim() : ''
  if (
    !normalizedMessage
    || normalizedMessage.length > 2_000
    || typeof locale !== 'string'
    || !supportedLocales.has(locale)
    || typeof extensionVersion !== 'string'
    || !/^\d+\.\d+\.\d+(?:\.[0-9]+)?$/.test(extensionVersion)
    || source !== 'extension'
    || (platform !== undefined && (typeof platform !== 'string' || !supportedPlatforms.has(platform)))
  ) {
    return json({ ok: false, error: { code: 'invalid-input' } }, 400, origin)
  }

  const supabaseUrl = process.env.SUPABASE_URL?.replace(/\/$/, '')
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceRoleKey || !supabaseUrl.startsWith('https://')) {
    return json({ ok: false, error: { code: 'service-unavailable' } }, 503, origin)
  }

  try {
    const databaseResponse = await fetch(`${supabaseUrl}/rest/v1/feedback_submissions`, {
      method: 'POST',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Profile': 'promptpro',
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        message: normalizedMessage,
        locale,
        extension_version: extensionVersion,
        source,
        ...(platform ? { platform } : {}),
      }),
      cache: 'no-store',
      signal: AbortSignal.timeout(5_000),
    })

    if (!databaseResponse.ok) {
      console.error(JSON.stringify({ source: 'promptpro-feedback-api', success: false, status: databaseResponse.status }))
      return json({ ok: false, error: { code: 'submission-failed' } }, 502, origin)
    }

    console.info(JSON.stringify({ source: 'promptpro-feedback-api', success: true }))
    return json({ ok: true }, 201, origin)
  } catch {
    console.error(JSON.stringify({ source: 'promptpro-feedback-api', success: false, status: 'network-error' }))
    return json({ ok: false, error: { code: 'submission-failed' } }, 502, origin)
  }
}
