import { useState } from 'react'
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Typography, Alert } from '@mui/material'
import { useAccessMutations } from '../hooks/useAccessConsole'

export default function ResetPasswordModal({ open, user, onClose, institutionId }: { open: boolean; user: any; onClose: () => void; institutionId: string }) {
  const mutations = useAccessMutations(institutionId)
  const [tempPw, setTempPw] = useState('')
  const [err, setErr] = useState('')
  if (!user) return null
  const submit = async () => {
    setErr('')
    try {
      const res: any = await mutations.resetPassword.mutateAsync(user.id)
      setTempPw(res?.temporary_password ?? 'reset sent')
    } catch (e: any) {
      setErr(e?.response?.data?.detail ?? e?.message ?? 'Failed')
    }
  }
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Reset Password — {user.name}</DialogTitle>
      <DialogContent>
        {err && <Alert severity="error">{err}</Alert>}
        {tempPw && <Alert severity="success">Temp password: {tempPw}</Alert>}
        <Typography variant="body2" sx={{ mt: 1 }}>This will reset the user's password.</Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button variant="contained" onClick={submit}>Reset</Button>
      </DialogActions>
    </Dialog>
  )
}
