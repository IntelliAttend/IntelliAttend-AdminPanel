import { useEffect, useRef, useState } from 'react'
import { Alert, Box, Button, Chip, Stack, TextField, Typography } from '@mui/material'
import { CheckCircle2, Send } from 'lucide-react'

import { useSendEmployeePhoneOtp, useVerifyEmployeePhoneOtp } from '../api'
import { apiErrorDetail } from '@shared/lib/apiErrors'

type Notify = (message: string, severity: 'success' | 'error') => void

interface Props {
  /** Employee mobile to display/verify (phone-only mode, like the
   * admission wizard's guardian block). */
  phone?: string | null
  /** Message personalisation for the OTP WhatsApp text. */
  employeeName?: string
  /** Server verified stamp; truthy means already verified. */
  verifiedAt?: string | null
  disabled?: boolean
  notify?: Notify
  onVerified?: (verifiedAt: string) => void
  onVerifiedChange?: (verified: boolean) => void
  /** Let the operator change the number after verifying. */
  onReset?: () => void
}

function formatCountdown(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

/**
 * WhatsApp OTP send/verify block for the Enroll Employee wizard — same
 * process/UI as GuardianOtpVerification in New Admission. All OTP
 * generation/validation happens on the server (purpose=employee_phone);
 * `delivery_status: "accepted"` is shown honestly as accepted, never
 * as delivered. A verified stamp is consumed single-use at enroll time.
 */
export default function EmployeePhoneOtpVerification({
  phone,
  employeeName,
  verifiedAt,
  disabled,
  notify,
  onVerified,
  onVerifiedChange,
  onReset,
}: Props) {
  const sendPhoneOtp = useSendEmployeePhoneOtp()
  const verifyPhoneOtp = useVerifyEmployeePhoneOtp()

  const [code, setCode] = useState('')
  const [sent, setSent] = useState(false)
  const [verified, setVerified] = useState(Boolean(verifiedAt))
  const [resendIn, setResendIn] = useState(0)
  const [expiresIn, setExpiresIn] = useState(0)
  const [expired, setExpired] = useState(false)
  const [deliveryStatus, setDeliveryStatus] = useState<string | null>(null)
  const [maskedPhone, setMaskedPhone] = useState<string | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)
  const [slowSend, setSlowSend] = useState(false)
  const prevPhone = useRef(phone)

  const reportError = (e: unknown, fallback: string) => {
    const message = apiErrorDetail(e, fallback)
    if (notify) notify(message, 'error')
    else setLocalError(message)
  }
  const reportSuccess = (message: string) => {
    if (notify) notify(message, 'success')
    else setLocalError(null)
  }

  // Editing the phone invalidates any sent code (same as guardian block).
  useEffect(() => {
    if (prevPhone.current !== phone) {
      prevPhone.current = phone
      setSent(false)
      setCode('')
      setExpired(false)
      setDeliveryStatus(null)
      if (verified) {
        setVerified(false)
        onVerifiedChange?.(false)
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone])

  // One-second countdowns for resend cooldown + code expiry.
  useEffect(() => {
    if (!sent || verified) return
    const timer = window.setInterval(() => {
      setResendIn((s) => Math.max(0, s - 1))
      setExpiresIn((s) => {
        if (s <= 1) {
          setExpired(true)
          return 0
        }
        return s - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [sent, verified])

  const sending = sendPhoneOtp.isPending
  const verifying = verifyPhoneOtp.isPending
  const targetPhone = (phone ?? '').trim()
  const canSend = !disabled && !sending && resendIn <= 0 && Boolean(targetPhone)

  const handleSend = async () => {
    setLocalError(null)
    setSlowSend(false)
    const slowTimer = window.setTimeout(() => setSlowSend(true), 6000)
    try {
      const result = await sendPhoneOtp.mutateAsync({ phone: targetPhone, employeeName })
      setSent(true)
      setExpired(false)
      setCode('')
      setResendIn(result.resend_after_seconds ?? 30)
      setExpiresIn(result.expires_in_seconds ?? 600)
      setDeliveryStatus(result.delivery_status ?? null)
      setMaskedPhone(result.masked_phone ?? null)
      reportSuccess(
        `Verification code accepted by the WhatsApp gateway for ${result.masked_phone ?? targetPhone}. Ask the employee for the 6-digit code.`,
      )
    } catch (e: unknown) {
      reportError(e, 'Could not send the WhatsApp code.')
    } finally {
      window.clearTimeout(slowTimer)
      setSlowSend(false)
    }
  }

  const handleVerify = async () => {
    setLocalError(null)
    try {
      const result = await verifyPhoneOtp.mutateAsync({ phone: targetPhone, code: code.trim() })
      setVerified(true)
      onVerifiedChange?.(true)
      onVerified?.(result.verified_at)
      reportSuccess('Phone verified on WhatsApp.')
    } catch (e: unknown) {
      reportError(e, 'Verification failed.')
    }
  }

  const handleReset = () => {
    setVerified(false)
    setSent(false)
    setCode('')
    setExpired(false)
    setDeliveryStatus(null)
    onVerifiedChange?.(false)
    onReset?.()
  }

  const statusChip = verified ? (
    <Chip icon={<CheckCircle2 size={14} />} label="OTP Verified" color="success" size="small" />
  ) : sending ? (
    <Chip label="Sending OTP…" color="info" size="small" variant="outlined" />
  ) : sent ? (
    <Chip label="OTP Sent — awaiting verification" color="info" size="small" variant="outlined" />
  ) : (
    <Chip label="OTP Not Sent" size="small" variant="outlined" />
  )

  return (
    <Box aria-live="polite">
      <Stack spacing={1}>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
          <Typography variant="subtitle2" fontWeight={700}>
            WhatsApp OTP verification
          </Typography>
          {statusChip}
        </Stack>

        {localError && !notify && (
          <Alert severity="error" onClose={() => setLocalError(null)}>
            {localError}
          </Alert>
        )}

        {verified ? (
          <Stack spacing={1}>
            <Alert severity="success">
              Employee mobile verified{verifiedAt ? ` on ${new Date(verifiedAt).toLocaleString()}` : ''}. This number is locked on this enrollment.
            </Alert>
            {onReset && (
              <Box>
                <Button size="small" variant="text" onClick={handleReset}>
                  Change number
                </Button>
              </Box>
            )}
          </Stack>
        ) : (
          <>
            <Typography variant="body2" color="text.secondary">
              {`A 6-digit code will be sent to ${targetPhone || 'the employee mobile'} on WhatsApp.`}
            </Typography>
            <Stack direction="row" spacing={1} alignItems="flex-start" flexWrap="wrap">
              <Button
                variant="outlined"
                startIcon={<Send size={16} />}
                sx={{ whiteSpace: 'nowrap' }}
                disabled={!canSend}
                onClick={() => void handleSend()}
              >
                {sending ? 'Sending…' : resendIn > 0 ? `Resend in ${resendIn}s` : sent ? 'Resend OTP' : 'Send OTP via WhatsApp'}
              </Button>
              {sending && (
                <Typography variant="caption" color="text.secondary" sx={{ pt: 1 }}>
                  {slowSend
                    ? 'Still contacting the WhatsApp gateway — this can take a few seconds. If it keeps failing, check the OpenWA session is connected.'
                    : 'Contacting the WhatsApp gateway…'}
                </Typography>
              )}
              {sent && (
                <Typography variant="caption" color="text.secondary" sx={{ pt: 1 }}>
                  {deliveryStatus === 'accepted'
                    ? 'Accepted by the WhatsApp gateway — delivery to the handset is not confirmed yet.'
                    : 'Code requested.'}
                  {maskedPhone ? ` Destination ${maskedPhone}.` : ''}
                </Typography>
              )}
            </Stack>

            {sent && (
              <Stack direction="row" spacing={1} alignItems="flex-start" flexWrap="wrap">
                <TextField
                  label="WhatsApp OTP code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit code"
                  helperText={expired ? 'This code has expired — resend a new one.' : 'Ask the employee for the code'}
                  error={expired}
                  disabled={disabled}
                  sx={{ minWidth: 220, flex: 1 }}
                  inputProps={{ inputMode: 'numeric', autoComplete: 'one-time-code', maxLength: 6 }}
                />
                <Button
                  variant="contained"
                  sx={{ whiteSpace: 'nowrap', mt: 0.25 }}
                  disabled={disabled || expired || code.trim().length < 6 || verifying}
                  onClick={() => void handleVerify()}
                >
                  {verifying ? 'Verifying…' : 'Verify OTP'}
                </Button>
              </Stack>
            )}

            {sent && !expired && expiresIn > 0 && (
              <Typography variant="caption" color="text.secondary">
                Code expires in {formatCountdown(expiresIn)} (valid 10 minutes). Do not share it beyond the authorized enrollment representative.
              </Typography>
            )}
            {expired && (
              <Alert severity="warning">
                The code has expired. Use “Resend OTP” to send a fresh code to the employee.
              </Alert>
            )}
          </>
        )}
      </Stack>
    </Box>
  )
}
