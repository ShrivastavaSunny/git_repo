import fs from 'node:fs/promises'
import crypto from 'node:crypto'

function redact(text) {
  return String(text)
    .normalize('NFKC')
    .replace(/\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g, '[redacted-email]')
    .replace(/(?:\+91[-\s]?)?[6-9]\d{9}\b/g, '[redacted-phone]')
    .replace(/(?:house|flat|plot|room|door)\s*(?:no\.?|number)?\s*[A-Za-z0-9/-]+/gi, '[redacted-address]')
    .replace(/\b\d{6}\b/g, '[redacted-pincode]')
    .replace(/https?:\/\/\S+/gi, '[redacted-url]')
    .replace(/@[A-Za-z0-9_.-]+/g, '[redacted-username]')
    .replace(/\s+/g, ' ')
    .trim()
}

async function loadJson(path) {
  try {
    return JSON.parse(await fs.readFile(path, 'utf8'))
  } catch {
    return []
  }
}

const [apple, play, manual] = await Promise.all([
  loadJson('public/data/apple_reviews.json'),
  loadJson('public/data/play_reviews.json'),
  loadJson('data/manual_import.json'),
])

const rows = []
for (const item of apple) {
  rows.push({
    id: `apple-${crypto.createHash('sha256').update(`${item.title || ''}|${item.text || ''}`).digest('hex').slice(0, 16)}`,
    source: 'apple',
    rating: item.rating ?? null,
    text: redact(`${item.title || ''} ${item.text || ''}`),
  })
}
for (const item of play) {
  rows.push({
    id: `play-${crypto.createHash('sha256').update(`${item.title || ''}|${item.text || ''}`).digest('hex').slice(0, 16)}`,
    source: 'play',
    rating: item.rating ?? null,
    text: redact(`${item.title || ''} ${item.text || ''}`),
  })
}
for (const item of manual) {
  rows.push({
    id: item.id,
    source: item.source || 'forum',
    rating: item.rating ?? null,
    text: redact(item.text || ''),
  })
}

const seen = new Set()
const deduplicated = rows.filter((row) => {
  const key = row.text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()
  if (!key || seen.has(key)) return false
  seen.add(key)
  return true
})

await fs.writeFile('data/ingested.json', JSON.stringify(deduplicated, null, 2))
await fs.writeFile('public/data/ingested.json', JSON.stringify(deduplicated, null, 2))
const report = {
  status: 'INGESTION_COMPLETE',
  collected: rows.length,
  deduplicated: deduplicated.length,
  source_counts_before_dedupe: {
    apple: apple.length,
    play: play.length,
    manual: manual.length,
  },
  source_counts_after_dedupe: {
    apple: deduplicated.filter((row) => row.source === 'apple').length,
    play: deduplicated.filter((row) => row.source === 'play').length,
    forum: deduplicated.filter((row) => row.source === 'forum').length,
  },
}
await fs.writeFile('data/ingestion_report.json', JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
