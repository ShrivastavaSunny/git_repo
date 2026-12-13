import test from 'node:test'
import assert from 'node:assert/strict'
import { deduplicateEvidence } from '../scripts/deduplicate_json.mjs'

test('deduplicates normalised text', () => {
  const result = deduplicateEvidence([
    { text: '  Call   A plumber  ', username: 'hidden' },
    { text: 'call a plumber', username: 'hidden2' },
  ])
  assert.equal(result.length, 1)
  assert.equal(result[0].username, undefined)
  assert.ok(result[0].normalised_hash)
})

test('strips email and phone personal data', () => {
  const result = deduplicateEvidence([
    { text: 'Email me at person@example.com or call 9876543210' },
  ])
  assert.equal(result[0].text.includes('person@example.com'), false)
  assert.equal(result[0].text.includes('9876543210'), false)
})

test('strips usernames, addresses, pins and URLs', () => {
  const result = deduplicateEvidence([{
    text: 'Contact @raj at https://example.com, Flat 42, 560001',
  }])
  assert.equal(result[0].text.includes('@raj'), false)
  assert.equal(result[0].text.includes('https://'), false)
  assert.equal(result[0].text.includes('560001'), false)
  assert.equal(result[0].text.includes('Flat 42'), false)
})
