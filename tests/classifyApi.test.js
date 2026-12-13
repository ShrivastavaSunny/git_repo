import test from 'node:test'
import assert from 'node:assert/strict'
import classifyHandler from '../api/classify.js'

test('classify API serves model listing or safe missing-key response on GET', async () => {
  const response = await classifyHandler(new Request('http://localhost/api/classify', { method: 'GET' }))
  assert.equal([200, 502, 503].includes(response.status), true)
})

test('classify API rejects invalid rating before provider call', async () => {
  const response = await classifyHandler(new Request('http://localhost/api/classify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      items: [{ id: 'item-1', source: 'apple', rating: 9, text: 'Valid length evidence text' }],
    }),
  }))
  assert.equal(response.status, 400)
})

test('classify API rejects oversized batches', async () => {
  const items = Array.from({ length: 21 }, (_, index) => ({
    id: `item-${index}`,
    source: 'forum',
    rating: null,
    text: 'Some evidence',
  }))
  const response = await classifyHandler(new Request('http://localhost/api/classify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items }),
  }))
  assert.equal(response.status, 400)
})

test('classify API handles provider-not-configured safely', async () => {
  const response = await classifyHandler(new Request('http://localhost/api/classify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      items: [{ id: 'item-1', source: 'apple', rating: 1, text: 'The visit was late.' }],
    }),
  }))
  assert.equal([503].includes(response.status), true)
})

test('classify API retries a transient Gemini 503 before returning a result', async (t) => {
  const keys = ['GEMINI_API_KEY', 'LLM_PROVIDER', 'LLM_MODEL']
  const originalEnv = Object.fromEntries(keys.map((key) => [key, process.env[key]]))
  const originalFetch = globalThis.fetch
  t.after(() => {
    globalThis.fetch = originalFetch
    for (const key of keys) {
      if (originalEnv[key] === undefined) delete process.env[key]
      else process.env[key] = originalEnv[key]
    }
  })

  process.env.GEMINI_API_KEY = 'test-key'
  process.env.LLM_PROVIDER = 'gemini'
  process.env.LLM_MODEL = 'test-model'
  let calls = 0
  const item = {
    id: 'item-503',
    source: 'play',
    rating: 5,
    is_repeat_relevant: true,
    theme: 'positive_no_rebook_reason',
    service_category: 'unknown',
    city: null,
    household_type: 'unknown',
    discovery_channel: 'unknown',
    post_service_expectation: null,
    rebook_signal: 'unclear',
    alternative_used: null,
    reason_quote: 'Booking was smooth',
    confidence: 0.9,
  }
  globalThis.fetch = async () => {
    calls++
    if (calls === 1) {
      return new Response(JSON.stringify({ error: { status: 'UNAVAILABLE' } }), {
        status: 503,
        headers: { 'Retry-After': '0' },
      })
    }
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify({ items: [item] }) }] } }],
    }), { status: 200 })
  }

  const response = await classifyHandler(new Request('http://localhost/api/classify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      items: [{ id: 'item-503', source: 'play', rating: 5, text: 'Booking was smooth and easy.' }],
    }),
  }))

  assert.equal(response.status, 200)
  assert.equal(calls, 2)
  assert.equal((await response.json()).items[0].reason_quote, 'Booking was smooth')
})

test('classify API preserves request metadata on provider output and cached results', async (t) => {
  const keys = ['GEMINI_API_KEY', 'LLM_PROVIDER', 'LLM_MODEL']
  const originalEnv = Object.fromEntries(keys.map((key) => [key, process.env[key]]))
  const originalFetch = globalThis.fetch
  t.after(() => {
    globalThis.fetch = originalFetch
    for (const key of keys) {
      if (originalEnv[key] === undefined) delete process.env[key]
      else process.env[key] = originalEnv[key]
    }
  })

  process.env.GEMINI_API_KEY = 'test-key'
  process.env.LLM_PROVIDER = 'gemini'
  process.env.LLM_MODEL = 'test-model'
  let calls = 0
  const modelItem = {
    id: 'metadata-first-id',
    source: 'apple',
    rating: 1,
    is_repeat_relevant: true,
    theme: 'positive_no_rebook_reason',
    service_category: 'unknown',
    city: null,
    household_type: 'unknown',
    discovery_channel: 'unknown',
    post_service_expectation: null,
    rebook_signal: 'unclear',
    alternative_used: null,
    reason_quote: 'Booking felt simple',
    confidence: 0.9,
  }
  globalThis.fetch = async () => {
    calls++
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify({ items: [modelItem] }) }] } }],
    }), { status: 200 })
  }

  const classify = (id, rating) => classifyHandler(new Request('http://localhost/api/classify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      items: [{
        id,
        source: 'play',
        rating,
        text: 'Booking felt simple and easy for the customer.',
      }],
    }),
  }))

  const first = await classify('metadata-first-id', 5)
  assert.equal(first.status, 200)
  const firstItem = (await first.json()).items[0]
  assert.equal(firstItem.source, 'play')
  assert.equal(firstItem.rating, 5)

  const cached = await classify('metadata-second-id', 2)
  assert.equal(cached.status, 200)
  const cachedItem = (await cached.json()).items[0]
  assert.equal(cachedItem.id, 'metadata-second-id')
  assert.equal(cachedItem.source, 'play')
  assert.equal(cachedItem.rating, 2)
  assert.equal(calls, 1)
})

test('classify API returns 503 and Retry-After after transient retries are exhausted', async (t) => {
  const keys = ['GEMINI_API_KEY', 'LLM_PROVIDER', 'LLM_MODEL']
  const originalEnv = Object.fromEntries(keys.map((key) => [key, process.env[key]]))
  const originalFetch = globalThis.fetch
  t.after(() => {
    globalThis.fetch = originalFetch
    for (const key of keys) {
      if (originalEnv[key] === undefined) delete process.env[key]
      else process.env[key] = originalEnv[key]
    }
  })

  process.env.GEMINI_API_KEY = 'test-key'
  process.env.LLM_PROVIDER = 'gemini'
  process.env.LLM_MODEL = 'test-model'
  let calls = 0
  globalThis.fetch = async () => {
    calls++
    return new Response(JSON.stringify({ error: { status: 'UNAVAILABLE' } }), {
      status: 503,
      headers: { 'Retry-After': '0' },
    })
  }

  const response = await classifyHandler(new Request('http://localhost/api/classify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      items: [{ id: 'item-503-exhausted', source: 'play', rating: 5, text: 'This distinct sample is used for retry exhaustion.' }],
    }),
  }))

  assert.equal(response.status, 503)
  assert.equal(response.headers.get('Retry-After'), '0')
  assert.equal(calls, 3)
})
