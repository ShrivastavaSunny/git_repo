import crypto from 'node:crypto'
import { classificationResponseSchema, sources, validateClassifiedItem } from '../src/lib/schema.js'
import { classificationSystemPrompt, buildClassificationPrompt } from '../src/lib/classificationPrompt.js'

const memoryCache = new Map()
const retryableProviderStatuses = new Set([408, 429, 500, 502, 503, 504])

class ProviderRequestError extends Error {
  constructor(message, status, retryAfterMs = null) {
    super(message)
    this.name = 'ProviderRequestError'
    this.status = status
    this.retryAfterMs = retryAfterMs
  }
}

function parseRetryAfter(value) {
  if (!value) return null
  const seconds = Number(value)
  if (Number.isFinite(seconds) && seconds >= 0) return Math.ceil(seconds * 1000)
  const timestamp = Date.parse(value)
  return Number.isNaN(timestamp) ? null : Math.max(0, timestamp - Date.now())
}

function isRetryableProviderError(error) {
  return error instanceof ProviderRequestError && retryableProviderStatuses.has(error.status)
}

function providerErrorResponse(error) {
  const retryable = isRetryableProviderError(error)
  const status = error instanceof ProviderRequestError ? error.status : 502
  const retryAfterMs = error instanceof ProviderRequestError ? error.retryAfterMs : null
  const retryAfterSeconds = retryAfterMs === null ? 1 : Math.ceil(retryAfterMs / 1000)
  return json(
    { error: error instanceof Error ? error.message : 'Classification failed', retryable },
    status,
    retryable ? { 'Retry-After': String(retryAfterSeconds) } : {},
  )
}

function attachRequestMetadata(classification, input) {
  return {
    ...classification,
    id: input.id,
    source: input.source ?? classification.source,
    rating: input.rating ?? null,
  }
}

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  }
}

function json(response, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(response), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders(), ...extraHeaders },
  })
}

async function callOpenAI(prompt, schema, apiKey, model) {
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model,
      response_format: { type: 'json_schema', json_schema: { name: 'classifications', strict: true, schema } },
      messages: [
        { role: 'system', content: classificationSystemPrompt },
        { role: 'user', content: prompt },
      ],
    }),
  })
  if (!response.ok) throw new Error(`OpenAI classification failed (${response.status})`)
  const payload = await response.json()
  return JSON.parse(payload.choices[0].message.content)
}

async function callAnthropic(prompt, schema, apiKey, model) {
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model,
      max_tokens: 6000,
      messages: [{ role: 'user', content: `${prompt}\n\nReturn only JSON matching this schema:\n${JSON.stringify(schema)}` }],
    }),
  })
  if (!response.ok) throw new Error(`Anthropic classification failed (${response.status})`)
  const payload = await response.json()
  const text = payload.content?.find((part) => part.type === 'text')?.text || ''
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end < start) throw new Error('Anthropic did not return JSON')
  return JSON.parse(text.slice(start, end + 1))
}

async function callGemini(prompt, schema, apiKey, model) {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: {
        'x-goog-api-key': apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: classificationSystemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: `${prompt}\n\nReturn only JSON matching this schema:\n${JSON.stringify(schema)}` }] }],
        generationConfig: {
          responseMimeType: 'application/json',
        },
      }),
    },
  )
  if (!response.ok) {
    const detail = await response.text()
    const safeDetail = detail.replace(/AIza[A-Za-z0-9_-]+/g, '[redacted]')
    throw new ProviderRequestError(
      `Gemini classification failed (${response.status}): ${safeDetail.slice(0, 500)}`,
      response.status,
      parseRetryAfter(response.headers.get('retry-after')),
    )
  }
  const payload = await response.json()
  const text = payload.candidates?.[0]?.content?.parts?.map((part) => part.text || '').join('') || ''
  const start = text.indexOf('{')
  const end = text.lastIndexOf('}')
  if (start < 0 || end < start) throw new Error('Gemini did not return JSON')
  return JSON.parse(text.slice(start, end + 1))
}

