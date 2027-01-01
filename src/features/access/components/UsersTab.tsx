import { useState, useMemo, useEffect } from 'react'
import { Box, TextField, Table, TableBody, TableCell, TableHead, TableRow, Button, Chip } from '@mui/material'
import { useNavigate } from 'react-router-dom'
import { useAccessUsers, useAssignments } from '../hooks/useAccessConsole'
import ProvisionStaffModal from './ProvisionStaffModal'
import MultiRoleEditorDrawer from './MultiRoleEditorDrawer'
import ResetPasswordModal from './ResetPasswordModal'
import DeactivateUserDialog from './DeactivateUserDialog'
import InvitationsPanel from './InvitationsPanel'
import InviteStaffModal from './InviteStaffModal'

export default function UsersTab({ institutionId }: { institutionId: string }) {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useState('')
  const [offset, setOffset] = useState(0)
  const limit = 50
  const params = useMemo(() => ({ search: debounced, limit, offset }), [debounced, offset])
  const { data: users = [] } = useAccessUsers(institutionId, params)
  const { data: assignments = [] } = useAssignments(institutionId)
  const [provisionOpen, setProvisionOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<any>(null)
  const [resetUser, setResetUser] = useState<any>(null)
  const [deactivateUser, setDeactivateUser] = useState<any>(null)
  const [inviteOpen, setInviteOpen] = useState(false)

  useEffect(() => { const t = setTimeout(() => setDebounced(search), 300); return () => clearTimeout(t) }, [search])

  return (
    <Box>
      <Box sx={{ display: 'flex', gap: 1, mb: 2 }}>
        <TextField size="small" placeholder="Search users" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Button variant="contained" onClick={() => setProvisionOpen(true)}>Provision Staff</Button>
        <Button variant="outlined" onClick={() => setInviteOpen(true)}>Invite Staff</Button>
      </Box>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Name</TableCell><TableCell>Email</TableCell><TableCell>Status</TableCell><TableCell>Roles</TableCell><TableCell>Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {(users ?? []).map((u: any) => (
            <TableRow key={u.id}>
              <TableCell>
                <Button size="small" onClick={() => navigate(`/dashboard/access/users/${u.id}`)} sx={{ textTransform: 'none', p: 0, minWidth: 0 }}>
                  {u.name}
                </Button>
              </TableCell>
              <TableCell>{u.email}</TableCell>
              <TableCell><Chip size="small" label={u.is_active === false ? 'Inactive' : 'Active'} color={u.is_active === false ? 'default' : 'success'} /></TableCell>
              <TableCell>{(assignments ?? []).filter((a:any)=>a.user_id===u.id).map((a:any)=>a.role_key ?? a.persona).join(', ')}</TableCell>
              <TableCell>
                <Button size="small" onClick={() => setEditingUser(u)}>Manage Roles</Button>
                <Button size="small" onClick={() => setResetUser(u)}>Reset Password</Button>
                <Button size="small" color="error" onClick={() => setDeactivateUser(u)}>Deactivate</Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
        <Button size="small" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}>Prev</Button>
        <Button size="small" onClick={() => setOffset(offset + limit)}>Next</Button>
      </Box>
      <InvitationsPanel institutionId={institutionId} />
      <InviteStaffModal open={inviteOpen} onClose={() => setInviteOpen(false)} institutionId={institutionId} />
      <ProvisionStaffModal open={provisionOpen} onClose={() => setProvisionOpen(false)} institutionId={institutionId} />
      <MultiRoleEditorDrawer open={!!editingUser} user={editingUser} onClose={() => setEditingUser(null)} institutionId={institutionId} />
      <ResetPasswordModal open={!!resetUser} user={resetUser} onClose={() => setResetUser(null)} institutionId={institutionId} />
      <DeactivateUserDialog open={!!deactivateUser} user={deactivateUser} onClose={() => setDeactivateUser(null)} institutionId={institutionId} />
    </Box>
  )
}
