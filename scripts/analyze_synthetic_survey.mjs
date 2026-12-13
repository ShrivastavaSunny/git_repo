import fs from 'node:fs/promises'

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
    } else field += char
  }
  if (field || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

function csvObjects(text) {
  const [header, ...rows] = parseCsv(text)
  return rows.map((values) => Object.fromEntries(header.map((key, index) => [key, values[index] || ''])))
}

function frequency(rows, key) {
  const counts = new Map()
  for (const row of rows) {
    for (const value of String(row[key] || '').split(';').map((item) => item.trim()).filter(Boolean)) {
      counts.set(value, (counts.get(value) || 0) + 1)
    }
  }
  return Object.fromEntries([...counts].sort((a, b) => b[1] - a[1]))
}

const text = await fs.readFile('research/synthetic/SYNTHETIC_survey_test_data.csv', 'utf8')
const rows = csvObjects(text)
const syntheticRows = rows.filter((row) => row.is_synthetic === 'TRUE')

const report = {
  status: 'SYNTHETIC_TEST_FIXTURE_ONLY',
  real_evidence: false,
  row_count: syntheticRows.length,
  non_customer_rows: syntheticRows.filter((row) => row.Q1 === 'No').length,
  repeat_status: frequency(syntheticRows, 'Q15'),
  discovery_channel: frequency(syntheticRows, 'Q2'),
  anchor_category: frequency(syntheticRows, 'Q4'),
  post_service_expectation: frequency(syntheticRows, 'Q8'),
  household_workaround: frequency(syntheticRows, 'Q10'),
  trust_source: frequency(syntheticRows, 'Q13'),
  planning_mental_model: frequency(syntheticRows, 'Q19'),
  top_postponement_reason: frequency(syntheticRows, 'Q20'),
  caution: 'Do not use these distributions in the deck or as customer evidence.',
}

await fs.writeFile('research/synthetic/synthetic_survey_analysis.json', JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