async function handleWebRequest(request) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders() })
  if (request.method === 'GET' && new URL(request.url).pathname === '/api/classify') {
    const apiKey = process.env.GEMINI_API_KEY
    if (!apiKey) return json({ error: 'Gemini API key is not configured' }, 503)
    try {
      const response = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
        headers: { 'x-goog-api-key': apiKey },
      })
      if (!response.ok) return json({ error: `Gemini model listing failed (${response.status})` }, 502)
      const payload = await response.json()
      const models = (payload.models || [])
        .filter((model) => (model.supportedGenerationMethods || []).includes('generateContent'))
        .map((model) => model.name.replace(/^models\//, ''))
      return json({ models })
    } catch (error) {
      return json({ error: error instanceof Error ? error.message : 'Gemini model listing failed' }, 502)
    }
  }
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405)

  let body
  try {
    body = await request.json()
  } catch {
    return json({ error: 'Invalid JSON body' }, 400)
  }

  if (!Array.isArray(body.items) || body.items.length === 0) {
    return json({ error: 'items must be a non-empty array' }, 400)
  }
  if (body.items.length > 20) return json({ error: 'A maximum of 20 items can be classified per request' }, 400)

  for (const item of body.items) {
    if (!item || typeof item.id !== 'string' || typeof item.text !== 'string') {
      return json({ error: 'Each item requires id and text strings' }, 400)
    }
    if (item.source !== undefined && !sources.includes(item.source)) {
      return json({ error: 'Classification source is invalid' }, 400)
    }
    if (item.rating !== null && item.rating !== undefined &&
        (!Number.isInteger(item.rating) || item.rating < 1 || item.rating > 5)) {
      return json({ error: 'Classification rating is invalid' }, 400)
    }
  }

  let provider = process.env.LLM_PROVIDER
  if (!provider && process.env.GEMINI_API_KEY) provider = 'gemini'
  const model = process.env.LLM_MODEL || (provider === 'gemini' ? 'gemini-2.0-flash' : '')
  if (!provider || !model) return json({ error: 'AI provider is not configured' }, 503)
  const apiKey = provider === 'openai'
    ? process.env.OPENAI_API_KEY
    : provider === 'anthropic'
      ? process.env.ANTHROPIC_API_KEY
      : provider === 'gemini'
        ? process.env.GEMINI_API_KEY
        : null
  if (!apiKey) return json({ error: 'AI API key is not configured' }, 503)

  const uncached = []
  const cachedItems = []
  for (const item of body.items) {
    const hash = crypto.createHash('sha256').update(`${item.source || ''}|${item.text.normalize('NFKC').trim().toLowerCase()}`).digest('hex')
    if (memoryCache.has(hash)) {
      cachedItems.push(attachRequestMetadata(memoryCache.get(hash), item))
    } else {
      uncached.push({ ...item, _cacheHash: hash })
    }
  }

  if (uncached.length === 0) return json({ items: cachedItems })

  const prompt = buildClassificationPrompt(uncached.map(({ _cacheHash, ...item }) => item))
  const schema = classificationResponseSchema()
  let result
  const maxProviderAttempts = 3
  for (let attempt = 0; attempt < maxProviderAttempts; attempt++) {
    try {
      result = provider === 'openai'
        ? await callOpenAI(prompt, schema, apiKey, model)
        : provider === 'gemini'
          ? await callGemini(prompt, schema, apiKey, model)
          : await callAnthropic(prompt, schema, apiKey, model)
      break
    } catch (error) {
      if (!isRetryableProviderError(error) || attempt === maxProviderAttempts - 1) {
        return providerErrorResponse(error)
      }
      const delayMs = error.retryAfterMs ?? Math.min(250 * (2 ** attempt), 1000)
      if (delayMs > 5000) return providerErrorResponse(error)
      await new Promise((resolve) => setTimeout(resolve, delayMs))
    }
  }

  if (!Array.isArray(result?.items)) return json({ error: 'Provider returned invalid structured output' }, 502)
  const inputById = new Map(uncached.map((item) => [item.id, item]))
  const expectedIds = new Set(uncached.map((item) => item.id))
  const returnedIds = new Set()
  const validated = []
  try {
    for (const item of result.items) {
      const requestItem = inputById.get(item.id)
      if (!requestItem) throw new Error(`Provider returned unknown id: ${item.id}`)
      if (returnedIds.has(item.id)) throw new Error(`Provider returned duplicate id: ${item.id}`)
      returnedIds.add(item.id)
      const clean = attachRequestMetadata(
        validateClassifiedItem(item, requestItem.text),
        requestItem,
      )
      validated.push(clean)
      memoryCache.set(requestItem._cacheHash, clean)
    }
    if (returnedIds.size !== expectedIds.size) throw new Error('Provider did not return all requested items')
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Invalid provider response' }, 502)
  }

  return json({ items: [...cachedItems, ...validated] })
}

export default async function handler(request, response) {
  if (!response) return handleWebRequest(request)

  try {
    if (request.method === 'OPTIONS') {
      response.status(204).setHeader('Access-Control-Allow-Origin', '*')
      response.setHeader('Access-Control-Allow-Headers', 'Content-Type')
      response.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
      return response.end()
    }
    if (request.method === 'GET') {
      const webRequest = new Request(`https://${request.headers.host || 'localhost'}/api/classify`, {
        method: 'GET',
      })
      const webResponse = await handleWebRequest(webRequest)
      const payload = await webResponse.text()
      response.status(webResponse.status)
      response.setHeader('Content-Type', 'application/json')
      response.setHeader('Access-Control-Allow-Origin', '*')
      if (webResponse.headers.has('Retry-After')) {
        response.setHeader('Retry-After', webResponse.headers.get('Retry-After'))
      }
      response.send(payload)
      return
    }
    if (request.method !== 'POST') {
      response.status(405).json({ error: 'Method not allowed' })
      return
    }
    const body = request.body || {}
    if (!Array.isArray(body.items) || body.items.length === 0) {
      response.status(400).json({ error: 'items must be a non-empty array' })
      return
    }
    if (body.items.length > 20) {
      response.status(400).json({ error: 'A maximum of 20 items can be classified per request' })
      return
    }

    const webRequest = new Request(`https://${request.headers.host || 'localhost'}/api/classify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const webResponse = await handleWebRequest(webRequest)
    const payload = await webResponse.text()
    response.status(webResponse.status)
    response.setHeader('Content-Type', 'application/json')
    response.setHeader('Access-Control-Allow-Origin', '*')
    if (webResponse.headers.has('Retry-After')) {
      response.setHeader('Retry-After', webResponse.headers.get('Retry-After'))
    }
    response.send(payload)
  } catch (error) {
    response.status(500).json({
      error: error instanceof Error ? error.message : 'Classification failed',
    })
  }
}
