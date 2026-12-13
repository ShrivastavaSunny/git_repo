export const baselineRegexRules = [
  { key: 'service_clarity', label: 'Need clarity', pattern: /\b(leak|ac|cool|clean|dust|pest|appointment|service)\b/i, weight: 3 },
  { key: 'memory_gap', label: 'Remembering when to act', pattern: /(forgot|remember|remind|don't know|dont know|later|when)/i, weight: 3 },
  { key: 'trust', label: 'Professional trust', pattern: /(trust|professional|technician|partner|quality|safe|damaged)/i, weight: 2 },
  { key: 'control', label: 'Schedule & control', pattern: /(time|late|delay|slot|cancel|reschedule|date)/i, weight: 2 },
  { key: 'price', label: 'Price expectations', pattern: /(price|cost|expensive|cheap|discount|coupon|pay)/i, weight: 2 },
]

export function classifyWithBaselineRegex(text) {
  const hits = baselineRegexRules
    .map((rule) => ({ ...rule, score: rule.pattern.test(text) ? rule.weight : 0 }))
    .filter((rule) => rule.score > 0)
  return hits.length ? hits : [{ key: 'other', label: 'Other / mixed', score: 1, weight: 1 }]
}

export function countRowsWithTheme(rows, label) {
  return rows.filter((row) =>
    classifyWithBaselineRegex(row.text || '').some((hit) => hit.label === label),
  ).length
}
