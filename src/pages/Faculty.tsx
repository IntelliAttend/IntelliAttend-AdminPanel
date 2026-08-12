import React, { useMemo, useState } from 'react';
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, TextField, MenuItem,
  Stack, Button, Dialog, DialogTitle, DialogContent, DialogActions, Snackbar,
  IconButton, Tooltip, Avatar, alpha, useTheme,
} from '@mui/material';
import { Plus, Trash2, Copy, Check, UserSquare2, Mail, Building2 } from 'lucide-react';
import { type GridColDef, type GridRowParams } from '@mui/x-data-grid';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  useFaculty, useCreateFaculty, useDeleteFaculty,
} from '../hooks/useApi';
import { ResponsiveDataContainer, MobileFilterBar } from '@shared/components';

const Faculty: React.FC = () => {
  const theme = useTheme();
  const { data: faculty, isLoading, error, refetch } = useFaculty(200);
  const createMutation = useCreateFaculty();
  const deleteMutation = useDeleteFaculty();
  const navigate = useNavigate();
  const location = useLocation();

  const [filterDept, setFilterDept] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState<Record<string, string>>({
    name: '', email: '', phone: '', employee_id: '', designation: '', department_id: '',
  });
  const [snackbar, setSnackbar] = useState<{ message: string; severity: 'success' | 'error' } | null>(null);
  const [credentials, setCredentials] = useState<{ id: string; name: string; email: string; password: string } | null>(null);
  const [copied, setCopied] = useState(false);

  const departments = useMemo(() => {
    const set = new Set<string>();
    faculty?.forEach((f) => { if (f.department) set.add(f.department); });
    return ['All', ...Array.from(set).sort()];
  }, [faculty]);

  const statuses = useMemo(() => {
    const set = new Set<string>();
    faculty?.forEach((f) => { if (f.status) set.add(f.status); });
    return ['All', ...Array.from(set).sort()];
  }, [faculty]);

  const activeFilterCount = (filterDept !== 'All' ? 1 : 0) + (filterStatus !== 'All' ? 1 : 0);

  const clearFilters = () => {
    setFilterDept('All');
    setFilterStatus('All');
  };

  const rows = useMemo(() => {
    return (faculty || []).filter((f) => {
      if (filterDept !== 'All' && f.department !== filterDept) return false;
      if (filterStatus !== 'All' && f.status !== filterStatus) return false;
      return true;
    }).map((f) => ({ ...f, id: f.id }));
  }, [faculty, filterDept, filterStatus]);

  const handleCreate = async () => {
    try {
      const result = await createMutation.mutateAsync({
        name: createForm.name,
        email: createForm.email,
        phone: createForm.phone || undefined,
        employee_id: createForm.employee_id || undefined,
        designation: createForm.designation || undefined,
        department_id: createForm.department_id || undefined,
      });
      setCreateOpen(false);
      setCreateForm({ name: '', email: '', phone: '', employee_id: '', designation: '', department_id: '' });
      if (result?.temporary_password) {
        setCredentials({ id: result.id, name: result.name, email: result.email, password: result.temporary_password });
      } else {
        setSnackbar({ message: 'Faculty created successfully', severity: 'success' });
      }
      refetch();
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } }; message?: string };
      const msg = axiosErr?.response?.data?.detail || axiosErr?.message || 'Failed to create faculty';
      setSnackbar({ message: msg, severity: 'error' });
    }
  };

  const handleDelete = (e: React.MouseEvent, id: string, name: string) => {
    e.stopPropagation();
    if (window.confirm(`Delete ${name}? This will deactivate their account.`)) {
      deleteMutation.mutate(id, {
        onSuccess: () => {
          setSnackbar({ message: 'Faculty deleted', severity: 'success' });
          refetch();
        },
        onError: () => {
          setSnackbar({ message: 'Failed to delete faculty', severity: 'error' });
        },
      });
    }
  };

  const columns: GridColDef[] = [
    {
      field: 'name',
      headerName: 'Faculty Name',
      flex: 1.5,
      minWidth: 160,
      renderCell: (params) => (
        <Typography variant="body2" sx={{ fontWeight: 700 }}>
          {params.value}
        </Typography>
      ),
    },
    { field: 'employee_id', headerName: 'Emp ID', flex: 0.8, minWidth: 100 },
    { field: 'email', headerName: 'Email', flex: 2, minWidth: 180 },
    { field: 'designation', headerName: 'Designation', flex: 1, minWidth: 130 },
    { field: 'department', headerName: 'Department', flex: 1, minWidth: 120 },
    {
      field: 'status',
      headerName: 'Status',
      flex: 0.8,
      minWidth: 90,
      renderCell: (params) => (
        <Chip
          label={params.value || 'active'}
          variant="outlined"
          size="small"
          color={params.value === 'active' ? 'success' : 'default'}
          sx={{ textTransform: 'capitalize', fontWeight: 600 }}
        />
      ),
    },
    {
      field: 'actions',
      headerName: '',
      width: 60,
      sortable: false,
      renderCell: (params) => (
        <Tooltip title="Deactivate Faculty">
          <IconButton size="small" color="error" onClick={(e) => handleDelete(e, params.row.id, params.row.name)}>
            <Trash2 size={16} />
          </IconButton>
        </Tooltip>
      ),
    },
  ];

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} gap={2} sx={{ mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5, fontSize: { xs: '1.5rem', sm: '2rem' } }}>
            Faculty Directory
          </Typography>
          <Typography variant="body1" color="text.secondary">
            {rows.length} of {faculty?.length || 0} faculty members
          </Typography>
        </Box>
        <Button
          variant="contained"
          color="primary"
          startIcon={<Plus size={18} />}
          onClick={() => setCreateOpen(true)}
          sx={{ borderRadius: 2.5, fontWeight: 700, px: 2.5, py: 1, alignSelf: { xs: 'stretch', sm: 'center' } }}
        >
          Add Faculty
        </Button>
      </Stack>

      {error && <Alert severity="warning" sx={{ mb: 3, borderRadius: 2 }}>Failed to load faculty directory.</Alert>}

      <MobileFilterBar activeFilterCount={activeFilterCount} onClearFilters={clearFilters}>
        <Card sx={{ p: 2, borderRadius: 3 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} flexWrap="wrap" useFlexGap>
            <TextField select size="small" label="Department" value={filterDept} onChange={(e) => setFilterDept(e.target.value)} sx={{ minWidth: { xs: '100%', sm: 160 } }}>
              {departments.map((d) => <MenuItem key={d} value={d}>{d === 'All' ? 'All Departments' : d}</MenuItem>)}
            </TextField>
            <TextField select size="small" label="Status" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} sx={{ minWidth: { xs: '100%', sm: 140 } }}>
              {statuses.map((s) => <MenuItem key={s} value={s}>{s === 'All' ? 'All Statuses' : s}</MenuItem>)}
            </TextField>
          </Stack>
        </Card>
      </MobileFilterBar>

      <Card sx={{ position: 'relative', borderRadius: 3, overflow: 'hidden' }}>
        {isLoading && (
          <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2, bgcolor: alpha(theme.palette.background.paper, 0.7) }}>
            <CircularProgress color="primary" />
          </Box>
        )}
        <ResponsiveDataContainer
          rows={rows}
          columns={columns}
          initialState={{ pagination: { paginationModel: { page: 0, pageSize: 20 } } }}
          pageSizeOptions={[10, 20, 50]}
          disableRowSelectionOnClick
          onRowClickNav={(row) => navigate(`${location.pathname}/${row.id}`)}
          onRowClick={(params: GridRowParams) => navigate(`${location.pathname}/${params.row.id}`)}
          containerHeight={650}
          renderMobileCard={({ row, onClick }) => (
            <Card
              onClick={onClick}
              sx={{
                p: 2,
                borderRadius: 2.5,
                border: `1px solid ${theme.palette.divider}`,
                '&:hover': { borderColor: 'primary.main', bgcolor: alpha(theme.palette.primary.main, 0.02) },
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Avatar sx={{ bgcolor: alpha(theme.palette.secondary.main, 0.12), color: 'secondary.main', width: 36, height: 36 }}>
                    <UserSquare2 size={18} />
                  </Avatar>
                  <Box>
                    <Typography variant="body2" fontWeight={700}>
                      {row.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {row.designation || 'Faculty Member'}
                    </Typography>
                  </Box>
                </Box>
                <Chip
                  label={row.status || 'active'}
                  size="small"
                  color={row.status === 'active' ? 'success' : 'default'}
                  variant="outlined"
                  sx={{ textTransform: 'capitalize', fontWeight: 600 }}
                />
              </Box>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5, pt: 1, borderTop: `1px solid ${alpha(theme.palette.divider, 0.5)}` }}>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Mail size={12} /> {row.email}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Building2 size={12} /> {row.department || 'No Dept'} {row.employee_id ? `• ID: ${row.employee_id}` : ''}
                </Typography>
              </Box>
            </Card>
          )}
        />
      </Card>

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 4, p: { xs: 1, sm: 2 } } }}>
        <DialogTitle sx={{ fontWeight: 800, px: 3, pt: 3 }}>Onboard New Faculty</DialogTitle>
        <DialogContent dividers sx={{ px: 3, py: 2 }}>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Full Name" fullWidth required value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} />
            <TextField label="Email" fullWidth required value={createForm.email} onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} />
            <TextField label="Employee ID" fullWidth value={createForm.employee_id} onChange={(e) => setCreateForm({ ...createForm, employee_id: e.target.value })} />
            <TextField label="Designation" fullWidth value={createForm.designation} onChange={(e) => setCreateForm({ ...createForm, designation: e.target.value })} placeholder="e.g. Assistant Professor" />
            <TextField label="Phone" fullWidth value={createForm.phone} onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setCreateOpen(false)} color="inherit" sx={{ borderRadius: 2 }}>Cancel</Button>
          <Button onClick={handleCreate} variant="contained" disabled={createMutation.isPending || !createForm.name || !createForm.email} sx={{ borderRadius: 2, px: 3 }}>
            {createMutation.isPending ? 'Creating...' : 'Onboard'}
          </Button>
        </DialogActions>
      </Dialog>

      {credentials && (
        <Dialog open={Boolean(credentials)} onClose={() => setCredentials(null)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 4, p: 2 } }}>
          <DialogTitle sx={{ fontWeight: 800 }}>Faculty Credentials Generated</DialogTitle>
          <DialogContent dividers>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Share these login details with <strong>{credentials.name}</strong>.
            </Typography>
            <Box sx={{ p: 2, bgcolor: alpha(theme.palette.primary.main, 0.05), borderRadius: 2, border: `1px solid ${theme.palette.divider}` }}>
              <Typography variant="caption" color="text.secondary">Email</Typography>
              <Typography variant="body2" fontWeight={700} sx={{ mb: 1 }}>{credentials.email}</Typography>
              <Typography variant="caption" color="text.secondary">Temporary Password</Typography>
              <Typography variant="body2" fontWeight={700} sx={{ fontFamily: 'monospace' }}>{credentials.password}</Typography>
            </Box>
          </DialogContent>
          <DialogActions sx={{ p: 2 }}>
            <Button
              startIcon={copied ? <Check size={16} /> : <Copy size={16} />}
              onClick={() => {
                navigator.clipboard.writeText(`Email: ${credentials.email}\nPassword: ${credentials.password}`);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              color={copied ? 'success' : 'primary'}
            >
              {copied ? 'Copied' : 'Copy Credentials'}
            </Button>
            <Button variant="contained" onClick={() => setCredentials(null)} sx={{ borderRadius: 2 }}>Done</Button>
          </DialogActions>
        </Dialog>
      )}

      <Snackbar
        open={!!snackbar}
        autoHideDuration={4000}
        onClose={() => setSnackbar(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={snackbar?.severity || 'info'} variant="filled" sx={{ borderRadius: 3 }}>
          {snackbar?.message}
        </Alert>
      </Snackbar>

      <Dialog open={!!credentials} onClose={() => { setCredentials(null); setCopied(false); }} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 4 } }}>
        <DialogTitle sx={{ fontWeight: 800, px: 3, pt: 3 }}>
          Faculty Created — Account Credentials
        </DialogTitle>
        <DialogContent dividers sx={{ px: 3, py: 3 }}>
          <Alert severity="warning" sx={{ mb: 3, borderRadius: 2 }}>
            Save these credentials — this is the <strong>only time</strong> the password is shown.
          </Alert>
          <Stack spacing={2}>
            <Box sx={{ p: 2, bgcolor: (t) => t.palette.mode === 'light' ? 'grey.50' : 'grey.900', borderRadius: 2 }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>Email (Login ID)</Typography>
              <Typography variant="body1" sx={{ fontWeight: 600, fontFamily: 'monospace' }}>{credentials?.email}</Typography>
            </Box>
            <Box sx={{ p: 2, bgcolor: (t) => t.palette.mode === 'light' ? 'grey.50' : 'grey.900', borderRadius: 2 }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, mb: 0.5, display: 'block' }}>Temporary Password</Typography>
              <Stack direction="row" alignItems="center" spacing={1}>
                <Typography variant="body1" sx={{ fontWeight: 600, fontFamily: 'monospace', flex: 1 }}>{credentials?.password}</Typography>
                <Tooltip title={copied ? 'Copied!' : 'Copy password'}>
                  <IconButton size="small" onClick={() => { navigator.clipboard.writeText(credentials?.password || ''); setCopied(true); setTimeout(() => setCopied(false), 2000); }}>
                    {copied ? <Check size={16} /> : <Copy size={16} />}
                  </IconButton>
                </Tooltip>
              </Stack>
            </Box>
          </Stack>
          <Box sx={{ mt: 3, p: 2, bgcolor: 'info.light', borderRadius: 2 }}>
            <Typography variant="caption" color="info.dark" sx={{ display: 'block', lineHeight: 1.6 }}>
              The faculty will use this email and temporary password to sign in via the mobile app.
              They will be prompted to set a new password on first login.
            </Typography>
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => { setCredentials(null); setCopied(false); }} variant="contained" sx={{ borderRadius: 3, px: 3 }}>
            Got it
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Faculty;
