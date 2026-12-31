import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Alert, Box, Button, Card, CardContent, CircularProgress, Stack, TextField, Typography,
} from '@mui/material'
import { useChangePassword } from '@features/access/hooks/useAccessConsole'
import { useAuthStore } from '@store/authStore'
import { useQueryClient } from '@tanstack/react-query'

export default function ForcePasswordChangePage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const logout = useAuthStore((s) => s.logout)
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const mutation = useChangePassword()

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (newPassword.length < 8) { setError('Password must be at least 8 characters.'); return }
    if (newPassword !== confirm) { setError('Passwords do not match.'); return }
    try {
      await mutation.mutateAsync({ new_password: newPassword })
      await qc.invalidateQueries({ queryKey: ['me', 'context'] })
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError((err as { message?: string })?.message ?? 'Failed to change password')
    }
  }

  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', p: 2 }}>
      <Card sx={{ maxWidth: 420, width: '100%' }}>
        <CardContent>
          <Typography variant="h5" gutterBottom>Change your password</Typography>
          <Typography variant="body2" color="text.secondary" gutterBottom>
            You must set a new password before continuing.
          </Typography>
          <form onSubmit={submit}>
            <Stack spacing={2} mt={2}>
              {error && <Alert severity="error">{error}</Alert>}
              <TextField label="New Password" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} fullWidth required />
              <TextField label="Confirm New Password" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} fullWidth required />
              <Button type="submit" variant="contained" disabled={mutation.isPending} fullWidth>
                {mutation.isPending ? <CircularProgress size={20} /> : 'Change Password'}
              </Button>
              <Button variant="text" onClick={() => { logout(); navigate('/login', { replace: true }) }} fullWidth>
                Sign Out
              </Button>
            </Stack>
          </form>
        </CardContent>
      </Card>
    </Box>
  )
}
