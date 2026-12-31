import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Alert, Box, Button, Card, CardContent, CircularProgress, Stack, TextField, Typography } from '@mui/material'
import { useAuthStore } from '@store/authStore'
import { useAcceptInvitation } from '../hooks/useAccessConsole'
import { formatAccessError } from '../api/accessApi'

export default function AcceptInvitationPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const token = useAuthStore((s) => s.token)
  const [inputToken, setInputToken] = useState(params.get('token') ?? '')
  const [error, setError] = useState<string | null>(null)
  const mutation = useAcceptInvitation()

  const accept = async () => {
    setError(null)
    const t = inputToken.trim()
    if (!t) { setError('Token is required.'); return }
    try {
      await mutation.mutateAsync({ token: t })
      navigate('/dashboard', { replace: true })
    } catch (err) {
      setError(formatAccessError(err))
    }
  }

  if (!token) {
    const redirect = `/accept-invitation?token=${encodeURIComponent(inputToken)}`
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', p: 2 }}>
        <Card sx={{ maxWidth: 460, width: '100%' }}>
          <CardContent>
            <Typography variant="h5" gutterBottom>Accept Invitation</Typography>
            <Stack spacing={2}>
              <TextField label="Invitation Token" value={inputToken} onChange={(e) => setInputToken(e.target.value)} fullWidth />
              <Typography variant="body2" color="text.secondary">
                Sign in to accept this invitation with your existing password.
              </Typography>
              <Button variant="contained" href={`/login?redirect=${encodeURIComponent(redirect)}`}>Sign In to Accept</Button>
            </Stack>
          </CardContent>
        </Card>
      </Box>
    )
  }

  return (
    <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', p: 2 }}>
      <Card sx={{ maxWidth: 460, width: '100%' }}>
        <CardContent>
          <Typography variant="h5" gutterBottom>Accept Invitation</Typography>
          <Stack spacing={2}>
            {error && <Alert severity="error">{error}</Alert>}
            <TextField label="Invitation Token" value={inputToken} onChange={(e) => setInputToken(e.target.value)} fullWidth />
            <Button variant="contained" onClick={accept} disabled={mutation.isPending}>
              {mutation.isPending ? <CircularProgress size={20} /> : 'Accept Invitation'}
            </Button>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  )
}
