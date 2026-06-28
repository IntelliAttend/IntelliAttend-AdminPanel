export const getSubjectShortName = (name: string, code: string): string => {
  if (code) return code
  if (!name) return '—'
  const words = name.split(/\s+/)
  if (words.length <= 2) return name
  return words.map((w) => w[0]).join('').toUpperCase().slice(0, 4)
}
