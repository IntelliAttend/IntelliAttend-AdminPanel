import { useRef, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from '@mui/material'
import { CircleHelp, Copy, Eye, EyeOff, KeyRound, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import {
  useDeleteFacultyPin,
  useFacultyPinStatus,
  useRegenerateFacultyPin,
  useSetFacultyPin,
} from '../hooks/useFaculty'

const PIN_LENGTH = 6
const PIN_RE = /^\d{6}$/

function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}

type PinBoxesProps = {
  value: string
  onChange: (next: string) => void
  masked: boolean
  label: string
  error?: boolean
  disabled?: boolean
}

function PinBoxes({ value, onChange, masked, label, error, disabled }: PinBoxesProps) {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const refs = useRef<Array<HTMLInputElement | null>>([])
  const chars = Array.from({ length: PIN_LENGTH }, (_, i) => value[i] ?? '')

  const focusIndex = (i: number) => refs.current[Math.max(0, Math.min(PIN_LENGTH - 1, i))]?.focus()

  const setChar = (i: number, raw: string) => {
    const digit = raw.replace(/\D/g, '').slice(-1)
    const next = chars.slice()
    next[i] = digit
    onChange(next.join('').slice(0, PIN_LENGTH))
    if (digit && i < PIN_LENGTH - 1) focusIndex(i + 1)
  }

  return (
    <Box>
      <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', letterSpacing: '0.02em' }}>
        {label}
      </Typography>
      <Stack direction="row" spacing={1} sx={{ mt: 0.75 }}>
        {chars.map((ch, i) => (
          <Box
            key={i}
            component="input"
            ref={(el: HTMLInputElement | null) => { refs.current[i] = el }}
            value={masked && ch ? '•' : ch}
            inputMode="numeric"
            autoComplete="off"
            disabled={disabled}
            aria-label={`${label} digit ${i + 1}`}
            onChange={(e) => setChar(i, e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Backspace') {
                e.preventDefault()
                if (chars[i]) {
                  setChar(i, '')
                } else if (i > 0) {
                  focusIndex(i - 1)
                  const next = chars.slice()
                  next[i - 1] = ''
                  onChange(next.join(''))
                }
              } else if (e.key === 'ArrowLeft') {
                e.preventDefault(); focusIndex(i - 1)
              } else if (e.key === 'ArrowRight') {
                e.preventDefault(); focusIndex(i + 1)
              }
            }}
            onPaste={(e) => {
              const text = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, PIN_LENGTH)
              if (!text) return
              e.preventDefault()
              const next = chars.slice()
              for (let j = 0; j < PIN_LENGTH; j++) next[j] = text[j] ?? next[j] ?? ''
              onChange(next.join('').slice(0, PIN_LENGTH))
              focusIndex(Math.min(text.length, PIN_LENGTH - 1))
            }}
            onFocus={(e) => e.currentTarget.select()}
            sx={{
              width: { xs: 42, sm: 48 },
              height: { xs: 52, sm: 56 },
              borderRadius: 2,
              border: '1px solid',
              borderColor: error ? 'error.main' : isDark ? alpha('#fff', 0.14) : alpha('#000', 0.14),
              bgcolor: isDark ? alpha('#fff', 0.03) : '#fff',
              color: 'text.primary',
              textAlign: 'center',
              fontSize: '1.25rem',
              fontWeight: 600,
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              outline: 'none',
              transition: 'border-color 140ms ease, box-shadow 140ms ease, transform 140ms ease',
              '&:focus': {
                borderColor: error ? 'error.main' : 'primary.main',
                boxShadow: `0 0 0 4px ${alpha(error ? theme.palette.error.main : theme.palette.primary.main, 0.14)}`,
              },
              '&:disabled': { opacity: 0.5, cursor: 'not-allowed' },
            }}
          />
        ))}
      </Stack>
    </Box>
  )
}

