import test from 'node:test'
import assert from 'node:assert/strict'
import { validateClassifiedItem } from '../src/lib/schema.js'

const base = {
  id: 'item-1',
  source: 'apple',
  rating: 2,
  is_repeat_relevant: true,
  theme: 'reactive_not_planned',
  service_category: 'plumbing',
  city: null,
  household_type: 'family_kids',
  discovery_channel: 'unknown',
  post_service_expectation: null,
  rebook_signal: 'did_not_rebook',
  alternative_used: 'local_mistri',
  reason_quote: 'I called the local mistri',
  confidence: 0.8,
}

test('keeps an exact source quote', () => {
  const result = validateClassifiedItem({ ...base }, 'I called the local mistri after the tap leaked.')
  assert.equal(result.reason_quote, 'I called the local mistri')
})

test('nulls a fabricated quote and lowers confidence', () => {
  const result = validateClassifiedItem({ ...base, reason_quote: 'invented quote', confidence: 0.8 }, 'I called the local mistri.')
  assert.equal(result.reason_quote, null)
  assert.equal(result.confidence, 0.6)
})

test('rejects an unknown theme', () => {
  assert.throws(() => validateClassifiedItem({ ...base, theme: 'invented_theme' }, 'I called the local mistri'), /theme/)
})
