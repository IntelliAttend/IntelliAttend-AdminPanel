import { describe, expect, it } from 'vitest'
import { platformErrorMessage } from './platformError'

const envelope = (error_code: string, message = 'Request failed') => ({
  response: { data: { success: false, error_code, message } },
})

describe('platformErrorMessage', () => {
  it('maps known envelope codes to friendly text', () => {
    expect(platformErrorMessage(envelope('PLATFORM_ADMIN_NOT_FOUND')))
      .toContain('Platform admin not found')
    expect(platformErrorMessage(envelope('INSTITUTION_NOT_FOUND')))
      .toContain('Institution not found')
    expect(platformErrorMessage(envelope('ID_CARD_PLATFORM_REQUIRED')))
      .toContain('ID Card platform administrator access is required.')
  })

  it('reads the FastAPI detail shape', () => {
    expect(platformErrorMessage({
      response: { data: { detail: { error_code: 'PLATFORM_ADMIN_NOT_FOUND' } } },
    })).toContain('Platform admin not found')
    expect(platformErrorMessage({
      response: { data: { detail: 'Custom failure' } },
    })).toBe('Custom failure')
    expect(platformErrorMessage({
      response: { data: { detail: { message: 'Detailed message' } } },
    })).toBe('Detailed message')
  })

  it('falls back for unknown errors', () => {
    expect(platformErrorMessage(envelope('SOMETHING_ELSE'))).toBe('SOMETHING_ELSE')
    expect(platformErrorMessage(new Error('boom'))).toBe('boom')
    expect(platformErrorMessage(undefined)).toBe('Platform request failed. Please try again.')
  })
})
