const allowedOrigins = new Set((process.env.PROMPTPRO_ALLOWED_ORIGINS ?? '').split(',').map(value => value.trim()).filter(Boolean))
const operatingSystems = new Set(['Windows', 'Mac OS X', 'Linux', 'Chrome OS', 'Android', 'OpenBSD', 'Fuchsia'])

function geoProperties(request: Request): Record<string, string> {
  // Vercel supplies these headers for deployed requests. Local requests normally omit them.
  const result: Record<string, string> = {}
  const country = request.headers.get('x-vercel-ip-country')?.toUpperCase()
  if (country && /^[A-Z]{2}$/.test(country)) result.mp_country_code = country
  const encodedCity = request.headers.get('x-vercel-ip-city')
  if (encodedCity) {
    try {
      const city = decodeURIComponent(encodedCity).trim()
      if (city.length <= 80 && /^[\p{L}\p{M}\p{N} .,'-]+$/u.test(city)) result.$city = city
    } catch {
      // Invalid location headers are omitted rather than sent as arbitrary text.
    }
  }
  return result
}

const fields: Record<string, readonly string[]> = {
  locale: ['en', 'zh'],
  platform: ['chatgpt', 'claude', 'gemini', 'deepseek', 'doubao', 'perplexity', 'copilot', 'grok', 'google-ai-studio', 'cursor', 'v0', 'lovable'],
  style: ['concise', 'professional', 'structured', 'deep-analysis', 'content-creation', 'code'],
  engine: ['ai', 'local'],
  category: ['writing', 'workplace', 'coding', 'translation', 'marketing', 'academic', 'analysis', 'creative'],
  entry: ['floating_button', 'menu', 'initial', 'retry'],
  scope: ['global', 'category'],
  result: ['found', 'empty', 'applied', 'cancelled', 'failed', 'success', 'quota_exhausted'],
  action: ['copy', 'insert', 'copy_fallback', 'create', 'update', 'delete', 'import', 'export_json', 'export_markdown', 'favorite', 'unfavorite'],
  source: ['library', 'personal', 'popup', 'settings', 'prompt_panel', 'preview'],
  from: ['en', 'zh', 'concise', 'professional', 'structured', 'deep-analysis', 'content-creation', 'code'],
  to: ['en', 'zh', 'concise', 'professional', 'structured', 'deep-analysis', 'content-creation', 'code'],
  error_code: ['network', 'timeout', 'service', 'malformed-response', 'input-changed', 'input-unavailable', 'replace-failed', 'quota-exhausted', 'unknown'],
}

const events: Record<string, readonly string[]> = {
  ext_popup_open: ['locale'],
  ext_prompt_panel_open: ['platform', 'locale', 'entry'],
  ext_template_category_select: ['category', 'locale'],
  ext_template_search: ['scope', 'result'],
  ext_template_action: ['action', 'source', 'platform'],
  ext_personal_template_action: ['action'],
  ext_improve_start: ['platform', 'style', 'locale'],
  ext_improve_result: ['platform', 'style', 'result', 'engine', 'error_code'],
  ext_improve_retry: ['platform', 'style', 'result'],
  ext_improve_copy: ['platform', 'engine'],
  ext_improve_undo: ['platform'],
  ext_quota_exhausted: ['platform', 'entry'],
  ext_style_change: ['from', 'to', 'source'],
  ext_language_switch: ['from', 'to'],
  ext_pricing_click: ['source'],
}

const required: Record<string, readonly string[]> = {
  ext_popup_open: ['locale'],
  ext_prompt_panel_open: ['platform', 'locale', 'entry'],
  ext_template_category_select: ['category', 'locale'],
  ext_template_search: ['scope', 'result'],
  ext_template_action: ['action', 'source'],
  ext_personal_template_action: ['action'],
  ext_improve_start: ['platform', 'style', 'locale'],
  ext_improve_result: ['platform', 'style', 'result'],
  ext_improve_retry: ['platform', 'style', 'result'],
  ext_improve_copy: ['platform', 'engine'],
  ext_improve_undo: ['platform'],
  ext_quota_exhausted: ['platform', 'entry'],
  ext_style_change: ['from', 'to', 'source'],
  ext_language_switch: ['from', 'to'],
  ext_pricing_click: ['source'],
}

function headers(origin: string | null): HeadersInit {
  return {
    'Cache-Control': 'no-store',
    Vary: 'Origin',
    ...(origin && allowedOrigins.has(origin) ? {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    } : {}),
  }
}

export function OPTIONS(request: Request): Response {
  const origin = request.headers.get('origin')
  return new Response(null, { status: origin && allowedOrigins.has(origin) ? 204 : 403, headers: headers(origin) })
}

export async function POST(request: Request): Promise<Response> {
  const origin = request.headers.get('origin')
  if (!origin || !allowedOrigins.has(origin)) return new Response(null, { status: 403 })
  let body: unknown
  try {
    const raw = await request.text()
    if (raw.length > 2048) return new Response(null, { status: 413, headers: headers(origin) })
    body = JSON.parse(raw)
  } catch { return new Response(null, { status: 400, headers: headers(origin) }) }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return new Response(null, { status: 400, headers: headers(origin) })
  const { event, properties, sessionId, os } = body as Record<string, unknown>
  if (typeof event !== 'string' || !Object.hasOwn(events, event) || typeof sessionId !== 'string' || !/^[0-9a-f-]{36}$/i.test(sessionId) || !properties || typeof properties !== 'object' || Array.isArray(properties)) {
    return new Response(null, { status: 400, headers: headers(origin) })
  }
  const entries = Object.entries(properties)
  const values = properties as Record<string, unknown>
  if (
    (os !== undefined && (typeof os !== 'string' || !operatingSystems.has(os)))
    ||
    entries.length > 6
    || required[event].some(key => !(key in values))
    || entries.some(([key, value]) => !events[event].includes(key) || typeof value !== 'string' || !fields[key]?.includes(value))
    || (event === 'ext_improve_result' && (values.result === 'failed' ? !values.error_code : !values.engine))
    || (event === 'ext_improve_result' && !['applied', 'cancelled', 'failed'].includes(values.result as string))
    || (event === 'ext_improve_retry' && !['success', 'failed', 'quota_exhausted'].includes(values.result as string))
    || (event === 'ext_template_search' && !['found', 'empty'].includes(values.result as string))
    || (event === 'ext_prompt_panel_open' && !['floating_button', 'menu'].includes(values.entry as string))
    || (event === 'ext_quota_exhausted' && !['initial', 'retry'].includes(values.entry as string))
    || (event === 'ext_template_action' && !['library', 'personal'].includes(values.source as string))
    || (event === 'ext_style_change' && !['popup', 'settings'].includes(values.source as string))
    || (event === 'ext_pricing_click' && !['prompt_panel', 'preview'].includes(values.source as string))
    || (event === 'ext_template_action' && !['copy', 'insert', 'copy_fallback'].includes(values.action as string))
    || (event === 'ext_personal_template_action' && !['create', 'update', 'delete', 'import', 'export_json', 'export_markdown', 'favorite', 'unfavorite'].includes(values.action as string))
  ) {
    return new Response(null, { status: 400, headers: headers(origin) })
  }

  const token = process.env.NEXT_PUBLIC_MIXPANEL_TOKEN
  if (!token) return new Response(null, { status: 204, headers: headers(origin) })
  try {
    const response = await fetch('https://api.mixpanel.com/track?ip=0&verbose=1', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([{ event, properties: { ...properties, ...geoProperties(request), ...(os ? { $os: os } : {}), token, distinct_id: sessionId, $insert_id: crypto.randomUUID(), time: Math.floor(Date.now() / 1000) } }]),
      cache: 'no-store',
      signal: AbortSignal.timeout(4_000),
    })
    const result: unknown = await response.json().catch(() => null)
    const accepted = response.ok && !!result && typeof result === 'object' && 'status' in result && result.status === 1
    return new Response(null, { status: accepted ? 204 : 502, headers: headers(origin) })
  } catch {
    return new Response(null, { status: 502, headers: headers(origin) })
  }
}
