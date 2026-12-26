import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Container,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { CheckCircle2, Send } from 'lucide-react'
import { employeesApi } from '../api'
import OnboardingWizardForm from '../components/OnboardingWizardForm'

/**
 * Public employee self-onboarding (token-bound link from WhatsApp invite).
 * Same MUI public-page shell as PublicAdmissionOnboardPage.
 *
 * Gate: WhatsApp OTP to the registered mobile unlocks the wizard
 * (server enforces the same gate on submit).
 * Wizard: Personal → Professional → Emergency → Skills & Capabilities
 * (institution-configured questions) → Review & declaration. Local draft
 * autosaves per employee so the employee can resume on the same device.
 */

export default function PublicEmployeeOnboardPage() {
  const params = useParams()
  const token = (params.token ?? params.code ?? '') as string
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [data, setData] = useState<any>(null)
  const questions = data?.questions || []

  // OTP gate state
  const [otpCode, setOtpCode] = useState('')
  const [otpSent, setOtpSent] = useState(false)
  const [otpSending, setOtpSending] = useState(false)
  const [otpVerifying, setOtpVerifying] = useState(false)
  const [otpNotice, setOtpNotice] = useState<string | null>(null)
  const [resendIn, setResendIn] = useState(0)
  const otpVerified = Boolean(data?.mobile_verified_at)

  useEffect(() => {
    ;(async () => {
      try {
        const d = await employeesApi.publicGet(token)
        setData(d)
      } catch (e: any) {
        setError(e?.response?.data?.detail || e?.response?.data?.message || 'This onboarding link is invalid or expired.')
      } finally {
        setLoading(false)
      }
    })()
  }, [token])

  useEffect(() => {
    if (resendIn <= 0) return
    const t = window.setTimeout(() => setResendIn((s) => Math.max(0, s - 1)), 1000)
    return () => window.clearTimeout(t)
  }, [resendIn])

  const sendOtp = async () => {
    setOtpSending(true); setError(null); setOtpNotice(null)
    try {
      const r = await employeesApi.publicOtpSend(token)
      setOtpSent(true); setOtpCode('')
      setResendIn(r?.resend_after_seconds ?? 60)
      setOtpNotice(`Verification code accepted by the WhatsApp gateway for ${r?.masked_phone || data?.mobile_masked || 'your registered mobile'}. Enter the 6-digit code below.`)
    } catch (e: any) {
      setError(e?.response?.data?.detail || e?.response?.data?.message || 'Could not send the WhatsApp code.')
    } finally { setOtpSending(false) }
  }

  const verifyOtp = async () => {
    setOtpVerifying(true); setError(null)
    try {
      const r = await employeesApi.publicOtpVerify(token, otpCode.trim())
      setData((d: any) => ({ ...d, mobile_verified_at: r?.mobile_verified_at, onboarding_status: r?.onboarding_status }))
      setOtpNotice(null)
    } catch (e: any) {
      setError(e?.response?.data?.detail || e?.response?.data?.message || 'Verification failed.')
    } finally { setOtpVerifying(false) }
  }

  if (loading) {
    return (
      <Container component="main" sx={{ py: 8, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress aria-label="Loading onboarding" />
      </Container>
    )
  }
  if (error && !data) {
    return (
      <Container component="main" maxWidth="sm" sx={{ py: 8 }}>
        <Alert severity="error">{error}</Alert>
      </Container>
    )
  }
  if (done) {
    return (
      <Container component="main" maxWidth="sm" sx={{ py: 8 }}>
        <Card>
          <CardContent>
            <Stack spacing={1.5} alignItems="flex-start">
              <CheckCircle2 size={28} color="#16a34a" />
              <Typography variant="h6" fontWeight={700}>Onboarding submitted</Typography>
              <Typography variant="body2" color="text.secondary">Thank you. Your details were submitted for review. You can reopen this link to edit your details until the administrator approves your onboarding.</Typography>
            </Stack>
          </CardContent>
        </Card>
      </Container>
    )
  }

  return (
    <Container component="main" maxWidth="md" sx={{ py: 4 }}>
      <Card>
        <CardContent>
          <Typography variant="h5" fontWeight={700}>Employee Onboarding</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Hello {data?.display_name} ({data?.employee_code}). Complete your details below.
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Registered mobile: {data?.mobile_masked || '—'}
          </Typography>

          {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}

          {!otpVerified ? (
            <Stack spacing={2} sx={{ mt: 3 }}>
              <Stack direction="row" spacing={1} alignItems="center">
                <Typography variant="subtitle1" fontWeight={700}>Verify your mobile number</Typography>
                <Chip label={otpSent ? 'OTP Sent — awaiting verification' : 'OTP Not Sent'} size="small" variant="outlined" color={otpSent ? 'info' : 'default'} />
              </Stack>
              <Typography variant="body2" color="text.secondary">
                A 6-digit code will be sent to your registered mobile ({data?.mobile_masked || 'on record'}) on WhatsApp. Enter it to unlock the onboarding wizard.
              </Typography>
              {otpNotice && <Alert severity="success">{otpNotice}</Alert>}
              <Box>
                <Button variant="outlined" startIcon={<Send size={16} />} disabled={otpSending || resendIn > 0} onClick={() => void sendOtp()}>
                  {otpSending ? 'Sending…' : resendIn > 0 ? `Resend in ${resendIn}s` : otpSent ? 'Resend OTP' : 'Send OTP via WhatsApp'}
                </Button>
              </Box>
              {otpSent && (
                <Stack direction="row" spacing={1} alignItems="flex-start" flexWrap="wrap">
                  <TextField
                    label="WhatsApp OTP code"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="Enter 6-digit code"
                    helperText="Code is valid for 10 minutes. Do not share it with anyone."
                    sx={{ minWidth: 220, flex: 1 }}
                    inputProps={{ inputMode: 'numeric', autoComplete: 'one-time-code', maxLength: 6 }}
                  />
                  <Button variant="contained" sx={{ mt: 0.25, whiteSpace: 'nowrap' }} disabled={otpVerifying || otpCode.trim().length < 6} onClick={() => void verifyOtp()}>
                    {otpVerifying ? 'Verifying…' : 'Verify OTP'}
                  </Button>
                </Stack>
              )}
            </Stack>
          ) : (
            <Stack spacing={2} sx={{ mt: 3 }}>
              {data?.onboarding_status === 'submitted' && (
                <Alert severity="info">
                  You have already submitted your onboarding. You can edit your details below and submit again — editing stays open until the administrator approves.
                </Alert>
              )}
              <OnboardingWizardForm
                token={token}
                data={data}
                questions={questions}
                onSubmitted={() => setDone(true)}
                onError={setError}
              />
            </Stack>
          )}

          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 3 }}>
            Only the details you submit here are saved. Official employment, role and approval decisions remain administrator-controlled.
          </Typography>
        </CardContent>
      </Card>
    </Container>
  )
}
