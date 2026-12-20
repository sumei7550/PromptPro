import assert from 'node:assert/strict'
import { test } from 'node:test'

process.env.PROMPTPRO_ALLOWED_ORIGINS = 'chrome-extension://gekfnlembolgoenadollpdhigfedaolc'
process.env.SUPABASE_URL = 'https://example.supabase.co'
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key'

const { OPTIONS, POST } = await import('../src/app/api/feedback/route.ts')
const origin = process.env.PROMPTPRO_ALLOWED_ORIGINS

function request(payload, requestOrigin = origin) {
  return new Request('https://prompt-pro-psi.vercel.app/api/feedback', {
    method: 'POST',
    headers: { Origin: requestOrigin, 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  })
}

const validPayload = {
  message: 'Please add keyboard navigation.',
  locale: 'en',
  extensionVersion: '1.1.2',
  source: 'extension',
  platform: 'chatgpt',
}

test('stores validated feedback without forwarding unrelated browser data', async () => {
  const previousFetch = globalThis.fetch
  let forwarded
  globalThis.fetch = async (url, options) => {
    forwarded = { url, options }
    return new Response(null, { status: 201 })
  }
  try {
    const response = await POST(request(validPayload))
    assert.equal(response.status, 201)
    assert.deepEqual(await response.json(), { ok: true })
    assert.equal(forwarded.url, 'https://example.supabase.co/rest/v1/feedback_submissions')
    assert.equal(forwarded.options.headers.apikey, 'test-service-role-key')
    assert.equal(forwarded.options.headers['Content-Profile'], 'promptpro')
    const stored = JSON.parse(forwarded.options.body)
    assert.deepEqual(stored, {
      message: validPayload.message,
      locale: 'en',
      extension_version: '1.1.2',
      source: 'extension',
      platform: 'chatgpt',
    })
    assert.equal(stored.url, undefined)
    assert.equal(stored.email, undefined)
    assert.equal(stored.prompt, undefined)
  } finally {
    globalThis.fetch = previousFetch
  }
})

test('rejects invalid origins and invalid feedback before database access', async () => {
  const previousFetch = globalThis.fetch
  let called = false
  globalThis.fetch = async () => { called = true; throw new Error('should not forward') }
  try {
    assert.equal((await POST(request(validPayload, 'https://example.com'))).status, 403)
    assert.equal((await POST(request({ ...validPayload, message: '   ' }))).status, 400)
    assert.equal((await POST(request({ ...validPayload, message: 'x'.repeat(2001) }))).status, 400)
    assert.equal((await POST(request({ ...validPayload, locale: 'fr' }))).status, 400)
    assert.equal((await POST(request({ ...validPayload, extensionVersion: 'dev' }))).status, 400)
    assert.equal((await POST(request({ ...validPayload, source: 'website' }))).status, 400)
    assert.equal(called, false)
  } finally {
    globalThis.fetch = previousFetch
  }
})

test('supports CORS preflight only for configured extension origins', async () => {
  const allowed = await OPTIONS(new Request('https://prompt-pro-psi.vercel.app/api/feedback', { headers: { Origin: origin } }))
  const denied = await OPTIONS(new Request('https://prompt-pro-psi.vercel.app/api/feedback', { headers: { Origin: 'https://example.com' } }))
  assert.equal(allowed.status, 204)
  assert.equal(allowed.headers.get('access-control-allow-origin'), origin)
  assert.equal(denied.status, 403)
})

test('returns a retryable failure when database storage is unavailable', async () => {
  const previousFetch = globalThis.fetch
  globalThis.fetch = async () => new Response(null, { status: 500 })
  try {
    assert.equal((await POST(request(validPayload))).status, 502)
  } finally {
    globalThis.fetch = previousFetch
  }

  const previousUrl = process.env.SUPABASE_URL
  process.env.SUPABASE_URL = ''
  try {
    assert.equal((await POST(request(validPayload))).status, 503)
  } finally {
    process.env.SUPABASE_URL = previousUrl
  }
})
