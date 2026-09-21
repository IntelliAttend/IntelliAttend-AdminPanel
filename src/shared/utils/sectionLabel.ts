// Canonical section display label, shared across the Admin/Faculty UI.
// Turns a raw section identifier such as "CSE-AIML-A_2026" into the
// human-readable "IV CSE AIML A" (study year from the graduation year, then
// department tokens, then the section letter). The underlying section id is
// never changed — this is display-only.

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V']
const CURRENT_YEAR = new Date().getFullYear()

// Backend graduation-year -> study year, e.g. 2026 -> IV, 2028 -> III, 2029 -> II.
// A 4-digit year that resolves above IV is the current final-year batch, so it is
// capped at IV (never rendered as a fifth year).
export function sectionStudyYear(sectionId: string | null | undefined): number | null {
  const raw = String(sectionId ?? '')
  const yearMatch = raw.match(/[_-]?(\d{4})$/)
  if (!yearMatch) return null
  const studyYear = CURRENT_YEAR - Number(yearMatch[1]) + 5
  if (studyYear < 1) return null
  return Math.min(studyYear, 4)
}

const sectionLabelTokens = (raw: string): string[] =>
  raw
    .replace(/[_-]?(\d{4})$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)

const sectionRoman = (sectionId: string, codeDigit: string): string => {
  const digitStudyYear = Number(codeDigit)
  if (digitStudyYear >= 1 && digitStudyYear <= 4) return ROMAN[digitStudyYear]
  const studyYear = sectionStudyYear(sectionId)
  return studyYear ? ROMAN[studyYear] : ''
}

export const formatSectionLabel = (sectionId: string | null | undefined): string => {
  if (!sectionId) return '—'
  const raw = String(sectionId)
  const nameTokens = sectionLabelTokens(raw)
  if (nameTokens.length === 0) return raw

  let dept: string
  let letter: string
  let codeDigit = ''

  if (nameTokens.length > 1) {
    const last = nameTokens[nameTokens.length - 1]
    codeDigit = (last.match(/^(\d+)/) || [])[1] || ''
    letter = last.replace(/^\d+/, '')
    dept = nameTokens.slice(0, -1).join(' ')
  } else {
    const bare = nameTokens[0] || ''
    letter = bare.replace(/^\d+/, '')
    codeDigit = (bare.match(/^(\d+)/) || [])[1] || ''
    dept = ''
  }

  const roman = sectionRoman(raw, codeDigit)
  return [roman, dept, letter].filter(Boolean).join(' ') || raw
}
