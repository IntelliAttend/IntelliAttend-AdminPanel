import { describe, expect, it } from 'vitest'
import { errorMessage } from './format'

describe('errorMessage', () => {
  it('preserves a safe server-provided detail string', () => {
    const error = { response: { status: 409, data: { detail: 'voucher_number_already_exists' } } }
    expect(errorMessage(error)).toBe('voucher number already exists')
  })

  it('preserves a safe server-provided message', () => {
    const error = { response: { status: 400, data: { detail: { message: 'Choose a different supplier.' } } } }
    expect(errorMessage(error)).toBe('Choose a different supplier.')
  })

  it('uses a clear conflict message when a 409 has no safe detail', () => {
    const error = { response: { status: 409, data: {} }, message: 'Request failed with status code 409' }
    expect(errorMessage(error)).toBe('This change conflicts with existing data. Refresh and try again.')
  })

  it('falls back to the transport message for other failures', () => {
    const error = { message: 'Network Error' }
    expect(errorMessage(error)).toBe('Network Error')
  })
})
