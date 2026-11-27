import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert, Box, Button, Card, Chip, CircularProgress, Stack, Table, TableBody,
  TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import { ShieldPlus } from 'lucide-react'
import {
  grantAdmin, idcardPlatformKeys, listAdmins, listAudit, platformErrorMessage, revokeAdmin,
} from '../api/idcardPlatformApi'

export default function IdCardPlatformAdmins() {
  const queryClient = useQueryClient()
  const [platformAdminId, setPlatformAdminId] = useState('')
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)

  const admins = useQuery({ queryKey: idcardPlatformKeys.admins, queryFn: listAdmins })
  const audit = useQuery({ queryKey: idcardPlatformKeys.audit, queryFn: () => listAudit(20) })

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: idcardPlatformKeys.all })
  }

  const grant = useMutation({
    mutationFn: grantAdmin,
    onSuccess: () => { setFeedback({ text: 'ID Card platform access granted.', error: false }); setPlatformAdminId(''); invalidate() },
    onError: (error) => setFeedback({ text: platformErrorMessage(error), error: true }),
  })
  const revoke = useMutation({
    mutationFn: revokeAdmin,
    onSuccess: () => { setFeedback({ text: 'ID Card platform access revoked.', error: false }); invalidate() },
    onError: (error) => setFeedback({ text: platformErrorMessage(error), error: true }),
  })

  const busy = grant.isPending || revoke.isPending

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Platform administrators</Typography>
        <Typography variant="body2" color="text.secondary">
          Dedicated ID Card authority on existing platform identities. No tenant data access.
        </Typography>
      </Box>

      {feedback && <Alert severity={feedback.error ? 'error' : 'success'} onClose={() => setFeedback(null)}>{feedback.text}</Alert>}

      <Card sx={{ p: 3, boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: 2.5 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }}>
          <TextField
            size="small"
            label="Platform admin ID"
            placeholder="e.g. pa_abc123"
            value={platformAdminId}
            onChange={(event) => setPlatformAdminId(event.target.value)}
            sx={{ minWidth: 260 }}
          />
          <Button
            variant="contained"
            disabled={busy || !platformAdminId.trim()}
            startIcon={grant.isPending ? <CircularProgress size={14} color="inherit" /> : <ShieldPlus size={14} />}
            onClick={() => grant.mutate(platformAdminId.trim())}
            sx={{ textTransform: 'none', borderRadius: 2 }}
          >
            Grant ID Card platform access
          </Button>
        </Stack>
      </Card>

      <Card sx={{ boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: 2.5, overflow: 'hidden' }}>
        <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Typography sx={{ fontWeight: 700 }}>Current grants</Typography>
        </Box>
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Platform admin</TableCell>
                <TableCell>Email</TableCell>
                <TableCell>Scope</TableCell>
                <TableCell>Status</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {admins.isLoading ? (
                <TableRow><TableCell colSpan={5}><CircularProgress size={18} /></TableCell></TableRow>
              ) : admins.error ? (
                <TableRow><TableCell colSpan={5}><Alert severity="error">{platformErrorMessage(admins.error)}</Alert></TableCell></TableRow>
              ) : (admins.data ?? []).length === 0 ? (
                <TableRow><TableCell colSpan={5}>No ID Card platform administrators yet.</TableCell></TableRow>
              ) : (admins.data ?? []).map((role) => (
                <TableRow key={role.id}>
                  <TableCell>{role.platform_admin_name ?? role.platform_admin_id}</TableCell>
                  <TableCell>{role.platform_admin_email ?? '—'}</TableCell>
                  <TableCell>{role.scope}</TableCell>
                  <TableCell><Chip size="small" color={role.status === 'ACTIVE' ? 'success' : 'default'} label={role.status} /></TableCell>
                  <TableCell align="right">
                    <Button
                      size="small"
                      color="error"
                      disabled={busy || role.status === 'REVOKED'}
                      onClick={() => revoke.mutate(role.id)}
                      sx={{ textTransform: 'none' }}
                    >
                      Revoke
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      </Card>

      <Card sx={{ p: 2, boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: 2.5 }}>
        <Typography sx={{ fontWeight: 700, mb: 1 }}>Recent access changes</Typography>
        {audit.isLoading ? <CircularProgress size={18} /> : audit.error ? (
          <Alert severity="error">{platformErrorMessage(audit.error)}</Alert>
        ) : (
          <Stack spacing={0.5}>
            {(audit.data ?? []).slice(0, 10).map((row) => (
              <Typography key={row.id} variant="caption" color="text.secondary">
                {new Date(row.created_at).toLocaleString()} · {row.action} · {row.actor_email ?? row.actor_id}
              </Typography>
            ))}
            {(audit.data ?? []).length === 0 && <Typography variant="caption">No changes recorded.</Typography>}
          </Stack>
        )}
      </Card>
    </Stack>
  )
}
