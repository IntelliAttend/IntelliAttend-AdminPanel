import { describe, expect, it } from 'vitest'
import { normalizeRevealDelay } from '@shared/lib/revealDelay'

describe('normalizeRevealDelay', () => {
  it('passes through second-based delays untouched', () => {
    expect(normalizeRevealDelay(0)).toBe(0)
    expect(normalizeRevealDelay(0.05)).toBe(0.05)
    expect(normalizeRevealDelay(0.33)).toBe(0.33)
    expect(normalizeRevealDelay(2)).toBe(2)
  })

  it('treats millisecond-style values as milliseconds', () => {
    // Regression: callers passed 40..200 (intended ms) into a seconds API,
    // leaving sections invisible for 40-200 seconds.
    expect(normalizeRevealDelay(40)).toBe(0.04)
    expect(normalizeRevealDelay(80)).toBe(0.08)
    expect(normalizeRevealDelay(140)).toBe(0.14)
    expect(normalizeRevealDelay(200)).toBe(0.2)
  })
})
