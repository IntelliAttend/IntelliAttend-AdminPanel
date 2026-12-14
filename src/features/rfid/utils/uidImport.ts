/** Parse pasted UID lists (newlines, commas, spaces or semicolons). */
export function parseUidList(raw: string, limit = 1000): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const token of raw.split(/[\s,;]+/)) {
    const uid = token.trim().toUpperCase()
    if (!uid || seen.has(uid)) continue
    seen.add(uid)
    result.push(uid)
    if (result.length >= limit) break
  }
  return result
}

export function isValidUidFormat(uid: string): boolean {
  return /^[0-9A-F]{4,32}$/.test(uid)
}
