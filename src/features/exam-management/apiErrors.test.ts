import { describe, expect, it } from 'vitest'
import { apiErrorCode, apiErrorMessage, apiErrorStatus } from './types'

/** A shape like the app's global error handler: flat `error_code`/`message`. */
const flatError = {
  response: {
    status: 403,
    data: { success: false, error_code: 'ASSIGNMENT_REVOKED', message: 'This assignment has been revoked' },
  },
}

/** A shape like the exam module `_fail`: nested under `detail`. */
const nestedError = {
  response: { status: 409, data: { detail: { error_code: 'STALE_DRAFT', message: 'Draft changed' } } },
}

describe('apiErrorCode', () => {
  it('reads a flat top-level error_code', () => {
    expect(apiErrorCode(flatError)).toBe('ASSIGNMENT_REVOKED')
  })

  it('reads a nested detail error_code', () => {
    expect(apiErrorCode(nestedError)).toBe('STALE_DRAFT')
  })

  it('returns null when there is no code', () => {
    expect(apiErrorCode({ response: { data: { message: 'nope' } } })).toBeNull()
    expect(apiErrorCode(new Error('boom'))).toBeNull()
  })
})

describe('apiErrorMessage', () => {
  it('prefers a flat message over the axios message', () => {
    expect(apiErrorMessage({ ...flatError, message: 'Request failed with status code 403' })).toBe(
      'This assignment has been revoked',
    )
  })

  it('reads a nested detail message', () => {
    expect(apiErrorMessage(nestedError)).toBe('Draft changed')
  })

  it('falls back to the axios message and then the given fallback', () => {
    expect(apiErrorMessage({ message: 'network down' }, 'fallback')).toBe('network down')
    expect(apiErrorMessage({}, 'fallback')).toBe('fallback')
  })
})

describe('apiErrorStatus', () => {
  it('returns the status code when present', () => {
    expect(apiErrorStatus(flatError)).toBe(403)
    expect(apiErrorStatus({})).toBeNull()
  })
})
