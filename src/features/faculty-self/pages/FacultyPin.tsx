import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Typography,
  alpha,
  useTheme,
} from '@mui/material'
import { Eye, EyeOff, KeyRound, RefreshCw, ShieldCheck, Trash2 } from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import {
  useDeleteFacultyPin,
  useFacultyPinStatus,
  useRegenerateFacultyPin,
  useSetFacultyPin,
} from '../hooks/useFaculty'

const PIN_RE = /^\d{6}$/

function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString()
}

export default function FacultyPin() {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : alpha('#000', 0.08)

  const { data: status, isLoading, isError } = useFacultyPinStatus()
  const setPin = useSetFacultyPin()
  const deletePin = useDeleteFacultyPin()
  const regeneratePin = useRegenerateFacultyPin()

  const [pin, setPinValue] = useState('')
  const [confirmPin, setConfirmPin] = useState('')
  const [showPin, setShowPin] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [revealedPin, setRevealedPin] = useState<string | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)
  const [localSuccess, setLocalSuccess] = useState<string | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const busy = setPin.isPending || deletePin.isPending || regeneratePin.isPending

  const resetMessages = () => {
    setLocalError(null)
    setLocalSuccess(null)
  }

  const handleSetPin = async () => {
    resetMessages()
    setRevealedPin(null)
    const trimmed = pin.trim()
    const trimmedConfirm = confirmPin.trim()
    if (!PIN_RE.test(trimmed)) {
      setLocalError('PIN must be exactly 6 digits.')
      return
    }
    if (trimmed !== trimmedConfirm) {
      setLocalError('PIN confirmation does not match.')
      return
    }
    try {
      await setPin.mutateAsync({ pin: trimmed, confirm_pin: trimmedConfirm })
      setPinValue('')
      setConfirmPin('')
      setShowPin(false)
      setShowConfirm(false)
      setLocalSuccess('PIN saved. Only you know this PIN. It stays active until you change or revoke it.')
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: { message?: string }; message?: string } }; message?: string }
      const msg = e.response?.data?.detail?.message || e.response?.data?.message || e.message || 'Failed to save PIN.'
      setLocalError(msg)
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
      const msg = e.response?.data?.detail?.message || e.response?.data?.message || e.message || 'Failed to generate PIN.'
      setLocalError(msg)
    }
  }

  const handleDelete = async () => {
    resetMessages()
    setRevealedPin(null)
    try {
      await deletePin.mutateAsync()
      setDeleteOpen(false)
      setPinValue('')
      setConfirmPin('')
      setLocalSuccess('PIN revoked. SmartBoard PIN login will not work until you set a new PIN.')
    } catch (err: unknown) {
      const e = err as { response?: { data?: { detail?: { message?: string }; message?: string } }; message?: string }
      const msg = e.response?.data?.detail?.message || e.response?.data?.message || e.message || 'Failed to revoke PIN.'
      setLocalError(msg)
    }
  }

  return (
    <Box sx={{ maxWidth: 760, mx: 'auto', px: { xs: 2, md: 3 }, py: { xs: 2, md: 3 } }}>
      <Reveal>
        <Stack spacing={2.5}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.01em' }}>
              SmartBoard PIN
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
              Set a private 6-digit PIN to start classes on the SmartBoard. The PIN is hashed at rest and never stored in plaintext.
            </Typography>
          </Box>

          {localError && <Alert severity="error" onClose={() => setLocalError(null)}>{localError}</Alert>}
          {localSuccess && <Alert severity="success" onClose={() => setLocalSuccess(null)}>{localSuccess}</Alert>}

          <Card
            elevation={0}
            sx={{
              p: 2.5,
              borderRadius: 3,
              border: '1px solid',
              borderColor: border,
              bgcolor: isDark ? alpha('#fff', 0.02) : '#fff',
            }}
          >
            <Stack spacing={1.5}>
              <Stack direction="row" spacing={1} alignItems="center">
                <ShieldCheck size={18} />
                <Typography sx={{ fontWeight: 600 }}>PIN status</Typography>
              </Stack>

              {isLoading ? (
                <Box sx={{ py: 1 }}><CircularProgress size={22} /></Box>
              ) : isError ? (
                <Alert severity="error">Could not load PIN status.</Alert>
              ) : (
                <Stack spacing={0.5}>
                  <Typography variant="body2">
                    Status: <strong>{status?.has_pin ? 'Active' : 'Not set'}</strong>
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Created: {formatDate(status?.created_at)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Last changed: {formatDate(status?.updated_at)}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Expiry: Never (until you change or revoke it)
                  </Typography>
                </Stack>
              )}
            </Stack>
          </Card>

          {revealedPin && (
            <Alert
              severity="warning"
              icon={<KeyRound size={18} />}
              action={
                <Button color="inherit" size="small" onClick={() => setRevealedPin(null)}>
                  Hide
                </Button>
              }
            >
              <Typography variant="body2" sx={{ fontWeight: 600 }}>Your new PIN (shown once)</Typography>
              <Typography sx={{ fontFamily: 'monospace', fontSize: '1.35rem', letterSpacing: '0.2em', mt: 0.5 }}>
                {revealedPin}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Save it now. For security, it cannot be shown again.
              </Typography>
            </Alert>
          )}

          <Card
            elevation={0}
            sx={{
              p: 2.5,
              borderRadius: 3,
              border: '1px solid',
              borderColor: border,
              bgcolor: isDark ? alpha('#fff', 0.02) : '#fff',
            }}
          >
            <Stack spacing={2}>
              <Stack direction="row" spacing={1} alignItems="center">
                <KeyRound size={18} />
                <Typography sx={{ fontWeight: 600 }}>{status?.has_pin ? 'Change PIN' : 'Create PIN'}</Typography>
              </Stack>

              <Typography variant="body2" color="text.secondary">
                Choose a 6-digit PIN only you know. You will enter it on the SmartBoard to start a class.
              </Typography>

              <TextField
                label="New PIN"
                value={pin}
                onChange={(e) => setPinValue(e.target.value.replace(/\D/g, '').slice(0, 6))}
                type={showPin ? 'text' : 'password'}
                inputMode="numeric"
                autoComplete="off"
                placeholder="6 digits"
                fullWidth
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton edge="end" onClick={() => setShowPin((v) => !v)} aria-label={showPin ? 'Hide PIN' : 'Show PIN'}>
                        {showPin ? <EyeOff size={18} /> : <Eye size={18} />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />

              <TextField
                label="Confirm PIN"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                type={showConfirm ? 'text' : 'password'}
                inputMode="numeric"
                autoComplete="off"
                placeholder="Re-enter 6 digits"
                fullWidth
                error={confirmPin.length > 0 && pin !== confirmPin}
                helperText={confirmPin.length > 0 && pin !== confirmPin ? 'PINs do not match' : ' '}
                InputProps={{
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton edge="end" onClick={() => setShowConfirm((v) => !v)} aria-label={showConfirm ? 'Hide confirmation' : 'Show confirmation'}>
                        {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
                      </IconButton>
                    </InputAdornment>
                  ),
                }}
              />

              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                <Button
                  variant="contained"
                  onClick={handleSetPin}
                  disabled={busy || !PIN_RE.test(pin.trim()) || pin !== confirmPin}
                  startIcon={setPin.isPending ? <CircularProgress size={16} color="inherit" /> : <ShieldCheck size={16} />}
                >
                  {status?.has_pin ? 'Change PIN' : 'Save PIN'}
                </Button>
                <Button
                  variant="outlined"
                  onClick={handleRegenerate}
                  disabled={busy}
                  startIcon={regeneratePin.isPending ? <CircularProgress size={16} color="inherit" /> : <RefreshCw size={16} />}
                >
                  Generate random PIN
                </Button>
              </Stack>

              <Typography variant="caption" color="text.secondary">
                Security: PIN is verified by the server using a salted PBKDF2 hash. It is never stored or logged in plaintext. Only you can set, change, or revoke it.
              </Typography>
            </Stack>
          </Card>

          <Card
            elevation={0}
            sx={{
              p: 2.5,
              borderRadius: 3,
              border: '1px solid',
              borderColor: alpha(theme.palette.error.main, 0.25),
              bgcolor: isDark ? alpha(theme.palette.error.main, 0.04) : alpha(theme.palette.error.main, 0.02),
            }}
          >
            <Stack spacing={1.5}>
              <Typography sx={{ fontWeight: 600, color: 'error.main' }}>Revoke PIN</Typography>
              <Typography variant="body2" color="text.secondary">
                Revoking removes your PIN. You will not be able to start a SmartBoard class with a PIN until you set a new one.
              </Typography>
              <Box>
                <Button
                  color="error"
                  variant="outlined"
                  onClick={() => setDeleteOpen(true)}
                  disabled={busy || !status?.has_pin}
                  startIcon={<Trash2 size={16} />}
                >
                  Revoke PIN
                </Button>
              </Box>
            </Stack>
          </Card>
        </Stack>
      </Reveal>

      <Dialog open={deleteOpen} onClose={() => !busy && setDeleteOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Revoke SmartBoard PIN?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            This removes your current PIN immediately. You will need to set a new PIN before starting a class with PIN on the SmartBoard.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDeleteOpen(false)} disabled={busy}>Cancel</Button>
          <Button color="error" variant="contained" onClick={handleDelete} disabled={busy} startIcon={deletePin.isPending ? <CircularProgress size={16} color="inherit" /> : undefined}>
            Revoke
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
