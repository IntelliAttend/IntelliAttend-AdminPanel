/**
 * Public ID-card verification page.
 *
 * Reached only by scanning the QR printed on a card — it is intentionally NOT
 * listed in the admin navigation and needs no login. The signed token in the
 * query string identifies the card; the backend re-checks the live card status
 * on every scan, so blocked/lost/reissued cards are reported as invalid.
 */
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  Alert,
  Avatar,
  Box,
  Chip,
  CircularProgress,
  Container,
  Divider,
  Paper,
  Stack,
  Typography,
} from '@mui/material'
import { BadgeCheck, CircleX, GraduationCap, ShieldCheck } from 'lucide-react'

type VerifyResult = {
  valid: boolean
  reason?: string
  institution_name?: string
  status?: string
  name?: string
  roll_number?: string
  department?: string
  designation?: string
}

const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/$/, '')
// In dev the configured API is localhost — that is the phone itself when the
// QR is scanned. Use the same-origin /api proxy instead; production keeps its
// absolute VITE_API_BASE_URL.
const API_BASE = /localhost|127\.0\.0\.1/.test(RAW_API_BASE) ? '' : RAW_API_BASE

const REASON_TEXT: Record<string, string> = {
  MISSING_TOKEN: 'No verification code was found in this link.',
  QR_INVALID: 'This verification code is invalid or has been altered.',
  QR_EXPIRED: 'This verification code has expired. Please ask for a new card.',
  QR_REVOKED: 'This card has been revoked or reissued and is no longer valid.',
  QR_CARD_INACTIVE: 'This card is not currently active.',
  QR_TENANT_MISMATCH: 'This card does not belong to the stated institution.',
  CARD_NOT_FOUND: 'No card matches this verification code.',
  VERIFY_UNAVAILABLE: 'Verification is temporarily unavailable. Please try again.',
}

function initialsOf(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export default function VerifyCard() {
  const [searchParams] = useSearchParams()
  // Accept both `?t=` and a full URL pasted into the `t` parameter.
  const token = useMemo(() => searchParams.get('t') || '', [searchParams])
  const [result, setResult] = useState<VerifyResult | null>(null)
  const [loading, setLoading] = useState(true)

  const verify = useCallback(async () => {
    setLoading(true)
    try {
      if (!token) {
        setResult({ valid: false, reason: 'MISSING_TOKEN' })
        return
      }
      const response = await fetch(
        `${API_BASE}/api/v1/id-cards/public/verify?t=${encodeURIComponent(token)}`,
        { headers: { Accept: 'application/json' } },
      )
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      setResult((await response.json()) as VerifyResult)
    } catch {
      setResult({ valid: false, reason: 'VERIFY_UNAVAILABLE' })
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void verify()
  }, [verify])

  const valid = result?.valid === true
  const reason =
    result && !valid
      ? REASON_TEXT[result.reason || ''] || 'This card could not be verified.'
      : ''

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: 'background.default',
        px: 2,
        py: 6,
      }}
    >
      <Container maxWidth="sm">
        <Stack spacing={2}>
          <Stack direction="row" alignItems="center" justifyContent="center" spacing={1}>
            <Box sx={{ display: 'flex', color: 'primary.main' }}>
              <ShieldCheck />
            </Box>
            <Typography variant="h6" fontWeight={700}>
              IntelliAttend Card Verification
            </Typography>
          </Stack>

          <Paper elevation={3} sx={{ borderRadius: 3, p: { xs: 3, sm: 4 } }}>
            {loading ? (
              <Stack alignItems="center" spacing={2} py={6}>
                <CircularProgress />
                <Typography color="text.secondary">Verifying card…</Typography>
              </Stack>
            ) : !result ? (
              <Alert severity="error">{reason || 'Verification failed.'}</Alert>
            ) : !valid ? (
              <Stack alignItems="center" spacing={2} py={3} textAlign="center">
                <Avatar sx={{
                  width: 72, height: 72, bgcolor: 'error.main',
                }}>
                  <CircleX size={40} />
                </Avatar>
                <Typography variant="h5" fontWeight={700} color="error.main">
                  Card Not Valid
                </Typography>
                <Alert severity="warning" sx={{ width: '100%', textAlign: 'left' }}>
                  {reason}
                </Alert>
                <Typography variant="body2" color="text.secondary">
                  Do not accept this card. Ask the holder for a valid, updated ID card.
                </Typography>
              </Stack>
            ) : (
              <Stack spacing={2.5}>
                <Stack alignItems="center" spacing={1} textAlign="center">
                  <Avatar
                    alt={result.name || 'Card holder'}
                    sx={{ width: 84, height: 84, bgcolor: 'primary.main', fontSize: 30 }}
                  >
                    {initialsOf(result.name || '?')}
                  </Avatar>
                  <Typography variant="h5" fontWeight={700}>
                    {result.name || '—'}
                  </Typography>
                  <Chip
                    icon={<BadgeCheck />}
                    label="VALID CARD"
                    color="success"
                    variant="filled"
                  />
                </Stack>

                <Divider flexItem>
                  <Chip icon={<GraduationCap />} label="Card details" size="small" variant="outlined" />
                </Divider>

                <Stack spacing={1.25}>
                  {result.roll_number && (
                    <Row label="Roll / Employee No." value={result.roll_number} />
                  )}
                  {result.department && <Row label="Department" value={result.department} />}
                  {result.designation && <Row label="Designation" value={result.designation} />}
                  {result.institution_name && (
                    <Row label="Institution" value={result.institution_name} />
                  )}
                  {result.status && <Row label="Card status" value={result.status} />}
                </Stack>

                <Typography variant="caption" color="text.secondary" align="center">
                  This information is provided by the institution and reflects the card&apos;s
                  current status.
                </Typography>
              </Stack>
            )}
          </Paper>
        </Stack>
      </Container>
    </Box>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <Stack direction="row" justifyContent="space-between" spacing={2}>
      <Typography variant="body2" color="text.secondary">
        {label}
      </Typography>
      <Typography variant="body2" fontWeight={600} textAlign="right">
        {value}
      </Typography>
    </Stack>
  )
}
