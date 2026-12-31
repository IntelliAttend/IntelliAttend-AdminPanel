import { useState } from 'react'
import { Drawer, Box, Typography, Button, Stack, Select, MenuItem, FormControl, InputLabel } from '@mui/material'
import { useAssignments, useAccessMutations } from '../hooks/useAccessConsole'
import { accessApi } from '../api/accessApi'
import { useQuery } from '@tanstack/react-query'

export default function MultiRoleEditorDrawer({ open, user, onClose, institutionId }: { open: boolean; user: any; onClose: () => void; institutionId: string }) {
  const { data: assignments = [] } = useAssignments(institutionId, { user_id: user?.id })
  const mutations = useAccessMutations(institutionId)
  const [roleKey, setRoleKey] = useState('')
  const [scopeType] = useState<string | null>(null)
  const [scopeId] = useState<string | null>(null)
  const [campusIds] = useState<string[]>([])
  const { data: roles = [] } = useQuery({ queryKey: ['access', institutionId, 'roles'], queryFn: () => accessApi.listRoles(), enabled: !!institutionId })
  const { data: hostels = [] } = useQuery({ queryKey: ['access', institutionId, 'hostels'], queryFn: () => accessApi.listHostels(), enabled: !!institutionId })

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
        <Select value={roleKey} label="Role" onChange={(e) => setRoleKey(e.target.value)}>
          {(roles ?? []).map((r: any) => <MenuItem key={r.role_key} value={r.role_key}>{r.name}</MenuItem>)}
        </Select>
      </FormControl>
      <Button variant="contained" onClick={() => mutations.createAssignment.mutate({ user_id: user.id, role_key: roleKey, scope_type: scopeType, scope_id: scopeId, campus_ids: campusIds })} disabled={!roleKey}>Assign</Button>
      <Box sx={{ mt: 2 }}>
        <Typography variant="caption">Hostels: {hostels.length}</Typography>
      </Box>
    </Drawer>
  )
}
