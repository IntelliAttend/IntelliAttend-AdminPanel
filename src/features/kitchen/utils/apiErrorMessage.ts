interface ApiErrorLike {
  response?: {
    status?: number
    data?: unknown
  }
  code?: string
  message?: string
  config?: { url?: string }
}

/** Extract a useful server message from FastAPI's common error envelopes. */
function serverDetail(data: unknown): string | undefined {
  if (typeof data === 'string') {
    // A static host returning index.html for an unknown API path lands here.
    if (/^\s*</.test(data)) return undefined
    return data
  }
  if (!data || typeof data !== 'object') return undefined
  const obj = data as Record<string, unknown>
  const detail = obj.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    const first = detail[0] as Record<string, unknown> | undefined
    return first?.msg ? `Invalid request: ${String(first.msg)}` : 'Invalid request.'
  }
  if (detail && typeof detail === 'object') {
    const d = detail as Record<string, unknown>
    if (typeof d.message === 'string') return d.message
    if (typeof d.error_code === 'string') return d.error_code.replaceAll('_', ' ').toLowerCase()
  }
  if (typeof obj.message === 'string') return obj.message
  if (typeof obj.error_code === 'string') return obj.error_code.replaceAll('_', ' ').toLowerCase()
  return undefined
}

/**
 * Convert an API failure into an operator-friendly message.
 * Empty results are data, not errors — this function is only called for real
 * request failures, so a healthy empty database still shows the table's
 * empty-state message instead of a spurious "Network Error".
 */
export function apiErrorMessage(error: unknown): string {
  const err = (error || {}) as ApiErrorLike
  const status = err.response?.status
  const code = err.code
  const detail = serverDetail(err.response?.data)

  if (import.meta.env.DEV) {
    // Diagnostics for developers; no tokens, headers or request bodies.
    console.warn('[api-error]', {
      status,
      code,
      url: err.config?.url,
      message: err.message,
    })
  }

  if (status === 401) return 'Your session has expired. Please sign in again.'
  if (status === 403) return 'You do not have permission to view this data.'
  if (status === 404) return 'The API endpoint was not found. Check the backend configuration.'
  if (status === 422) return detail ? `Invalid request: ${detail}` : 'The request was rejected as invalid.'
  if (status === 503) return detail || 'The backend is unavailable. Check the database connection and try again.'
  if (status !== undefined && status >= 500) {
    return detail || 'The backend reported a server error. Please retry or contact an administrator.'
  }

  if (code === 'ERR_NETWORK' || code === 'ERR_CONNECTION_REFUSED') {
    const configured = Boolean(import.meta.env.VITE_API_BASE_URL?.trim())
    if (!configured) {
      return 'API URL is not configured. Set VITE_API_BASE_URL and restart the frontend.'
    }
    return 'Backend server unavailable. Check that the API server is running and reachable.'
  }
  if (code === 'ECONNABORTED') return 'The backend took too long to respond. Please retry.'

  if (detail) return detail
  if (err.message) return err.message
  return 'Request failed. Please retry.'
}