export default function FacultyPin() {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : alpha('#000', 0.08)
  const surface = isDark ? alpha('#fff', 0.02) : '#fff'

  const { data: status, isLoading, isError } = useFacultyPinStatus()
  const setPin = useSetFacultyPin()
  const deletePin = useDeleteFacultyPin()
  const regeneratePin = useRegenerateFacultyPin()

  const [pin, setPinValue] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [masked, setMasked] = useState(true)
  const [revealedPin, setRevealedPin] = useState<string | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)
  const [localSuccess, setLocalSuccess] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  const busy = setPin.isPending || deletePin.isPending || regeneratePin.isPending
  const pinValid = PIN_RE.test(pin)
  const confirmValid = PIN_RE.test(confirmPin)
  const mismatch = confirmPin.length > 0 && pin !== confirmPin
  const canSave = !busy && pinValid && confirmValid && pin === confirmPin

  const resetMessages = () => { setLocalError(null); setLocalSuccess(null) }

  const handleSetPin = async () => {
    resetMessages(); setRevealedPin(null)
    if (!pinValid) return setLocalError('Enter a 6-digit PIN.')
    if (pin !== confirmPin) return setLocalError('PIN confirmation does not match.')
    try {
      await setPin.mutateAsync({ pin, confirm_pin: confirmPin })
      setPinValue(''); setConfirmPin(''); setMasked(true)
      setLocalSuccess('PIN saved. It stays active until you change or revoke it.')
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: { message?: string }; message?: string } }; message?: string }
      setLocalError(e.response?.data?.detail?.message || e.response?.data?.message || e.message || 'Failed to save PIN.')
    }
  }

  const handleRegenerate = async () => {
    resetMessages()
    try {
      const result = await regeneratePin.mutateAsync()
      if (result.pin) {
        setRevealedPin(result.pin)
        setLocalSuccess('New PIN generated. Copy it now — it will not be shown again.')
      } else {
        setLocalSuccess(result.message || 'PIN generated.')
      }
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: { message?: string }; message?: string } }; message?: string }
      setLocalError(e.response?.data?.detail?.message || e.response?.data?.message || e.message || 'Failed to generate PIN.')
    }
  }

  const handleDelete = async () => {
    resetMessages(); setRevealedPin(null)
    try {
      await deletePin.mutateAsync()
      setDeleteOpen(false); setPinValue(''); setConfirmPin('')
      setLocalSuccess('PIN revoked. Set a new PIN before starting a class with SmartBoard PIN.')
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: { message?: string }; message?: string } }; message?: string }
      setLocalError(e.response?.data?.detail?.message || e.response?.data?.message || e.message || 'Failed to revoke PIN.')
    }
  }

  const copyRevealed = async () => {
    if (!revealedPin) return
    try {
      await navigator.clipboard.writeText(revealedPin)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch { /* clipboard may be unavailable */ }
  }

  return (
    <Box sx={{ maxWidth: 860, mx: 'auto', px: { xs: 2, md: 3 }, py: { xs: 2.5, md: 4 } }}>
      <Reveal>
        <Stack spacing={2.5}>
          <Box>
            <Stack direction="row" spacing={1} alignItems="center">
              <Typography variant="h4" sx={{ fontWeight: 750, letterSpacing: '-0.02em', fontSize: { xs: '1.7rem', md: '2rem' } }}>
                SmartBoard PIN
              </Typography>
              <Tooltip
                placement="right"
                arrow
                title="Your private 6-digit PIN starts a class on the SmartBoard. Only you can set, change, or revoke it. The server stores only a salted hash, never the plaintext PIN."
              >
                <IconButton size="small" aria-label="What is SmartBoard PIN?" sx={{ color: 'text.secondary' }}>
                  <CircleHelp size={18} />
                </IconButton>
              </Tooltip>
            </Stack>
            <Typography variant="body1" color="text.secondary" sx={{ mt: 0.75, maxWidth: 680, lineHeight: 1.65 }}>
              Create a private 6-digit PIN for SmartBoard class start. It stays active until you change or revoke it.
            </Typography>
          </Box>

          {localError && <Alert severity="error" onClose={() => setLocalError(null)} sx={{ borderRadius: 2 }}>{localError}</Alert>}
          {localSuccess && <Alert severity="success" onClose={() => setLocalSuccess(null)} sx={{ borderRadius: 2 }}>{localSuccess}</Alert>}

          <Card elevation={0} sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3, border: '1px solid', borderColor: border, bgcolor: surface }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="space-between" alignItems={{ sm: 'center' }}>
              <Stack spacing={0.5}>
                <Stack direction="row" spacing={1} alignItems="center">
                  <ShieldCheck size={18} />
                  <Typography sx={{ fontWeight: 650 }}>PIN status</Typography>
                  {!isLoading && !isError && (
                    <Chip
                      size="small"
                      label={status?.has_pin ? 'Active' : 'Not set'}
                      color={status?.has_pin ? 'success' : 'default'}
                      variant={status?.has_pin ? 'filled' : 'outlined'}
                      sx={{ fontWeight: 600 }}
                    />
                  )}
                </Stack>
                {isLoading ? (
                  <Box sx={{ py: 1 }}><CircularProgress size={20} /></Box>
                ) : isError ? (
                  <Typography variant="body2" color="error">Could not load PIN status.</Typography>
                ) : (
                  <Typography variant="body2" color="text.secondary">
                    Last changed {formatDate(status?.updated_at)} · Created {formatDate(status?.created_at)} · No expiry
                  </Typography>
                )}
              </Stack>
              <Stack direction="row" spacing={1}>
                <Button
                  variant="outlined"
                  onClick={handleRegenerate}
                  disabled={busy}
                  startIcon={regeneratePin.isPending ? <CircularProgress size={15} color="inherit" /> : <RefreshCw size={15} />}
                  sx={{ textTransform: 'none', borderRadius: 2 }}
                >
                  Generate random
                </Button>
              </Stack>
            </Stack>
          </Card>

          {revealedPin && (
            <Card elevation={0} sx={{ p: 2.5, borderRadius: 3, border: '1px solid', borderColor: alpha(theme.palette.warning.main, 0.35), bgcolor: alpha(theme.palette.warning.main, 0.06) }}>
              <Stack spacing={1.25}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Stack direction="row" spacing={1} alignItems="center">
                    <KeyRound size={18} />
                    <Typography sx={{ fontWeight: 650 }}>New PIN — shown once</Typography>
                  </Stack>
                  <Stack direction="row" spacing={0.5}>
                    <Button size="small" onClick={copyRevealed} startIcon={<Copy size={14} />} sx={{ textTransform: 'none' }}>{copied ? 'Copied' : 'Copy'}</Button>
                    <Button size="small" onClick={() => setRevealedPin(null)} sx={{ textTransform: 'none' }}>Hide</Button>
                  </Stack>
                </Stack>
                <Typography sx={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: { xs: '1.8rem', sm: '2.2rem' }, letterSpacing: '0.28em', fontWeight: 700 }}>
                  {revealedPin}
                </Typography>
                <Typography variant="body2" color="text.secondary">Save this PIN now. For security, it cannot be shown again.</Typography>
              </Stack>
            </Card>
          )}

          <Card elevation={0} sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3, border: '1px solid', borderColor: border, bgcolor: surface }}>
            <Stack spacing={2.5}>
              <Box>
                <Typography sx={{ fontWeight: 650, fontSize: '1.05rem' }}>{status?.has_pin ? 'Change PIN' : 'Create PIN'}</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.4 }}>
                  Enter a 6-digit PIN, then confirm it. You’ll use this PIN on the SmartBoard to start your class.
                </Typography>
              </Box>

              <PinBoxes value={pin} onChange={setPinValue} masked={masked} label="New PIN" disabled={busy} />
              <PinBoxes value={confirmPin} onChange={setConfirmPin} masked={masked} label="Confirm PIN" error={mismatch} disabled={busy} />

              <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" flexWrap="wrap" useFlexGap>
                <Stack direction="row" spacing={1} alignItems="center">
                  <Button
                    variant="contained"
                    onClick={handleSetPin}
                    disabled={!canSave}
                    startIcon={setPin.isPending ? <CircularProgress size={16} color="inherit" /> : <ShieldCheck size={16} />}
                    sx={{ textTransform: 'none', borderRadius: 2, px: 2.5 }}
                  >
                    {status?.has_pin ? 'Change PIN' : 'Save PIN'}
                  </Button>
                  <Button
                    variant="text"
                    onClick={() => setMasked((m) => !m)}
                    startIcon={masked ? <Eye size={16} /> : <EyeOff size={16} />}
                    sx={{ textTransform: 'none', color: 'text.secondary' }}
                  >
                    {masked ? 'Show digits' : 'Hide digits'}
                  </Button>
                </Stack>
                <Typography variant="caption" color={mismatch ? 'error.main' : 'text.secondary'}>
                  {mismatch ? 'PINs do not match.' : pinValid && confirmValid && pin === confirmPin ? 'PINs match.' : 'Both fields must be 6 digits.'}
                </Typography>
              </Stack>

              <Box sx={{ px: 1.5, py: 1.25, borderRadius: 2, bgcolor: isDark ? alpha('#fff', 0.03) : alpha('#000', 0.025), border: '1px solid', borderColor: isDark ? alpha('#fff', 0.06) : alpha('#000', 0.06) }}>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', lineHeight: 1.6 }}>
                  <strong>Security:</strong> verified with a salted PBKDF2 hash. Never stored or logged in plaintext. Only you can set, change, or revoke it.
                </Typography>
              </Box>
            </Stack>
          </Card>

          <Card elevation={0} sx={{ p: { xs: 2, sm: 2.5 }, borderRadius: 3, border: '1px solid', borderColor: alpha(theme.palette.error.main, 0.22), bgcolor: alpha(theme.palette.error.main, isDark ? 0.04 : 0.015) }}>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="space-between" alignItems={{ sm: 'center' }}>
              <Box>
                <Typography sx={{ fontWeight: 650, color: 'error.main' }}>Revoke PIN</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                  Removes your current PIN immediately. You’ll need to set a new one before using PIN on the SmartBoard.
                </Typography>
              </Box>
              <Button
                color="error"
                variant="outlined"
                onClick={() => setDeleteOpen(true)}
                disabled={busy || !status?.has_pin}
                startIcon={<Trash2 size={16} />}
                sx={{ textTransform: 'none', borderRadius: 2, whiteSpace: 'nowrap' }}
              >
                Revoke PIN
              </Button>
            </Stack>
          </Card>
        </Stack>
      </Reveal>

      <Dialog open={deleteOpen} onClose={() => !busy && setDeleteOpen(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 650 }}>Revoke SmartBoard PIN?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            This removes your current PIN immediately. SmartBoard PIN start won’t work until you set a new one.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => setDeleteOpen(false)} disabled={busy} sx={{ textTransform: 'none' }}>Cancel</Button>
          <Button color="error" variant="contained" onClick={handleDelete} disabled={busy} startIcon={deletePin.isPending ? <CircularProgress size={16} color="inherit" /> : undefined} sx={{ textTransform: 'none', borderRadius: 2 }}>
            Revoke
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
