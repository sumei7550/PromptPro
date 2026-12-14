import assert from 'node:assert/strict'
import { test } from 'node:test'

process.env.PROMPTPRO_ALLOWED_ORIGINS = 'chrome-extension://lakcfmbmainingemilkajglcmlplkhdj'
process.env.NEXT_PUBLIC_MIXPANEL_TOKEN = 'test-token'

const { POST } = await import('../src/app/api/events/route.ts')
const origin = process.env.PROMPTPRO_ALLOWED_ORIGINS
const sessionId = '83be6f07-1e1e-4aa8-bd65-c1497cb7beab'

function request(payload, requestOrigin = origin, extraHeaders = {}) {
  return new Request('https://prompt-pro-psi.vercel.app/api/events', {
    method: 'POST',
    headers: { Origin: requestOrigin, 'Content-Type': 'application/json', ...extraHeaders },
    body: JSON.stringify(payload),
  })
}

test('accepts only controlled extension events and removes the client IP', async () => {
  const previousFetch = globalThis.fetch
  let forwarded
  globalThis.fetch = async (url, options) => {
    forwarded = { url, options }
    return new Response(JSON.stringify({ status: 1 }), { status: 200 })
  }
  try {
    const response = await POST(request({ event: 'ext_popup_open', properties: { locale: 'zh' }, sessionId }))
    assert.equal(response.status, 204)
    assert.equal(forwarded.url, 'https://api.mixpanel.com/track?ip=0&verbose=1')
    const [sent] = JSON.parse(forwarded.options.body)
    assert.equal(sent.event, 'ext_popup_open')
    assert.equal(sent.properties.locale, 'zh')
    assert.equal(sent.properties.distinct_id, sessionId)
    assert.equal(sent.properties.token, 'test-token')
    assert.equal(sent.properties.prompt, undefined)
    assert.equal(sent.properties.$city, undefined)
    assert.equal(sent.properties.mp_country_code, undefined)
  } finally {
    globalThis.fetch = previousFetch
  }
})

test('rejects content fields and unknown events before forwarding', async () => {
  const previousFetch = globalThis.fetch
  let called = false
  globalThis.fetch = async () => { called = true; throw new Error('should not forward') }
  try {
    assert.equal((await POST(request({ event: 'ext_popup_open', properties: { locale: 'en', prompt: 'private text' }, sessionId }))).status, 400)
    assert.equal((await POST(request({ event: 'ext_unknown', properties: {}, sessionId }))).status, 400)
    assert.equal((await POST(request({ event: 'ext_popup_open', properties: {}, sessionId }))).status, 400)
    assert.equal((await POST(request({ event: 'ext_popup_open', properties: { locale: 'en' }, sessionId, os: 'Windows 11 private text' }))).status, 400)
    assert.equal((await POST(request({ event: 'ext_popup_open', properties: { locale: 'en', $city: 'Paris' }, sessionId }))).status, 400)
    assert.equal((await POST(request({ event: 'ext_improve_result', properties: { platform: 'chatgpt', style: 'structured', result: 'failed' }, sessionId }))).status, 400)
    assert.equal((await POST(request({ event: 'ext_popup_open', properties: { locale: 'en' }, sessionId }, 'https://example.com'))).status, 403)
    assert.equal(called, false)
  } finally {
    globalThis.fetch = previousFetch
  }
})

test('adds Vercel city and country plus the extension OS to Mixpanel event properties', async () => {
  const previousFetch = globalThis.fetch
  let sent
  globalThis.fetch = async (_url, options) => {
    ;[sent] = JSON.parse(options.body)
    return new Response(JSON.stringify({ status: 1 }), { status: 200 })
  }
  try {
    const response = await POST(request(
      { event: 'ext_language_switch', properties: { from: 'en', to: 'zh' }, sessionId, os: 'Windows' },
      origin,
      { 'x-vercel-ip-country': 'DE', 'x-vercel-ip-city': 'M%C3%BCnchen', 'x-forwarded-for': '203.0.113.1' },
    ))
    assert.equal(response.status, 204)
    assert.equal(sent.properties.$city, 'München')
    assert.equal(sent.properties.mp_country_code, 'DE')
    assert.equal(sent.properties.$os, 'Windows')
    assert.equal(sent.properties.ip, undefined)
    assert.equal(sent.properties.$mp_raw_user_agent, undefined)
  } finally {
    globalThis.fetch = previousFetch
  }
})

test('accepts every documented extension event shape without a configured token', async () => {
  const previousToken = process.env.NEXT_PUBLIC_MIXPANEL_TOKEN
  process.env.NEXT_PUBLIC_MIXPANEL_TOKEN = ''
  const samples = {
    ext_popup_open: { locale: 'en' },
    ext_prompt_panel_open: { platform: 'chatgpt', locale: 'en', entry: 'floating_button' },
    ext_template_category_select: { category: 'writing', locale: 'en' },
    ext_template_search: { scope: 'global', result: 'found' },
    ext_template_action: { action: 'copy', source: 'library' },
    ext_personal_template_action: { action: 'create' },
    ext_improve_start: { platform: 'chatgpt', style: 'structured', locale: 'en' },
    ext_improve_result: { platform: 'chatgpt', style: 'structured', result: 'applied', engine: 'ai' },
    ext_improve_retry: { platform: 'chatgpt', style: 'structured', result: 'success' },
    ext_improve_copy: { platform: 'chatgpt', engine: 'ai' },
    ext_improve_undo: { platform: 'chatgpt' },
    ext_quota_exhausted: { platform: 'chatgpt', entry: 'initial' },
    ext_style_change: { from: 'structured', to: 'concise', source: 'popup' },
    ext_language_switch: { from: 'en', to: 'zh' },
    ext_pricing_click: { source: 'preview' },
  }
  try {
    for (const [event, properties] of Object.entries(samples)) {
      assert.equal((await POST(request({ event, properties, sessionId }))).status, 204, event)
    }
  } finally {
    process.env.NEXT_PUBLIC_MIXPANEL_TOKEN = previousToken
  }
})
