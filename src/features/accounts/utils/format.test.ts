import { describe, expect, it } from 'vitest'
import { money, shortDate } from './format'

describe('accounts format helpers', () => {
  it('formats INR with en-IN grouping and two decimals', () => {
    expect(money(23468)).toContain('23,468.00')
    expect(money(1150.5)).toContain('1,150.50')
    expect(money(0)).toContain('0.00')
  })

  it('rounds to two decimals', () => {
    expect(money(10.126)).toContain('10.13')
  })

  it('treats null/undefined as zero instead of NaN', () => {
    expect(money(null)).toContain('0.00')
    expect(money(undefined)).toContain('0.00')
  })

  it('shortDate slices ISO timestamps and falls back for empty values', () => {
    expect(shortDate('2026-12-17T10:00:00Z')).toBe('2026-12-17')
    expect(shortDate(null)).toBe('—')
    expect(shortDate(undefined)).toBe('—')
  })
})
