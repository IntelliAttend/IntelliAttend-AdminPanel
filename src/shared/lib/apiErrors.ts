/** Surface backend error_code/detail instead of a bare Axios status line. */
export function apiErrorDetail(error: unknown, fallback: string): string {
  const data = (error as { response?: { data?: Record<string, unknown>; status?: number } })?.response?.data
  if (!data) {
    const message = (error as { message?: string })?.message
    return message && !/^Request failed with status code/.test(message) ? message : fallback
  }
  const detail = data.detail ?? data.message ?? data.error_code
  let text: string
  if (typeof detail === 'string') text = detail
  else if (Array.isArray(detail)) text = detail.map((d) => (d as { msg?: string })?.msg ?? String(d)).join('; ')
  else if (detail && typeof detail === 'object') text = JSON.stringify(detail)
  else text = fallback
  const code = typeof data.error_code === 'string' ? ` [${data.error_code}]` : ''
  const status = (error as { response?: { status?: number } })?.response?.status
  const prefix = status ? `${status}: ` : ''
  return `${prefix}${text}${code}`
}
