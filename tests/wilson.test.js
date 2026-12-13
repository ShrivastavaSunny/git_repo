import test from 'node:test'
import assert from 'node:assert/strict'
import { wilsonInterval } from '../src/lib/wilson.js'

test('Wilson interval for 5 successes in 10', () => {
  const interval = wilsonInterval(5, 10)
  assert.ok(interval.low > 0.18)
  assert.ok(interval.high < 0.82)
})

test('Wilson interval handles zero total', () => {
  assert.deepEqual(wilsonInterval(0, 0), { low: 0, high: 0 })
})
