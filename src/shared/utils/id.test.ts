import { afterEach, describe, expect, it, vi } from 'vitest'
import { newId } from './id'

describe('newId', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('uses crypto.randomUUID when available', () => {
    const randomUUID = vi.fn(() => '11111111-2222-4333-8444-555555555555')
    vi.stubGlobal('crypto', { randomUUID, getRandomValues: vi.fn() })

    expect(newId()).toBe('11111111-2222-4333-8444-555555555555')
    expect(randomUUID).toHaveBeenCalledOnce()
  })

  it('falls back to getRandomValues in non-secure contexts', () => {
    const getRandomValues = vi.fn((bytes: Uint8Array) => {
      bytes.set([0x12, 0x34, 0x56, 0x78, 0x9a, 0xbc, 0xde, 0xf0, 0x11, 0x22, 0x33, 0x44, 0x55, 0x66, 0x77, 0x88])
      return bytes
    })
    vi.stubGlobal('crypto', { getRandomValues })

    const id = newId()
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(getRandomValues).toHaveBeenCalledOnce()
  })

  it('throws when no secure random source is available', () => {
    vi.stubGlobal('crypto', undefined)
    expect(() => newId()).toThrow('Secure random number generation is unavailable')
  })
})
