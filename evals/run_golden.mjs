import fs from 'node:fs'
import path from 'node:path'
import { THEMES, SIGNALS, FAILURE_TAGS, arg, parseCsv, toCsv, wilson } from './lib.mjs'

const goldenPath = arg('golden', 'data/golden_blind.csv')
const keyPath = arg('key', 'data/golden_engine_key.json')
const outdir = arg('out', 'data')

let golden
let key
try {
  golden = parseCsv(fs.readFileSync(goldenPath, 'utf8'))
  key = JSON.parse(fs.readFileSync(keyPath, 'utf8'))
} catch (error) {
  console.error(`Cannot read golden-set files: ${error instanceof Error ? error.message : String(error)}`)
  process.exit(1)
}

const problems = []
for (const row of golden) {
  if (!key[row.id]) problems.push(`${row.id}: no engine output in key file`)
  if (!row.human_theme || /todo/i.test(row.human_theme)) problems.push(`${row.id}: human_theme missing`)
  else if (!THEMES.includes(row.human_theme)) problems.push(`${row.id}: invalid theme "${row.human_theme}"`)
  if (!row.human_rebook_signal || /todo/i.test(row.human_rebook_signal)) problems.push(`${row.id}: human_rebook_signal missing`)
  else if (!SIGNALS.includes(row.human_rebook_signal)) problems.push(`${row.id}: invalid signal "${row.human_rebook_signal}"`)
  if (row.human_failure_tag && !FAILURE_TAGS.includes(row.human_failure_tag)) {
    problems.push(`${row.id}: invalid failure tag "${row.human_failure_tag}"`)
  }
}
if (problems.length) {
  console.error(`Cannot score. Fix these first:\n- ${problems.join('\n- ')}`)
  process.exit(1)
}

const rows = golden.map((row) => ({
  ...row,
  ...key[row.id],
  match_theme: row.human_theme === key[row.id].engine_theme,
  match_signal: row.human_rebook_signal === key[row.id].engine_rebook_signal,
  baseline_match_theme: key[row.id].baseline_theme
    ? row.human_theme === key[row.id].baseline_theme
    : '',
}))
const n = rows.length

function agreement(field) {
  const correct = rows.filter((row) => row[field] === true).length
  const [low, high] = wilson(correct, n)
  return {
    correct,
    n,
    rate: n ? correct / n : null,
    ci95: [Number(low.toFixed(3)), Number(high.toFixed(3))],
  }
}

const theme = agreement('match_theme')
const signal = agreement('match_signal')
const hasBaseline = rows.every((row) => row.baseline_theme)
const baseline = hasBaseline
  ? (() => {
    const correct = rows.filter((row) => row.baseline_match_theme === true).length
    const [low, high] = wilson(correct, n)
    return {
      correct,
      n,
      rate: n ? correct / n : null,
      ci95: [Number(low.toFixed(3)), Number(high.toFixed(3))],
    }
  })()
  : null

const labels = [...new Set([
  ...rows.map((row) => row.human_theme),
  ...rows.map((row) => row.engine_theme),
])].sort()
const confusion = Object.fromEntries(labels.map((human) => [
  human,
  Object.fromEntries(labels.map((engine) => [engine, 0])),
]))
for (const row of rows) {
  confusion[row.human_theme][row.engine_theme] =
    (confusion[row.human_theme][row.engine_theme] || 0) + 1
}

const perTheme = labels.map((label) => {
  const truePositive = confusion[label][label]
  const predicted = labels.reduce((sum, human) => sum + confusion[human][label], 0)
  const actual = labels.reduce((sum, engine) => sum + confusion[label][engine], 0)
  const precision = predicted ? truePositive / predicted : null
  const recall = actual ? truePositive / actual : null
  const f1 = precision !== null && recall !== null
    ? (precision + recall ? 2 * precision * recall / (precision + recall) : 0)
    : null
  return {
    theme: label,
    human_n: actual,
    engine_n: predicted,
    precision,
    recall,
    f1,
  }
})

