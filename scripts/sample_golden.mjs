import fs from 'node:fs'
import path from 'node:path'
import { arg, ratingBand, mulberry32, shuffle, toCsv } from '../evals/lib.mjs'

const input = arg('in', 'data/classified.json')
const n = Number(arg('n', 20))
const seed = Number(arg('seed', 42))
const outdir = arg('outdir', 'data')

let items
try {
  items = JSON.parse(fs.readFileSync(input, 'utf8'))
} catch (error) {
  console.error(`Cannot read classified items: ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}
if (!Array.isArray(items)) {
  console.error('Classified input must be a JSON array')
  process.exit(1)
}

const seen = new Set()
const pool = items.filter((item) => {
  const text = String(item.text || '').trim()
  const key = text.toLowerCase().replace(/\s+/g, ' ')
  if (text.length < 20 || seen.has(key)) return false
  seen.add(key)
  return true
})
if (pool.length < n) {
  console.error(`Only ${pool.length} usable items, need ${n}.`)
  process.exit(1)
}

const random = mulberry32(seed)
const groups = new Map()
for (const item of pool) {
  const key = `${item.source || 'unknown'}|${ratingBand(item.rating)}`
  if (!groups.has(key)) groups.set(key, [])
  groups.get(key).push(item)
}
const keys = shuffle([...groups.keys()].sort(), random)
for (const key of keys) groups.set(key, shuffle(groups.get(key), random))

const picked = []
while (picked.length < n) {
  let progressed = false
  for (const key of keys) {
    const group = groups.get(key)
    if (group.length && picked.length < n) {
      picked.push(group.shift())
      progressed = true
    }
  }
  if (!progressed) break
}
const finalRows = shuffle(picked, random)

fs.mkdirSync(outdir, { recursive: true })
const blind = finalRows.map((item) => ({
  id: item.id,
  source: item.source || '',
  rating: item.rating ?? '',
  text: item.text,
  human_theme: '',
  human_rebook_signal: '',
  human_failure_tag: '',
  notes: '',
}))
fs.writeFileSync(
  path.join(outdir, 'golden_blind.csv'),
  toCsv(blind, [
    'id',
    'source',
    'rating',
    'text',
    'human_theme',
    'human_rebook_signal',
    'human_failure_tag',
    'notes',
  ]),
)

const key = Object.fromEntries(finalRows.map((item) => [item.id, {
  engine_theme: item.theme ?? '',
  engine_rebook_signal: item.rebook_signal ?? '',
  baseline_theme: item.baseline_theme ?? '',
  confidence: item.confidence ?? null,
}]))
fs.writeFileSync(path.join(outdir, 'golden_engine_key.json'), JSON.stringify(key, null, 2))

const strata = {}
for (const item of finalRows) {
  const keyName = `${item.source || 'unknown'}|${ratingBand(item.rating)}`
  strata[keyName] = (strata[keyName] || 0) + 1
}
console.log(`Sampled ${finalRows.length} items (seed ${seed}) across strata:`, strata)
console.log(`Label ${path.join(outdir, 'golden_blind.csv')} by hand. Do not open golden_engine_key.json until labelling is complete.`)
