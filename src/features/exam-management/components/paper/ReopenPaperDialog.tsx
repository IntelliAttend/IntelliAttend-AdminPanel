/**
 * Reopen a submitted paper, gated by a real Firebase re-authentication.
 *
 * The password is used only to build an `EmailAuthProvider` credential for
 * `reauthenticateWithCredential`; it is never stored, logged or sent to our API.
 * After re-authentication a fresh ID token (with a new `auth_time`) is stored and
 * the backend re-verifies it independently before creating the new draft.
 */
import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
  alpha,
} from '@mui/material'
import { KeyRound, LockOpen, ShieldCheck } from 'lucide-react'
import { auth } from '@config/firebase'
import { EmailAuthProvider, reauthenticateWithCredential } from '@firebase/auth'
import { useAuthStore } from '@store/authStore'
import { useReopenPaper } from '../../hooks/useExamPapers'
import { apiErrorCode, apiErrorMessage } from '../../types'

function friendlyAuthError(error: unknown): string {
  const code = (error as { code?: string })?.code ?? ''
  if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
    return 'That password is not correct. Try again.'
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many attempts. Wait a moment and try again.'
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while re-authenticating. Check your connection.'
  }
  if (code === 'auth/user-token-expired' || code === 'auth/requires-recent-login') {
    return 'Your session expired. Sign in again, then reopen the paper.'
  }
  if (code === 'auth/user-mismatch') {
    return 'The signed-in account does not match. Sign in again.'
  }
  return 'Re-authentication failed. Please try again.'
}

export default function ReopenPaperDialog({
  open,
  paperId,
  paperTitle,
  paperCode,
  onClose,
  onReopened,
}: {
  open: boolean
  paperId: string
  paperTitle: string
  paperCode: string
  onClose: () => void
  onReopened: (versionNo: number) => void
}) {
  const reopen = useReopenPaper(paperId)
  const setToken = useAuthStore((state) => state.setToken)
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const reset = () => {
    setPassword('')
    setError(null)
    setBusy(false)
  }

  const close = () => {
    if (busy) return
    reset()
    onClose()
  }

  const handleReopen = async () => {
    setError(null)
    const user = auth.currentUser
    if (!user || !user.email) {
      setError('Your session has expired. Sign in again, then reopen the paper.')
      return
    }
    const supportsPassword = user.providerData.some(
      (provider) => provider.providerId === 'password',
    )
    if (!supportsPassword) {
      setError(
        'This account does not use password sign-in, so it cannot be re-authenticated here. Contact the examination branch.',
      )
      return
    }
    if (!password) {
      setError('Enter your password to confirm.')
      return
    }
    setBusy(true)
    try {
      const credential = EmailAuthProvider.credential(user.email, password)
      await reauthenticateWithCredential(user, credential)
      // Force a fresh token so the backend sees the new auth_time.
      const fresh = await user.getIdToken(true)
      setToken(fresh)
      const result = await reopen.mutateAsync()
      reset()
      onReopened(result.current_version.version_no)
    } catch (err) {
      const code = (err as { code?: string })?.code
      if (code && code.startsWith('auth/')) {
        setError(friendlyAuthError(err))
      } else if (apiErrorCode(err) === 'RECENT_AUTH_REQUIRED') {
        setError('Re-authentication was too old. Please confirm your password again.')
      } else {
        setError(apiErrorMessage(err, 'Could not reopen the paper.'))
      }
      setBusy(false)
    }
  }

  return (
    <Dialog open={open} onClose={close} maxWidth="sm" fullWidth>
      <DialogTitle>Request reopen</DialogTitle>
      <DialogContent>
        <Alert severity="info" icon={<LockOpen size={18} />} sx={{ mb: 2 }}>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            Reopening creates a new editable draft
          </Typography>
          <Typography variant="body2">
            {paperTitle} · <Box component="span" sx={{ fontFamily: 'monospace' }}>{paperCode}</Box>
            . The previously submitted version stays locked and unchanged; you will edit a new
            version. You must confirm your identity to continue.
          </Typography>
        </Alert>

        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
          <ShieldCheck size={16} />
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            Confirm your password
          </Typography>
        </Stack>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
          This is a Firebase re-authentication. Your password is sent only to Firebase and never
          stored.
        </Typography>
        {error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
        )}
        <TextField
          fullWidth
          size="small"
          type="password"
          label="Password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          disabled={busy}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !busy) void handleReopen()
          }}
        />
        <Box
          sx={{
            mt: 1.5,
            p: 1.25,
            borderRadius: 1.5,
            bgcolor: (t) => alpha(t.palette.text.primary, 0.02),
          }}
        >
          <Typography variant="caption" color="text.disabled">
            Requirement: authentication within the last 5 minutes. If your sign-in is older, the
            server rejects the request and you can confirm again.
          </Typography>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={close} disabled={busy} sx={{ textTransform: 'none' }}>
          Cancel
        </Button>
        <Button
          variant="contained"
          color="success"
          startIcon={
            busy ? <CircularProgress size={15} color="inherit" /> : <KeyRound size={15} />
          }
          disabled={busy}
          onClick={() => void handleReopen()}
          sx={{ textTransform: 'none' }}
        >
          {busy ? 'Reopening…' : 'Re-authenticate & reopen'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}