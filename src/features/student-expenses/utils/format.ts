/** Shared Student Expenses formatting helpers. */

export const todayIso = () => {
  const now = new Date()
  return `${now.getFullYear()}-${`${now.getMonth() + 1}`.padStart(2, '0')}-${`${now.getDate()}`.padStart(2, '0')}`
}

export const monthStartIso = () => `${todayIso().slice(0, 7)}-01`

export const money = (value: number | null | undefined): string =>
  `₹ ${(value ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const shortDate = (value: string | null | undefined): string => (value ? value.slice(0, 10) : '—')

export const errorMessage = (error: unknown): string => {
  const err = error as {
    response?: { status?: number; data?: { detail?: string | { error_code?: string; message?: string } } }
    message?: string
  }
  const detail = err.response?.data?.detail
  if (typeof detail === 'string') return detail.replaceAll('_', ' ')
  if (detail?.message) return detail.message
  if (detail?.error_code) return detail.error_code.replaceAll('_', ' ')
  if (err.response?.status === 409) return 'This change conflicts with existing data. Refresh and try again.'
  return err.message ?? 'Something went wrong.'
}

export const idempotencyKey = (prefix: string) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`

export const TABLE_HEAD_SX = {
  '& th': { fontWeight: 800, bgcolor: 'action.hover', whiteSpace: 'nowrap' },
  '& td': { whiteSpace: 'nowrap' },
} as const
