import { useEffect, useRef, useState } from 'react'
import { Button, Chip, Stack, TextField, Typography } from '@mui/material'
import { CheckCircle2, Send } from 'lucide-react'

import {
  useSendAdmissionGuardianOtp,
  useSendGuardianOtp,
  useVerifyAdmissionGuardianOtp,
  useVerifyGuardianOtp,
} from '../hooks/useAdmissions'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import {
  clearOtpState,
  EMPTY_OTP_STATE,
  loadOtpState,
  MAX_OTP_ATTEMPTS,
  OTP_LOCKOUT_MS,
  saveOtpState,
  secondsUntil,
  type OtpCooldownState,
} from '../utils/otpCooldown'

type Notify = (message: string, severity: 'success' | 'error') => void

interface Props {
  /** Guardian phone to display (admission mode: the admission's stored phone). */
  phone?: string | null
  /** When set, OTPs are bound to this admission server-side (approval dialog). */
  admissionId?: string
  /** Message personalisation for the phone-only (wizard) mode. */
  parentName?: string
  studentName?: string
  /** Server verified stamp; truthy means already verified. */
  verifiedAt?: string | null
  disabled?: boolean
  notify?: Notify
  onVerified?: (verifiedAt: string) => void
  onVerifiedChange?: (verified: boolean) => void
  /** Phone-only mode: let the operator change the number after verifying. */
  onReset?: () => void
}

