import fs from 'node:fs/promises'
import path from 'node:path'

function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const char = text[i]
    if (char === '"' && quoted && text[i + 1] === '"') {
      field += '"'
      i++
    } else if (char === '"') {
      quoted = !quoted
    } else if (char === ',' && !quoted) {
      row.push(field)
      field = ''
    } else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      if (row.some((value) => value.trim())) rows.push(row)
      row = []
      field = ''
    } else {
      field += char
    }
  }
  if (field || row.length) {
    row.push(field)
    if (row.some((value) => value.trim())) rows.push(row)
  }
  return rows
}

const input = process.argv[2]
if (!input) {
  throw new Error('Usage: node scripts/import_interview_overview.mjs path/to/participant-overview.csv')
}

const rows = parseCsv((await fs.readFile(input, 'utf8')).replace(/^\uFEFF/, ''))
const headerIndex = rows.findIndex((row) => row.includes('Participant ID'))
if (headerIndex < 0) throw new Error('Could not find the Participant ID table in the overview CSV')

const header = rows[headerIndex]
const column = (name) => {
  const index = header.indexOf(name)
  if (index < 0) throw new Error(`Missing participant overview column: ${name}`)
  return index
}
const columns = {
  id: column('Participant ID'),
  interview: column('Real Interview or Not'),
  date: column('Approx. Month / Date'),
  mode: column('Mode (Call/Video/In-Person/Chat)'),
  recruitment: column('Recruitment Method'),
  consent: column('Consent (Yes/No/Unknown)'),
  lifetimeBookings: column('Total UC Bookings to Date'),
  categories: column('Service Category'),
  repeatWithin90Days: column('Later Booking Within 90 Days'),
}

const participants = rows.slice(headerIndex + 1)
  .filter((row) => /^P\d+$/i.test((row[columns.id] || '').trim()))
  .map((row, index) => {
    const id = row[columns.id].trim().toUpperCase()
    const lifetimeText = row[columns.lifetimeBookings].trim()
    const exactCount = /^\d+$/.test(lifetimeText) ? Number(lifetimeText) : null
    const repeatText = row[columns.repeatWithin90Days].trim().toLowerCase()
    const repeatWithin90Days = repeatText === 'yes' ? 'yes' : repeatText === 'no' ? 'no' : 'unclear'
    return {
      participant_id: id,
      interview_reported_as_real: /^yes\b/i.test(row[columns.interview].trim()),
      approximate_interview_date: row[columns.date].trim(),
      mode: row[columns.mode].trim(),
      recruitment_method: row[columns.recruitment].trim(),
      consent_reported: row[columns.consent].trim().toLowerCase() === 'yes',
      total_bookings_to_date: exactCount,
      service_category: row[columns.categories].trim(),
      later_booking_within_90_days: repeatWithin90Days,
      source_row_order: index + 1,
    }
  })

if (participants.length !== 5) {
  throw new Error(`Expected 5 participant rows in overview; found ${participants.length}`)
}

const distinct = (key) => [...new Set(participants.map((row) => row[key]).filter(Boolean))]
const exactCounts = participants.filter((row) => row.total_bookings_to_date !== null)
const report = {
  status: 'USER_REPORTED_INTERVIEW_FIELDWORK_METADATA',
  source: 'User-provided participant overview CSV',
  participant_count: participants.length,
  fieldwork_as_reported: {
    marked_as_real_interviews: participants.filter((row) => row.interview_reported_as_real).length,
    reported_dates: distinct('approximate_interview_date'),
    modes: distinct('mode'),
    recruitment_methods: distinct('recruitment_method'),
    consent_yes_count: participants.filter((row) => row.consent_reported).length,
  },
  self_reported_repeat_within_90_days: {
    yes: participants.filter((row) => row.later_booking_within_90_days === 'yes').length,
    no: participants.filter((row) => row.later_booking_within_90_days === 'no').length,
    unclear: participants.filter((row) => row.later_booking_within_90_days === 'unclear').length,
  },
  total_booking_counts: {
    exact_count_reported: exactCounts.length,
    exact_count_missing_or_ambiguous: participants.length - exactCounts.length,
    participants,
  },
  limitations: [
    'Interview dates, mode, recruitment and consent are self-reported in the supplied overview and have not been independently audited.',
    'Exact lifetime booking totals are missing or ambiguous for two participants; the overview does not support filling those values.',
    'The overview is a summary, not audio or verbatim transcripts. The selected-month anchor and exact booking dates are not available.',
    'Repeat status and eligibility remain participant-reported, not verified against booking records.',
  ],
}

const output = 'research/interview_overview_analysis_real.json'
await fs.mkdir(path.dirname(output), { recursive: true })
await fs.writeFile(output, JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report, null, 2))
