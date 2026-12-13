import fs from 'node:fs/promises'

const text = await fs.readFile('data/sources_registry.csv', 'utf8')
const lines = text.trim().split('\n')
const header = lines.shift().split(',')
const rows = lines.map((line) => {
  const values = []
  let current = ''
  let quoted = false
  for (const char of line) {
    if (char === '"' && quoted) quoted = false
    else if (char === '"' && !quoted) quoted = true
    else if (char === ',' && !quoted) {
      values.push(current)
      current = ''
    } else current += char
  }
  values.push(current)
  return Object.fromEntries(header.map((key, index) => [key, values[index] || '']))
})

const collected = rows.reduce((sum, row) => sum + (Number(row.count_after_dedupe) || 0), 0)
const sourceTypes = rows.filter((row) => Number(row.count_after_dedupe) > 0).length
const report = {
  count_after_dedupe: collected,
  source_types_with_evidence: sourceTypes,
  target_items: 1000,
  target_source_types: 5,
  honest_status: collected >= 1000 && sourceTypes >= 5 ? 'TARGET_REACHED' : 'TARGET_NOT_YET_REACHED',
  rows,
}

await fs.writeFile('data/source_reach.json', JSON.stringify(report, null, 2))
console.log(JSON.stringify(report, null, 2))
