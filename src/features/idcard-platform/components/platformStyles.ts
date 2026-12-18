/** Shared platform-page styling constants. Explicit radii: `borderRadius: 2.5` multiplies the theme (16px → 40px pills). */
export const platformCardSx = {
  boxShadow: 'none',
  border: '1px solid',
  borderColor: 'divider',
  borderRadius: '14px',
} as const

export const fieldSx = {
  '& .MuiOutlinedInput-root': { borderRadius: '10px' },
} as const

/** `300` → `5 min`, `3600` → `1 hr`, `90` → `90s`. */
export function formatExpiry(seconds: unknown): string {
  const value = typeof seconds === 'number' ? seconds : Number(seconds)
  if (!Number.isFinite(value) || value <= 0) return '—'
  if (value >= 3600 && value % 3600 === 0) return `${value / 3600} hr`
  if (value >= 60 && value % 60 === 0) return `${value / 60} min`
  return `${value}s`
}
