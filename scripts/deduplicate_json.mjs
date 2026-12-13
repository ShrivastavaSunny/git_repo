import crypto from 'node:crypto'
import fs from 'node:fs/promises'

function normalise(text) {
  return String(text)
    .normalize('NFKC')
    .replace(/\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g, '[redacted-email]')
    .replace(/(?:\+91[-\s]?)?[6-9]\d{9}\b/g, '[redacted-phone]')
    .replace(/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g, '[redacted-email]')
    .replace(/(?:house|flat|plot|room|door)\s*(?:no\.?|number)?\s*[A-Za-z0-9/-]+/gi, '[redacted-address]')
    .replace(/\b\d{6}\b/g, '[redacted-pincode]')
    .replace(/https?:\/\/\S+/gi, '[redacted-url]')
    .replace(/@[A-Za-z0-9_.-]+/g, '[redacted-username]')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

export function deduplicateEvidence(rows) {
  const seen = new Set()
  const clean = []
  for (const row of rows) {
    const text = normalise(row.text || row.body || '')
    if (!text) continue
    const hash = crypto.createHash('sha256').update(text).digest('hex')
    if (seen.has(hash)) continue
    seen.add(hash)
    clean.push({
      ...row,
      text,
      normalised_hash: hash,
      username: undefined,
      address: undefined,
      phone: undefined,
    })
  }
  return clean
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const input = process.argv[2]
  const output = process.argv[3]
  if (!input || !output) {
    console.error('Usage: node scripts/deduplicate_json.mjs <input.json> <output.json>')
    process.exit(1)
  }
  const rows = JSON.parse(await fs.readFile(input, 'utf8'))
  await fs.writeFile(output, JSON.stringify(deduplicateEvidence(rows), null, 2))
  console.log(`Deduplicated ${rows.length} rows into ${JSON.parse(await fs.readFile(output, 'utf8')).length}`)
}
