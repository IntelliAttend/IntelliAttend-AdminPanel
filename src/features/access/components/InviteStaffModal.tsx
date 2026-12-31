import { useEffect, useState } from 'react'
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField, MenuItem, FormControl, InputLabel, Select, Checkbox, FormControlLabel, Alert, Typography } from '@mui/material'
import { useRoles, useInvitationMutations } from '../hooks/useAccessConsole'

export default function InviteStaffModal({ open, onClose, institutionId, prefill }: { open: boolean; onClose: () => void; institutionId: string; prefill?: any }) {
  const { data: roles = [] } = useRoles(institutionId)
  const mutations = useInvitationMutations(institutionId)
  const [email, setEmail] = useState(prefill?.email ?? '')
  const [name, setName] = useState(prefill?.name ?? '')
  const [roleKey, setRoleKey] = useState(prefill?.role_key ?? '')
  const [campusIds, setCampusIds] = useState<string[]>(prefill?.campus_ids ?? [])
  const [expires, setExpires] = useState(72)
  const [confirmHigh, setConfirmHigh] = useState(false)
  const [err, setErr] = useState('')
  const [inviteLink, setInviteLink] = useState('')

  useEffect(() => {
    if (prefill) {
      const t = setTimeout(() => {
        setEmail(prefill.email ?? '')
        setName(prefill.name ?? '')
        setRoleKey(prefill.role_key ?? '')
        setCampusIds(prefill.campus_ids ?? [])
      }, 0)
      return () => clearTimeout(t)
    }
    return undefined
  }, [prefill])

  const selectedRole = (roles ?? []).find((r: any) => r.role_key === roleKey)
  const isHigh = !!(selectedRole?.permissions?.['role:manage'] || selectedRole?.permissions?.['access:assign'])

  const submit = async () => {
    setErr('')
    try {
      const res: any = await mutations.create.mutateAsync({ email, name, role_key: roleKey, campus_ids: campusIds, confirm_high_privilege: confirmHigh, expires_in_hours: expires })
      const token = res?.invite_token
      setInviteLink(`${window.location.origin}/accept-invitation?token=${encodeURIComponent(token)}`)
    } catch (e: any) {
      const detail = e?.response?.data?.detail
      setErr(typeof detail === 'string' ? detail : (e?.message ?? 'Failed'))
    }
  }

  const copy = () => { navigator.clipboard.writeText(inviteLink) }

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Invite Staff</DialogTitle>
      <DialogContent>
        {err && <Alert severity="error" sx={{ mb: 1 }}>{err}</Alert>}
        {inviteLink && (
          <Alert severity="success" sx={{ mb: 1 }}>
            <Typography variant="body2">One-time invite link (shown only once):</Typography>
            <Typography variant="body2" sx={{ wordBreak: 'break-all' }}>{inviteLink}</Typography>
            <Button size="small" onClick={copy} sx={{ mt: 1 }}>Copy Invite Link</Button>
          </Alert>
        )}
        <TextField label="Email" value={email} onChange={(e) => setEmail(e.target.value)} fullWidth sx={{ mt: 1 }} />
        <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} fullWidth sx={{ mt: 1 }} />
        <FormControl fullWidth sx={{ mt: 1 }}>
          <InputLabel>Role</InputLabel>
          <Select value={roleKey} label="Role" onChange={(e) => setRoleKey(e.target.value)}>
            {(roles ?? []).filter((r: any) => r.is_active !== false && r.role_key !== 'super_admin' && r.scope_class !== 'platform').map((r: any) => <MenuItem key={r.role_key} value={r.role_key}>{r.name}</MenuItem>)}
          </Select>
        </FormControl>
        <FormControl fullWidth sx={{ mt: 1 }}>
          <InputLabel>Expiry</InputLabel>
          <Select value={expires} label="Expiry" onChange={(e) => setExpires(Number(e.target.value))}>
            <MenuItem value={24}>24h</MenuItem>
            <MenuItem value={72}>72h</MenuItem>
            <MenuItem value={168}>7 days</MenuItem>
          </Select>
        </FormControl>
        {isHigh && <FormControlLabel control={<Checkbox checked={confirmHigh} onChange={(e) => setConfirmHigh(e.target.checked)} />} label="I confirm high-privilege invitation" />}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button variant="contained" onClick={submit}>Send Invitation</Button>
      </DialogActions>
    </Dialog>
  )
}
