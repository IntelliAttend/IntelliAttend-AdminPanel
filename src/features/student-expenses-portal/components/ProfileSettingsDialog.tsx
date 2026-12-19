import { useState } from 'react'
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from '@firebase/auth'
import {
  Alert,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { Eye, EyeOff } from 'lucide-react'
import { auth } from '@config/firebase'

export default function ProfileSettingsDialog({ open, onClose, email }: { open: boolean; onClose: () => void; email?: string | null }) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const handleChange = async () => {
    setError('')
    setSuccess('')
    const user = auth.currentUser
    if (!user || !user.email) { setError('No signed-in user found.'); return }
    if (newPassword.length < 8) { setError('New password must be at least 8 characters.'); return }
    if (newPassword !== confirmPassword) { setError('New password and confirmation do not match.'); return }
    setBusy(true)
    try {
      const credential = EmailAuthProvider.credential(user.email, currentPassword)
      await reauthenticateWithCredential(user, credential)
      await updatePassword(user, newPassword)
      setSuccess('Password changed successfully.')
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (e) {
      const code = (e as { code?: string })?.code || ''
      setError(code === 'auth/wrong-password' || code === 'auth/invalid-credential'
        ? 'Current password is incorrect.'
        : 'Unable to change password. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  const passwordField = (label: string, value: string, setter: (v: string) => void) => (
    <TextField
      label={label} size="small" fullWidth required autoComplete="off"
      type={show ? 'text' : 'password'} value={value} onChange={(e) => setter(e.target.value)}
      InputProps={{
        endAdornment: (
          <InputAdornment position="end">
            <IconButton size="small" onClick={() => setShow((v) => !v)} aria-label="Toggle password visibility">
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </IconButton>
          </InputAdornment>
        ),
      }}
    />
  )

  return (
    <Dialog aria-labelledby="dialog-title-1" open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle id="dialog-title-1">Profile Settings</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Signed in as <strong>{email || auth.currentUser?.email || '—'}</strong>
        </Typography>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {success && <Alert severity="success" sx={{ mb: 2 }}>{success}</Alert>}
        <Stack spacing={2}>
          {passwordField('Current Password', currentPassword, setCurrentPassword)}
          {passwordField('New Password', newPassword, setNewPassword)}
          {passwordField('Confirm New Password', confirmPassword, setConfirmPassword)}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Close</Button>
        <Button variant="contained" onClick={() => void handleChange()} disabled={busy}>
          {busy ? 'Updating…' : 'Change Password'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
