const sensitivePatterns = [
  /\b[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}\b/,
  /(?:\+?91[-\s]?)?[6-9]\d{9}\b/,
  /\b\d{6}\b/,
  /https?:\/\/\S+/i,
  /@[A-Za-z0-9_.-]+/,
  /\b(?:house|flat|plot|room|door)\s*(?:no\.?|number)\s*[A-Za-z0-9/-]+/i,
]

export function containsSensitiveInfo(text) {
  return sensitivePatterns.some((pattern) => pattern.test(text))
}
