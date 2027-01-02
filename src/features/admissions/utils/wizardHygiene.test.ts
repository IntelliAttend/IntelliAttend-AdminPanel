import { beforeEach, describe, expect, it } from 'vitest'
import { digitsOnly, formatAdmissionService, naturalCompare, sortNatural, todayIso } from './wizardHygiene'
import { clearOtpState, EMPTY_OTP_STATE, loadOtpState, saveOtpState, secondsUntil } from './otpCooldown'

describe('admission wizard hygiene', () => {
  it('sorts classes in natural numeric order', () => {
    const classes = ['Class 10', 'Class 2', 'Class 1', 'Class 9']
    expect([...classes].sort(naturalCompare)).toEqual(['Class 1', 'Class 2', 'Class 9', 'Class 10'])
    expect(sortNatural(classes, (c) => c)).toEqual(['Class 1', 'Class 2', 'Class 9', 'Class 10'])
  })

  it('formats configured admission service labels without altering values', () => {
    expect(formatAdmissionService('DayScholar')).toBe('Day Scholar')
    expect(formatAdmissionService('SemiResidential')).toBe('Semi-Residential')
    expect(formatAdmissionService('Semi-Residential')).toBe('Semi-Residential')
    expect(formatAdmissionService('Residential')).toBe('Residential')
    expect(formatAdmissionService('Transport')).toBe('Transport')
  })

  it('strips non-digits and caps phone/pincode length', () => {
    expect(digitsOnly('+91 98765-43210', 15)).toBe('919876543210')
    expect(digitsOnly('500 081', 6)).toBe('500081')
  })

  it('defaults admission date to local YYYY-MM-DD', () => {
    expect(todayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })
})

describe('per-phone OTP cooldown state', () => {
  const store = new Map<string, string>()
  beforeEach(() => {
    store.clear()
    const memoryStorage: Storage = {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => { store.set(k, v) },
      removeItem: (k) => { store.delete(k) },
      clear: () => store.clear(),
      key: (i) => [...store.keys()][i] ?? null,
      get length() { return store.size },
    }
    Object.defineProperty(globalThis, 'localStorage', { value: memoryStorage, configurable: true })
  })

  it('persists cooldown independently per phone number', () => {
    const state = { ...EMPTY_OTP_STATE, resendUntil: Date.now() + 60_000, attempts: 2 }
    saveOtpState('9876543210', state)
    expect(loadOtpState('9876543210')).toEqual(state)
    expect(loadOtpState('9123456789')).toEqual({ ...EMPTY_OTP_STATE })
    clearOtpState('9876543210')
    expect(loadOtpState('9876543210')).toEqual({ ...EMPTY_OTP_STATE })
  })

  it('computes remaining countdown seconds', () => {
    expect(secondsUntil(10_000, 3_000)).toBe(7)
    expect(secondsUntil(3_000, 10_000)).toBe(0)
  })
})
