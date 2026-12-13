import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { execFileSync } from 'node:child_process'

test('tool evaluation set is 30 synthetic scenarios with explicit decision labels', async () => {
  execFileSync(process.execPath, ['evals/run_tool_eval.mjs'], { encoding: 'utf8' })
  const report = JSON.parse(await fs.readFile('data/tool_eval_report.json', 'utf8'))
  assert.equal(report.item_count, 30)
  assert.equal(report.data_origin, 'SYNTHETIC_SCENARIO_NOT_USER_EVIDENCE')
  assert.ok(report.decision_counts.no_action >= 6)
  assert.ok(report.ambiguous_scenarios >= 4)
  assert.ok(report.hinglish_scenarios >= 3)
  assert.ok(report.adversarial_scenarios >= 3)
  assert.equal(report.tool_selection_accuracy, null)
})