function formatCountdown(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

/** Compact WhatsApp OTP send/verify block shared by the wizard and approval dialog. */
export default function GuardianOtpVerification({
  phone,
  admissionId,
  parentName,
  studentName,
  verifiedAt,
  disabled,
  notify,
  onVerified,
  onVerifiedChange,
  onReset,
}: Props) {
  const sendPhoneOtp = useSendGuardianOtp()
  const verifyPhoneOtp = useVerifyGuardianOtp()
  const sendAdmissionOtp = useSendAdmissionGuardianOtp()
  const verifyAdmissionOtp = useVerifyAdmissionGuardianOtp()

  const targetPhone = (phone ?? '').trim()
  const [code, setCode] = useState('')
  const [verified, setVerified] = useState(Boolean(verifiedAt))
  const [otp, setOtp] = useState<OtpCooldownState>(() => loadOtpState(targetPhone))
  const [now, setNow] = useState(() => Date.now())
  const [localError, setLocalError] = useState<string | null>(null)
  const prevPhone = useRef(targetPhone)

  const reportError = (message: string) => {
    if (notify) notify(message, 'error')
    else setLocalError(message)
  }
  const reportSuccess = (message: string) => {
    if (notify) notify(message, 'success')
    else setLocalError(null)
  }

  useEffect(() => {
    if (verifiedAt) {
      setVerified(true)
      onVerifiedChange?.(true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verifiedAt])

  // Changing the number immediately clears its OTP/cooldown state; the new
  // number gets its own persisted window (normally empty, so sending is open).
  useEffect(() => {
    if (prevPhone.current !== targetPhone) {
      clearOtpState(prevPhone.current)
      prevPhone.current = targetPhone
      setOtp(loadOtpState(targetPhone))
      setCode('')
      setVerified(false)
      setLocalError(null)
      onVerifiedChange?.(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetPhone])

  useEffect(() => {
    if (verified || !(otp.resendUntil || otp.expiresAt || otp.lockedUntil)) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [verified, otp.resendUntil, otp.expiresAt, otp.lockedUntil])

  const sending = sendPhoneOtp.isPending || sendAdmissionOtp.isPending
  const verifying = verifyPhoneOtp.isPending || verifyAdmissionOtp.isPending
  const resendIn = secondsUntil(otp.resendUntil, now)
  const expiresIn = secondsUntil(otp.expiresAt, now)
  const lockIn = secondsUntil(otp.lockedUntil, now)
  const locked = lockIn > 0
  const expired = otp.expiresAt > 0 && expiresIn === 0
  const attemptsLeft = Math.max(0, MAX_OTP_ATTEMPTS - otp.attempts)
  const codeActive = otp.expiresAt > now
  const canSend = !disabled && !sending && resendIn === 0 && !locked && Boolean(targetPhone)
  const canVerify = !disabled && !verifying && !locked && !expired && code.length === 6

  const handleSend = async () => {
    setLocalError(null)
    try {
      const result = admissionId
        ? await sendAdmissionOtp.mutateAsync(admissionId)
        : await sendPhoneOtp.mutateAsync({ phone: targetPhone, parentName, studentName })
      const sentAt = Date.now()
      const next: OtpCooldownState = {
        resendUntil: sentAt + (result.resend_after_seconds ?? 60) * 1000,
        expiresAt: sentAt + (result.expires_in_seconds ?? 600) * 1000,
        attempts: 0,
        lockedUntil: 0,
      }
      setOtp(next)
      setNow(Date.now())
      setCode('')
      saveOtpState(targetPhone, next)
      reportSuccess('OTP sent on WhatsApp.')
    } catch (e: unknown) {
      reportError(apiErrorDetail(e, 'Could not send the WhatsApp code.'))
    }
  }

  const handleVerify = async () => {
    setLocalError(null)
    try {
      const result = admissionId
        ? await verifyAdmissionOtp.mutateAsync({ admissionId, code })
        : await verifyPhoneOtp.mutateAsync({ phone: targetPhone, code })
      setVerified(true)
      setOtp({ ...EMPTY_OTP_STATE })
      clearOtpState(targetPhone)
      onVerifiedChange?.(true)
      onVerified?.(result.verified_at)
      reportSuccess('Phone verified on WhatsApp.')
    } catch (e: unknown) {
      const message = apiErrorDetail(e, 'Verification failed.')
      if (/^Incorrect code/.test(message)) {
        const attempts = otp.attempts + 1
        const next: OtpCooldownState = {
          ...otp,
          attempts,
          lockedUntil: attempts >= MAX_OTP_ATTEMPTS ? Date.now() + OTP_LOCKOUT_MS : 0,
        }
        setOtp(next)
        saveOtpState(targetPhone, next)
      }
      reportError(message)
    }
  }

  const handleReset = () => {
    clearOtpState(targetPhone)
    setOtp({ ...EMPTY_OTP_STATE })
    setVerified(false)
    setCode('')
    setLocalError(null)
    onVerifiedChange?.(false)
    onReset?.()
  }

  if (verified) {
    return (
      <Stack direction="row" spacing={1} alignItems="center">
        <Chip icon={<CheckCircle2 size={14} />} label="Verified" color="success" size="small" />
        {onReset && (
          <Button size="small" variant="text" onClick={handleReset}>
            Change number
          </Button>
        )}
      </Stack>
    )
  }

  return (
    <Stack spacing={1} aria-live="polite">
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
        <Button
          size="small"
          variant="outlined"
          startIcon={<Send size={14} />}
          sx={{ whiteSpace: 'nowrap' }}
          disabled={!canSend}
          onClick={() => void handleSend()}
        >
          {sending ? 'Sending…' : codeActive ? 'Resend OTP' : 'Send OTP'}
        </Button>
        {resendIn > 0 && (
          <Typography variant="caption" color="text.secondary">Retry in {resendIn}s</Typography>
        )}
        {locked && (
          <Typography variant="caption" color="error">
            Too many attempts — retry in {Math.ceil(lockIn / 60)} min
          </Typography>
        )}
      </Stack>

      {localError && !notify && (
        <Typography variant="caption" color="error">{localError}</Typography>
      )}
      {expired && (
        <Typography variant="caption" color="error">Code expired — send a new one.</Typography>
      )}

      {codeActive && (
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          <TextField
            size="small"
            label="OTP code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            placeholder="6-digit code"
            disabled={disabled || locked}
            sx={{ width: 150 }}
            slotProps={{ htmlInput: { inputMode: 'numeric', autoComplete: 'one-time-code', maxLength: 6 } }}
          />
          <Button
            size="small"
            variant="contained"
            sx={{ whiteSpace: 'nowrap' }}
            disabled={!canVerify}
            onClick={() => void handleVerify()}
          >
            {verifying ? 'Verifying…' : 'Verify'}
          </Button>
          <Typography variant="caption" color="text.secondary">
            Expires in {formatCountdown(expiresIn)}
            {attemptsLeft < MAX_OTP_ATTEMPTS && !locked ? ` · ${attemptsLeft} left` : ''}
          </Typography>
        </Stack>
      )}
    </Stack>
  )
}
