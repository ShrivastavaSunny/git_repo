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
  if (!header) throw new Error('Survey CSV has no header row')
  return values.map((valuesRow) => Object.fromEntries(
    header.map((key, index) => [key.trim(), (valuesRow[index] || '').trim()]),
  ))
}

function csvEscape(value) {
  const text = value == null ? '' : String(value)
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function isSelected(value, phrase) {
  return value.toLowerCase().includes(phrase.toLowerCase())
}

const inputIndex = process.argv.indexOf('--in')
const input = inputIndex === -1 ? null : process.argv[inputIndex + 1]
if (!input || input.startsWith('--')) throw new Error('Usage: node scripts/import_survey_responses.mjs --in path/to/form.csv')

const rows = parseCsv(await fs.readFile(input, 'utf8'))
if (!rows.length) throw new Error('Survey CSV contains no response rows')
const fields = Object.keys(rows[0] || {})
const [recentQ, categoryQ, totalQ, repeatQ, householdQ, discoveryQ, mindsetQ, qualityQ,
  expectationQ, needsQ, barrierQ, triggerQ, followupQ] = fields.slice(1)
if (!followupQ) throw new Error('Survey CSV does not match the expected 14-column form schema')

const records = rows.map((row, index) => {
  const recent = row[recentQ]
  const repeat = row[repeatQ]
  const crossCheck = row[barrierQ]
  const saysReturnedElsewhere = isSelected(crossCheck, 'Not applicable') &&
    isSelected(crossCheck, 'book again within 90 days')
  const repeatConflict = repeat.startsWith('Not sure') && saysReturnedElsewhere
  let repeatStatus = 'uncertain'
  if (repeat.startsWith('Yes')) repeatStatus = 'self_reported_returner'
  else if (repeat.startsWith('No')) repeatStatus = 'reported_no_repeat_followup_window_unclear'
  if (repeatConflict) repeatStatus = 'uncertain_conflicting_answers'

  const household = row[householdQ]
  const category = row[categoryQ]
  const expectations = row[expectationQ]
  const needs = row[needsQ]
  const followup = row[followupQ]
  return {
    respondent_id: `S${String(index + 1).padStart(2, '0')}`,
    reported_booking_last_6_months: recent,
    reported_service_category: category,
    category_core_status: /^(AC Service & Repair|Salon \/ Spa \/ Grooming at Home)$/i.test(category)
      ? 'core_category'
      : 'unclear_other_category',
    total_bookings_band: row[totalQ],
    reported_90_day_repeat_status: repeatStatus,
    repeat_answer_conflict: repeatConflict ? 'yes' : 'no',
    city_tier: household.startsWith('Tier-2') ? 'Tier-2/non-metro' : household.startsWith('Metro') ? 'Metro' : 'unknown',
    household_type: household.includes('Nuclear family / Couple')
      ? 'nuclear_family_or_couple'
      : household.includes('Living alone / with flatmates')
        ? 'living_alone_or_flatmates'
        : household.startsWith('Tier-2')
          ? 'family_household'
          : 'unknown',
    acquisition_channel: row[discoveryQ].startsWith('Word of mouth')
      ? 'word_of_mouth'
      : row[discoveryQ].startsWith('Social media')
        ? 'social_or_ads'
        : row[discoveryQ].startsWith('Dissatisfaction')
          ? 'local_provider_dissatisfaction'
          : 'other',
    service_mindset: row[mindsetQ].startsWith('Planned')
      ? 'planned'
      : row[mindsetQ].startsWith('Reactive')
        ? 'reactive'
        : row[mindsetQ].startsWith('Avoided')
          ? 'avoided_or_diy'
          : 'unknown',
    service_quality_rating: row[qualityQ],
    selected_post_service_guidance: isSelected(expectations, 'guidance/reminders') ? 'yes' : 'no',
    selected_same_professional_rebooking_uncertainty: isSelected(expectations, 'same professional') ? 'yes' : 'no',
    reported_additional_need_reported: needs ? 'yes' : 'no',
    reported_no_urgent_need_barrier: isSelected(row[barrierQ], "Didn't have an urgent need") ? 'yes' : 'no',
    reported_forgot_app_barrier: isSelected(row[barrierQ], 'Forgot about the app') ? 'yes' : 'no',
    reported_natural_trigger_present: triggerQ && row[triggerQ] ? 'yes' : 'no',
    open_to_followup: followup.startsWith('Yes') ? 'yes' : 'no',
  }
})

const recent = records.filter((row) => row.reported_booking_last_6_months === 'Yes')
const summary = {
  status: 'SELF_REPORTED_SURVEY_NOT_INTERVIEWS',
  real_evidence: true,
  source: 'User-provided form-response CSV',
  response_count: records.length,
  respondent_level_file_is_anonymized: true,
  timestamp_and_exact_city_names_removed: true,
  self_reported_booking_last_6_months: {
    yes: recent.length,
    no: records.length - recent.length,
  },
  among_recent_booking_respondents: {
    count: recent.length,
    reported_core_category: recent.filter((row) => row.category_core_status === 'core_category').length,
    repeat_status: Object.fromEntries(['self_reported_returner', 'reported_no_repeat_followup_window_unclear', 'uncertain', 'uncertain_conflicting_answers']
      .map((status) => [status, recent.filter((row) => row.reported_90_day_repeat_status === status).length])),
  },
  all_respondents: {
    reported_categories: Object.fromEntries([...new Set(records.map((row) => row.reported_service_category))]
      .map((category) => [category, records.filter((row) => row.reported_service_category === category).length])),
    selected_same_professional_rebooking_uncertainty: records.filter((row) => row.selected_same_professional_rebooking_uncertainty === 'yes').length,
    selected_post_service_guidance: records.filter((row) => row.selected_post_service_guidance === 'yes').length,
    reported_no_urgent_need_barrier: records.filter((row) => row.reported_no_urgent_need_barrier === 'yes').length,
    reported_forgot_app_barrier: records.filter((row) => row.reported_forgot_app_barrier === 'yes').length,
    open_to_followup: records.filter((row) => row.open_to_followup === 'yes').length,
  },
  limitations: [
    `Small self-selected survey (n=${records.length}); not representative and not an interview study.`,
    'Answers are self-reported; booking history and eligibility were not independently verified.',
    'No booking dates are present, so the 90-day observation window and anchor eligibility cannot be independently verified.',
    'One recent-booking respondent selected “Not sure” for repeat status but elsewhere indicated a repeat within 90 days; retained as uncertain/conflicting.',
    'One respondent selected “Other” for service category; core-category status is unclear.',
    'The form asks about the most recent (or anchor) booking; it does not establish the brief’s selected-month anchor cohort.',
    'Prompted survey selections are directional signals, not spontaneous interview themes or causal evidence.',
  ],
}

const outputCsv = 'research/survey_responses_real_anonymized.csv'
const outputJson = 'research/survey_analysis_real.json'
await fs.mkdir(path.dirname(outputCsv), { recursive: true })
const columns = Object.keys(records[0] || {})
await fs.writeFile(outputCsv, [
  columns.join(','),
  ...records.map((record) => columns.map((column) => csvEscape(record[column])).join(',')),
].join('\n') + '\n')
await fs.writeFile(outputJson, JSON.stringify(summary, null, 2) + '\n')
console.log(JSON.stringify(summary, null, 2))
