// Canonical subject short name for timetable slot cells, shared across the Admin
// Timetable and the Session Detail "Timetable Slot" sections. Prefers the
// canonical short name stored in DB (courses.short_name), otherwise derives an
// acronym from the subject name ("Deep Learning" -> "DL"). No per-subject
// mappings are hardcoded here.

const IGNORE_WORDS = ['and', 'its', 'of', 'to', 'in', 'for', 'with', 'the', 'a', 'an']

export const getSubjectShortName = (name: string, code: string, dbShortName?: string): string => {
  // Prefer the canonical short name stored in DB (courses.short_name)
  if (dbShortName && dbShortName !== 'N/A') return dbShortName
  if (!name || name === 'N/A') return code

  const words = name.split(/[\s_-]+/)
  const acronym = words
    .filter((word) => word && !IGNORE_WORDS.includes(word.toLowerCase()))
    .map((word) => {
      if (/^[IVXLCDM]+$/i.test(word) || /^\d+$/.test(word)) {
        return word
      }
      return word[0].toUpperCase()
    })
    .join('')

  return acronym || code
}