import React, { useMemo, useState } from 'react';
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, TextField, MenuItem,
  Stack, Button, Dialog, DialogTitle, DialogContent, DialogActions, Grid,
  Snackbar, IconButton, Tooltip, Select,
} from '@mui/material';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { Plus, Trash2, RefreshCw, Link2 } from 'lucide-react';
import { Reveal } from '@shared/components/Reveal';
import { ConfirmDestructiveDialog } from '@shared/components/ConfirmDestructiveDialog';
import {
  useAllocations,
  useCreateAllocation,
  useBulkAllocate,
  useDeleteAllocation,
  useFacultyList,
  useSections,
  useSubjects,
} from '@hooks/useApi';

interface AllocationRow {
  id: string;
  faculty_name: string;
  faculty_email: string;
  course_code: string;
  course_name: string;
  section_name: string;
  section_id: string;
  semester: number;
  academic_year: string;
  regulation_code: string;
  is_primary: boolean;
  is_active: boolean;
}

const SEMESTERS = [
  { value: 1, label: 'Sem 1' },
  { value: 2, label: 'Sem 2' },
  { value: 3, label: 'Sem 3' },
  { value: 4, label: 'Sem 4' },
  { value: 5, label: 'Sem 5' },
  { value: 6, label: 'Sem 6' },
  { value: 7, label: 'Sem 7' },
  { value: 8, label: 'Sem 8' },
];

