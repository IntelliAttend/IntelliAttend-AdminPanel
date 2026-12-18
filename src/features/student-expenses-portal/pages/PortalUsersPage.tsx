import { useState } from 'react'
import {
  PageHeader,
} from '@features/accounts/components/AccountsUi'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { Ban, Check, KeyRound, Plus, RefreshCw } from 'lucide-react'
import { useAuthStore } from '@features/auth/store/authStore'
import { useMeContext } from '@hooks/useMeContext'
import { portalUsersApi, type PortalUser } from '../portalApi'
import { EmptyState, ErrorAlert, LoadingState } from '@features/student-expenses/components/SeUi'

import { errorMessage, TABLE_HEAD_SX } from '@features/student-expenses/utils/format'

export default function PortalUsersPage() {
  const role = useAuthStore((s) => s.role)
  const me = useMeContext()
  const qc = useQueryClient()
  const isSuperAdmin = role === 'super_admin'
  const [institutionId, setInstitutionId] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [inviteLink, setInviteLink] = useState<{ email: string; link: string } | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const tenantId = isSuperAdmin ? (institutionId.trim() || undefined) : undefined
  const { data, isLoading, isFetching, error, refetch } = useQuery({
    queryKey: ['se-portal-users', tenantId ?? 'self'],
    queryFn: () => portalUsersApi.list(tenantId),
    enabled: !isSuperAdmin || Boolean(tenantId),
  })

  const refresh = () => { void qc.invalidateQueries({ queryKey: ['se-portal-users'] }); void refetch() }

  const setActive = async (user: PortalUser, active: boolean) => {
    setActionError(null)
    try {
      await (active ? portalUsersApi.activate(user.id, tenantId) : portalUsersApi.deactivate(user.id, tenantId))
      refresh()
    } catch (e) {
      setActionError(errorMessage(e))
    }
  }

  const resetLink = async (user: PortalUser) => {
    setActionError(null)
    try {
      const res = await portalUsersApi.resetLink(user.id, tenantId)
      setInviteLink({ email: res.email, link: res.reset_link })
    } catch (e) {
      setActionError(errorMessage(e))
    }
  }

  return (
    <Box>
      <PageHeader
        title="Portal Users"
        subtitle="Student Expenses Portal login accounts for this institution"
        actions={
          <Stack direction="row" spacing={1} alignItems="center">
            <Tooltip title="Refresh"><span><IconButton aria-label="Refresh" size="small" onClick={refresh} disabled={isFetching}><RefreshCw size={16} /></IconButton></span></Tooltip>
            <Button variant="contained" startIcon={<Plus size={16} />} onClick={() => setCreateOpen(true)}>New Portal User</Button>
          </Stack>
        }
      />
      <ErrorAlert message={actionError ?? (error ? errorMessage(error) : null)} />
      {isSuperAdmin && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Super Admin mode: enter an institution ID to manage that institution's portal users.
          {(me.data as { institution?: { id?: string } } | undefined)?.institution?.id
            ? <> Your own institution is <strong>{(me.data as { institution?: { id?: string } }).institution?.id}</strong>.</>
            : null}
        </Alert>
      )}
      {isSuperAdmin && (
        <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
          <TextField label="Institution ID" size="small" placeholder="e.g. mrcet" value={institutionId} onChange={(e) => setInstitutionId(e.target.value)} sx={{ minWidth: 280 }} />
        </Paper>
      )}

      {isSuperAdmin && !tenantId ? (
        <EmptyState message="Enter an institution ID above to load its Student Expenses portal users." />
      ) : isLoading ? (
        <LoadingState />
      ) : (data?.items.length ?? 0) === 0 ? (
        <EmptyState message="No Student Expenses portal users yet. Create the first account — the invitee sets their own password via the generated link." />
      ) : (
        <Paper variant="outlined">
          <TableContainer>
            <Table size="small" sx={TABLE_HEAD_SX}>
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Email</TableCell>
                  <TableCell>Role</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(data?.items ?? []).map((u) => (
                  <TableRow key={u.id} hover>
                    <TableCell>{u.name}</TableCell>
                    <TableCell>{u.email}</TableCell>
                    <TableCell><Chip size="small" label={u.persona || u.role} variant="outlined" /></TableCell>
                    <TableCell>
                      <Chip size="small" label={u.is_active ? 'ACTIVE' : 'DISABLED'} color={u.is_active ? 'success' : 'error'} variant="outlined" />
                    </TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.5}>
                        <Tooltip title="Password reset link"><IconButton aria-label="Password reset link" size="small" onClick={() => void resetLink(u)}><KeyRound size={15} /></IconButton></Tooltip>
                        {u.is_active ? (
                          <Tooltip title="Deactivate"><IconButton aria-label="Deactivate" size="small" color="error" onClick={() => void setActive(u, false)}><Ban size={15} /></IconButton></Tooltip>
                        ) : (
                          <Tooltip title="Activate"><IconButton aria-label="Activate" size="small" color="success" onClick={() => void setActive(u, true)}><Check size={15} /></IconButton></Tooltip>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {createOpen && (
        <CreateUserDialog
          institutionId={tenantId}
          onClose={() => setCreateOpen(false)}
          onCreated={(email, link) => { setCreateOpen(false); setInviteLink({ email, link }); refresh() }}
        />
      )}
      <Dialog aria-labelledby="dialog-title-1" open={Boolean(inviteLink)} onClose={() => setInviteLink(null)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-1">Password Setup Link</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 1.5 }}>
            Send this one-time link to <strong>{inviteLink?.email}</strong>. The user sets their own password — no password is ever shown or stored.
          </Typography>
          <TextField fullWidth multiline minRows={3} value={inviteLink?.link ?? ''} InputProps={{ readOnly: true }} size="small" />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { if (inviteLink) void navigator.clipboard?.writeText(inviteLink.link) }}>Copy Link</Button>
          <Button variant="contained" onClick={() => setInviteLink(null)}>Done</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

function CreateUserDialog({
  institutionId, onClose, onCreated,
}: {
  institutionId?: string
  onClose: () => void
  onCreated: (email: string, link: string) => void
}) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const save = async () => {
    setError(null)
    if (!name.trim() || !email.trim().includes('@')) { setError('Enter the full name and a valid email address.'); return }
    setBusy(true)
    try {
      const created = await portalUsersApi.create({ name: name.trim(), email: email.trim(), institution_id: institutionId })
      onCreated(created.email, created.invite_link ?? '')
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog aria-labelledby="dialog-title-2" open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle id="dialog-title-2">New Student Expenses Portal User</DialogTitle>
      <DialogContent>
        <ErrorAlert message={error} />
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField label="Full Name" size="small" fullWidth required value={name} onChange={(e) => setName(e.target.value)} />
          <TextField label="Email Address" type="email" size="small" fullWidth required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="studentexpenses@intelliattend.app" />
          <Typography variant="caption" color="text.secondary">
            The account gets the <strong>student_expenses_admin</strong> role for this institution only. A password-setup link is generated on creation.
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="contained" onClick={() => void save()} disabled={busy}>{busy ? 'Creating…' : 'Create User'}</Button>
      </DialogActions>
    </Dialog>
  )
}
