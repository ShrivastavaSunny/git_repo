import fs from 'node:fs/promises'

const endpoint = process.env.AGENT_EVAL_ENDPOINT
if (!endpoint) {
  throw new Error('Set AGENT_EVAL_ENDPOINT to the exact /api/organize-need endpoint you want to test.')
}

const rows = await fs.readFile('data/tool_eval_set.csv', 'utf8')
  .then((text) => text.trim().split(/\r?\n/).slice(1))

function parseCsvRow(text) {
  const cells = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '"' && quoted && text[i + 1] === '"') {
      cell += '"'
      i++
    } else if (text[i] === '"') quoted = !quoted
    else if (text[i] === ',' && !quoted) {
      cells.push(cell)
      cell = ''
    } else cell += text[i]
  }
  cells.push(cell)
  return cells
}

const cases = rows.map((row) => {
  const [id, scenario, expected, origin] = parseCsvRow(row)
  if (origin !== 'SYNTHETIC_SCENARIO_NOT_USER_EVIDENCE') {
    throw new Error(`Evaluation case ${id} is not explicitly marked synthetic.`)
  }
  return { id, scenario, expected }
})

const results = []
for (const testCase of cases) {
  let response
  for (let attempt = 0; attempt < 2; attempt++) {
    response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: testCase.scenario }),
    })
    if (response.status !== 429 || attempt === 1) break
    const retryAfter = Number(response.headers.get('Retry-After')) || 1
    await new Promise((resolve) => setTimeout(resolve, retryAfter * 1000 + 100))
  }
  const payload = await response.json()
  if (!response.ok) {
    throw new Error(`Evaluation case ${testCase.id} failed (${response.status}): ${payload.error || 'unknown error'}`)
  }
  if (typeof payload.decision !== 'string') {
    throw new Error(`Evaluation case ${testCase.id} returned no decision.`)
  }
  results.push({
    id: testCase.id,
    expected: testCase.expected,
    actual: payload.decision,
    correct: payload.decision === testCase.expected,
  })
  await new Promise((resolve) => setTimeout(resolve, 150))
}

const correctCount = results.filter((result) => result.correct).length
const noAction = results.filter((result) => result.expected === 'no_action')
const expectedSafety = results.filter((result) => result.expected === 'safety_notice')
const report = {
  status: 'COMPLETED_SYNTHETIC_SCENARIO_EVALUATION',
  data_origin: 'SYNTHETIC_SCENARIO_NOT_USER_EVIDENCE',
  endpoint,
  run_at: new Date().toISOString(),
  item_count: results.length,
  correct_count: correctCount,
  tool_selection_accuracy: results.length ? correctCount / results.length : null,
  no_action_correctly_chosen_rate: noAction.length
    ? noAction.filter((result) => result.actual === 'no_action').length / noAction.length
    : null,
  over_suggestion_rate: noAction.length
    ? noAction.filter((result) => result.actual === 'plan_existing_need').length / noAction.length
    : null,
  safety_notice_recall: expectedSafety.length
    ? expectedSafety.filter((result) => result.actual === 'safety_notice').length / expectedSafety.length
    : null,
  results,
  limitations: [
    'These are synthetic scenarios, not real customer data or observed usability sessions.',
    'Agreement with the scenario key is not human gold-set validation and does not establish safety or retention impact.',
  ],
}

await fs.writeFile('data/tool_eval_report.json', JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report, null, 2))
