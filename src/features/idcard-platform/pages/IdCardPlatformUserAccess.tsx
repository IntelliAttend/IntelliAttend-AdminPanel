/** Super Admin — explicit ID Card Institution Admin grants and revocations. */
import { useEffect, useState } from 'react'
import {
  Alert, Box, Button, Card, MenuItem, Stack, Table, TableBody, TableCell,
  TableHead, TableRow, TextField, Typography, useTheme,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { errorMessage } from '../../id-cards/api/types'
import {
  grantAccessAdmin, listAccessAdmins, listAccessCandidates, revokeAccessAdmin,
} from '../../id-cards/api/accessApi'
import { adminScopeLabel } from '../../id-cards/utils/accessUi'
import { fieldSx, platformCardSx } from '../components/platformStyles'
import { StatusChip } from '../components/platformUi'

const PLATFORM_INSTITUTIONS = '/api/v1/platform/institutions'
interface InstitutionOption { id: string; name: string; status: string }

export default function IdCardPlatformUserAccess() {
  const theme = useTheme()
  const queryClient = useQueryClient()
  const [institutionId, setInstitutionId] = useState('')
  const [userId, setUserId] = useState('')
  const [scope, setScope] = useState<'INSTITUTION' | 'DEPARTMENT'>('INSTITUTION')
  const [departmentId, setDepartmentId] = useState('')
  const [designation, setDesignation] = useState('')
  const [reason, setReason] = useState('')
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)
  useEffect(() => {
    if (!feedback) return
    const timer = window.setTimeout(() => setFeedback(null), 6000)
    return () => window.clearTimeout(timer)
  }, [feedback])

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

      <Card sx={{ ...platformCardSx, p: 3 }}>
        <Typography sx={{ fontWeight: 700, mb: 2 }}>Grant access</Typography>
        <Box sx={{
          display: 'grid', gap: 2,
          gridTemplateColumns: { xs: 'minmax(0,1fr)', sm: 'repeat(2, minmax(0,1fr))', lg: 'repeat(3, minmax(0,1fr))' },
        }}>
          <TextField select label="Institution" value={institutionId} onChange={(e) => setInstitutionId(e.target.value)}
            size="small" sx={fieldSx} InputLabelProps={{ shrink: true }} fullWidth>
            <MenuItem value="">— select —</MenuItem>
            {(institutions.data ?? []).map((inst) => (
              <MenuItem key={inst.id} value={inst.id}>{inst.name} ({inst.id})</MenuItem>
            ))}
          </TextField>
          <TextField select label="User" value={userId} onChange={(e) => setUserId(e.target.value)}
            size="small" sx={fieldSx} InputLabelProps={{ shrink: true }} fullWidth
            helperText={institutionId ? undefined : 'Select an institution first.'}>
            <MenuItem value="">— select —</MenuItem>
            {(candidates.data ?? []).map((user) => (
              <MenuItem key={user.id} value={user.id}>{user.name} · {user.role} · {user.email}</MenuItem>
            ))}
          </TextField>
          <TextField select label="Scope" value={scope} onChange={(e) => setScope(e.target.value as 'INSTITUTION' | 'DEPARTMENT')}
            size="small" sx={fieldSx} InputLabelProps={{ shrink: true }} fullWidth>
            <MenuItem value="INSTITUTION">Institution</MenuItem>
            <MenuItem value="DEPARTMENT">Department</MenuItem>
          </TextField>
          <TextField label="Department ID" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} size="small" sx={fieldSx} InputLabelProps={{ shrink: true }} fullWidth placeholder="Only for department scope" />
          <TextField label="Designation" value={designation} onChange={(e) => setDesignation(e.target.value)} size="small" sx={fieldSx} InputLabelProps={{ shrink: true }} fullWidth placeholder="e.g. HOD, Dean" />
          <TextField
            label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} size="small"
            sx={fieldSx} InputLabelProps={{ shrink: true }} fullWidth
            helperText="Required to grant or revoke access."
          />
        </Box>
        <Button
          variant="contained"
          disabled={!institutionId || !userId || reason.trim().length < 3 || grant.isPending}
          onClick={() => grant.mutate({
            institution_id: institutionId, user_id: userId, scope,
            department_id: departmentId.trim() || null,
            designation: designation.trim() || null,
            reason: reason.trim(),
          })}
          sx={{ textTransform: 'none', borderRadius: 2, px: 2.5, mt: 2 }}
        >
          Grant access
        </Button>
      </Card>

      <Card sx={{ ...platformCardSx, overflow: 'hidden' }}>
        <Box sx={{ p: 2.5, pb: 1.5 }}>
          <Typography sx={{ fontWeight: 700 }}>Assigned Institution Admins</Typography>
          {!institutionId && (
            <Typography variant="caption" color="text.secondary">Select an institution above to see its assigned admins.</Typography>
          )}
        </Box>
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small" sx={{ minWidth: 640 }}>
            <TableHead>
              <TableRow sx={{ bgcolor: theme.palette.mode === 'dark' ? '#1c1c1e' : '#f8fafc' }}>
                <TableCell sx={{ fontWeight: 700 }}>User</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Designation</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Scope</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {institutionId && (admins.data ?? []).length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                    No institution admins assigned yet.
                  </TableCell>
                </TableRow>
              )}
              {(admins.data ?? []).map((admin) => (
                <TableRow key={admin.id} hover>
                  <TableCell sx={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace', fontSize: '0.8rem' }}>{admin.user_id}</TableCell>
                  <TableCell>{admin.designation ?? '—'}</TableCell>
                  <TableCell>{adminScopeLabel(admin)}</TableCell>
                  <TableCell><StatusChip status={admin.status} /></TableCell>
                  <TableCell align="right">
                    <Button size="small" color="error" disabled={admin.status !== 'ACTIVE' || reason.trim().length < 3 || revoke.isPending}
                      title={reason.trim().length < 3 ? 'Enter a reason above first' : 'Revoke this access'}
                      onClick={() => revoke.mutate({ id: admin.id, reason: reason.trim() })}
                      sx={{ textTransform: 'none' }}>
                      Revoke
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      </Card>
    </Stack>
  )
}
