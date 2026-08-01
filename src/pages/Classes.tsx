import React, { useMemo, useState } from 'react';
import {
  Box, Typography, Card, Alert, CircularProgress, Chip, TextField, MenuItem,
  Stack, Button, IconButton, Tooltip, Dialog, DialogTitle, DialogContent,
  DialogActions, Paper, Tab, Tabs,
} from '@mui/material';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { Plus, Trash2 } from 'lucide-react';
import {
  useSubjects, useTimetableSlots, useSections, useCreateSection, useDeleteSection,
  useEnrollments,
} from '../hooks/useApi';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const Classes: React.FC = () => {
  const { data: subjects, isLoading: subjectsLoading } = useSubjects();
  const { data: slots, isLoading: slotsLoading } = useTimetableSlots();
  const { data: sections, isLoading: sectionsLoading } = useSections();
  const { data: enrollments, isLoading: enrollmentsLoading } = useEnrollments();
  const createSection = useCreateSection();
  const deleteSection = useDeleteSection();

  const [activeTab, setActiveTab] = useState(0);
  const [addSectionOpen, setAddSectionOpen] = useState(false);
  const [sectionName, setSectionName] = useState('');
  const [sectionYear, setSectionYear] = useState('2026-27');
  const [sectionSemester, setSectionSemester] = useState('Fall');
  const [sectionError, setSectionError] = useState<string | null>(null);

  const [filterDept, setFilterDept] = useState<string>('All');
  const [filterSection, setFilterSection] = useState<string>('All');
  const [filterDay, setFilterDay] = useState<string>('All');
  const [confirmDeleteSection, setConfirmDeleteSection] = useState<string | null>(null);

  const departments = useMemo(() => {
    const set = new Set<string>();
    slots?.forEach((s) => { if (s.department) set.add(s.department); });
    return ['All', ...Array.from(set).sort()];
  }, [slots]);

  const sectionNames = useMemo(() => {
    const set = new Set<string>();
    slots?.forEach((s) => { if (s.section) set.add(s.section); });
    return ['All', ...Array.from(set).sort()];
  }, [slots]);

  const days = useMemo(() => {
    const set = new Set<string>();
    slots?.forEach((s) => { if (s.day_of_week) set.add(s.day_of_week); });
    return ['All', ...DAYS.filter((d) => set.has(d))];
  }, [slots]);

  const subjectRows = subjects?.map((s) => ({
    id: s.code || s.id,
    code: s.code || s.subject_code,
    name: s.name || s.subject_name,
    department: s.department,
    credits: s.credits,
  })) || [];

  const slotRows = useMemo(() => {
    return (slots || []).filter((s) => {
      if (filterDept !== 'All' && s.department !== filterDept) return false;
      if (filterSection !== 'All' && s.section !== filterSection) return false;
      if (filterDay !== 'All' && s.day_of_week !== filterDay) return false;
      return true;
    }).map((s) => ({ ...s, id: s.id }));
  }, [slots, filterDept, filterSection, filterDay]);

  const sectionRows = useMemo(() => {
    return (sections || []).map((s) => ({ ...s, id: s.id }));
  }, [sections]);

  const enrollmentRows = useMemo(() => {
    return (enrollments || []).map(// eslint-disable-next-line @typescript-eslint/no-explicit-any
(e: any, idx: number) => ({
      id: e.id || idx,
      student: e.student_name || e.student_id,
      course: e.course_code || e.course_name,
      section: e.section_id,
      status: e.status,
    }));
  }, [enrollments]);

  const handleCreateSection = async () => {
    if (!sectionName.trim()) return;
    setSectionError(null);
    try {
      await createSection.mutateAsync({
        name: sectionName.trim(),
        academic_year: sectionYear,
        semester: sectionSemester,
      });
      setAddSectionOpen(false);
      setSectionName('');
    } catch (err: any) {
      setSectionError(err?.response?.data?.detail || 'Failed to create section');
    }
  };

  const handleDeleteSection = async (id: string) => {
    try {
      await deleteSection.mutateAsync(id);
      setConfirmDeleteSection(null);
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'Failed to delete section');
    }
  };

  const slotColumns: GridColDef[] = [
    { field: 'subject_code', headerName: 'Code', flex: 0.8, minWidth: 80 },
    { field: 'subject_name', headerName: 'Subject', flex: 1.5, minWidth: 150 },
    { field: 'department', headerName: 'Dept', flex: 1, minWidth: 100 },
    { field: 'section', headerName: 'Section', flex: 0.8, minWidth: 80 },
    { field: 'class_teacher', headerName: 'Teacher', flex: 1.5, minWidth: 150 },
    { field: 'room', headerName: 'Room', flex: 0.8, minWidth: 80 },
    {
      field: 'day_of_week', headerName: 'Day', flex: 0.9, minWidth: 90,
      renderCell: (params) => (
        <Chip label={params.value} size="small" variant="outlined" sx={{ textTransform: 'capitalize' }} />
      ),
    },
    { field: 'start_time', headerName: 'Start', flex: 0.7, minWidth: 70 },
    { field: 'end_time', headerName: 'End', flex: 0.7, minWidth: 70 },
  ];

  const sectionColumns: GridColDef[] = [
    { field: 'name', headerName: 'Section', flex: 1.2, minWidth: 120 },
    { field: 'academic_year', headerName: 'Year', flex: 1, minWidth: 100 },
    { field: 'semester', headerName: 'Semester', flex: 1, minWidth: 100 },
    { field: 'student_count', headerName: 'Students', flex: 0.8, minWidth: 90, type: 'number' },
    {
      field: 'actions', headerName: '', width: 80, sortable: false, filterable: false,
      renderCell: (params) => (
        <Tooltip title="Delete">
          <IconButton size="small" onClick={() => setConfirmDeleteSection(params.row.id as string)} sx={{ color: '#DC2626' }}>
            <Trash2 size={14} />
          </IconButton>
        </Tooltip>
      ),
    },
  ];

  const enrollmentColumns: GridColDef[] = [
    { field: 'student', headerName: 'Student', flex: 1.5, minWidth: 160 },
    { field: 'course', headerName: 'Course', flex: 1, minWidth: 100 },
    { field: 'section', headerName: 'Section', flex: 1, minWidth: 100 },
    {
      field: 'status', headerName: 'Status', flex: 0.8, minWidth: 90,
      renderCell: (params) => (
        <Chip label={params.value} size="small" color={params.value === 'active' ? 'success' : 'default'} variant="outlined"
          sx={{ textTransform: 'capitalize', fontWeight: 600, fontSize: '0.7rem' }} />
      ),
    },
  ];

  return (
    <Box>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
          Class Management
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
          Manage sections, subjects, timetable slots, and enrollments
        </Typography>
      </Box>

      <Paper variant="outlined" sx={{ mb: 3, borderRadius: 2 }}>
        <Tabs value={activeTab} onChange={(_, v) => setActiveTab(v)} sx={{ px: 2 }}>
          <Tab label="Sections" sx={{ fontWeight: 600, textTransform: 'none' }} />
          <Tab label="Subjects" sx={{ fontWeight: 600, textTransform: 'none' }} />
          <Tab label="Timetable Slots" sx={{ fontWeight: 600, textTransform: 'none' }} />
          <Tab label="Enrollments" sx={{ fontWeight: 600, textTransform: 'none' }} />
        </Tabs>
      </Paper>

      {/* Sections Tab */}
      {activeTab === 0 && (
        <Box>
          <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} gap={2} sx={{ mb: 2 }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Sections ({sectionRows.length})
            </Typography>
            <Button
              variant="contained"
              color="primary"
              startIcon={<Plus size={16} />}
              onClick={() => setAddSectionOpen(true)}
              sx={{ borderRadius: 2, fontWeight: 700, boxShadow: 'none', alignSelf: { xs: 'stretch', sm: 'center' } }}
            >
              Add Section
            </Button>
          </Stack>
          <Card sx={{ height: 400, width: '100%', position: 'relative' }}>
            {sectionsLoading && (
              <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1, bgcolor: (theme) => theme.palette.mode === 'light' ? 'rgba(255,255,255,0.7)' : 'rgba(5,5,5,0.7)' }}>
                <CircularProgress />
              </Box>
            )}
            <DataGrid
              rows={sectionRows}
              columns={sectionColumns}
              disableRowSelectionOnClick
              sx={{ border: 'none', '& .MuiDataGrid-columnHeaders': { bgcolor: 'rgba(0,0,0,0.02)', borderBottom: '1px solid', borderColor: 'divider' } }}
            />
          </Card>

          <Dialog open={addSectionOpen} onClose={() => setAddSectionOpen(false)} maxWidth="sm" fullWidth>
            <DialogTitle sx={{ fontWeight: 700 }}>Add Section</DialogTitle>
            <DialogContent>
              {sectionError && <Alert severity="error" sx={{ mb: 2 }}>{sectionError}</Alert>}
              <Stack spacing={2.5} sx={{ mt: 1 }}>
                <TextField label="Section Name" value={sectionName} onChange={(e) => setSectionName(e.target.value)}
                  fullWidth required placeholder="e.g. CSE-A, ECE-1" />
                <TextField label="Academic Year" value={sectionYear} onChange={(e) => setSectionYear(e.target.value)}
                  fullWidth placeholder="e.g. 2026-27" />
                <TextField select label="Semester" value={sectionSemester} onChange={(e) => setSectionSemester(e.target.value)} fullWidth>
                  <MenuItem value="Fall">Fall</MenuItem>
                  <MenuItem value="Spring">Spring</MenuItem>
                  <MenuItem value="Summer">Summer</MenuItem>
                </TextField>
              </Stack>
            </DialogContent>
            <DialogActions sx={{ p: 2, pt: 0 }}>
              <Button onClick={() => setAddSectionOpen(false)}>Cancel</Button>
              <Button onClick={handleCreateSection} variant="contained" color="primary" disabled={!sectionName.trim() || createSection.isPending}>
                {createSection.isPending ? 'Creating...' : 'Add Section'}
              </Button>
            </DialogActions>
          </Dialog>

          <Dialog open={!!confirmDeleteSection} onClose={() => setConfirmDeleteSection(null)} maxWidth="xs">
            <DialogTitle sx={{ fontWeight: 700 }}>Delete Section?</DialogTitle>
            <DialogContent>
              <Typography variant="body2">This section must have no active enrollments to be deleted.</Typography>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setConfirmDeleteSection(null)}>Cancel</Button>
              <Button onClick={() => handleDeleteSection(confirmDeleteSection!)} variant="contained" color="error"
                disabled={deleteSection.isPending}>
                {deleteSection.isPending ? 'Deleting...' : 'Delete'}
              </Button>
            </DialogActions>
          </Dialog>
        </Box>
      )}

      {/* Subjects Tab */}
      {activeTab === 1 && (
        <Box>
          <Typography variant="h6" sx={{ mb: 2, fontWeight: 700 }}>Subjects ({subjectRows.length})</Typography>
          <Card sx={{ height: 500, width: '100%', position: 'relative' }}>
            {subjectsLoading && (
              <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1, bgcolor: (theme) => theme.palette.mode === 'light' ? 'rgba(255,255,255,0.7)' : 'rgba(5,5,5,0.7)' }}>
                <CircularProgress />
              </Box>
            )}
            <DataGrid
              rows={subjectRows}
              columns={[
                { field: 'code', headerName: 'Code', flex: 0.8, minWidth: 90 },
                { field: 'name', headerName: 'Subject Name', flex: 2, minWidth: 180 },
                { field: 'department', headerName: 'Department', flex: 1.2, minWidth: 130 },
                { field: 'credits', headerName: 'Credits', flex: 0.6, minWidth: 70, type: 'number' },
              ]}
              disableRowSelectionOnClick
              sx={{ border: 'none', '& .MuiDataGrid-columnHeaders': { bgcolor: 'rgba(0,0,0,0.02)', borderBottom: '1px solid', borderColor: 'divider' } }}
            />
          </Card>
        </Box>
      )}

      {/* Timetable Slots Tab */}
      {activeTab === 2 && (
        <Box>
          <Card sx={{ mb: 2, p: 2, borderRadius: 2 }}>
            <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
              <TextField select size="small" label="Department" value={filterDept} onChange={(e) => setFilterDept(e.target.value)} sx={{ minWidth: 160 }}>
                {departments.map((d) => <MenuItem key={d} value={d}>{d === 'All' ? 'All Departments' : d}</MenuItem>)}
              </TextField>
              <TextField select size="small" label="Section" value={filterSection} onChange={(e) => setFilterSection(e.target.value)} sx={{ minWidth: 120 }}>
                {sectionNames.map((s) => <MenuItem key={s} value={s}>{s === 'All' ? 'All Sections' : `Section ${s}`}</MenuItem>)}
              </TextField>
              <TextField select size="small" label="Day" value={filterDay} onChange={(e) => setFilterDay(e.target.value)} sx={{ minWidth: 130 }}>
                {days.map((d) => <MenuItem key={d} value={d}>{d === 'All' ? 'All Days' : d}</MenuItem>)}
              </TextField>
            </Stack>
          </Card>
          <Card sx={{ height: 500, width: '100%', position: 'relative' }}>
            {slotsLoading && (
              <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1, bgcolor: (theme) => theme.palette.mode === 'light' ? 'rgba(255,255,255,0.7)' : 'rgba(5,5,5,0.7)' }}>
                <CircularProgress />
              </Box>
            )}
            <DataGrid
              rows={slotRows}
              columns={slotColumns}
              initialState={{ pagination: { paginationModel: { page: 0, pageSize: 20 } } }}
              pageSizeOptions={[10, 20, 50, 100]}
              disableRowSelectionOnClick
              sx={{ border: 'none', '& .MuiDataGrid-columnHeaders': { bgcolor: 'rgba(0,0,0,0.02)', borderBottom: '1px solid', borderColor: 'divider' } }}
            />
          </Card>
        </Box>
      )}

      {/* Enrollments Tab */}
      {activeTab === 3 && (
        <Box>
          <Typography variant="h6" sx={{ mb: 2, fontWeight: 700 }}>Enrollments ({enrollmentRows.length})</Typography>
          <Card sx={{ height: 500, width: '100%', position: 'relative' }}>
            {enrollmentsLoading && (
              <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1, bgcolor: (theme) => theme.palette.mode === 'light' ? 'rgba(255,255,255,0.7)' : 'rgba(5,5,5,0.7)' }}>
                <CircularProgress />
              </Box>
            )}
            <DataGrid
              rows={enrollmentRows}
              columns={enrollmentColumns}
              disableRowSelectionOnClick
              sx={{ border: 'none', '& .MuiDataGrid-columnHeaders': { bgcolor: 'rgba(0,0,0,0.02)', borderBottom: '1px solid', borderColor: 'divider' } }}
            />
          </Card>
        </Box>
      )}
    </Box>
  );
};

export default Classes;
