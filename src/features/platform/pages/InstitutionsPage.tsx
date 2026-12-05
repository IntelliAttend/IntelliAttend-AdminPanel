import { useState } from 'react';
import {
  Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, Typography, Paper, CircularProgress,
} from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { usePlatformInstitutions, useTransition } from '../api/usePlatform';
import { useQueryClient } from '@tanstack/react-query';

const STATUS_COLOR: Record<string, 'success' | 'warning' | 'error' | 'default' | 'info'> = {
  active: 'success',
  provisioning: 'info',
  configuring: 'info',
  validating: 'warning',
  suspended: 'error',
  exiting: 'warning',
  archived: 'default',
};

const ACTIONS: Record<string, Array<{ action: string; label: string; color: 'primary' | 'warning' | 'error' | 'success' }>> = {
  active: [
    { action: 'suspend', label: 'Suspend', color: 'warning' },
    { action: 'begin_exit', label: 'Archive (soft delete)', color: 'error' },
  ],
  suspended: [
    { action: 'resume', label: 'Reactivate', color: 'success' },
    { action: 'begin_exit', label: 'Archive (soft delete)', color: 'error' },
  ],
  archived: [
    { action: 'reinstate', label: 'Reinstate', color: 'primary' },
  ],
  provisioning: [
    { action: 'begin_configuration', label: 'Configure', color: 'primary' },
  ],
  configuring: [
    { action: 'begin_validation', label: 'Validate', color: 'primary' },
  ],
  validating: [
    { action: 'activate', label: 'Activate', color: 'success' },
  ],
};

export default function InstitutionsPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const { data, isLoading, isError } = usePlatformInstitutions(q, status);

  const [confirm, setConfirm] = useState<{
    tenantId: string;
    tenantName: string;
    action: string;
    label: string;
    color: 'primary' | 'warning' | 'error' | 'success';
    needsReason: boolean;
  } | null>(null);
  const [reason, setReason] = useState('');
  const [acting, setActing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const transition = useTransition(confirm?.tenantId ?? '');

  const handleAction = async () => {
    if (!confirm) return;
    setActing(true);
    setError(null);
    try {
      await transition.mutateAsync({ action: confirm.action, reason: reason || undefined });
      qc.invalidateQueries({ queryKey: ['platform', 'institutions'] });
      qc.invalidateQueries({ queryKey: ['platform', 'dashboard'] });
      setConfirm(null);
      setReason('');
    } catch (e: any) {
      setError(e?.response?.data?.detail ?? e?.message ?? 'Action failed');
    } finally {
      setActing(false);
    }
  };

  return (
    <Box sx={{ p: 3, maxWidth: 1200, mx: 'auto' }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Box>
          <Typography variant="h5" fontWeight={700}>Institutions (tenants)</Typography>
          <Typography variant="body2" color="text.secondary">
            Every school on the platform. Manage modules, lifecycle, and access per tenant.
          </Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <TextField size="small" label="Search" value={q} onChange={(e) => setQ(e.target.value)} />
          <TextField size="small" label="Status" value={status} onChange={(e) => setStatus(e.target.value)} placeholder="active, suspended..." />
          <Button variant="contained" onClick={() => navigate('/dashboard/infrastructure/platform/onboard')}>Onboard school</Button>
        </Stack>
      </Stack>

      {isLoading && <Typography>Loading institutions...</Typography>}
      {isError && <Typography color="error">Could not load institutions.</Typography>}
      {error && <Typography color="error" sx={{ mb: 1 }}>{error}</Typography>}

      {!isLoading && !isError && (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>Slug</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Plan</TableCell>
                <TableCell align="right">Modules</TableCell>
                <TableCell align="right">Users</TableCell>
                <TableCell align="right">Boards</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(data ?? []).map((i: any) => (
                <TableRow key={i.id} hover>
                  <TableCell>
                    <Typography variant="body2" fontWeight={600} sx={{ cursor: 'pointer' }}
                      onClick={() => navigate(`/dashboard/infrastructure/platform/institutions/${i.id}`)}>
                      {i.name}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="body2" color="text.secondary">{i.slug}</Typography>
                  </TableCell>
                  <TableCell>
                    <Chip size="small" label={i.status} color={STATUS_COLOR[i.status] ?? 'default'} />
                  </TableCell>
                  <TableCell>{i.plan_code ?? '-'}</TableCell>
                  <TableCell align="right">{i.module_count}</TableCell>
                  <TableCell align="right">{i.user_count}</TableCell>
                  <TableCell align="right">{i.boards_online}/{i.boards_total}</TableCell>
                  <TableCell>
                    <Stack direction="row" spacing={0.5} flexWrap="wrap">
                      {(ACTIONS[i.status] ?? []).map((a) => (
                        <Button
                          key={a.action}
                          size="small"
                          variant="outlined"
                          color={a.color}
                          disabled={acting}
                          onClick={() => {
                            setConfirm({
                              tenantId: i.id,
                              tenantName: i.name,
                              action: a.action,
                              label: a.label,
                              color: a.color,
                              needsReason: a.action === 'suspend' || a.action === 'begin_exit' || a.action === 'reinstate',
                            });
                            setReason('');
                            setError(null);
                          }}
                        >
                          {a.label}
                        </Button>
                      ))}
                      <Button size="small" variant="text" onClick={() => navigate(`/dashboard/infrastructure/platform/institutions/${i.id}`)}>
                        Manage
                      </Button>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
              {(data ?? []).length === 0 && (
                <TableRow>
                  <TableCell colSpan={8} align="center">
                    <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                      No institutions found. Onboard a school to get started.
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {/* Confirmation dialog */}
      <Dialog open={!!confirm} onClose={() => { if (!acting) { setConfirm(null); setReason(''); } }} maxWidth="sm" fullWidth>
        <DialogTitle>{confirm?.label} — {confirm?.tenantName}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 2 }}>
            {confirm?.action === 'suspend' && 'This will immediately deny all users of this institution access (TENANT_SUSPENDED). Data is preserved.'}
            {confirm?.action === 'begin_exit' && 'This begins the offboarding process. The tenant will be archived after readiness checks pass.'}
            {confirm?.action === 'resume' && 'This reactivates the tenant. All users regain access.'}
            {confirm?.action === 'reinstate' && 'This reinstates the tenant for re-onboarding from provisioning state.'}
            {confirm?.action === 'begin_configuration' && 'Start configuring this tenant.'}
            {confirm?.action === 'begin_validation' && 'Run the readiness gate for this tenant.'}
            {confirm?.action === 'activate' && 'Activate this tenant and go live.'}
          </Typography>
          {confirm?.needsReason && (
            <TextField
              fullWidth
              size="small"
              label="Reason (required)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              required
              sx={{ mt: 1 }}
            />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setConfirm(null); setReason(''); }} disabled={acting}>Cancel</Button>
          <Button
            variant="contained"
            color={confirm?.color ?? 'primary'}
            disabled={acting || (confirm?.needsReason && !reason.trim())}
            onClick={handleAction}
            startIcon={acting ? <CircularProgress size={16} /> : undefined}
          >
            {acting ? 'Working...' : confirm?.label}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}