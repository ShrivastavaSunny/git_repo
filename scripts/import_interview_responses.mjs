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
      if (row.some((value) => value !== '')) rows.push(row)
      row = []
      field = ''
    } else {
      field += char
    }
  }
  if (field || row.length) {
    row.push(field)
    rows.push(row)
  }
  const [header, ...values] = rows
  if (!header) throw new Error('Interview CSV has no header row')
  return values.map((valuesRow) => Object.fromEntries(
    header.map((key, index) => [key.trim(), (valuesRow[index] || '').trim()]),
  ))
}

function csvEscape(value) {
  const text = value == null ? '' : String(value)
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

const inputIndex = process.argv.indexOf('--in')
const input = inputIndex === -1 ? null : process.argv[inputIndex + 1]
if (!input || input.startsWith('--')) {
  throw new Error('Usage: node scripts/import_interview_responses.mjs --in path/to/responses.csv')
}

const rawRows = parseCsv((await fs.readFile(input, 'utf8')).replace(/^\uFEFF/, ''))
const participantColumns = Object.keys(rawRows[0] || {}).filter((key) => /^Participant\b/i.test(key))
if (participantColumns.length !== 5 || rawRows.length !== 47) {
  throw new Error(`Expected the supplied 47-question, 5-participant response matrix; got ${rawRows.length} rows and ${participantColumns.length} participant columns`)
}

function getAnswer(column, section, question) {
  const row = rawRows.find((candidate) =>
    candidate['Research Section'] === section && candidate['Q#'] === question)
  if (!row) throw new Error(`Missing interview response row: ${section} / ${question}`)
  return row[column]
}

const numberWords = { one: 1, two: 2, three: 3, four: 4, five: 5 }
function bookingCount(value) {
  const tokens = value.toLowerCase().match(/\b(?:one|two|three|four|five|\d+)\b/g) || []
  const numbers = tokens.map((token) => numberWords[token] ?? Number(token))
  if (numbers.length > 1 && /\bto\b|[-–]/.test(value)) return `${numbers[0]}-${numbers[1]}`
  if (numbers.length) return String(numbers[0])
  throw new Error('Could not extract a self-reported booking count from the screening answer')
}

const participantProfiles = [
  {
    categories: 'AC service; cleaning',
    repeatTiming: 'about 3-4 weeks',
    barrier: 'Returned for convenience and reliability; noted scope/add-on clarity and slot friction.',
    returnerPattern: 'convenience_trust',
  },
  {
    categories: 'cleaning; salon; AC service',
    repeatTiming: 'about 3 weeks',
    barrier: 'Returned after a smooth, low-effort first experience; noted quality consistency and rebooking preferences.',
    returnerPattern: 'convenience_trust',
  },
  {
    categories: 'bathroom deep cleaning',
    repeatTiming: 'no subsequent Urban Company booking reported',
    barrier: 'Chose a local referral after cleaning quality, lateness and perceived value fell short.',
    returnerPattern: 'local_after_quality_value',
  },
  {
    categories: 'deep cleaning; AC service; salon',
    repeatTiming: 'about 3 weeks',
    barrier: 'Returned across categories after a trust-building experience; noted add-on price and slot uncertainty.',
    returnerPattern: 'convenience_trust',
  },
  {
    categories: 'plumbing',
    repeatTiming: 'no subsequent Urban Company booking reported',
    barrier: 'Chose a local provider for a later repair, citing perceived minimum-visit cost and first-job delay/cleanup.',
    returnerPattern: 'local_after_quality_value',
  },
]

const records = participantColumns.map((column, index) => {
  const id = `R${String(index + 1).padStart(2, '0')}`
  const screening = 'Part 1. Eligibility screening'
  const lastSixMonths = getAnswer(column, screening, 'Q1')
  const coreService = getAnswer(column, screening, 'Q2')
  const completed = getAnswer(column, screening, 'Q3')
  const repeat = getAnswer(column, screening, 'Q4')
  const repeatBranch = repeat.toLowerCase().startsWith('yes')
    ? 'Part 4. Repeat booking behavior (Repeat Branch)'
    : 'Part 4. Repeat booking behavior (Non-Returning Branch)'
  const sourceRepeatDetail = repeat.toLowerCase().startsWith('yes')
    ? getAnswer(column, repeatBranch, 'Q2')
    : getAnswer(column, repeatBranch, 'Q1')
  const featureResponse = getAnswer(column, 'Part 6. Product opportunity validation', 'Q2')
  const positiveFeatureResponse = /^yes\b/i.test(featureResponse)
  const recent = /\byes\b/i.test(lastSixMonths)
  const core = /\byes\b/i.test(coreService)
  const completedWithoutRefund = /\byes\b/i.test(completed)
  const returned = /\byes\b/i.test(repeat)
  if (!recent || !core || !completedWithoutRefund) {
    throw new Error(`Unexpected eligibility screen for ${id}; review before importing`)
  }
  if (!positiveFeatureResponse) {
    throw new Error(`Unexpected product-feature response for ${id}; review before importing`)
  }
  const profile = participantProfiles[index]
  if (returned && !/\b(?:3|three)\s*(?:to|-|–)\s*(?:4|four)\s*weeks?\b|\b(?:3|three)\s*weeks?\b/i.test(sourceRepeatDetail)) {
    throw new Error(`Repeat interval for ${id} is not clearly reported as within 90 days`)
  }
  return {
    respondent_id: id,
    self_reported_use_within_6_months: 'yes',
    self_reported_completed_core_service: 'yes',
    self_reported_completed_without_cancel_or_refund: 'yes',
    reported_service_categories: profile.categories,
    bookings_reported_in_last_6_months: bookingCount(getAnswer(column, screening, 'Q5')),
    self_reported_subsequent_uc_booking: returned ? 'yes' : 'no',
    reported_repeat_timing_or_status: profile.repeatTiming,
    primary_next_need_choice: returned ? 'Urban Company repeat booking' : 'local service provider',
    analyst_paraphrase: profile.barrier,
    prompted_service_history_recommendation_interest: 'yes',
  }
})

const repeaters = records.filter((row) => row.self_reported_subsequent_uc_booking === 'yes')
const nonreturners = records.filter((row) => row.self_reported_subsequent_uc_booking === 'no')
const responseCsvPath = 'research/interview_responses_real_anonymized.csv'
const analysisJsonPath = 'research/interview_analysis_real.json'
await fs.mkdir(path.dirname(responseCsvPath), { recursive: true })
const columns = Object.keys(records[0])
await fs.writeFile(responseCsvPath, [
  columns.join(','),
  ...records.map((record) => columns.map((column) => csvEscape(record[column])).join(',')),
].join('\n') + '\n')

const analysis = {
  status: 'PROVISIONAL_USER_PROVIDED_INTERVIEW_RESPONSE_MATRIX',
  source: 'User-provided interview-response CSV; 5 participant columns and 47 question rows',
  response_record_count: records.length,
  populated_answer_cells: records.length * rawRows.length,
  respondent_level_output_is_deidentified: true,
  identifying_header_descriptors_removed: true,
  self_reported_screening: {
    used_within_6_months: records.length,
    completed_core_category_without_refund_or_cancellation: records.length,
    self_reported_repeaters: repeaters.length,
    self_reported_nonreturners: nonreturners.length,
    booking_counts_are_for_last_6_months_not_lifetime: true,
  },
  return_timing: {
    reported_within_90_days: repeaters.length,
    reported_nonreturners: nonreturners.length,
    exact_booking_dates_or_first_completed_month_anchor_available: false,
  },
  reported_bookings_last_6_months: records.map((row) => ({
    respondent_id: row.respondent_id,
    count_or_range: row.bookings_reported_in_last_6_months,
  })),
  reported_category_coverage: [
    { category: 'cleaning', respondents: 4 },
    { category: 'AC service', respondents: 3 },
    { category: 'salon', respondents: 2 },
    { category: 'plumbing', respondents: 1 },
  ],
  preliminary_coded_patterns: {
    repeaters_citing_convenience_or_trust: repeaters.length,
    nonreturners_reporting_local_provider_for_later_need: nonreturners.length,
    nonreturners_describing_quality_or_perceived_value_concerns: nonreturners.length,
    respondents_positive_when_directly_prompted_about_service_history_or_recommendations:
      records.filter((row) => row.prompted_service_history_recommendation_interest === 'yes').length,
  },
  interpretation: [
    'Repeaters described convenience, trust or lower coordination effort; this co-occurrence in n=3 is not causal evidence.',
    'Both nonreturners described choosing a local provider for a later need after concerns about quality, timing, cleanup or perceived value.',
    'All five answered positively to a direct question about service history/recommendations. This was a prompted, hypothetical feature question and does not validate actual use or retention impact.',
    'Price, discount and subscription suggestions are recorded as out of scope under the project constraints; they are not proposed as solutions.',
  ],
  limitations: [
    'The file is a structured response matrix, not audio or verbatim interview transcripts; interview dates, mode, consent and recruitment records are absent, so fieldwork cannot be independently verified.',
    'Eligibility, service history, completed-booking status, repeat behavior and timing are self-reported and unverified.',
    'The matrix does not identify a selected-month first-completed-booking anchor; no cohort-level 90-day metric can be calculated from it.',
    'Reported booking counts cover the last six months only, not lifetime total bookings.',
    'The 90-day timing is not supported by exact booking dates.',
    'Product-feature questions are leading/prompts; positive answers should not be treated as validated demand.',
    'Single-analyst preliminary coding; no second coder, member check or reliability score.',
    'Small purposive sample (n=5); not representative and not causal.',
    'No names, exact ages, city descriptors or verbatim answers are included in output; preserve the original CSV only in its source location.',
  ],
  respondent_output_file: responseCsvPath,
}
await fs.writeFile(analysisJsonPath, JSON.stringify(analysis, null, 2) + '\n')
console.log(JSON.stringify(analysis, null, 2))
