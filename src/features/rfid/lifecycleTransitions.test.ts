import { describe, expect, it } from 'vitest'
import {
  availableTransitions,
  blacklistIsForced,
  canReplace,
  LIFECYCLE_LABELS,
  LIFECYCLE_TRANSITIONS,
} from './lifecycleTransitions'

describe('availableTransitions', () => {
  it('mirrors the backend state machine', () => {
    expect(availableTransitions('ACTIVE')).toEqual(['SUSPENDED', 'LOST', 'DAMAGED', 'RETURNED', 'BLOCKED'])
    expect(availableTransitions('RETURNED')).toEqual(['ACTIVE', 'RETIRED', 'DESTROYED'])
  })

  it('treats terminal states as having no transitions', () => {
    expect(availableTransitions('RETIRED')).toEqual([])
    expect(availableTransitions('DESTROYED')).toEqual([])
  })

  it('returns nothing for an unknown or missing state', () => {
    expect(availableTransitions('WHO_KNOWS')).toEqual([])
    expect(availableTransitions(undefined)).toEqual([])
  })

  it('labels every reachable target state', () => {
    const targets = new Set(Object.values(LIFECYCLE_TRANSITIONS).flat())
    for (const target of targets) {
      expect(LIFECYCLE_LABELS[target], `missing label for ${target}`).toBeTruthy()
    }
  })
})

describe('blacklistIsForced', () => {
  it('is forced for lost and blocked only', () => {
    expect(blacklistIsForced('LOST')).toBe(true)
    expect(blacklistIsForced('BLOCKED')).toBe(true)
    expect(blacklistIsForced('DAMAGED')).toBe(false)
  })
})

describe('canReplace', () => {
  it('needs a logical card and a non-terminal state', () => {
    expect(canReplace('ACTIVE', '42')).toBe(true)
    expect(canReplace('ACTIVE', undefined)).toBe(false)
    expect(canReplace('RETIRED', '42')).toBe(false)
    expect(canReplace('DESTROYED', '42')).toBe(false)
  })
})
