import { useState } from 'react'
import { Drawer, Box, Typography, Button, Stack, Select, MenuItem, FormControl, InputLabel } from '@mui/material'
import { useAssignments, useAccessMutations } from '../hooks/useAccessConsole'
import { accessApi } from '../api/accessApi'
import { useQuery } from '@tanstack/react-query'
import { useCampuses } from '@features/structure/api/useStructure'

export default function MultiRoleEditorDrawer({ open, user, onClose, institutionId }: { open: boolean; user: any; onClose: () => void; institutionId: string }) {
  const { data: assignments = [] } = useAssignments(institutionId, { user_id: user?.id })
  const mutations = useAccessMutations(institutionId)
  const [roleKey, setRoleKey] = useState('')
  const [scopeType, setScopeType] = useState<string | null>(null)
  const [scopeId, setScopeId] = useState<string | null>(null)
  const [campusIds, setCampusIds] = useState<string[]>([])
  const { data: roles = [] } = useQuery({ queryKey: ['access', institutionId, 'roles'], queryFn: () => accessApi.listRoles(), enabled: !!institutionId })
  const { data: hostels = [] } = useQuery({ queryKey: ['access', institutionId, 'hostels'], queryFn: () => accessApi.listHostels(), enabled: !!institutionId })
  const { data: stockLocations = [] } = useQuery({ queryKey: ['access', institutionId, 'stock-locations'], queryFn: () => accessApi.listStockLocations(), enabled: !!institutionId })

  const selectedRole = (roles ?? []).find((r: any) => r.role_key === roleKey)
  const scopeClass = selectedRole?.scope_class

  // reset scope when role changes
  const onRoleChange = (rk: string) => {
    setRoleKey(rk)
    const r = (roles ?? []).find((x: any) => x.role_key === rk)
    if (r?.scope_class === 'institution') { setScopeType(null); setScopeId(null); setCampusIds([]) }
    else { setScopeType(null); setScopeId(null); setCampusIds([]) }
  }

  const effectiveScopeType = scopeClass === 'campus' ? 'campus' : scopeClass === 'hostel' ? 'hostel' : scopeClass === 'stock_location' ? 'stock_location' : null

  if (!user) return null
  return (
    <Drawer anchor="right" open={open} onClose={onClose} PaperProps={{ sx: { width: 480, p: 2 } }}>
      <Typography variant="h6" sx={{ mb: 2 }}>Manage Roles — {user.name}</Typography>
      <Stack spacing={1} sx={{ mb: 2 }}>
        {(assignments ?? []).map((a: any) => (
          <Box key={a.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid #e2e8f0', borderRadius: 1, p: 1 }}>
            <Box>
              <Typography sx={{ fontWeight: 600 }}>{a.role_key ?? a.persona}</Typography>
              <Typography variant="caption">{a.scope_type ?? 'institution'} {a.scope_id ?? ''} {a.campus_ids?.join(', ')}</Typography>
            </Box>
            <Button size="small" color="error" onClick={() => mutations.deleteAssignment.mutate(a.id)}>Revoke</Button>
          </Box>
        ))}
      </Stack>
      <FormControl fullWidth size="small" sx={{ mb: 1 }}>
        <InputLabel>Role</InputLabel>
        <Select value={roleKey} label="Role" onChange={(e) => onRoleChange(e.target.value)}>
          {(roles ?? []).filter((r: any) => r.role_key !== 'super_admin' && r.scope_class !== 'platform').map((r: any) => <MenuItem key={r.role_key} value={r.role_key}>{r.name}</MenuItem>)}
        </Select>
      </FormControl>
      {scopeClass === 'campus' && (() => {
        const campuses = useCampuses().data ?? []
        return (
          <FormControl fullWidth size="small" sx={{ mb: 1 }}>
            <InputLabel>Campus</InputLabel>
            <Select value={scopeId ?? ''} label="Campus" onChange={(e) => { setScopeId(e.target.value); setScopeType('campus'); setCampusIds(e.target.value ? [e.target.value] : []) }}>
              {campuses.map((c: any) => <MenuItem key={c.id} value={c.id}>{c.name ?? c.id}</MenuItem>)}
            </Select>
          </FormControl>
        )
      })()}
      {scopeClass === 'hostel' && (
        <FormControl fullWidth size="small" sx={{ mb: 1 }}>
          <InputLabel>Hostel</InputLabel>
          <Select value={scopeId ?? ''} label="Hostel" onChange={(e) => { setScopeId(e.target.value); setScopeType('hostel') }}>
            {hostels.map((h: any) => <MenuItem key={h.id} value={h.id}>{h.name}</MenuItem>)}
          </Select>
        </FormControl>
      )}
      {scopeClass === 'stock_location' && (
        <FormControl fullWidth size="small" sx={{ mb: 1 }}>
          <InputLabel>Stock Location</InputLabel>
          <Select value={scopeId ?? ''} label="Stock Location" onChange={(e) => { setScopeId(e.target.value); setScopeType('stock_location') }}>
            {stockLocations.map((s: any) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
          </Select>
        </FormControl>
      )}
      <Button variant="contained" onClick={() => mutations.createAssignment.mutate({ user_id: user.id, role_key: roleKey, scope_type: scopeType ?? effectiveScopeType, scope_id: scopeId, campus_ids: campusIds })} disabled={!roleKey}>Assign</Button>
    </Drawer>
  )
}
