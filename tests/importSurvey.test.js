import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('../scripts/import_survey_responses.mjs', import.meta.url))

test('survey import reports uncertain 90-day status and omits open-text answers', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'survey-import-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const headers = [
    'Timestamp', 'Recent booking', 'Service category', 'Total bookings', 'Repeat status',
    'Household', 'Discovery', 'Mindset', 'Rating', 'Expectations', 'Additional need',
    'Barrier', 'Trigger', 'Follow-up',
  ]
  const response = [
    '2026-01-01', 'Yes', 'AC Service & Repair', '1 booking',
    'No — it has been over 90 days (or I have not booked again yet)',
    'Metro; nuclear family / couple', 'Word of mouth', 'Planned', '4',
    'Guidance/reminders; same professional', 'PRIVATE RESPONSE',
    "Didn't have an urgent need", 'PRIVATE TRIGGER', 'Yes',
  ]
  const quote = (value) => `"${value.replaceAll('"', '""')}"`
  const input = path.join(directory, 'responses.csv')
  await fs.writeFile(input, [headers, response].map((row) => row.map(quote).join(',')).join('\n'))

  execFileSync(process.execPath, [script, '--in', input], { cwd: directory, encoding: 'utf8' })
  const summary = JSON.parse(await fs.readFile(path.join(directory, 'research/survey_analysis_real.json'), 'utf8'))
  const anonymized = await fs.readFile(path.join(directory, 'research/survey_responses_real_anonymized.csv'), 'utf8')
  assert.equal(summary.response_count, 1)
  assert.ok(summary.limitations.some((limitation) => limitation.includes('n=1')))
  assert.ok(summary.limitations.every((limitation) => !limitation.includes('n=6')))
  assert.equal(summary.among_recent_booking_respondents.repeat_status.reported_no_repeat_followup_window_unclear, 1)
  assert.equal(summary.all_respondents.selected_same_professional_rebooking_uncertainty, 1)
  assert.doesNotMatch(anonymized, /Timestamp|PRIVATE RESPONSE|PRIVATE TRIGGER/)
})
