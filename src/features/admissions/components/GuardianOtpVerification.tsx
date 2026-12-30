import { useEffect, useRef, useState } from 'react'
import { Alert, Box, Button, Chip, Stack, TextField, Typography } from '@mui/material'
import { CheckCircle2, Send } from 'lucide-react'

import {
  useSendAdmissionGuardianOtp,
  useSendGuardianOtp,
  useVerifyAdmissionGuardianOtp,
  useVerifyGuardianOtp,
} from '../hooks/useAdmissions'
import { apiErrorDetail } from '@shared/lib/apiErrors'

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
  /** Optional messaging-service status line (e.g. from GET /whatsapp/status). */
  serviceStatus?: string | null
}

function formatCountdown(totalSeconds: number): string {
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

/**
 * WhatsApp OTP send/verify block shared by the admission wizard and the
 * approval dialog. All OTP generation/validation happens on the server;
 * this component only drives it and mirrors the returned countdowns.
 * `delivery_status: "accepted"` from the gateway is shown honestly as
 * accepted, never as delivered.
 */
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
  serviceStatus,
}: Props) {
  const sendPhoneOtp = useSendGuardianOtp()
  const verifyPhoneOtp = useVerifyGuardianOtp()
  const sendAdmissionOtp = useSendAdmissionGuardianOtp()
  const verifyAdmissionOtp = useVerifyAdmissionGuardianOtp()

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

  // Server stamp arriving (e.g. list refetch after verify) locks the block.
  useEffect(() => {
    if (verifiedAt) {
      setVerified(true)
      onVerifiedChange?.(true)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [verifiedAt])

  // Editing the phone in phone-only mode invalidates any sent code.
  useEffect(() => {
    if (prevPhone.current !== phone) {
      prevPhone.current = phone
      if (!admissionId) {
        setSent(false)
        setCode('')
        setExpired(false)
        setDeliveryStatus(null)
        if (verified) {
          setVerified(false)
          onVerifiedChange?.(false)
        }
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

  const sending = sendPhoneOtp.isPending || sendAdmissionOtp.isPending
  const verifying = verifyPhoneOtp.isPending || verifyAdmissionOtp.isPending
  const targetPhone = (phone ?? '').trim()
  const canSend = !disabled && !sending && resendIn <= 0 && (admissionId ? true : Boolean(targetPhone))

  const handleSend = async () => {
    setLocalError(null)
    setSlowSend(false)
    const slowTimer = window.setTimeout(() => setSlowSend(true), 6000)
    try {
      const result = admissionId
        ? await sendAdmissionOtp.mutateAsync(admissionId)
        : await sendPhoneOtp.mutateAsync({
            phone: targetPhone,
            parentName,
            studentName,
          })
      setSent(true)
      setExpired(false)
      setCode('')
      setResendIn(result.resend_after_seconds ?? 30)
      setExpiresIn(result.expires_in_seconds ?? 600)
      setDeliveryStatus(result.delivery_status ?? null)
      setMaskedPhone(result.masked_phone ?? null)
      reportSuccess(
        `Verification code accepted by the WhatsApp gateway for ${result.masked_phone ?? targetPhone}. Ask the guardian for the 6-digit code.`,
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
      const result = admissionId
        ? await verifyAdmissionOtp.mutateAsync({ admissionId, code: code.trim() })
        : await verifyPhoneOtp.mutateAsync({ phone: targetPhone, code: code.trim() })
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
    <Chip icon={<CheckCircle2 size={13} />} label="OTP verified" color="success" size="small" sx={{ height: 22, fontSize: '0.68rem', fontWeight: 700, borderRadius: 1.5 }} />
  ) : sending ? (
    <Chip label="Sending OTP…" color="info" size="small" variant="outlined" sx={{ height: 22, fontSize: '0.68rem', borderRadius: 1.5 }} />
  ) : sent ? (
    <Chip label="OTP sent — awaiting verification" color="info" size="small" variant="outlined" sx={{ height: 22, fontSize: '0.68rem', borderRadius: 1.5 }} />
  ) : (
    <Chip label="OTP not sent" size="small" variant="outlined" sx={{ height: 22, fontSize: '0.68rem', borderRadius: 1.5 }} />
  )

  return (
    <Box aria-live="polite">
      <Stack spacing={1}>
        <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
          <Typography variant="subtitle2" fontWeight={700} sx={{ fontSize: '0.82rem' }}>
            WhatsApp OTP verification
          </Typography>
          {statusChip}
          <Box sx={{ flex: 1 }} />
          {!verified && (
            <Button
              size="small"
              variant="outlined"
              startIcon={<Send size={14} />}
              sx={{ whiteSpace: 'nowrap', borderRadius: 2, textTransform: 'none', height: 30, fontSize: '0.76rem' }}
              disabled={!canSend}
              onClick={() => void handleSend()}
            >
              {sending ? 'Sending…' : resendIn > 0 ? `Resend in ${resendIn}s` : sent ? 'Resend OTP' : 'Send OTP via WhatsApp'}
            </Button>
          )}
          {verified && onReset && (
            <Button size="small" variant="text" onClick={handleReset} sx={{ borderRadius: 2, textTransform: 'none', fontSize: '0.76rem' }}>
              Change number
            </Button>
          )}
        </Stack>
        {serviceStatus && (
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
            {serviceStatus}
          </Typography>
        )}

        {localError && !notify && (
          <Alert severity="error" onClose={() => setLocalError(null)}>
            {localError}
          </Alert>
        )}

        {verified ? (
          <Typography variant="caption" sx={{ color: '#0f766e', fontWeight: 600 }}>
            Guardian phone verified{verifiedAt ? ` on ${new Date(verifiedAt).toLocaleString()}` : ''}.
            {admissionId ? ' This admission can now be approved.' : ' This number is locked on this admission.'}
          </Typography>
        ) : (
          <>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', display: 'block' }}>
              {sending
                ? (slowSend
                  ? 'Still contacting the WhatsApp gateway… this can take a few seconds. If it keeps failing, check the OpenWA session is connected.'
                  : 'Contacting the WhatsApp gateway…')
                : sent
                  ? `${deliveryStatus === 'accepted' ? 'Accepted by the WhatsApp gateway — delivery to the handset is not confirmed yet.' : 'Code requested.'}${maskedPhone ? ` Destination ${maskedPhone}.` : ''}`
                  : admissionId
                    ? `A 6-digit code will be sent to the guardian phone on this admission (${targetPhone || 'no phone recorded'}) on WhatsApp.`
                    : `A 6-digit code will be sent to ${targetPhone || 'the guardian phone'} on WhatsApp.`}
            </Typography>

            {sent && (
              <Stack direction="row" spacing={1} alignItems="flex-start" flexWrap="wrap">
                <TextField
                  size="small"
                  label="WhatsApp OTP code"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit code"
                  helperText={expired ? 'This code has expired — resend a new one.' : 'Ask the guardian/parent for the code'}
                  error={expired}
                  disabled={disabled}
                  sx={{ minWidth: 200, flex: 1, '& .MuiOutlinedInput-root': { height: 42 } }}
                  inputProps={{ inputMode: 'numeric', autoComplete: 'one-time-code', maxLength: 6 }}
                />
                <Button
                  variant="contained"
                  size="small"
                  sx={{ whiteSpace: 'nowrap', mt: 0.25, borderRadius: 2, textTransform: 'none', height: 40 }}
                  disabled={disabled || expired || code.trim().length < 6 || verifying}
                  onClick={() => void handleVerify()}
                >
                  {verifying ? 'Verifying…' : 'Verify OTP'}
                </Button>
              </Stack>
            )}

            {sent && !expired && expiresIn > 0 && (
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                Code expires in {formatCountdown(expiresIn)} (valid 10 minutes). Do not share it beyond the authorized admission representative.
              </Typography>
            )}
            {expired && (
              <Alert severity="warning" sx={{ py: 0.25 }}>
                The code has expired. Use “Resend OTP” to send a fresh code to the guardian.
              </Alert>
            )}
          </>
        )}
      </Stack>
    </Box>
  )
}
