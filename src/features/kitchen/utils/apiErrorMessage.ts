export function apiErrorMessage(error: unknown): string {
  const err = error as {
    response?: { data?: { detail?: string | { error_code?: string; message?: string } } }
    message?: string
  }
  const detail = err.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (detail?.message) return detail.message
  if (detail?.error_code) return detail.error_code.replaceAll('_', ' ').toLowerCase()
  return err.message || 'Request failed'
}
