/** Friendly messages for platform API failures (envelope and FastAPI detail shapes). */

const FRIENDLY_ERRORS: Record<string, string> = {
  ID_CARD_PLATFORM_REQUIRED: 'ID Card platform administrator access is required.',
  PLATFORM_ADMIN_NOT_FOUND: 'Platform admin not found. Check the ID — it must be an existing platform admin (pa_…).',
  INSTITUTION_NOT_FOUND: 'Institution not found. Check the ID and try again.',
  FEATURE_NOT_FOUND: 'Feature not found.',
}

export function platformErrorMessage(error: unknown): string {
  const data = (error as { response?: { data?: unknown } })?.response?.data as
    | { detail?: { message?: string; error_code?: string } | string; error_code?: string; message?: string }
    | undefined
  const detail = data?.detail
  // Global handler envelope: { success:false, error_code, message }.
  const code = data?.error_code ?? (typeof detail === 'object' ? detail?.error_code : undefined)
  if (code && FRIENDLY_ERRORS[code]) return FRIENDLY_ERRORS[code]
  if (typeof detail === 'string') return detail
  if (typeof detail === 'object' && detail?.message) return detail.message
  if (code) return code
  if (data?.message && data.message !== 'Request failed') return data.message
  if (error instanceof Error && error.message && !error.message.startsWith('Request failed')) return error.message
  return 'Platform request failed. Please try again.'
}
