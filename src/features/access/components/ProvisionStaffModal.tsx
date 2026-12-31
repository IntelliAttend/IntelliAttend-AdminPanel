import { useState } from 'react'
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField, MenuItem, FormControl, InputLabel, Select, Checkbox, FormControlLabel, Alert } from '@mui/material'
import { useRoles, useAccessMutations } from '../hooks/useAccessConsole'

export default function ProvisionStaffModal({ open, onClose, institutionId }: { open: boolean; onClose: () => void; institutionId: string }) {
  const { data: roles = [] } = useRoles(institutionId)
  const mutations = useAccessMutations(institutionId)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [roleKey, setRoleKey] = useState('')
  const [confirmHigh, setConfirmHigh] = useState(false)
  const [tempPw, setTempPw] = useState('')
  const [err, setErr] = useState('')

  const isHigh = roleKey === 'admin' || roleKey === 'principal'

  const submit = async () => {
    setErr('')
    try {
      const res: any = await mutations.provision.mutateAsync({ email, name, role_key: roleKey, confirm_high_privilege: confirmHigh })
      setTempPw(res?.temp_password ?? '')
    } catch (e: any) {
      setErr(e?.response?.data?.detail ?? e?.message ?? 'Failed')
    }
  }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Provision Staff</DialogTitle>
      <DialogContent>
        {err && <Alert severity="error" sx={{ mb: 1 }}>{err}</Alert>}
        {tempPw && <Alert severity="success" sx={{ mb: 1 }}>Temp password: {tempPw}</Alert>}
        <TextField label="Email" value={email} onChange={(e) => setEmail(e.target.value)} fullWidth sx={{ mt: 1 }} />
        <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} fullWidth sx={{ mt: 1 }} />
        <FormControl fullWidth sx={{ mt: 1 }}>
          <InputLabel>Role</InputLabel>
          <Select value={roleKey} label="Role" onChange={(e) => setRoleKey(e.target.value)}>
            {(roles ?? []).map((r: any) => <MenuItem key={r.role_key} value={r.role_key}>{r.name}</MenuItem>)}
          </Select>
        </FormControl>
        {isHigh && <FormControlLabel control={<Checkbox checked={confirmHigh} onChange={(e) => setConfirmHigh(e.target.checked)} />} label="I confirm high-privilege provisioning" />}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button variant="contained" onClick={submit}>Provision</Button>
      </DialogActions>
    </Dialog>
  )
}
