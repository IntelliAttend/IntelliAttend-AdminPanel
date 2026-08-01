import React, { useMemo, useState } from 'react';
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, TextField, MenuItem, Stack, Button,
  Dialog, DialogTitle, DialogContent, DialogActions, Grid
} from '@mui/material';
import { DataGrid, type GridColDef, type GridRowParams } from '@mui/x-data-grid';
import { Plus, UserPlus } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useStudents, useCreateStudent, useDepartments, useSections } from '../hooks/useApi';
import { useTheme } from '@mui/material';

const Students: React.FC = () => {
  const theme = useTheme();
  const { data: students, isLoading, error, refetch } = useStudents(2000);
  const { data: departmentsList } = useDepartments();
  const { data: sectionsList } = useSections();
  const createStudent = useCreateStudent();

  const navigate = useNavigate();
  const location = useLocation();

  const [filterDept, setFilterDept] = useState<string>('All');
  const [filterSection, setFilterSection] = useState<string>('All');
  const [filterYear, setFilterYear] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<string>('All');

  // Add Student Form State
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    roll_number: '',
    name: '',
    email: '',
    department_id: '',
    section_id: '',
    year: 4,
    enrollment_year: 2023,
  });

  const departments = useMemo(() => {
    if (!departmentsList) return ['All'];
    const names = departmentsList.map((d) => d.name);
    return ['All', ...Array.from(new Set(names)).sort()];
  }, [departmentsList]);

  const sections = useMemo(() => {
    if (!sectionsList) return ['All'];
    const names = sectionsList.map((s) => s.name);
    return ['All', ...Array.from(new Set(names)).sort()];
  }, [sectionsList]);

  const years = useMemo(() => {
    const set = new Set<string>();
    students?.forEach((s) => { if (s.year != null) set.add(String(s.year)); });
    return ['All', ...Array.from(set).sort()];
  }, [students]);

  const statuses = useMemo(() => {
    const set = new Set<string>();
    students?.forEach((s) => { if (s.status) set.add(s.status); });
    return ['All', ...Array.from(set).sort()];
  }, [students]);

  const rows = useMemo(() => {
    return (students || []).filter((s) => {
      if (filterDept !== 'All' && s.department !== filterDept) return false;
      if (filterSection !== 'All' && s.section !== filterSection) return false;
      if (filterYear !== 'All' && String(s.year) !== filterYear) return false;
      if (filterStatus !== 'All' && s.status !== filterStatus) return false;
      return true;
    }).map((s) => ({ ...s, id: s.roll_number || s.id }));
  }, [students, filterDept, filterSection, filterYear, filterStatus]);

  const handleAddStudent = async () => {
    if (!formData.roll_number || !formData.name || !formData.email) {
      setFormError('Please fill in all required fields.');
      return;
    }
    try {
      setFormError(null);
      await createStudent.mutateAsync({
        roll_number: formData.roll_number.trim(),
        name: formData.name.trim(),
        email: formData.email.trim(),
        department_id: formData.department_id || undefined,
        section_id: formData.section_id || undefined,
        year: formData.year,
        enrollment_year: formData.enrollment_year,
      });
      setAddDialogOpen(false);
      setFormData({
        roll_number: '',
        name: '',
        email: '',
        department_id: '',
        section_id: '',
        year: 4,
        enrollment_year: 2023,
      });
      refetch();
    } catch (err: any) {
      setFormError(err?.response?.data?.detail || 'Failed to add student. Roll number or email might already be taken.');
    }
  };

  const columns: GridColDef[] = [
    {
      field: 'roll_number',
      headerName: 'Roll No',
      flex: 1,
      minWidth: 120,
      renderCell: (params) => (
        <Typography variant="body2" sx={{ fontWeight: 600, textTransform: 'uppercase' }}>
          {params.value || '-'}
        </Typography>
      )
    },
    { field: 'name', headerName: 'Full Name', flex: 1.5, minWidth: 160 },
    { field: 'email', headerName: 'Email', flex: 2, minWidth: 200 },
    { field: 'department', headerName: 'Department', flex: 1.2, minWidth: 130 },
    { field: 'section', headerName: 'Section', flex: 0.8, minWidth: 90 },
    { field: 'year', headerName: 'Year', flex: 0.6, minWidth: 70, type: 'number' },
    {
      field: 'status',
      headerName: 'Status',
      flex: 0.8,
      minWidth: 100,
      renderCell: (params) => (
        <Chip
          label={params.value || 'pending'}
          variant="outlined"
          size="small"
          color={params.value === 'active' ? 'primary' : params.value === 'pending' ? 'warning' : 'default'}
          sx={{ textTransform: 'capitalize' }}
        />
      )
    },
  ];

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} gap={2} sx={{ mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>Student Registry</Typography>
          <Typography variant="body1" color="text.secondary">
            {rows.length} of {students?.length || 0} students
          </Typography>
        </Box>
        <Button
          variant="contained"
          color="primary"
          startIcon={<Plus size={16} />}
          onClick={() => setAddDialogOpen(true)}
          sx={{ borderRadius: 2.5, fontWeight: 700, px: 2, alignSelf: { xs: 'stretch', sm: 'center' } }}
        >
          Add Student
        </Button>
      </Stack>

      {error && <Alert severity="warning" sx={{ mb: 3 }}>Failed to load students. {error?.message || 'Sign in to view data.'}</Alert>}

      <Card sx={{ mb: 3, p: 2, borderRadius: 3 }}>
        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
          <TextField select size="small" label="Department" value={filterDept} onChange={(e) => setFilterDept(e.target.value)} sx={{ minWidth: 160 }}>
            {departments.map((d) => <MenuItem key={d} value={d}>{d === 'All' ? 'All Departments' : d}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="Section" value={filterSection} onChange={(e) => setFilterSection(e.target.value)} sx={{ minWidth: 120 }}>
            {sections.map((s) => <MenuItem key={s} value={s}>{s === 'All' ? 'All Sections' : `Section ${s}`}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="Year" value={filterYear} onChange={(e) => setFilterYear(e.target.value)} sx={{ minWidth: 100 }}>
            {years.map((y) => <MenuItem key={y} value={y}>{y === 'All' ? 'All Years' : `Year ${y}`}</MenuItem>)}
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

      {/* Add Student Dialog */}
      <Dialog open={addDialogOpen} onClose={() => setAddDialogOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 4 } }}>
        <DialogTitle sx={{ fontWeight: 850, px: 3, pt: 3, display: 'flex', alignItems: 'center', gap: 1 }}>
          <UserPlus size={22} color={theme.palette.primary.main} /> Onboard New Student
        </DialogTitle>
        <DialogContent dividers sx={{ px: 3, py: 2 }}>
          {formError && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{formError}</Alert>}
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Roll Number"
                fullWidth
                required
                value={formData.roll_number}
                onChange={(e) => setFormData(f => ({ ...f, roll_number: e.target.value }))}
                placeholder="e.g. 23N31A6601"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Full Name"
                fullWidth
                required
                value={formData.name}
                onChange={(e) => setFormData(f => ({ ...f, name: e.target.value }))}
                placeholder="e.g. GAJAM GAGAN KUMAR"
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                label="Institutional Email"
                fullWidth
                required
                value={formData.email}
                onChange={(e) => setFormData(f => ({ ...f, email: e.target.value }))}
                placeholder="e.g. 23n31a6601@mrcet.ac.in"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                label="Department"
                fullWidth
                value={formData.department_id}
                onChange={(e) => setFormData(f => ({ ...f, department_id: e.target.value }))}
              >
                <MenuItem value="">None</MenuItem>
                {departmentsList?.map((d) => (
                  <MenuItem key={d.id} value={d.id}>{d.name} ({d.code})</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                label="Section"
                fullWidth
                value={formData.section_id}
                onChange={(e) => setFormData(f => ({ ...f, section_id: e.target.value }))}
              >
                <MenuItem value="">None</MenuItem>
                {sectionsList?.map((s) => (
                  <MenuItem key={s.id} value={s.id}>{s.name} ({s.academic_year})</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                label="Year of Study"
                fullWidth
                value={formData.year}
                onChange={(e) => setFormData(f => ({ ...f, year: Number(e.target.value) }))}
              >
                <MenuItem value={1}>1st Year</MenuItem>
                <MenuItem value={2}>2nd Year</MenuItem>
                <MenuItem value={3}>3rd Year</MenuItem>
                <MenuItem value={4}>4th Year</MenuItem>
                <MenuItem value={5}>5th Year</MenuItem>
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Enrollment Year"
                type="number"
                fullWidth
                value={formData.enrollment_year}
                onChange={(e) => setFormData(f => ({ ...f, enrollment_year: Number(e.target.value) }))}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setAddDialogOpen(false)} color="inherit" sx={{ borderRadius: 3 }}>
            Cancel
          </Button>
          <Button
            onClick={handleAddStudent}
            variant="contained"
            color="primary"
            disabled={createStudent.isPending || !formData.roll_number || !formData.name || !formData.email}
            sx={{ borderRadius: 3, px: 3 }}
          >
            {createStudent.isPending ? 'Onboarding...' : 'Onboard Student'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default Students;
