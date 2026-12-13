export function wilsonInterval(successes, total, z = 1.96) {
  if (!Number.isInteger(total) || total <= 0) return { low: 0, high: 0 }
  const proportion = successes / total
  const denominator = 1 + (z * z) / total
  const centre = (proportion + (z * z) / (2 * total)) / denominator
  const margin = (z * Math.sqrt((proportion * (1 - proportion) + (z * z) / (4 * total)) / total)) / denominator
  return {
    low: Math.max(0, centre - margin),
    high: Math.min(1, centre + margin),
  }
}
