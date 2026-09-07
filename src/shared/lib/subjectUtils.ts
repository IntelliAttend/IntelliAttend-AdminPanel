export const getSubjectShortName = (name: string, code: string): string => {
  if (!name || name === 'N/A') return code || '—'

  const ignoreWords = ['and', 'its', 'of', 'to', 'in', 'for', 'with', 'the', 'a', 'an']
  const words = name.split(/[\s_-]+/)
  const acronym = words
    .filter(word => word && !ignoreWords.includes(word.toLowerCase()))
    .map(word => {
      if (/^[IVXLCDM]+$/i.test(word) || /^\d+$/.test(word)) {
        return word
      }
      return word[0].toUpperCase()
    })
    .join('')

  return acronym || code || '—'
}