const Allocation: React.FC = () => {
  const [filterSem, setFilterSem] = useState<string>('All');
  const [filterFaculty, setFilterFaculty] = useState<string>('All');
  const [filterSection, setFilterSection] = useState<string>('All');
  const [addDialogOpen, setAddDialogOpen] = useState(false);
  const [bulkDialogOpen, setBulkDialogOpen] = useState(false);
  const [formError, setFormError] = useState('');
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false, message: '', severity: 'success',
  });

  // Form state for single allocation
  const [formFaculty, setFormFaculty] = useState('');
  const [formCourse, setFormCourse] = useState('');
  const [formSection, setFormSection] = useState('');
  const [formSem, setFormSem] = useState<number>(7);
  const [formYear, setFormYear] = useState('2025-2026');
  const [formRegulation, setFormRegulation] = useState('R22');

  // Form state for bulk allocation
  const [bulkFaculty, setBulkFaculty] = useState('');
  const [bulkCourse, setBulkCourse] = useState('');
  const [bulkSections, setBulkSections] = useState<string[]>([]);
  const [bulkSem, setBulkSem] = useState<number>(7);
  const [bulkYear, setBulkYear] = useState('2025-2026');
  const [bulkRegulation, setBulkRegulation] = useState('R22');
  const [pendingDelete, setPendingDelete] = useState<AllocationRow | null>(null);

  // Data
  const { data: allocationsData, isLoading, error, refetch } = useAllocations();
  const { data: facultyList } = useFacultyList();
  const { data: sections } = useSections();
  const { data: subjects } = useSubjects();
  const createAllocation = useCreateAllocation();
  const bulkAllocate = useBulkAllocate();
  const deleteAllocation = useDeleteAllocation();

  const allocations: AllocationRow[] = useMemo(() => {
    if (!allocationsData?.items) return [];
    return allocationsData.items// eslint-disable-next-line @typescript-eslint/no-explicit-any
.map((a: any) => ({
      id: a.id,
      faculty_name: a.faculty_name || a.faculty_id,
      faculty_email: a.faculty_email || '',
      course_code: a.course_code,
      course_name: a.course_name || a.course_code,
      section_name: a.section_name || a.section_id,
      section_id: a.section_id,
      semester: a.semester,
      academic_year: a.academic_year,
      regulation_code: a.regulation_code || '',
      is_primary: a.is_primary,
      is_active: a.is_active,
    }));
  }, [allocationsData]);

  const filteredRows = useMemo(() => {
    return allocations.filter((a) => {
      if (filterSem !== 'All' && a.semester !== Number(filterSem)) return false;
      if (filterFaculty !== 'All' && a.faculty_name !== filterFaculty) return false;
      if (filterSection !== 'All' && a.section_name !== filterSection) return false;
      return true;
    });
  }, [allocations, filterSem, filterFaculty, filterSection]);

  const facultyOptions = useMemo(() => {
    const names = new Set(allocations.map((a) => a.faculty_name));
    return ['All', ...Array.from(names)];
  }, [allocations]);

  const sectionOptions = useMemo(() => {
    const names = new Set(allocations.map((a) => a.section_name));
    return ['All', ...Array.from(names)];
  }, [allocations]);

  const handleCreate = async () => {
    setFormError('');
    if (!formFaculty || !formCourse || !formSection) {
      setFormError('Faculty, Course, and Section are required.');
      return;
    }
    try {
      await createAllocation.mutateAsync({
        institution_id: 'default',
        faculty_id: formFaculty,
        course_code: formCourse,
        section_id: formSection,
        academic_year: formYear,
        semester: formSem,
        regulation_id: formRegulation,
        is_primary: true,
        is_active: true,
      });
      setAddDialogOpen(false);
      resetForm();
      setSnackbar({ open: true, message: 'Allocation created successfully.', severity: 'success' });
    } catch (err: any) {
      setFormError(err?.response?.data?.detail || 'Failed to create allocation.');
    }
  };

  const handleBulkCreate = async () => {
    setFormError('');
    if (!bulkFaculty || !bulkCourse || bulkSections.length === 0) {
      setFormError('Faculty, Course, and at least one Section are required.');
      return;
    }
    try {
      await bulkAllocate.mutateAsync({
        institution_id: 'default',
        faculty_id: bulkFaculty,
        course_code: bulkCourse,
        section_ids: bulkSections,
        academic_year: bulkYear,
        semester: bulkSem,
        regulation_id: bulkRegulation,
        is_primary: true,
      });
      setBulkDialogOpen(false);
      resetBulkForm();
      setSnackbar({ open: true, message: 'Bulk allocation completed.', severity: 'success' });
    } catch (err: any) {
      setFormError(err?.response?.data?.detail || 'Failed to create bulk allocations.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteAllocation.mutateAsync(id);
      setSnackbar({ open: true, message: 'Allocation deactivated.', severity: 'success' });
    } catch {
      setSnackbar({ open: true, message: 'Failed to delete allocation.', severity: 'error' });
    }
  };

  const resetForm = () => {
    setFormFaculty(''); setFormCourse(''); setFormSection('');
    setFormSem(7); setFormYear('2025-2026'); setFormRegulation('R22');
  };

  const resetBulkForm = () => {
    setBulkFaculty(''); setBulkCourse(''); setBulkSections([]);
    setBulkSem(7); setBulkYear('2025-2026'); setBulkRegulation('R22');
  };

  const columns: GridColDef[] = [
    { field: 'faculty_name', headerName: 'Faculty', flex: 1, minWidth: 160 },
    { field: 'faculty_email', headerName: 'Email', flex: 1, minWidth: 180 },
    { field: 'course_code', headerName: 'Subject Code', width: 120 },
    { field: 'course_name', headerName: 'Subject', flex: 1, minWidth: 160 },
    { field: 'section_name', headerName: 'Section', width: 140 },
    { field: 'semester', headerName: 'Sem', width: 70, type: 'number' },
    { field: 'academic_year', headerName: 'Year', width: 110 },
    {
      field: 'is_primary', headerName: 'Primary', width: 90,
      renderCell: (params) => (
        <Chip label={params.value ? 'Primary' : 'Co-Faculty'} size="small"
          color={params.value ? 'primary' : 'default'} variant="outlined" />
      ),
    },
    {
      field: 'actions', headerName: '', width: 80, sortable: false, filterable: false,
      renderCell: (params) => (
        <Tooltip title="Deactivate">
          <IconButton size="small" color="error" onClick={() => setPendingDelete(params.row)}>
            <Trash2 size={16} />
          </IconButton>
        </Tooltip>
      ),
    },
  ];

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, minHeight: '100%' }}>
      {/* Header */}
      <Reveal as="div" delay={0.05} y={9}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} gap={2}>
        <Box>
          <Typography variant="h4" fontWeight="800" sx={{ letterSpacing: '-0.025em' }}>
            Faculty Allocations
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Manage which faculty teaches which subject to which section.
          </Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" startIcon={<RefreshCw size={16} />} onClick={() => refetch()} sx={{ borderRadius: 3 }}>
            Refresh
          </Button>
          <Button variant="outlined" startIcon={<Link2 size={16} />} onClick={() => setBulkDialogOpen(true)} sx={{ borderRadius: 3 }}>
            Bulk Allocate
          </Button>
          <Button variant="contained" startIcon={<Plus size={16} />} onClick={() => setAddDialogOpen(true)} sx={{ borderRadius: 3, px: 3 }}>
            Add Allocation
          </Button>
        </Stack>
      </Stack>
      </Reveal>

      {error && <Alert severity="error">Failed to load allocations.</Alert>}

      {/* Filters */}
      <Reveal as="div" delay={0.19} y={9}>
      <Card sx={{ p: 2, borderRadius: 3 }}>
        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap alignItems="center">
          <Select
            size="small"
            value={filterSem}
            onChange={(e) => setFilterSem(e.target.value)}
            displayEmpty
            sx={{
              minWidth: 150,
              height: 36,
              borderRadius: 2,
              fontSize: '0.8rem',
              '& .MuiSelect-select': { py: 0.8, px: 1.5, display: 'flex', alignItems: 'center' }
            }}
          >
            <MenuItem value="All">All Semesters</MenuItem>
            {SEMESTERS.map((s) => (
              <MenuItem key={s.value} value={String(s.value)}>
                Sem: {s.label}
              </MenuItem>
            ))}
          </Select>

          <Select
            size="small"
            value={filterFaculty}
            onChange={(e) => setFilterFaculty(e.target.value)}
            displayEmpty
            sx={{
              minWidth: 180,
              height: 36,
              borderRadius: 2,
              fontSize: '0.8rem',
              '& .MuiSelect-select': { py: 0.8, px: 1.5, display: 'flex', alignItems: 'center' }
            }}
          >
            {facultyOptions.map((f) => (
              <MenuItem key={f} value={f}>
                {f === 'All' ? 'All Faculty' : `Faculty: ${f}`}
              </MenuItem>
            ))}
          </Select>

          <Select
            size="small"
            value={filterSection}
            onChange={(e) => setFilterSection(e.target.value)}
            displayEmpty
            sx={{
              minWidth: 160,
              height: 36,
              borderRadius: 2,
              fontSize: '0.8rem',
              '& .MuiSelect-select': { py: 0.8, px: 1.5, display: 'flex', alignItems: 'center' }
            }}
          >
            {sectionOptions.map((s) => (
              <MenuItem key={s} value={s}>
                {s === 'All' ? 'All Sections' : `Section: ${s}`}
              </MenuItem>
            ))}
          </Select>

          <Typography variant="body2" color="text.secondary" sx={{ alignSelf: 'center', ml: 1, fontSize: '0.8rem' }}>
            {filteredRows.length} of {allocations.length} allocations
          </Typography>
        </Stack>
      </Card>
      </Reveal>

      {/* DataGrid */}
      <Reveal as="div" delay={0.26} y={9}>
      <Card sx={{ height: 650, position: 'relative', borderRadius: 3 }}>
        {isLoading && (
          <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: (theme) => theme.palette.mode === 'light' ? 'rgba(255,255,255,0.7)' : 'rgba(5,5,5,0.7)', zIndex: 10 }}>
            <CircularProgress />
          </Box>
        )}
        <DataGrid
          rows={filteredRows}
          columns={columns}
          initialState={{ pagination: { paginationModel: { page: 0, pageSize: 20 } } }}
          pageSizeOptions={[10, 20, 50, 100]}
          disableRowSelectionOnClick
          sx={{ border: 0 }}
        />
      </Card>
      </Reveal>

      {/* Add Allocation Dialog */}
      <Dialog open={addDialogOpen} onClose={() => setAddDialogOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 4 } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>Add Faculty Allocation</DialogTitle>
        <DialogContent dividers>
          {formError && <Alert severity="error" sx={{ mb: 2 }}>{formError}</Alert>}
          <Grid container spacing={2}>
            <Grid size={{ xs: 12 }}>
              <TextField select fullWidth label="Faculty" value={formFaculty}
                onChange={(e) => setFormFaculty(e.target.value)}>
                {facultyList?.map((f: any) => (
                  <MenuItem key={f.id} value={f.id}>{f.name} ({f.email})</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField select fullWidth label="Subject" value={formCourse}
                onChange={(e) => setFormCourse(e.target.value)}>
                {subjects?.map((s: any) => (
                  <MenuItem key={s.code} value={s.code}>{s.name} ({s.code})</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField select fullWidth label="Section" value={formSection}
                onChange={(e) => setFormSection(e.target.value)}>
                {sections?.map((s: any) => (
                  <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField select fullWidth label="Semester" value={formSem}
                onChange={(e) => setFormSem(Number(e.target.value))}>
                {SEMESTERS.map((s) => <MenuItem key={s.value} value={s.value}>{s.label}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField fullWidth label="Academic Year" value={formYear}
                onChange={(e) => setFormYear(e.target.value)} placeholder="2025-2026" />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField fullWidth label="Regulation ID" value={formRegulation}
                onChange={(e) => setFormRegulation(e.target.value)} placeholder="R22" />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setAddDialogOpen(false); resetForm(); }} color="inherit" sx={{ borderRadius: 3 }}>Cancel</Button>
          <Button onClick={handleCreate} variant="contained" disabled={createAllocation.isPending || !formFaculty || !formCourse || !formSection}
            sx={{ borderRadius: 3, px: 3 }}>
            {createAllocation.isPending ? 'Creating...' : 'Create Allocation'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Bulk Allocate Dialog */}
      <Dialog open={bulkDialogOpen} onClose={() => setBulkDialogOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 4 } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>Bulk Allocate Faculty to Sections</DialogTitle>
        <DialogContent dividers>
          {formError && <Alert severity="error" sx={{ mb: 2 }}>{formError}</Alert>}
          <Grid container spacing={2}>
            <Grid size={{ xs: 12 }}>
              <TextField select fullWidth label="Faculty" value={bulkFaculty}
                onChange={(e) => setBulkFaculty(e.target.value)}>
                {facultyList?.map((f: any) => (
                  <MenuItem key={f.id} value={f.id}>{f.name} ({f.email})</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField select fullWidth label="Subject" value={bulkCourse}
                onChange={(e) => setBulkCourse(e.target.value)}>
                {subjects?.map((s: any) => (
                  <MenuItem key={s.code} value={s.code}>{s.name} ({s.code})</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField select fullWidth label="Sections (select multiple)" value={bulkSections}
                onChange={(e) => {
                  const val = e.target.value;
                  setBulkSections(typeof val === 'string' ? val.split(',') : val);
                }}
                SelectProps={{ multiple: true, renderValue: (selected) => (selected as string[]).join(', ') }}>
                {sections?.map((s: any) => (
                  <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField select fullWidth label="Semester" value={bulkSem}
                onChange={(e) => setBulkSem(Number(e.target.value))}>
                {SEMESTERS.map((s) => <MenuItem key={s.value} value={s.value}>{s.label}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid size={{ xs: 6 }}>
              <TextField fullWidth label="Academic Year" value={bulkYear}
                onChange={(e) => setBulkYear(e.target.value)} placeholder="2025-2026" />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField fullWidth label="Regulation ID" value={bulkRegulation}
                onChange={(e) => setBulkRegulation(e.target.value)} placeholder="R22" />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setBulkDialogOpen(false); resetBulkForm(); }} color="inherit" sx={{ borderRadius: 3 }}>Cancel</Button>
          <Button onClick={handleBulkCreate} variant="contained" disabled={bulkAllocate.isPending || !bulkFaculty || !bulkCourse || bulkSections.length === 0}
            sx={{ borderRadius: 3, px: 3 }}>
            {bulkAllocate.isPending ? 'Allocating...' : `Allocate to ${bulkSections.length} Sections`}
          </Button>
        </DialogActions>
      </Dialog>

      {/* UI-007: confirm before deactivating an allocation */}
      <ConfirmDestructiveDialog
        open={pendingDelete !== null}
        title="Deactivate allocation"
        targetName={pendingDelete ? `${pendingDelete.faculty_name} → ${pendingDelete.course_code}` : ''}
        consequence="The faculty member will lose access to this course and its sessions. Existing attendance records are kept."
        confirmLabel="Deactivate"
        loading={deleteAllocation.isPending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (!pendingDelete) return;
          await handleDelete(pendingDelete.id);
          setPendingDelete(null);
        }}
      />

      {/* Snackbar */}
      <Snackbar open={snackbar.open} autoHideDuration={4000} onClose={() => setSnackbar((s) => ({ ...s, open: false }))}>
        <Alert severity={snackbar.severity} variant="filled" onClose={() => setSnackbar((s) => ({ ...s, open: false }))}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default Allocation;
