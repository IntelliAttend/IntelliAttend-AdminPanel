import { useState } from 'react'
import { Alert, Button, Card, CardContent, Stack, TextField, Typography } from '@mui/material'
import apiClient from '@config/apiClient'

export default function PlatformMfaEnrollment() {
  const [code, setCode] = useState('')
  const [status, setStatus] = useState<'idle' | 'enrolling' | 'enrolled' | 'error'>('idle')
  const [message, setMessage] = useState('')

  const enroll = async () => {
    setStatus('enrolling')
    setMessage('')
    try {
      if (code.trim().length !== 6) {
        setStatus('error')
        setMessage('Enter the 6-digit code from your authenticator app.')
        return
      }
      await apiClient.post('/api/v1/platform/me/mfa/enroll')
      setStatus('enrolled')
      setMessage('MFA enrollment recorded. You can now use the platform console.')
    } catch (e: any) {
      setStatus('error')
      setMessage(e?.response?.data?.detail?.message ?? e?.message ?? 'Enrollment failed.')
    }
  }

  return (
    <Card>
      <CardContent>
        <Typography variant="h6" gutterBottom>Platform MFA Enrollment</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Platform super admins must enroll a second factor before accessing the console.
          Open your authenticator app, add this account, then enter the 6-digit code to confirm.
        </Typography>
        <Stack spacing={2} sx={{ maxWidth: 360 }}>
          {status === 'enrolled' && <Alert severity="success">{message}</Alert>}
          {status === 'error' && <Alert severity="error">{message}</Alert>}
          <TextField
            label="6-digit code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
            inputProps={{ maxLength: 6, inputMode: 'numeric' }}
            fullWidth
          />
          <Button variant="contained" onClick={enroll} disabled={status === 'enrolling'}>
            {status === 'enrolling' ? 'Enrolling…' : 'Enroll MFA'}
          </Button>
        </Stack>
      </CardContent>
    </Card>
  )
}