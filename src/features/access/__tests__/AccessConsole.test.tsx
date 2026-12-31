import { describe, it, expect } from 'vitest'
import { formatAccessError } from '../api/accessApi'

describe('formatAccessError', () => {
  it('maps error codes', () => {
    expect(formatAccessError({ response: { data: { detail: { error_code: 'EMAIL_EXISTS' } } } })).toBe('A user with this email already exists.')
    expect(formatAccessError({ response: { data: { detail: 'boom' } } })).toBe('boom')
  })
})

describe('access types', () => {
  it('formatAccessError maps new codes', () => {
    expect(formatAccessError({ response: { data: { detail: { error_code: 'CONFIRMATION_REQUIRED' } } } })).toContain('confirmation')
  })
})
