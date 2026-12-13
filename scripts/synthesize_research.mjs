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

async function main() {
  const { readFile, writeFile } = await import('node:fs/promises')

  const [respondentText, codingText, surveyText, syntheticText] = await Promise.all([
    readFile('research/respondents.csv', 'utf8'),
    readFile('research/coding_table.csv', 'utf8'),
    readFile('research/survey_responses.csv', 'utf8'),
    readFile('research/synthetic/synthetic_survey_analysis.json', 'utf8').catch(() => '{"row_count":0}'),
  ])
  const respondents = csvObjects(respondentText)
  const codes = csvObjects(codingText)
  const surveyResponses = csvObjects(surveyText)
  const syntheticReport = JSON.parse(syntheticText)

  if (respondents.length === 0 || codes.length === 0) {
    const report = {
      status: 'WAITING_FOR_HUMAN_RESEARCH',
      respondent_count: respondents.length,
      coded_rows: codes.length,
      survey_response_count: surveyResponses.length,
      synthetic_test_fixture_count: syntheticReport.row_count || 0,
      confirmed: [],
      challenged: [],
      new: [],
    }
    await writeFile('research/synthesis.json', JSON.stringify(report, null, 2))
    console.log(JSON.stringify(report, null, 2))
    return
  }

  const confirmed = codes.filter((row) => row.theme_match_to_engine === 'confirmed')
  const challenged = codes.filter((row) => row.theme_match_to_engine === 'challenged')
  const newFindings = codes.filter((row) => row.theme_match_to_engine === 'new')

  const report = {
    status: 'SYNTHESIS_READY',
    respondent_count: respondents.length,
    coded_rows: codes.length,
    confirmed,
    challenged,
    new: newFindings,
  }
  await writeFile('research/synthesis.json', JSON.stringify(report, null, 2))
  console.log(JSON.stringify(report, null, 2))
}

await main()