const failures = rows.filter((row) => !row.match_theme || !row.match_signal)
const untagged = failures.filter((row) => !row.human_failure_tag).map((row) => row.id)
const byTag = {}
for (const row of failures) {
  const tag = row.human_failure_tag || 'untagged'
  if (!byTag[tag]) byTag[tag] = []
  byTag[tag].push(row.id)
}

const bySource = {}
for (const row of rows) {
  const source = row.source || 'unknown'
  if (!bySource[source]) bySource[source] = { n: 0, ok: 0 }
  bySource[source].n++
  if (row.match_theme) bySource[source].ok++
}

const report = {
  n,
  theme_agreement: theme,
  signal_agreement: signal,
  baseline_regex_theme_agreement: baseline,
  per_theme: perTheme,
  confusion_matrix_rows_human_cols_engine: confusion,
  failures_by_tag: byTag,
  untagged_failures: untagged,
  agreement_by_source: bySource,
  caveat: `n=${n}: the 95% interval is wide. Treat agreement as indicative, not precise.`,
}

fs.mkdirSync(outdir, { recursive: true })
fs.writeFileSync(path.join(outdir, 'golden_report.json'), JSON.stringify(report, null, 2))
fs.writeFileSync(path.join(outdir, 'golden_set.csv'), toCsv(rows, [
  'id',
  'source',
  'rating',
  'text',
  'human_theme',
  'engine_theme',
  'match_theme',
  'human_rebook_signal',
  'engine_rebook_signal',
  'match_signal',
  'baseline_theme',
  'baseline_match_theme',
  'confidence',
  'human_failure_tag',
  'notes',
]))

const percent = (value) =>
  value === null || value === undefined ? 'n/a' : `${(value * 100).toFixed(0)}%`

const markdown = [
  `# Golden-set report (n=${n})`,
  '',
  `- Theme agreement: **${theme.correct}/${n} = ${percent(theme.rate)}** (95% CI ${percent(theme.ci95[0])}-${percent(theme.ci95[1])})`,
  `- Rebook-signal agreement: **${signal.correct}/${n} = ${percent(signal.rate)}** (95% CI ${percent(signal.ci95[0])}-${percent(signal.ci95[1])})`,
  baseline
    ? `- Regex baseline theme agreement: **${baseline.correct}/${n} = ${percent(baseline.rate)}**`
    : '- Regex baseline: not present in key file',
  `- ${report.caveat}`,
  '',
  '## Per-theme',
  '',
  '| Theme | Mine | Engine | Precision | Recall | F1 |',
  '|---|---|---|---|---|---|',
  ...perTheme.map((item) =>
    `| ${item.theme} | ${item.human_n} | ${item.engine_n} | ${percent(item.precision)} | ${percent(item.recall)} | ${percent(item.f1)} |`),
  '',
  '## Confusion matrix (rows = human, columns = engine)',
  '',
  `| | ${labels.join(' | ')} |`,
  `|---|${labels.map(() => '---').join('|')}|`,
  ...labels.map((human) =>
    `| **${human}** | ${labels.map((engine) => confusion[human][engine]).join(' | ')} |`),
  '',
  '## Where the engine failed',
  '',
  ...Object.entries(byTag).map(([tag, ids]) => `- **${tag}** (${ids.length}): ${ids.join(', ')}`),
  untagged.length
    ? `\n> ${untagged.length} failure(s) have no failure tag. Add \`human_failure_tag\`: ${untagged.join(', ')}`
    : '',
]
fs.writeFileSync(path.join(outdir, 'golden_report.md'), `${markdown.join('\n')}\n`)

console.log(`Theme agreement ${theme.correct}/${n}; signal agreement ${signal.correct}/${n}`)
console.log(`Wrote golden_set.csv, golden_report.json and golden_report.md to ${outdir}`)
