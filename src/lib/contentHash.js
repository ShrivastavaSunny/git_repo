import crypto from 'node:crypto'

export function contentHash(text) {
  return crypto.createHash('sha256').update(String(text).normalize('NFKC').trim().toLowerCase()).digest('hex')
}
