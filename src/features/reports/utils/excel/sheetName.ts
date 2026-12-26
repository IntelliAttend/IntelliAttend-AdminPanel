/**
 * UI-023: Excel sheet titles cannot contain : \ / ? * [ ] and must be
 * unique within a workbook (case-insensitive). Raw section names like
 * 'CSE:II-A' or two sections sharing a 31-char prefix used to throw.
 */

const INVALID_CHARS = /[:\\/?*[\]]/g

export function safeSheetName(raw: string, used: Set<string>): string {
  const cleaned = String(raw || '')
    .replace(INVALID_CHARS, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 31)
  const base = cleaned || 'Sheet'
  let name = base
  let counter = 2
  while (used.has(name.toLowerCase())) {
    const suffix = ` (${counter++})`
    name = `${base.slice(0, 31 - suffix.length)}${suffix}`
  }
  used.add(name.toLowerCase())
  return name
}

export function usedSheetNames(workbook: { worksheets: Array<{ name: string }> }): Set<string> {
  return new Set(workbook.worksheets.map((w) => w.name.toLowerCase()))
}
