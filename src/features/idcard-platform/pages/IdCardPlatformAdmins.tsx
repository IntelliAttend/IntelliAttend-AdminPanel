import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Alert, Box, Button, Card, CircularProgress, Stack, Table, TableBody,
  TableCell, TableHead, TableRow, TextField, Typography, useTheme,
} from '@mui/material'
import { ShieldPlus } from 'lucide-react'
import { fieldSx, platformCardSx } from '../components/platformStyles'
import { StatusChip } from '../components/platformUi'
import { actionLabel, actionTone, actorLabel, actorTitle, formatWhen } from '../utils/dashboardFormat'

const SCOPE_LABELS: Record<string, string> = {
  idcard: 'ID Card platform',
}
import {
  grantAdmin, idcardPlatformKeys, listAdmins, listAudit, platformErrorMessage, revokeAdmin,
} from '../api/idcardPlatformApi'

export default function IdCardPlatformAdmins() {
  const theme = useTheme()
  const headSx = { bgcolor: theme.palette.mode === 'dark' ? '#1c1c1e' : '#f8fafc' } as const
  const queryClient = useQueryClient()
  const [platformAdminId, setPlatformAdminId] = useState('')
  const [feedback, setFeedback] = useState<{ text: string; error: boolean } | null>(null)
  useEffect(() => {
    if (!feedback) return
    const timer = window.setTimeout(() => setFeedback(null), 6000)
    return () => window.clearTimeout(timer)
  }, [feedback])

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

      <Card sx={{ ...platformCardSx, p: 3 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'flex-start' }}>
          <TextField
            size="small"
            label="Platform admin ID"
            placeholder="e.g. pa_abc123"
            helperText="The platform_admins row ID to grant ID Card access."
            value={platformAdminId}
            onChange={(event) => setPlatformAdminId(event.target.value)}
            sx={{ ...fieldSx, minWidth: { xs: '100%', sm: 300 } }}
            InputLabelProps={{ shrink: true }}
          />
          <Button
            variant="contained"
            disabled={busy || !platformAdminId.trim()}
            startIcon={grant.isPending ? <CircularProgress size={14} color="inherit" /> : <ShieldPlus size={14} />}
            onClick={() => grant.mutate(platformAdminId.trim())}
            sx={{ textTransform: 'none', borderRadius: 2, px: 2.5, height: 40, alignSelf: { xs: 'flex-start', sm: 'center' }, whiteSpace: 'nowrap' }}
          >
            Grant ID Card platform access
          </Button>
        </Stack>
      </Card>

      <Card sx={{ ...platformCardSx, overflow: 'hidden' }}>
        <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Typography sx={{ fontWeight: 700 }}>Current grants</Typography>
        </Box>
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small" sx={{ minWidth: 680 }}>
            <TableHead>
              <TableRow sx={headSx}>
                <TableCell sx={{ fontWeight: 700 }}>Platform admin</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Email</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Scope</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Actions</TableCell>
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
                <TableRow key={role.id} hover>
                  <TableCell sx={{ fontWeight: 600 }}>{role.platform_admin_name ?? role.platform_admin_id}</TableCell>
                  <TableCell>{role.platform_admin_email ?? '—'}</TableCell>
                  <TableCell title={role.scope}>{SCOPE_LABELS[role.scope] ?? role.scope}</TableCell>
                  <TableCell><StatusChip status={role.status} /></TableCell>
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

      <Card sx={{ ...platformCardSx, overflow: 'hidden' }}>
        <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Typography sx={{ fontWeight: 700 }}>Recent access changes</Typography>
        </Box>
        {audit.isLoading ? (
          <Box sx={{ p: 3 }}><CircularProgress size={18} /></Box>
        ) : audit.error ? (
          <Box sx={{ p: 2 }}><Alert severity="error">{platformErrorMessage(audit.error)}</Alert></Box>
        ) : (audit.data ?? []).length === 0 ? (
          <Typography variant="body2" color="text.secondary" sx={{ p: 3 }}>No changes recorded.</Typography>
        ) : (
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small" sx={{ minWidth: 560 }}>
              <TableHead>
                <TableRow sx={headSx}>
                  <TableCell sx={{ fontWeight: 700 }}>When</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Action</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Actor</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(audit.data ?? []).slice(0, 10).map((row) => (
                  <TableRow key={row.id} hover>
                    <TableCell sx={{ whiteSpace: 'nowrap', color: 'text.secondary', fontSize: '0.82rem' }}>{formatWhen(row.created_at)}</TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontSize: '0.82rem', fontWeight: 600, color: actionTone(row.action) === 'success' ? 'success.main' : actionTone(row.action) === 'warning' ? 'warning.main' : 'text.primary' }}>
                        {actionLabel(row.action)}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace' }}>
                        {row.action}
                      </Typography>
                    </TableCell>
                    <TableCell title={actorTitle(row.actor_email, row.actor_id)} sx={{ whiteSpace: 'nowrap', fontSize: '0.82rem' }}>
                      {actorLabel(row.actor_email, row.actor_id)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
        )}
      </Card>
    </Stack>
  )
}
