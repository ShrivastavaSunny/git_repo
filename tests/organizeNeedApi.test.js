import test from 'node:test'
import assert from 'node:assert/strict'
import organizeNeedHandler from '../api/organize-need.js'

function request(body, method = 'POST') {
  return new Request('http://localhost/api/organize-need', {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: method === 'POST' ? JSON.stringify(body) : undefined,
  })
}

test('organizer rejects empty, oversized and identifying notes before calling Gemini', async () => {
  const originalFetch = globalThis.fetch
  let calls = 0
  globalThis.fetch = async () => {
    calls++
    throw new Error('Provider must not be called for invalid input')
  }
  try {
    const empty = await organizeNeedHandler(request({ text: '   ' }))
    const invalidShape = await organizeNeedHandler(request(null))
    const oversized = await organizeNeedHandler(request({ text: 'x'.repeat(501) }))
    const identifying = await organizeNeedHandler(request({ text: 'Call me at 9876543210 about the leaking tap.' }))
    assert.equal(empty.status, 400)
    assert.equal(invalidShape.status, 400)
    assert.equal(oversized.status, 413)
    assert.equal(identifying.status, 400)
    assert.equal(calls, 0)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('organizer returns an allowed action and category from structured model output', async (t) => {
  const keys = ['GEMINI_API_KEY', 'LLM_MODEL']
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
  process.env.LLM_MODEL = 'test-model'
  let requestBody
  globalThis.fetch = async (_url, options) => {
    requestBody = JSON.parse(options.body)
    return new Response(JSON.stringify({
      candidates: [{
        content: {
          parts: [{ text: JSON.stringify({
            decision: 'plan_existing_need',
            category: 'plumbing',
            clarification: 'none',
          }) }],
        },
      }],
    }), { status: 200 })
  }

  const response = await organizeNeedHandler(request({ text: 'The kitchen tap is leaking.' }))
  assert.equal(response.status, 200)
  assert.deepEqual(await response.json(), {
    decision: 'plan_existing_need',
    category: 'plumbing',
    clarification: 'none',
  })
  assert.match(requestBody.systemInstruction.parts[0].text, /Never suggest a new service/)
})

test('organizer rejects model output that violates the action and clarification contract', async (t) => {
  const keys = ['GEMINI_API_KEY', 'LLM_MODEL']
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
  process.env.LLM_MODEL = 'test-model'
  globalThis.fetch = async () => new Response(JSON.stringify({
    candidates: [{
      content: { parts: [{ text: JSON.stringify({
        decision: 'no_action',
        category: 'ac',
        clarification: 'specific_need',
      }) }] },
    }],
  }), { status: 200 })

  const response = await organizeNeedHandler(request({ text: 'Maybe something around the home.' }))
  assert.equal(response.status, 502)
  assert.equal((await response.json()).error, 'Gemini organizer returned a result outside the allowed schema')
})

test('organizer allows the safety-notice action without adding safety instructions', async (t) => {
  const keys = ['GEMINI_API_KEY', 'LLM_MODEL']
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
  process.env.LLM_MODEL = 'test-model'
  globalThis.fetch = async () => new Response(JSON.stringify({
    candidates: [{
      content: { parts: [{ text: JSON.stringify({
        decision: 'safety_notice',
        category: 'appliance',
        clarification: 'none',
      }) }] },
    }],
  }), { status: 200 })

  const response = await organizeNeedHandler(request({ text: 'The heater room smells smoky.' }))
  assert.equal(response.status, 200)
  assert.equal((await response.json()).decision, 'safety_notice')
})

test('organizer applies a per-client request limit before provider calls', async (t) => {
  const keys = ['GEMINI_API_KEY', 'LLM_MODEL']
  const originalEnv = Object.fromEntries(keys.map((key) => [key, process.env[key]]))
  t.after(() => {
    for (const key of keys) {
      if (originalEnv[key] === undefined) delete process.env[key]
      else process.env[key] = originalEnv[key]
    }
  })
  delete process.env.GEMINI_API_KEY
  const headers = { 'Content-Type': 'application/json', 'X-Forwarded-For': '198.51.100.42' }
  const responses = []
  for (let i = 0; i < 13; i++) {
    responses.push(await organizeNeedHandler(new Request('http://localhost/api/organize-need', {
      method: 'POST',
      headers,
      body: JSON.stringify({ text: `Organize my existing need ${i}.` }),
    })))
  }
  assert.equal(responses.slice(0, 12).every((response) => response.status === 503), true)
  assert.equal(responses[12].status, 429)
  assert.ok(Number(responses[12].headers.get('Retry-After')) >= 1)
})

test('Vercel adapter forwards client IP headers to the rate limiter', async (t) => {
  const originalKey = process.env.GEMINI_API_KEY
  t.after(() => {
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY
    else process.env.GEMINI_API_KEY = originalKey
  })
  delete process.env.GEMINI_API_KEY
  const statuses = []
  for (let i = 0; i < 13; i++) {
    const result = await new Promise((resolve) => {
      const response = {
        status(status) { this.statusCode = status },
        setHeader() {},
        send() { resolve(this.statusCode) },
      }
      organizeNeedHandler({
        method: 'POST',
        headers: {
          host: 'example.test',
          'content-type': 'application/json',
          'x-forwarded-for': '198.51.100.43',
        },
        body: JSON.stringify({ text: `Organize my current task ${i}.` }),
      }, response)
    })
    statuses.push(result)
  }
  assert.equal(statuses.slice(0, 12).every((status) => status === 503), true)
  assert.equal(statuses[12], 429)
})
