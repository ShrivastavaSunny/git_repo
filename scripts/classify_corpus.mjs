import fs from 'node:fs/promises'
import path from 'node:path'
import { classificationPromptVersion } from '../src/lib/classificationPrompt.js'

const argument = (name, fallback) => {
  const index = process.argv.indexOf(`--${name}`)
  return index < 0 ? fallback : process.argv[index + 1]
}

const inputPath = argument('in', 'data/ingested.json')
const outputPath = argument('out', 'data/classified.json')
const reportPath = argument('report', 'data/classification_run_report.json')
const endpoint = argument('endpoint', process.env.CLASSIFY_ENDPOINT)
const modelName = argument('model', 'unspecified')
const pauseMs = Number(argument('pause-ms', '8000'))
const batchSize = Number(argument('batch-size', '10'))
const maxRequestAttempts = 5
const retryableStatuses = new Set([408, 429, 500, 502, 503, 504])

if (!endpoint) throw new Error('Provide --endpoint or CLASSIFY_ENDPOINT.')
if (!Number.isInteger(pauseMs) || pauseMs < 0 || pauseMs > 30_000) {
  throw new Error('--pause-ms must be an integer from 0 to 30000.')
}
if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 20) {
  throw new Error('--batch-size must be an integer from 1 to 20.')
}

const input = JSON.parse(await fs.readFile(inputPath, 'utf8'))
if (!Array.isArray(input) || input.some((item) =>
  !item || typeof item.id !== 'string' || typeof item.text !== 'string' ||
  typeof item.source !== 'string')) {
  throw new Error(`${inputPath} must contain records with id, source, and text fields.`)
}
if (new Set(input.map((item) => item.id)).size !== input.length) {
  throw new Error(`${inputPath} contains duplicate record IDs.`)
}

let existing = []
try {
  existing = JSON.parse(await fs.readFile(outputPath, 'utf8'))
} catch (error) {
  if (error.code !== 'ENOENT') throw error
}
if (!Array.isArray(existing)) throw new Error(`${outputPath} must contain a JSON array.`)

const inputById = new Map(input.map((item) => [item.id, item]))
const classifiedById = new Map()
for (const item of existing) {
  if (!inputById.has(item.id)) throw new Error(`${outputPath} contains an ID absent from ${inputPath}.`)
  if (classifiedById.has(item.id)) throw new Error(`${outputPath} contains duplicate ID ${item.id}.`)
  classifiedById.set(item.id, item)
}

const pending = input.filter((item) => !classifiedById.has(item.id))
const batchCount = Math.ceil(pending.length / batchSize)
const resumedFromCount = classifiedById.size
const startedAt = new Date().toISOString()
let requestsThisRun = 0

async function saveCheckpoint() {
  const ordered = input.flatMap((item) => {
    const classified = classifiedById.get(item.id)
    return classified ? [classified] : []
  })
  const temporaryPath = `${outputPath}.tmp`
  await fs.mkdir(path.dirname(outputPath), { recursive: true })
  await fs.writeFile(temporaryPath, `${JSON.stringify(ordered, null, 2)}\n`)
  await fs.rename(temporaryPath, outputPath)
}

async function postBatch(batch, batchNumber, batchCount) {
  for (let attempt = 1; attempt <= maxRequestAttempts; attempt++) {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: batch }),
      signal: AbortSignal.timeout(65_000),
    })
    requestsThisRun++
    if (response.ok) return response

    const retryAfter = response.headers.get('Retry-After')
    if (!retryableStatuses.has(response.status) || attempt === maxRequestAttempts) {
      throw new Error(
        `Batch ${batchNumber}/${batchCount} failed with HTTP ${response.status}` +
        `${retryAfter ? ` (Retry-After: ${retryAfter}s)` : ''}. ` +
        `${classifiedById.size} records were checkpointed; rerun to resume.`,
      )
    }

    const retryAfterMs = retryAfter !== null && Number.isFinite(Number(retryAfter))
      ? Math.min(30_000, Math.max(0, Number(retryAfter) * 1000))
      : Math.min(15_000, 2_000 * (2 ** (attempt - 1)))
    const waitMs = response.status === 503
      ? Math.min(30_000, Math.max(5_000, retryAfterMs) * (2 ** (attempt - 1)))
      : retryAfterMs
    console.warn(`Batch ${batchNumber}/${batchCount} got HTTP ${response.status}; retry ${attempt + 1}/${maxRequestAttempts} in ${waitMs}ms.`)
    await new Promise((resolve) => setTimeout(resolve, waitMs))
  }
}

for (let offset = 0; offset < pending.length; offset += batchSize) {
  const batch = pending.slice(offset, offset + batchSize)
  const batchNumber = Math.floor(offset / batchSize) + 1
  const response = await postBatch(batch, batchNumber, batchCount)

  let payload
  try {
    payload = await response.json()
  } catch {
    throw new Error(`Batch ${batchNumber}/${batchCount} returned invalid JSON; rerun to resume.`)
  }

  if (!Array.isArray(payload.items) || payload.items.length !== batch.length) {
    throw new Error(`Batch ${batchNumber}/${batchCount} returned an incomplete item list; rerun to resume.`)
  }

  const batchById = new Map(batch.map((item) => [item.id, item]))
  const returnedIds = new Set()
  for (const result of payload.items) {
    const source = batchById.get(result?.id)
    if (!source || returnedIds.has(result.id)) {
      throw new Error(`Batch ${batchNumber}/${batchCount} returned an unknown or duplicate ID; rerun to resume.`)
    }
    returnedIds.add(result.id)
    classifiedById.set(result.id, {
      ...source,
      ...result,
      id: source.id,
      source: source.source,
      rating: source.rating ?? null,
      text: source.text,
      classification_prompt_version: classificationPromptVersion,
      classification_model: modelName,
    })
  }

  await saveCheckpoint()
  console.log(`Completed batch ${batchNumber}/${batchCount}; ${classifiedById.size}/${input.length} records checkpointed.`)

  if (offset + batchSize < pending.length && pauseMs > 0) {
    await new Promise((resolve) => setTimeout(resolve, pauseMs))
  }
}

if (classifiedById.size !== input.length) {
  throw new Error(`Only ${classifiedById.size}/${input.length} records have classifications.`)
}

const sourceCounts = Object.fromEntries([...new Set(input.map((item) => item.source))]
  .sort()
  .map((source) => [source, input.filter((item) => item.source === source).length]))
const report = {
  status: 'CLASSIFICATION_COMPLETE',
  input_count: input.length,
  classified_count: classifiedById.size,
  resumed_from_count: resumedFromCount,
  records_completed_this_run: classifiedById.size - resumedFromCount,
  source_counts: sourceCounts,
  batch_size: batchSize,
  requests_this_run: requestsThisRun,
  prompt_version: classificationPromptVersion,
  model: modelName,
  endpoint_host: new URL(endpoint).host,
  run_started_at: startedAt,
  run_completed_at: new Date().toISOString(),
}
await fs.mkdir(path.dirname(reportPath), { recursive: true })
await fs.writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`)
console.log(JSON.stringify(report, null, 2))
