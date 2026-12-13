import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'

test('research synthesis remains waiting until human CSV rows are supplied', async () => {
  await import('node:child_process').then(({ execFileSync }) => {
    execFileSync(process.execPath, ['scripts/synthesize_research.mjs'], { encoding: 'utf8' })
  })
  const report = JSON.parse(await fs.readFile('research/synthesis.json', 'utf8'))
  assert.equal(report.status, 'WAITING_FOR_HUMAN_RESEARCH')
  assert.equal(report.respondent_count, 0)
  assert.equal(report.coded_rows, 0)
  assert.equal(report.survey_response_count, 0)
  assert.ok(report.synthetic_test_fixture_count >= 0)
})
