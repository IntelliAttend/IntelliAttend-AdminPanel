/** Extract a readable message from an Axios/FastAPI error response. */
export const apiErrorMessage = (error: unknown): string => {
  const err = error as { response?: { data?: { detail?: unknown } } }
  const detail = err.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (detail && typeof detail === 'object') return JSON.stringify(detail)
  return 'Request failed'
}
