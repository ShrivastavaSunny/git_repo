export const THEMES = [
  'no_next_need_prompt',
  'reactive_not_planned',
  'adjacent_service_unawareness',
  'local_provider_default',
  'trust_in_new_professional',
  'price_or_value_doubt',
  'booking_friction',
  'support_or_refund_issue',
  'service_quality',
  'positive_no_rebook_reason',
  'other',
]

export const SIGNALS = ['rebooked', 'did_not_rebook', 'used_alternative', 'unclear']
export const FAILURE_TAGS = ['sarcasm', 'hinglish', 'indirect', 'multi_theme', 'other']

export function ratingBand(rating) {
  if (rating === null || rating === undefined || rating === '') return 'unrated'
  const number = Number(rating)
  if (Number.isNaN(number)) return 'unrated'
  if (number <= 2) return '1-2'
  if (number === 3) return '3'
  return '4-5'
}

export function mulberry32(seed) {
  let state = seed | 0
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let result = Math.imul(state ^ (state >>> 15), 1 | state)
    result = (result + Math.imul(result ^ (result >>> 7), 61 | result)) ^ result
    return ((result ^ (result >>> 14)) >>> 0) / 4294967296
  }
}

export function shuffle(items, random) {
  const copy = [...items]
  for (let index = copy.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(random() * (index + 1))
    ;[copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]]
  }
  return copy
}

export function wilson(successes, total, z = 1.96) {
  if (!total) return [0, 0]
  const proportion = successes / total
  const denominator = 1 + (z * z) / total
  const centre = (proportion + (z * z) / (2 * total)) / denominator
  const margin = z * Math.sqrt(
    (proportion * (1 - proportion) + (z * z) / (4 * total)) / total,
  ) / denominator
  return [Math.max(0, centre - margin), Math.min(1, centre + margin)]
}

export function parseCsv(text) {
  const rows = []
  let row = []
  let field = ''
  let quoted = false
  for (let index = 0; index < text.length; index++) {
    const character = text[index]
    if (quoted) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"'
        index++
      } else if (character === '"') {
        quoted = false
      } else {
        field += character
      }
    } else if (character === '"') {
      quoted = true
    } else if (character === ',') {
      row.push(field)
      field = ''
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index++
      row.push(field)
      field = ''
      if (row.some((value) => value !== '')) rows.push(row)
      row = []
    } else {
      field += character
    }
  }
  if (field !== '' || row.length) {
    row.push(field)
    if (row.some((value) => value !== '')) rows.push(row)
  }
  const [header, ...body] = rows
  if (!header) return []
  return body.map((values) =>
    Object.fromEntries(header.map((name, index) => [name.trim(), (values[index] ?? '').trim()])))
}

export function toCsv(rows, columns) {
  const escape = (value) => {
    const text = value === null || value === undefined ? '' : String(value)
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
  }
  return [
    columns.join(','),
    ...rows.map((row) => columns.map((column) => escape(row[column])).join(',')),
  ].join('\n') + '\n'
}

export function arg(name, fallback) {
  const index = process.argv.indexOf(`--${name}`)
  return index >= 0 ? process.argv[index + 1] : fallback
}
