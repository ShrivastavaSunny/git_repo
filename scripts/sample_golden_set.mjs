import fs from 'node:fs/promises'
import crypto from 'node:crypto'

const [apple, play] = await Promise.all([
  fs.readFile('public/data/apple_reviews.json', 'utf8').then(JSON.parse).catch(() => []),
  fs.readFile('public/data/play_reviews.json', 'utf8').then(JSON.parse).catch(() => []),
])

const sourceRows = [
  ...apple.map((row) => ({ source: 'apple', rating: row.rating, text: `${row.title || ''} ${row.text || ''}`.trim() })),
  ...play.map((row) => ({ source: 'play', rating: row.rating, text: `${row.title || ''} ${row.text || ''}`.trim() })),
]

function band(rating) {
  if (rating >= 1 && rating <= 2) return '1-2'
  if (rating === 3) return '3'
  if (rating >= 4 && rating <= 5) return '4-5'
  return 'unknown'
}

const groups = new Map()
for (const row of sourceRows) {
  const key = `${row.source}|${band(row.rating)}`
  if (!groups.has(key)) groups.set(key, [])
  groups.get(key).push(row)
}

const selected = []
const groupKeys = [...groups.keys()].sort()
let cursor = 0
while (selected.length < 20) {
  let added = false
  for (const key of groupKeys) {
    const bucket = groups.get(key)
    if (!bucket.length) continue
    const hash = crypto.createHash('sha256')
      .update(`${key}|${cursor}|${bucket[cursor % bucket.length].text}`)
      .digest('hex')
    const index = parseInt(hash.slice(0, 8), 16) % bucket.length
    const row = bucket.splice(index, 1)[0]
    selected.push(row)
    added = true
    if (selected.length === 20) break
  }
  cursor++
  if (!added) break
}

const escapeCsv = (value) => {
  const text = String(value ?? '')
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

const header = 'id,source,text,my_label_theme,my_label_rebook_signal,engine_theme,engine_rebook_signal,match_theme,match_signal,notes'
const lines = [header]
for (const [index, row] of selected.entries()) {
  lines.push([
    `gold-${String(index + 1).padStart(2, '0')}`,
    row.source,
    row.text,
    'TODO_HUMAN',
    'TODO_HUMAN',
    'TODO_HUMAN',
    'TODO_HUMAN',
    '',
    '',
    'Engine hidden from blind labelling sheet',
  ].map(escapeCsv).join(','))
}

await fs.writeFile('data/golden_set.csv', `${lines.join('\n')}\n`)
console.log(`Created 20-item golden-set sampling frame; ${selected.length} rows are TODO_HUMAN for labels`)
