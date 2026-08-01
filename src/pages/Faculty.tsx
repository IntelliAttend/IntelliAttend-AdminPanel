import React, { useMemo, useState } from 'react';
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, TextField, MenuItem,
  Stack, Button, Dialog, DialogTitle, DialogContent, DialogActions, Snackbar,
  IconButton, Tooltip,
} from '@mui/material';
import { Plus, Trash2, Copy, Check } from 'lucide-react';
import { DataGrid, type GridColDef, type GridRowParams } from '@mui/x-data-grid';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  useFaculty, useCreateFaculty, useDeleteFaculty,
} from '../hooks/useApi';

const Faculty: React.FC = () => {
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

  const departmentsMap = useMemo(() => {
    const map: Record<string, string> = {};
    faculty?.forEach((f) => {
      if (f.department_id && f.department) map[f.department_id] = f.department;
    });
    return map;
  }, [faculty]);

  const statuses = useMemo(() => {
    const set = new Set<string>();
    faculty?.forEach((f) => { if (f.status) set.add(f.status); });
    return ['All', ...Array.from(set).sort()];
  }, [faculty]);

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
      field: 'employee_id',
      headerName: 'Employee ID',
      flex: 1,
      minWidth: 120,
      renderCell: (params) => (
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {params.value || '-'}
        </Typography>
      ),
    },
    { field: 'name', headerName: 'Full Name', flex: 1.5, minWidth: 160 },
    { field: 'email', headerName: 'Email', flex: 2, minWidth: 200 },
    { field: 'phone', headerName: 'Phone', flex: 1, minWidth: 130 },
    { field: 'department', headerName: 'Department', flex: 1.2, minWidth: 140 },
    { field: 'designation', headerName: 'Designation', flex: 1.2, minWidth: 140 },
    {
      field: 'status',
      headerName: 'Status',
      flex: 0.8,
      minWidth: 100,
      renderCell: (params) => (
        <Chip
          label={params.value || 'active'}
          variant="outlined"
          size="small"
          color={params.value === 'active' ? 'primary' : 'default'}
          sx={{ textTransform: 'capitalize' }}
        />
      ),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 80,
      sortable: false,
      renderCell: (params) => (
        <Tooltip title="Delete faculty">
          <IconButton size="small" color="error" onClick={(e) => handleDelete(e, params.row.id, params.row.name)}>
            <Trash2 size={18} />
          </IconButton>
        </Tooltip>
      ),
    },
  ];

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} gap={2} sx={{ mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>Faculty Directory</Typography>
          <Typography variant="body1" color="text.secondary">
            {rows.length} of {faculty?.length || 0} faculty members
          </Typography>
        </Box>
        <Button
          variant="contained"
          startIcon={<Plus size={18} />}
          onClick={() => setCreateOpen(true)}
          sx={{ borderRadius: 3, px: 3, alignSelf: { xs: 'stretch', sm: 'center' } }}
        >
          Add Faculty
        </Button>
      </Stack>

      {error && <Alert severity="warning" sx={{ mb: 3 }}>Failed to load faculty. {error?.message || 'Sign in to view data.'}</Alert>}

      <Card sx={{ mb: 3, p: 2, borderRadius: 3 }}>
        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
          <TextField select size="small" label="Department" value={filterDept} onChange={(e) => setFilterDept(e.target.value)} sx={{ minWidth: 160 }}>
            {departments.map((d) => <MenuItem key={d} value={d}>{d === 'All' ? 'All Departments' : d}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="Status" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} sx={{ minWidth: 120 }}>
            {statuses.map((s) => <MenuItem key={s} value={s}>{s === 'All' ? 'All Statuses' : s}</MenuItem>)}
          </TextField>
        </Stack>
      </Card>

      <Card sx={{ height: 650, width: '100%', position: 'relative' }}>
        {isLoading && (
          <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1, bgcolor: (theme) => theme.palette.mode === 'light' ? 'rgba(255,255,255,0.7)' : 'rgba(5,5,5,0.7)' }}>
            <CircularProgress color="primary" />
          </Box>
        )}
        <DataGrid
          rows={rows}
          columns={columns}
          initialState={{ pagination: { paginationModel: { page: 0, pageSize: 20 } } }}
          pageSizeOptions={[10, 20, 50, 100]}
          disableRowSelectionOnClick
          onRowClick={(params: GridRowParams) => navigate(`${location.pathname}/${params.row.id}`)}
          sx={{
            border: 'none',
            '& .MuiDataGrid-row': { cursor: 'pointer' },
            '& .MuiDataGrid-columnHeaders': { bgcolor: (theme) => theme.palette.mode === 'light' ? 'rgba(0,0,0,0.02)' : 'rgba(255,255,255,0.02)', borderBottom: '1px solid', borderColor: 'divider' },
            '& .MuiDataGrid-cell:focus': { outline: 'none' },
          }}
        />
      </Card>

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 4 } }}>
        <DialogTitle sx={{ fontWeight: 800, px: 3, pt: 3 }}>Add New Faculty</DialogTitle>
        <DialogContent dividers sx={{ px: 3, py: 2 }}>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Full Name *" value={createForm.name} onChange={(e) => setCreateForm(f => ({ ...f, name: e.target.value }))} fullWidth required />
            <TextField label="Email *" value={createForm.email} onChange={(e) => setCreateForm(f => ({ ...f, email: e.target.value }))} fullWidth required type="email" />
            <TextField label="Phone" value={createForm.phone} onChange={(e) => setCreateForm(f => ({ ...f, phone: e.target.value }))} fullWidth />
            <TextField label="Employee ID" value={createForm.employee_id} onChange={(e) => setCreateForm(f => ({ ...f, employee_id: e.target.value }))} fullWidth helperText="Defaults to email prefix if left empty" />
            <TextField label="Designation" value={createForm.designation} onChange={(e) => setCreateForm(f => ({ ...f, designation: e.target.value }))} fullWidth />
            <TextField select label="Department" value={createForm.department_id} onChange={(e) => setCreateForm(f => ({ ...f, department_id: e.target.value }))} fullWidth>
              <MenuItem value="">None</MenuItem>
              {Object.entries(departmentsMap).map(([id, name]) => (
                <MenuItem key={id} value={id}>{name}</MenuItem>
              ))}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setCreateOpen(false)} color="inherit" sx={{ borderRadius: 3 }}>Cancel</Button>
          <Button onClick={handleCreate} variant="contained" disabled={createMutation.isPending || !createForm.name || !createForm.email} sx={{ borderRadius: 3, px: 3 }}>
            {createMutation.isPending ? 'Creating...' : 'Create Faculty'}
          </Button>
        </DialogActions>
      </Dialog>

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
