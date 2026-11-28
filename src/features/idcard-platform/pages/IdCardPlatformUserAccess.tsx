/** Super Admin — explicit ID Card Institution Admin grants and revocations. */
import { useState } from 'react'
import {
  Alert, Box, Button, Card, Chip, MenuItem, Stack, Table, TableBody, TableCell,
  TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { errorMessage } from '../../id-cards/api/types'
import {
  grantAccessAdmin, listAccessAdmins, listAccessCandidates, revokeAccessAdmin,
} from '../../id-cards/api/accessApi'
import { adminScopeLabel } from '../../id-cards/utils/accessUi'

const PLATFORM_INSTITUTIONS = '/api/v1/platform/institutions'
interface InstitutionOption { id: string; name: string; status: string }

export default function IdCardPlatformUserAccess() {
  const queryClient = useQueryClient()
  const [institutionId, setInstitutionId] = useState('')
  const [userId, setUserId] = useState('')
  const [scope, setScope] = useState<'INSTITUTION' | 'DEPARTMENT'>('INSTITUTION')
  const [departmentId, setDepartmentId] = useState('')
  const [designation, setDesignation] = useState('')
  const [reason, setReason] = useState('')
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)

  const institutions = useQuery<InstitutionOption[]>({
    queryKey: ['platform', 'institutions'],
    queryFn: async () => (await apiClient.get(PLATFORM_INSTITUTIONS)).data,
  })
  const admins = useQuery({
    queryKey: ['idcard-access', 'admins', institutionId],
    queryFn: () => listAccessAdmins(institutionId),
    enabled: Boolean(institutionId),
  })
  const candidates = useQuery({
    queryKey: ['idcard-access', 'candidates', institutionId],
    queryFn: () => listAccessCandidates(institutionId),
    enabled: Boolean(institutionId),
  })

  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['idcard-access'] })
  const grant = useMutation({
    mutationFn: grantAccessAdmin,
    onSuccess: () => { setFeedback({ text: 'Institution Admin access granted.', error: false }); invalidate() },
    onError: (err) => setFeedback({ text: errorMessage(err), error: true }),
  })
  const revoke = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => revokeAccessAdmin(id, reason),
    onSuccess: () => { setFeedback({ text: 'Access revoked.', error: false }); invalidate() },
    onError: (err) => setFeedback({ text: errorMessage(err), error: true }),
  })

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>User access</Typography>
        <Typography variant="body2" color="text.secondary">
          ID Card Institution Admin access is explicit. Designation never grants access; HOD/Dean without a department is institution-scoped.
        </Typography>
      </Box>
      {feedback && <Alert severity={feedback.error ? 'error' : 'success'} onClose={() => setFeedback(null)}>{feedback.text}</Alert>}

      <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: 'divider' }}>
        <Typography sx={{ fontWeight: 700, mb: 2 }}>Grant access</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} flexWrap="wrap" useFlexGap>
          <TextField select label="Institution" value={institutionId} onChange={(e) => setInstitutionId(e.target.value)}
            size="small" sx={{ minWidth: 220 }} InputLabelProps={{ shrink: true }}>
            <MenuItem value="">— select —</MenuItem>
            {(institutions.data ?? []).map((inst) => (
              <MenuItem key={inst.id} value={inst.id}>{inst.name} ({inst.id})</MenuItem>
            ))}
          </TextField>
          <TextField select label="User" value={userId} onChange={(e) => setUserId(e.target.value)}
            size="small" sx={{ minWidth: 240 }} InputLabelProps={{ shrink: true }}>
            <MenuItem value="">— select —</MenuItem>
            {(candidates.data ?? []).map((user) => (
              <MenuItem key={user.id} value={user.id}>{user.name} · {user.role} · {user.email}</MenuItem>
            ))}
          </TextField>
          <TextField select label="Scope" value={scope} onChange={(e) => setScope(e.target.value as 'INSTITUTION' | 'DEPARTMENT')}
            size="small" sx={{ minWidth: 150 }} InputLabelProps={{ shrink: true }}>
            <MenuItem value="INSTITUTION">Institution</MenuItem>
            <MenuItem value="DEPARTMENT">Department</MenuItem>
          </TextField>
          <TextField label="Department ID" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} size="small" />
          <TextField label="Designation" value={designation} onChange={(e) => setDesignation(e.target.value)} size="small" />
          <TextField
            label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} size="small"
            helperText="Required to grant or revoke access."
          />
          <Button variant="contained" disabled={!institutionId || !userId || reason.trim().length < 3 || grant.isPending}
            onClick={() => grant.mutate({
              institution_id: institutionId, user_id: userId, scope,
              department_id: departmentId.trim() || null,
              designation: designation.trim() || null,
              reason: reason.trim(),
            })}>
            Grant access
          </Button>
        </Stack>
      </Card>

      <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: 'divider' }}>
        <Typography sx={{ fontWeight: 700, mb: 2 }}>Assigned Institution Admins</Typography>
        <Table size="small">
          <TableHead><TableRow>
            <TableCell>User</TableCell><TableCell>Designation</TableCell><TableCell>Scope</TableCell>
            <TableCell>Status</TableCell><TableCell align="right">Action</TableCell>
          </TableRow></TableHead>
          <TableBody>
            {(admins.data ?? []).map((admin) => (
              <TableRow key={admin.id}>
                <TableCell>{admin.user_id}</TableCell>
                <TableCell>{admin.designation ?? '—'}</TableCell>
                <TableCell>{adminScopeLabel(admin)}</TableCell>
                <TableCell><Chip size="small" label={admin.status} color={admin.status === 'ACTIVE' ? 'success' : 'default'} /></TableCell>
                <TableCell align="right">
                  <Button size="small" color="error" disabled={admin.status !== 'ACTIVE' || reason.trim().length < 3 || revoke.isPending}
                    onClick={() => revoke.mutate({ id: admin.id, reason: reason.trim() })}>
                    Revoke
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </Stack>
  )
}
