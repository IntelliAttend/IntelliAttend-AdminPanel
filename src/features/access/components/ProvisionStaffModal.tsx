import { useEffect, useState } from 'react'
import { Dialog, DialogTitle, DialogContent, DialogActions, Button, TextField, MenuItem, FormControl, InputLabel, Select, Checkbox, FormControlLabel, Alert } from '@mui/material'
import { useRoles, useAccessMutations } from '../hooks/useAccessConsole'
import InviteStaffModal from './InviteStaffModal'

export default function ProvisionStaffModal({ open, onClose, institutionId }: { open: boolean; onClose: () => void; institutionId: string }) {
  const { data: roles = [] } = useRoles(institutionId)
  const mutations = useAccessMutations(institutionId)
  const [email, setEmail] = useState('')
  const [name, setName] = useState('')
  const [roleKey, setRoleKey] = useState('')
  const [campusIds, setCampusIds] = useState<string[]>([])
  const [confirmHigh, setConfirmHigh] = useState(false)
  const [tempPw, setTempPw] = useState('')
  const [err, setErr] = useState('')
  const [bridge, setBridge] = useState(false)

  const selectedRole = (roles ?? []).find((r: any) => r.role_key === roleKey)
  const isHigh = !!(selectedRole?.permissions?.['role:manage'] || selectedRole?.permissions?.['access:assign'])
  const needsCampus = selectedRole?.scope_class === 'campus' || selectedRole?.scope_class === 'hostel' || selectedRole?.scope_class === 'stock_location'

  // campuses hook may not exist; fetch via accessApi
  const [campuses, setCampuses] = useState<{ id: string; name: string }[]>([])
  useEffect(() => {
    let cancelled = false
    import('../api/accessApi').then(({ accessApi }) => {
      accessApi.listHostels().catch(() => []).then(() => {}) // noop
    })
    // use /campuses endpoint if available
    fetch('/api/v1/campuses').then(r => r.json()).then((d) => { if (!cancelled && Array.isArray(d)) setCampuses(d) }).catch(() => { setCampuses([]) })
    return () => { cancelled = true }
  }, [])

  const submit = async () => {
    setErr('')
    setBridge(false)
    try {
      const res: any = await mutations.provision.mutateAsync({ email, name, role_key: roleKey, campus_ids: campusIds, confirm_high_privilege: confirmHigh })
      setTempPw(res?.temp_password ?? '')
    } catch (e: any) {
      const detail = e?.response?.data?.detail
      const code = typeof detail === 'object' && detail !== null ? detail.error_code : undefined
      if (code === 'EMAIL_EXISTS') {
        setBridge(true)
        setErr('This email already belongs to an existing IntelliAttend user. Send an invitation so they can join with their existing password.')
      } else {
        setErr(typeof detail === 'string' ? detail : (e?.message ?? 'Failed'))
      }
    }
  }

  return (
    <>
      <Dialog open={open && !bridge} onClose={onClose} maxWidth="sm" fullWidth>
        <DialogTitle>Provision Staff</DialogTitle>
        <DialogContent>
          {err && <Alert severity="error" sx={{ mb: 1 }}>{err}</Alert>}
          {tempPw && <Alert severity="success" sx={{ mb: 1 }}>Temp password: {tempPw}</Alert>}
          <TextField label="Email" value={email} onChange={(e) => setEmail(e.target.value)} fullWidth sx={{ mt: 1 }} />
          <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} fullWidth sx={{ mt: 1 }} />
          <FormControl fullWidth sx={{ mt: 1 }}>
            <InputLabel>Role</InputLabel>
            <Select value={roleKey} label="Role" onChange={(e) => setRoleKey(e.target.value)}>
              {(roles ?? []).filter((r: any) => r.is_active !== false && r.role_key !== 'super_admin' && r.scope_class !== 'platform').map((r: any) => <MenuItem key={r.role_key} value={r.role_key}>{r.name}</MenuItem>)}
            </Select>
          </FormControl>
          {needsCampus && (
            <>
              <FormControl fullWidth sx={{ mt: 1 }}>
                <InputLabel>Campus</InputLabel>
                <Select multiple value={campusIds} label="Campus" onChange={(e) => setCampusIds(e.target.value as string[])}>
                  {campuses.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
                </Select>
              </FormControl>
              {campuses.length === 0 && (
                <Alert severity="warning" sx={{ mt: 1 }}>
                  No campuses loaded. Create one under Structure → Campuses first.
                </Alert>
              )}
            </>
          )}
          {isHigh && <FormControlLabel control={<Checkbox checked={confirmHigh} onChange={(e) => setConfirmHigh(e.target.checked)} />} label="I confirm high-privilege provisioning" />}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Close</Button>
          <Button variant="contained" onClick={submit}>Provision</Button>
        </DialogActions>
      </Dialog>
      {bridge && (
        <InviteStaffModal open={true} onClose={() => { setBridge(false); onClose() }} institutionId={institutionId} prefill={{ email, name, role_key: roleKey, campus_ids: campusIds }} />
      )}
    </>
  )
}
