import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('../scripts/import_interview_overview.mjs', import.meta.url))

test('overview import records reported fieldwork metadata and leaves ambiguous booking totals unknown', async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'interview-overview-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  const headers = [
    '', 'Participant ID', 'Name / Persona', 'Real Interview or Not', 'Approx. Month / Date',
    'Mode (Call/Video/In-Person/Chat)', 'Recruitment Method', 'Consent (Yes/No/Unknown)',
    'Total UC Bookings to Date', 'Service Category', 'Later Booking Within 90 Days',
  ]
  const records = [
    ['P1', 'PRIVATE NAME', 'Yes (Real interview)', 'Nov 2026', 'In person', 'Friends', 'Yes', 'Unknown', 'AC service', 'Yes'],
    ['P2', 'PRIVATE NAME', 'Yes (Real interview)', 'Nov 2026', 'In person', 'Friends', 'Yes', 'Unknown', 'Cleaning', 'Yes'],
    ['P3', 'PRIVATE NAME', 'Yes (Real interview)', 'Nov 2026', 'In person', 'Friends', 'Yes', '1', 'Cleaning', 'No'],
    ['P4', 'PRIVATE NAME', 'Yes (Real interview)', 'Nov 2026', 'In person', 'Friends', 'Yes', '4', 'Salon', 'Yes'],
    ['P5', 'PRIVATE NAME', 'Yes (Real interview)', 'Nov 2026', 'In person', 'Friends', 'Yes', '1', 'Plumbing', 'No'],
  ].map((values) => ['', ...values])
  const quote = (value) => `"${value.replaceAll('"', '""')}"`
  const input = path.join(directory, 'overview.csv')
  const rows = [
    Array(headers.length).fill(''),
    ['', 'Participant overview'],
    headers,
    ...records,
  ]
  await fs.writeFile(input, rows.map((row) => row.map(quote).join(',')).join('\n'))

  execFileSync(process.execPath, [script, input], { cwd: directory, encoding: 'utf8' })
  const report = JSON.parse(await fs.readFile(path.join(directory, 'research/interview_overview_analysis_real.json'), 'utf8'))
  const serialized = JSON.stringify(report)
  assert.equal(report.participant_count, 5)
  assert.equal(report.fieldwork_as_reported.marked_as_real_interviews, 5)
  assert.equal(report.fieldwork_as_reported.consent_yes_count, 5)
  assert.deepEqual(report.self_reported_repeat_within_90_days, { yes: 3, no: 2, unclear: 0 })
  assert.equal(report.total_booking_counts.exact_count_reported, 3)
  assert.equal(report.total_booking_counts.exact_count_missing_or_ambiguous, 2)
  assert.equal(report.total_booking_counts.participants[0].total_bookings_to_date, null)
  assert.doesNotMatch(serialized, /PRIVATE NAME/)
})
