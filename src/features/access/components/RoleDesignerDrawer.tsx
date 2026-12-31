import { useState, useEffect } from 'react'
import { Drawer, Typography, TextField, MenuItem, Button, Stack } from '@mui/material'
import PermissionMatrix from './PermissionMatrix'
import type { PermissionCatalogResponse, InstitutionRole, RoleTemplate } from '../types'

export default function RoleDesignerDrawer({ open, onClose, role, template, catalog, onSave }: {
  open: boolean
  onClose: () => void
  role: InstitutionRole | null
  template?: RoleTemplate | null
  catalog: PermissionCatalogResponse | null
  onSave: (body: Record<string, unknown>, selected: Set<string>) => void
}) {
  const [name, setName] = useState('')
  const [roleKey, setRoleKey] = useState('')
  const [description, setDescription] = useState('')
  const [axis, setAxis] = useState('academic')
  const [scopeClass, setScopeClass] = useState('institution')
  const [rank, setRank] = useState(50)
  const [selected, setSelected] = useState<Set<string>>(new Set())

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (template && !role) {
      setName(template.name)
      setRoleKey(template.template_key)
      setDescription(template.description)
      setAxis(template.axis)
      setScopeClass(template.scope_class)
      setRank(template.rank)
      setSelected(new Set(template.grantable_permissions))
      return
    }
    if (role) {
      setName(role.name)
      setRoleKey(role.role_key)
      setDescription(role.description ?? '')
      setAxis(role.axis ?? 'academic')
      setScopeClass(role.scope_class)
      setRank(role.rank)
      setSelected(new Set())
    } else {
      setName(''); setRoleKey(''); setDescription(''); setAxis('academic'); setScopeClass('institution'); setRank(50); setSelected(new Set())
    }
  }, [role, open])
  /* eslint-enable react-hooks/set-state-in-effect */

  // expose via window? Instead accept template prop? We'll handle in parent.
  const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '')

  return (
    <Drawer anchor="right" open={open} onClose={onClose} PaperProps={{ sx: { width: 560, p: 2 } }}>
      <Typography variant="h6" sx={{ mb: 2 }}>{role ? 'Edit Role' : 'Create Role'}</Typography>
      <Stack spacing={2}>
        <TextField label="Name" value={name} onChange={(e) => { setName(e.target.value); if (!role) setRoleKey(slugify(e.target.value)) }} fullWidth />
        <TextField label="Role key" value={roleKey} onChange={(e) => setRoleKey(e.target.value)} fullWidth disabled={!!role} />
        <TextField label="Description" value={description} onChange={(e) => setDescription(e.target.value)} fullWidth multiline rows={2} />
        <TextField label="Axis" value={axis} onChange={(e) => setAxis(e.target.value)} fullWidth />
        <TextField select label="Scope class" value={scopeClass} onChange={(e) => setScopeClass(e.target.value)} fullWidth>
          {['self','class','department','program','campus','institution'].map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
        </TextField>
        <TextField label="Rank" type="number" value={rank} onChange={(e) => setRank(Number(e.target.value))} fullWidth />
        <PermissionMatrix catalog={catalog} selected={selected} onChange={setSelected} isAdminEdit={role?.role_key === 'admin'} />
        <Stack direction="row" spacing={1} justifyContent="flex-end">
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="contained" onClick={() => onSave({ name, role_key: roleKey, description, axis, scope_class: scopeClass, rank, use_static_floor: false, permissions: Object.fromEntries([...selected].map((p) => [p, true])) }, selected)}>Save</Button>
        </Stack>
      </Stack>
    </Drawer>
  )
}
