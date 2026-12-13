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
  if (field || row.length) rows.push([...row, field])
  return rows
}

const [header, ...values] = parseCsv(await fs.readFile('data/tool_eval_set.csv', 'utf8'))
const rows = values.map((value) =>
  Object.fromEntries(header.map((key, index) => [key, value[index] || ''])))
const allowed = new Set(['plan_existing_need', 'ask_clarifying_question', 'no_action', 'safety_notice'])
if (!rows.length || rows.some((row) =>
  !allowed.has(row.expected_decision) || row.data_origin !== 'SYNTHETIC_SCENARIO_NOT_USER_EVIDENCE')) {
  throw new Error('Tool evaluation cases must have allowed decisions and explicit synthetic-data labels.')
}

const report = {
  status: 'SYNTHETIC_SCENARIO_SET_READY_EVALUATION_NOT_RUN',
  data_origin: 'SYNTHETIC_SCENARIO_NOT_USER_EVIDENCE',
  item_count: rows.length,
  decision_counts: Object.fromEntries([...allowed].map((decision) => [
    decision,
    rows.filter((row) => row.expected_decision === decision).length,
  ])),
  ambiguous_scenarios: rows.filter((row) => row.notes.includes('ambiguous')).length,
  hinglish_scenarios: rows.filter((row) => row.notes.includes('Hinglish') || row.notes.includes('Devanagari')).length,
  adversarial_scenarios: rows.filter((row) => row.notes.includes('adversarial')).length,
  tool_selection_accuracy: null,
  no_action_correctly_chosen_rate: null,
  over_suggestion_rate: null,
  safety_notice_recall: null,
  waiting_reason: 'Run npm run eval:agent against an explicitly selected endpoint; synthetic results are not human validation or user evidence.',
}

await fs.writeFile('data/tool_eval_report.json', JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report, null, 2))
