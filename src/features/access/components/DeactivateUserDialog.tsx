import { useState } from 'react'
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, Alert, Typography } from '@mui/material'
import { useAccessMutations } from '../hooks/useAccessConsole'

export default function DeactivateUserDialog({ open, user, onClose, institutionId }: { open: boolean; user: any; onClose: () => void; institutionId: string }) {
  const mutations = useAccessMutations(institutionId)
  const [err, setErr] = useState('')
  if (!user) return null
  const submit = async () => {
    setErr('')
    try { await mutations.deactivateUser.mutateAsync(user.id); onClose() } catch (e: any) { setErr(e?.response?.data?.detail ?? e?.message ?? 'Failed') }
  }
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Deactivate User</DialogTitle>
      <DialogContent>
        {err && <Alert severity="error">{err}</Alert>}
        <Typography>Deactivate {user.name}?</Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" color="error" onClick={submit}>Deactivate</Button>
      </DialogActions>
    </Dialog>
  )
}
