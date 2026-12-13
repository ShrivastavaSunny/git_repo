const recommendationPatterns = [
  /\b(who|which)\b.*\b(plumber|cleaner|electrician|technician|service)\b/i,
  /\b(any good|recommend|suggest|looking for)\b.*\b(plumber|cleaner|electrician|technician|service)\b/i,
  /\b(ac|pest|cleaning|plumbing)\b.*\b(recommend|suggest|good)\b/i,
]

export function isProxySilent(text) {
  return recommendationPatterns.some((pattern) => pattern.test(String(text)))
}
