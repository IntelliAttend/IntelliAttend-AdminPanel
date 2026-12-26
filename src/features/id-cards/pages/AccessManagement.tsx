/** Institution Admin — delegate only capabilities they personally possess. */
import { useState } from 'react'
import {
  Alert, Box, Button, Card, Chip, MenuItem, Stack, Table, TableBody, TableCell,
  TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { errorMessage } from '../api/types'
import {
  delegateCapability, listTenantAdmins, listUserCapabilities,
} from '../api/accessApi'
import { adminScopeLabel } from '../utils/accessUi'

const CAPABILITIES = [
  { value: 'idcard.view', label: 'View cards' },
  { value: 'idcard.issue', label: 'Issue cards' },
  { value: 'idcard.manage', label: 'Manage cards' },
  { value: 'rfid.inventory', label: 'RFID inventory' },
  { value: 'rfid.assign', label: 'RFID assignment' },
  { value: 'rfid.suspend', label: 'RFID suspend' },
  { value: 'rfid.lookup', label: 'RFID lookup' },
]

export default function AccessManagement() {
  const queryClient = useQueryClient()
  const [userId, setUserId] = useState('')
  const [capability, setCapability] = useState('idcard.view')
  const [allowed, setAllowed] = useState(true)
  const [reason, setReason] = useState('')
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)

  const admins = useQuery({ queryKey: ['idcard-access', 'tenant-admins'], queryFn: listTenantAdmins })
  const caps = useQuery({
    queryKey: ['idcard-access', 'user-caps', userId],
    queryFn: () => listUserCapabilities(userId),
    enabled: Boolean(userId),
  })

  const delegate = useMutation({
    mutationFn: delegateCapability,
    onSuccess: () => {
      setFeedback({ text: 'Permission updated immediately.', error: false })
      void queryClient.invalidateQueries({ queryKey: ['idcard-access', 'user-caps', userId] })
    },
    onError: (err) => setFeedback({ text: errorMessage(err), error: true }),
  })

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Access management</Typography>
        <Typography variant="body2" color="text.secondary">
          Designation is descriptive only. Delegate only capabilities you possess; an explicit denial always overrides grants and takes effect immediately.
        </Typography>
      </Box>
      {feedback && <Alert severity={feedback.error ? 'error' : 'success'} onClose={() => setFeedback(null)}>{feedback.text}</Alert>}

      <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: 'divider' }}>
        <Typography sx={{ fontWeight: 700, mb: 2 }}>Institution Admins</Typography>
        <Table size="small">
          <TableHead><TableRow><TableCell>User</TableCell><TableCell>Designation</TableCell><TableCell>Scope</TableCell><TableCell>Status</TableCell></TableRow></TableHead>
          <TableBody>
            {(admins.data ?? []).map((admin) => (
              <TableRow key={admin.id} hover sx={{ cursor: 'pointer' }} onClick={() => setUserId(admin.user_id)}>
                <TableCell>{admin.user_id}</TableCell>
                <TableCell>{admin.designation ?? '—'}</TableCell>
                <TableCell>{adminScopeLabel(admin)}</TableCell>
                <TableCell><Chip size="small" label={admin.status} color={admin.status === 'ACTIVE' ? 'success' : 'default'} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <Card sx={{ p: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: 'divider' }}>
        <Typography sx={{ fontWeight: 700, mb: 2 }}>Delegate a capability</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} flexWrap="wrap" useFlexGap>
          <TextField select label="User" value={userId} onChange={(e) => setUserId(e.target.value)}
            size="small" sx={{ minWidth: 220 }} InputLabelProps={{ shrink: true }}>
            <MenuItem value="">— select —</MenuItem>
            {(admins.data ?? []).map((admin) => (
              <MenuItem key={admin.id} value={admin.user_id}>{admin.user_id}</MenuItem>
            ))}
          </TextField>
          <TextField select label="Capability" value={capability} onChange={(e) => setCapability(e.target.value)}
            size="small" sx={{ minWidth: 200 }} InputLabelProps={{ shrink: true }}>
            {CAPABILITIES.map((item) => <MenuItem key={item.value} value={item.value}>{item.label}</MenuItem>)}
          </TextField>
          <TextField select label="Effect" value={allowed ? 'grant' : 'deny'}
            onChange={(e) => setAllowed(e.target.value === 'grant')}
            size="small" sx={{ minWidth: 130 }} InputLabelProps={{ shrink: true }}>
            <MenuItem value="grant">Grant</MenuItem>
            <MenuItem value="deny">Deny</MenuItem>
          </TextField>
          <TextField label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} size="small"
            helperText="Required to grant or deny a capability." />
          <Button variant="contained" disabled={!userId || reason.trim().length < 3 || delegate.isPending}
            onClick={() => delegate.mutate({ user_id: userId, capability, allowed, reason: reason.trim() })}>
            Apply
          </Button>
        </Stack>
        {caps.data && (
          <Box sx={{ mt: 2 }}>
            <Typography variant="caption" color="text.secondary">Effective capabilities for {UserIdLabel(caps.data.user_id)}</Typography>
            <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mt: 1 }}>
              {caps.data.capabilities.map((item) => (
                <Chip key={item} size="small" label={item}
                  color={caps.data.overrides[item] === 'DENY' ? 'error' : 'success'} />
              ))}
            </Stack>
          </Box>
        )}
      </Card>
    </Stack>
  )
}

function UserIdLabel(id: string): string {
  return id
}
