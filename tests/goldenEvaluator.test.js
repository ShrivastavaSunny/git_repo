import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'

test('golden-set evaluator waits for human labels', async () => {
  const result = spawnSync(process.execPath, ['evals/run_golden.mjs'], { encoding: 'utf8' })
  assert.notEqual(result.status, 0)
  assert.match(result.stderr, /human_theme missing/)
  assert.match(result.stderr, /human_rebook_signal missing/)
})
