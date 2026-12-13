import test from 'node:test'
import assert from 'node:assert/strict'
import { classifyWithBaselineRegex, countRowsWithTheme } from '../src/lib/baselineRegex.js'

test('baseline regex identifies a service and memory theme', () => {
  const result = classifyWithBaselineRegex('I forgot to call about the AC service')
  assert.ok(result.some((hit) => hit.key === 'memory_gap'))
  assert.ok(result.some((hit) => hit.key === 'service_clarity'))
})

test('baseline regex returns an explicit other class', () => {
  const result = classifyWithBaselineRegex('The experience was acceptable')
  assert.equal(result[0].key, 'other')
})

test('theme prevalence counts matching reviews, not weighted theme points', () => {
  const rows = [
    { text: 'AC service appointment was delayed' },
    { text: 'Cleaning service was clear' },
    { text: 'The experience was acceptable' },
  ]
  assert.equal(countRowsWithTheme(rows, 'Need clarity'), 2)
  assert.equal(countRowsWithTheme(rows, 'Other / mixed'), 1)
})
