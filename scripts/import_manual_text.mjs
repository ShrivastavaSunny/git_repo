import fs from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'

const rawDir = 'data/raw'
const outputFile = 'data/manual_import.json'

function normalise(text) {
  return text.normalize('NFKC')
    .replace(/\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/g, '[redacted-email]')
    .replace(/(?:\+91[-\s]?)?[6-9]\d{9}\b/g, '[redacted-phone]')
    .replace(/(?:house|flat|plot|room|door)\s*(?:no\.?|number)?\s*[A-Za-z0-9/-]+/gi, '[redacted-address]')
    .replace(/\b\d{6}\b/g, '[redacted-pincode]')
    .replace(/https?:\/\/\S+/gi, '[redacted-url]')
    .replace(/@[A-Za-z0-9_.-]+/g, '[redacted-username]')
    .replace(/\s+/g, ' ')
    .trim()
}

const entries = []
for (const name of await fs.readdir(rawDir)) {
  if (!name.endsWith('.txt')) continue
  const text = await fs.readFile(path.join(rawDir, name), 'utf8')
  const chunks = text.split(/\n{2,}/).map(normalise).filter(Boolean)
  for (const chunk of chunks) {
    entries.push({
      id: `manual-${crypto.createHash('sha256').update(chunk).digest('hex').slice(0, 16)}`,
      source: 'forum',
      text: chunk,
      rating: null,
      proxy_silent: /\b(who|any good|recommend|looking for)\b/i.test(chunk),
      source_file: name,
    })
  }
}

await fs.writeFile(outputFile, JSON.stringify(entries, null, 2))
console.log(`Imported ${entries.length} permitted manual text chunks`)
