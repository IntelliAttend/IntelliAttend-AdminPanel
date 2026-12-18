import { describe, expect, it } from 'vitest'
import { detailToString, normaliseApiError } from './apiError'

describe('UI-003 API error normalisation', () => {
  it('keeps string detail as-is', () => {
    expect(detailToString('Delete failed: in use')).toBe('Delete failed: in use')
  })

  it('turns FastAPI 422 arrays into field: message lines', () => {
    const detail = [
      { loc: ['body', 'dob'], msg: 'Input should be a valid date' },
      { loc: ['body', 'email'], msg: 'value is not a valid email address' },
    ]
    expect(detailToString(detail)).toBe(
      'dob: Input should be a valid date\nemail: value is not a valid email address',
    )
  })

  it('turns object detail into a readable message', () => {
    expect(detailToString({ error_code: 'X', message: 'No access' })).toBe('No access')
    expect(detailToString({ error_code: 'X' })).toContain('error_code')
  })

  it('normalises an axios error', () => {
    expect(
      normaliseApiError({ response: { data: { detail: [{ loc: ['body', 'x'], msg: 'bad' }] } } }),
    ).toBe('x: bad')
    expect(normaliseApiError({ response: { data: { detail: 'plain' } } })).toBe('plain')
    expect(normaliseApiError(null)).toBe('Request failed')
  })
})
