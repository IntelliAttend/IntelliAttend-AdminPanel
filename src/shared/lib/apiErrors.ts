/** Surface backend errors as plain sentences, never raw dumps.
 *
 * Backend error bodies arrive in a few shapes:
 *  - { success:false, error_code, message }            (global handler)
 *  - { detail: { error_code, message } }               (domain handlers)
 *  - { detail: [ { loc, msg } ] }                      (Pydantic 422)
 *  - plain string detail
 * Raw Pydantic text ("Input should be a valid dictionary...") and dict-repr
 * messages ("{'error_code': 'HANDOVER_GATE_BLOCKED'}") must never reach the
 * operator. Known error codes get a sentence + next step; field arrays are
 * rendered as "field.path: problem" with the common raw phrases humanised.
 */

const ERROR_CODE_HINTS: Record<string, string> = {
  HANDOVER_GATE_BLOCKED:
    'Finish publishing first: lock the onboarding snapshot and issue credentials at the Publish step before creating accounts.',
  TENANT_SUSPENDED: 'This tenant is suspended, so this action is blocked.',
  SETTING_LOCKED:
    'This setting was locked when the tenant was handed over and can no longer be changed.',
  MFA_REQUIRED: 'Multi-factor authentication must be enrolled before using the platform console.',
  PLATFORM_AUDIT_REQUIRED: 'This action needs an audit record and could not be completed safely. Please retry or contact support.',
  PLATFORM_REQUIRED: 'No platform admin record exists for this user.',
  RAW_SECRET_REJECTED:
    'Secrets must be stored as vault references (for example env://PAYMENT_KEY), never pasted here.',
  GATES_NOT_CLEARED: 'The onboarding gates are not fully satisfied yet — see the highlighted items.',
  BOARD_NOT_FOUND: 'This board no longer exists in the fleet registry.',
  ROOM_NOT_FOUND: 'That room no longer exists.',
  ROOM_TENANT_MISMATCH: 'That room belongs to a different tenant and cannot be assigned to this board.',
  ROOM_NOT_ACTIVE: 'That room is not active.',
  BOARD_STATUS_INVALID: 'Board status must be active or deactivated.',
  BOARD_DEACTIVATED: 'This board is deactivated — activate it before issuing commands.',
  BOARD_COMMAND_INVALID: 'Unsupported board command.',
  BOARD_COMMAND_NOT_FOUND: 'That command no longer exists for this board.',
}

function humaniseFieldMessage(msg: string): string {
  if (/valid dictionary or object/.test(msg)) return 'is required (missing or not uploaded yet)'
  if (/valid datetime or date/.test(msg)) return 'needs a valid date and time'
  if (/Field required/.test(msg)) return 'is required'
  if (/valid string/.test(msg)) return 'must be text'
  if (/valid integer/.test(msg)) return 'must be a whole number'
  if (/valid boolean/.test(msg)) return 'must be on/off'
  if (/too short/.test(msg)) return 'needs a valid date and time'
  return msg
}

export function apiErrorDetail(error: unknown, fallback: string): string {
  const data = (error as { response?: { data?: Record<string, unknown>; status?: number } })?.response?.data
  if (!data) {
    const message = (error as { message?: string })?.message
    // Network/CORS failures land here with no response at all. Say so plainly
    // instead of echoing a bare axios line the operator cannot act on.
    if (!message || /^Request failed with status code/.test(message) || /Network Error/i.test(message)) {
      return `${fallback} The request did not reach the server — check your connection and try again.`
    }
    return message
  }
  if (data.error === 'service_unavailable') {
    return 'The server is temporarily unavailable (a dependency failed) — please retry in a few seconds.'
  }
  const detail = data.detail ?? data.message ?? data.error_code
  const code = typeof data.error_code === 'string'
    ? data.error_code
    : (detail && typeof detail === 'object' && !Array.isArray(detail) &&
       typeof (detail as Record<string, unknown>).error_code === 'string'
        ? (detail as Record<string, unknown>).error_code as string
        : '')
  if (code && ERROR_CODE_HINTS[code]) return ERROR_CODE_HINTS[code]
  if (Array.isArray(detail)) {
    const parts = detail.map((d) => {
      const item = d as { loc?: unknown[]; msg?: string }
      const field = Array.isArray(item.loc)
        ? item.loc.filter((p) => p !== 'body').join('.')
        : ''
      return `${field ? `${field}: ` : ''}${humaniseFieldMessage(item.msg ?? String(d))}`
    })
    return parts.length ? parts.join('; ') : fallback
  }
  if (typeof detail === 'string') {
    // Guard against dict-repr leakage from handlers that stringified a dict.
    if (/^\{['"]?error_code/.test(detail)) {
      return code ? (ERROR_CODE_HINTS[code] ?? `Request failed (${code}).`) : fallback
    }
    return detail
  }
  if (detail && typeof detail === 'object' && typeof (detail as Record<string, unknown>).message === 'string') {
    return (detail as Record<string, string>).message
  }
  return code ? `Request failed (${code}).` : fallback
}
