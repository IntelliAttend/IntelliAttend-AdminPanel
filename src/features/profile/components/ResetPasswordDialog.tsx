import React, { useEffect, useState } from 'react'
import {
  Dialog, DialogTitle, DialogContent, DialogActions, Divider,
  Button, TextField, InputAdornment, IconButton, Alert,
  Box, Typography, CircularProgress, useTheme, alpha,
} from '@mui/material'
import { KeyRound, Eye, EyeOff, Lock } from 'lucide-react'
import { reauthenticateWithCredential, EmailAuthProvider, updatePassword } from '@firebase/auth'
import { auth } from '@shared/lib/firebase'

interface ResetPasswordDialogProps {
  open: boolean
  onClose: () => void
  onSuccess: (message: string) => void
}

const MIN_PASSWORD_LENGTH = 6

// Chrome ignores autocomplete hints on real password inputs and still offers the
// site's saved credentials. Rendering the fields as masked text inputs (via
// -webkit-text-security) means Chrome never sees a password/login field at all.
// Browsers without support fall back to the native password input type.
const supportsTextSecurity =
  typeof CSS !== 'undefined' &&
  typeof CSS.supports === 'function' &&
  (CSS.supports('-webkit-text-security', 'disc') || CSS.supports('text-security', 'disc'))

const toFriendlyError = (err: unknown): string => {
  const code = (err as { code?: string })?.code || ''
  const message = err instanceof Error ? err.message : ''
  switch (code) {
    case 'auth/wrong-password':
      return 'Incorrect current password. Please try again.'
    case 'auth/invalid-credential':
      return 'Incorrect current password. Please try again.'
    case 'auth/weak-password':
      return `New password must be at least ${MIN_PASSWORD_LENGTH} characters long.`
    case 'auth/requires-recent-login':
      return 'For security, please sign out and sign back in before resetting your password.'
    case 'auth/network-request-failed':
      return 'Network error. Please check your connection and try again.'
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.'
    default:
      return message || 'Failed to reset password. Please try again.'
  }
}

