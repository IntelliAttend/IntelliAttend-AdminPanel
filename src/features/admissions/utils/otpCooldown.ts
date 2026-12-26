/** Per-phone guardian OTP cooldown/attempt state, persisted across refreshes. */

export const MAX_OTP_ATTEMPTS = 3
export const OTP_LOCKOUT_MS = 15 * 60_000

export interface OtpCooldownState {
  resendUntil: number
  expiresAt: number
  attempts: number
  lockedUntil: number
}

export const EMPTY_OTP_STATE: OtpCooldownState = {
  resendUntil: 0,
  expiresAt: 0,
  attempts: 0,
  lockedUntil: 0,
}

function otpKey(phone: string): string {
  return `admissions:wizard:otp:${phone.replace(/\D/g, '')}`
}

export function loadOtpState(phone: string): OtpCooldownState {
  try {
    const raw = localStorage.getItem(otpKey(phone))
    if (!raw) return { ...EMPTY_OTP_STATE }
    const parsed = JSON.parse(raw) as Partial<OtpCooldownState>
    return {
      resendUntil: typeof parsed.resendUntil === 'number' ? parsed.resendUntil : 0,
      expiresAt: typeof parsed.expiresAt === 'number' ? parsed.expiresAt : 0,
      attempts: typeof parsed.attempts === 'number' ? parsed.attempts : 0,
      lockedUntil: typeof parsed.lockedUntil === 'number' ? parsed.lockedUntil : 0,
    }
  } catch {
    return { ...EMPTY_OTP_STATE }
  }
}

export function saveOtpState(phone: string, state: OtpCooldownState): void {
  try {
    localStorage.setItem(otpKey(phone), JSON.stringify(state))
  } catch {
    // Storage unavailable — in-memory state still works for this session.
  }
}

export function clearOtpState(phone: string): void {
  try {
    localStorage.removeItem(otpKey(phone))
  } catch {
    // Storage unavailable — nothing to clear.
  }
}

export function secondsUntil(timestamp: number, now: number): number {
  return Math.max(0, Math.ceil((timestamp - now) / 1000))
}
