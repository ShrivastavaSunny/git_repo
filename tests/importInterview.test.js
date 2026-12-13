import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('../scripts/import_interview_responses.mjs', import.meta.url))

test('interview import removes participant header identifiers and preserves screening counts', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'interview-import-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const headers = [
    'Research Section', 'Q#', 'Interview Question',
    'Participant 1 - Alex, Bengaluru', 'Participant 2 - Blair, Delhi',
    'Participant 3', 'Participant 4', 'Participant 5',
  ]
  const values = Array.from({ length: 5 }, (_, i) => [
    'Yes, used Urban Company recently',
    'Yes, completed a core category',
    'Yes, completed without cancellation/refund',
    i < 3 ? 'Yes, booked again' : 'No, not booked again',
    ['three to four bookings', 'five bookings', 'one booking', 'four bookings', 'one booking'][i],
  ])
  const rows = [
    ['Part 1. Eligibility screening', 'Q1', 'Recent use'],
    ['Part 1. Eligibility screening', 'Q2', 'Core category'],
    ['Part 1. Eligibility screening', 'Q3', 'Completed'],
    ['Part 1. Eligibility screening', 'Q4', 'Repeat'],
    ['Part 1. Eligibility screening', 'Q5', 'Bookings in six months'],
    ['Part 4. Repeat booking behavior (Repeat Branch)', 'Q2', 'Repeat timing'],
    ['Part 4. Repeat booking behavior (Non-Returning Branch)', 'Q1', 'Nonreturn status'],
    ['Part 6. Product opportunity validation', 'Q2', 'Prompted feature question'],
  ].map((row, rowIndex) => [
    ...row,
    ...values.map((answers, participantIndex) => {
      if (rowIndex === 0) return answers[0]
      if (rowIndex === 1) return answers[1]
      if (rowIndex === 2) return answers[2]
      if (rowIndex === 3) return answers[3]
      if (rowIndex === 4) return answers[4]
      if (rowIndex === 5) return participantIndex < 3 ? 'About three weeks' : 'N/A'
      if (rowIndex === 6) return participantIndex < 3 ? 'N/A' : 'Used a local provider'
      return 'Yes, this would be helpful'
    }),
  ])
  while (rows.length < 47) rows.push([`Other section ${rows.length}`, 'Q1', 'Unused prompt', ...values.map(() => 'N/A')])
  const quote = (value) => `"${value.replaceAll('"', '""')}"`
  const input = path.join(directory, 'responses.csv')
  await fs.writeFile(input, [headers, ...rows].map((row) => row.map(quote).join(',')).join('\n'))

  execFileSync(process.execPath, [script, '--in', input], { cwd: directory, encoding: 'utf8' })
  const summary = JSON.parse(await fs.readFile(path.join(directory, 'research/interview_analysis_real.json'), 'utf8'))
  const anonymized = await fs.readFile(path.join(directory, 'research/interview_responses_real_anonymized.csv'), 'utf8')
  assert.equal(summary.response_record_count, 5)
  assert.equal(summary.self_reported_screening.self_reported_repeaters, 3)
  assert.equal(summary.self_reported_screening.self_reported_nonreturners, 2)
  assert.deepEqual(summary.reported_bookings_last_6_months.map((row) => row.count_or_range), ['3-4', '5', '1', '4', '1'])
  assert.doesNotMatch(anonymized, /Alex|Blair|Bengaluru|Delhi/)
})