const ResetPasswordDialog: React.FC<ResetPasswordDialogProps> = ({ open, onClose, onSuccess }) => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const brandTeal = '#0d9488'
  const paperBg = isDark ? '#121212' : '#ffffff'
  const hairline = isDark ? alpha('#fff', 0.08) : '#eef2f7'

  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showCurrent, setShowCurrent] = useState(false)
  const [showNext, setShowNext] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldErrors, setFieldErrors] = useState<{ current?: string; next?: string; confirm?: string }>({})
  // Password fields start read-only so the browser / password manager cannot
  // prefill saved credentials on open. Focusing a field releases its lock.
  const [autofillLocked, setAutofillLocked] = useState({ current: true, next: true, confirm: true })

  useEffect(() => {
    if (open) {
      setCurrent('')
      setNext('')
      setConfirm('')
      setShowCurrent(false)
      setShowNext(false)
      setShowConfirm(false)
      setSubmitting(false)
      setError(null)
      setFieldErrors({})
      setAutofillLocked({ current: true, next: true, confirm: true })
    }
  }, [open])

  const handleClose = () => {
    if (submitting) return
    onClose()
  }

  const validate = (): boolean => {
    const errs: { current?: string; next?: string; confirm?: string } = {}
    if (!current.trim()) errs.current = 'Current password is required.'
    if (!next) errs.next = `New password must be at least ${MIN_PASSWORD_LENGTH} characters.`
    else if (next.length < MIN_PASSWORD_LENGTH) errs.next = `New password must be at least ${MIN_PASSWORD_LENGTH} characters.`
    else if (current && next === current) errs.next = 'New password must be different from the current password.'
    if (!confirm) errs.confirm = 'Please confirm your new password.'
    else if (next && confirm !== next) errs.confirm = 'Passwords do not match.'
    setFieldErrors(errs)
    setError(null)
    return Object.keys(errs).length === 0
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (submitting) return
    if (!validate()) return

    setSubmitting(true)
    setError(null)
    try {
      const fbUser = auth.currentUser
      if (!fbUser || !fbUser.email) {
        throw new Error('No signed-in session available. Please sign out and sign back in.')
      }
      const credential = EmailAuthProvider.credential(fbUser.email, current)
      await reauthenticateWithCredential(fbUser, credential)
      await updatePassword(fbUser, next)
      onClose()
      onSuccess('Password reset successfully!')
    } catch (err: unknown) {
      setError(toFriendlyError(err))
    } finally {
      setSubmitting(false)
    }
  }

  const autofillReset = {
    '& input:-webkit-autofill': {
      WebkitTextFillColor: theme.palette.text.primary,
      WebkitBoxShadow: `0 0 0 1000px ${paperBg} inset`,
      transition: 'background-color 9999999s ease-in-out 0s',
    },
  }

  const fieldSx = {
    '& .MuiOutlinedInput-root': { borderRadius: 2 },
    ...autofillReset,
  }

  const passwordFieldProps = (show: boolean, toggle: () => void, field: 'current' | 'next' | 'confirm') => ({
    slotProps: {
      input: {
        readOnly: autofillLocked[field],
        ...(supportsTextSecurity ? { sx: { '& input': { WebkitTextSecurity: show ? 'none' : 'disc' } } } : {}),
        startAdornment: (
          <InputAdornment position="start">
            <Lock size={16} color={theme.palette.text.secondary} />
          </InputAdornment>
        ),
        endAdornment: (
          <InputAdornment position="end">
            <IconButton onClick={toggle} edge="end" tabIndex={-1}>
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </IconButton>
          </InputAdornment>
        ),
      },
    },
  })

  // Masked with -webkit-text-security when supported so no real password input
  // exists for the browser to autofill; otherwise fall back to type="password".
  const passwordInputType = (show: boolean) => (supportsTextSecurity ? 'text' : show ? 'text' : 'password')

  const unlockAutofill = (field: 'current' | 'next' | 'confirm') =>
    setAutofillLocked((prev) => (prev[field] ? { ...prev, [field]: false } : prev))

  return (
    <Dialog aria-labelledby="dialog-title-1"
      open={open}
      onClose={handleClose}
      fullWidth
      maxWidth="sm"
      PaperProps={{ component: 'form', onSubmit: handleSubmit, noValidate: true, autoComplete: 'off' }}
      sx={{
        '& .MuiPaper-root': {
          borderRadius: 3,
          bgcolor: paperBg,
          border: `1px solid ${isDark ? alpha('#fff', 0.08) : '#e2e8f0'}`,
        },
      }}
    >
      <DialogTitle id="dialog-title-1" sx={{ px: { xs: 3, sm: 4 }, pt: 3, pb: 2.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75 }}>
          <Box
            sx={{
              width: 40,
              height: 40,
              flexShrink: 0,
              borderRadius: '50%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: alpha(brandTeal, 0.12),
              color: brandTeal,
            }}
          >
            <KeyRound size={19} />
          </Box>
          <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '1.1rem', lineHeight: 1.3, letterSpacing: '-0.01em' }}>
            Reset Password
          </Typography>
        </Box>
      </DialogTitle>

      <Divider sx={{ borderColor: hairline }} />

      <DialogContent sx={{ px: { xs: 3, sm: 4 }, pt: 3.5, pb: 1 }}>
        {error && (
          <Alert severity="error" sx={{ borderRadius: 2, mb: 2.5, fontSize: '0.82rem' }}>
            {error}
          </Alert>
        )}

        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, width: '100%' }}>
          <TextField
            label="Current Password"
            type={passwordInputType(showCurrent)}
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            onFocus={() => unlockAutofill('current')}
            error={Boolean(fieldErrors.current)}
            helperText={fieldErrors.current || ' '}
            fullWidth
            autoComplete="new-password"
            name="rp-cred-current"
            disabled={submitting}
            sx={fieldSx}
            {...passwordFieldProps(showCurrent, () => setShowCurrent((v) => !v), 'current')}
          />

          <TextField
            label="New Password"
            type={passwordInputType(showNext)}
            value={next}
            onChange={(e) => setNext(e.target.value)}
            onFocus={() => unlockAutofill('next')}
            error={Boolean(fieldErrors.next)}
            helperText={fieldErrors.next || ' '}
            fullWidth
            autoComplete="new-password"
            name="rp-cred-new"
            disabled={submitting}
            sx={fieldSx}
            {...passwordFieldProps(showNext, () => setShowNext((v) => !v), 'next')}
          />

          <TextField
            label="Confirm New Password"
            type={passwordInputType(showConfirm)}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            onFocus={() => unlockAutofill('confirm')}
            error={Boolean(fieldErrors.confirm)}
            helperText={fieldErrors.confirm || ' '}
            fullWidth
            autoComplete="new-password"
            name="rp-cred-confirm"
            disabled={submitting}
            sx={fieldSx}
            {...passwordFieldProps(showConfirm, () => setShowConfirm((v) => !v), 'confirm')}
          />
        </Box>
      </DialogContent>

      <DialogActions sx={{ px: { xs: 3, sm: 4 }, pt: 2.5, pb: 3 }}>
        <Button
          onClick={handleClose}
          disabled={submitting}
          size="medium"
          sx={{
            borderRadius: 2,
            fontSize: '0.8rem',
            fontWeight: 500,
            px: 3,
            color: 'text.secondary',
            border: `1px solid ${isDark ? alpha('#fff', 0.12) : '#e2e8f0'}`,
            '&:hover': { borderColor: brandTeal, color: brandTeal },
          }}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          disabled={submitting}
          size="medium"
          variant="contained"
          disableElevation
          startIcon={submitting ? <CircularProgress size={16} color="inherit" /> : <KeyRound size={16} />}
          sx={{
            borderRadius: 2,
            fontSize: '0.8rem',
            fontWeight: 600,
            px: 3.5,
            bgcolor: brandTeal,
            color: '#ffffff',
            '&:hover': { bgcolor: '#0f766e' },
            '&.Mui-disabled': { bgcolor: alpha(brandTeal, 0.4), color: '#ffffff' },
          }}
        >
          {submitting ? 'Resetting…' : 'Reset Password'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

export default ResetPasswordDialog