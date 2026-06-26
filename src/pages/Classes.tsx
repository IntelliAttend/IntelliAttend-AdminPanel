import React, { useMemo, useState } from 'react';
import { Box, Typography, Card, Alert, CircularProgress, Chip, TextField, MenuItem, Stack } from '@mui/material';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { useSubjects, useTimetableSlots } from '../hooks/useApi';

const subjectColumns: GridColDef[] = [
  { field: 'code', headerName: 'Code', width: 100 },
  { field: 'name', headerName: 'Subject Name', width: 280 },
  { field: 'department', headerName: 'Department', width: 160 },
  { field: 'credits', headerName: 'Credits', width: 80, type: 'number' },
];

const slotColumns: GridColDef[] = [
  { field: 'subject_code', headerName: 'Code', width: 80 },
  { field: 'subject_name', headerName: 'Subject', width: 170 },
  { field: 'department', headerName: 'Dept', width: 110 },
  { field: 'section', headerName: 'Section', width: 90 },
  { field: 'year', headerName: 'Year', width: 70, type: 'number' },
  { field: 'class_teacher', headerName: 'Teacher', width: 170 },
  { field: 'room', headerName: 'Room', width: 90 },
  {
    field: 'day_of_week',
    headerName: 'Day',
    width: 100,
    renderCell: (params) => (
      <Chip
        label={params.value}
        size="small"
        variant="outlined"
        sx={{ textTransform: 'capitalize' }}
      />
    )
  },
  { field: 'start_time', headerName: 'Start', width: 80 },
  { field: 'end_time', headerName: 'End', width: 80 },
];

const Classes: React.FC = () => {
  const { data: subjects, isLoading: subjectsLoading, error: subjectsError } = useSubjects();
  const { data: slots, isLoading: slotsLoading, error: slotsError } = useTimetableSlots();

  const isLoading = subjectsLoading || slotsLoading;
  const error = subjectsError || slotsError;

  const [filterDept, setFilterDept] = useState<string>('All');
  const [filterSection, setFilterSection] = useState<string>('All');
  const [filterDay, setFilterDay] = useState<string>('All');

  const departments = useMemo(() => {
    const set = new Set<string>();
    slots?.forEach((s) => { if (s.department) set.add(s.department); });
    return ['All', ...Array.from(set).sort()];
  }, [slots]);

  const sections = useMemo(() => {
    const set = new Set<string>();
    slots?.forEach((s) => { if (s.section) set.add(s.section); });
    return ['All', ...Array.from(set).sort()];
  }, [slots]);

  const days = useMemo(() => {
    const order = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const set = new Set<string>();
    slots?.forEach((s) => { if (s.day_of_week) set.add(s.day_of_week); });
    return ['All', ...order.filter((d) => set.has(d))];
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

  return (
    <Box>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
          Class & Timetable Management
        </Typography>
        <Typography variant="body1" color="text.secondary">
          {subjectRows.length} subjects • {slotRows.length} of {slots?.length || 0} timetable slots
        </Typography>
      </Box>

      {error && (
        <Alert severity="info" sx={{ mb: 3 }}>
          Sign in to view class data.
        </Alert>
      )}

      <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>Subjects</Typography>
      <Card sx={{ height: 350, width: '100%', mb: 4, position: 'relative' }}>
        {isLoading && (
          <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1, bgcolor: (theme) => theme.palette.mode === 'light' ? 'rgba(255,255,255,0.7)' : 'rgba(5,5,5,0.7)' }}>
            <CircularProgress color="primary" />
          </Box>
        )}
        <DataGrid
          rows={subjectRows}
          columns={subjectColumns}
          disableRowSelectionOnClick
          sx={{ border: 'none', '& .MuiDataGrid-columnHeaders': { bgcolor: (theme) => theme.palette.mode === 'light' ? 'rgba(0,0,0,0.02)' : 'rgba(255,255,255,0.02)', borderBottom: '1px solid', borderColor: 'divider' } }}
        />
      </Card>

      <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>Timetable Slots</Typography>

      <Card sx={{ mb: 3, p: 2, borderRadius: 3 }}>
        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
          <TextField select size="small" label="Department" value={filterDept} onChange={(e) => setFilterDept(e.target.value)} sx={{ minWidth: 160 }}>
            {departments.map((d) => <MenuItem key={d} value={d}>{d === 'All' ? 'All Departments' : d}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="Section" value={filterSection} onChange={(e) => setFilterSection(e.target.value)} sx={{ minWidth: 120 }}>
            {sections.map((s) => <MenuItem key={s} value={s}>{s === 'All' ? 'All Sections' : `Section ${s}`}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="Day" value={filterDay} onChange={(e) => setFilterDay(e.target.value)} sx={{ minWidth: 130 }}>
            {days.map((d) => <MenuItem key={d} value={d}>{d === 'All' ? 'All Days' : d}</MenuItem>)}
          </TextField>
        </Stack>
      </Card>

      <Card sx={{ height: 500, width: '100%', position: 'relative' }}>
        {isLoading && (
          <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1, bgcolor: (theme) => theme.palette.mode === 'light' ? 'rgba(255,255,255,0.7)' : 'rgba(5,5,5,0.7)' }}>
            <CircularProgress color="primary" />
          </Box>
        )}
        <DataGrid
          rows={slotRows}
          columns={slotColumns}
          initialState={{
            pagination: { paginationModel: { page: 0, pageSize: 20 } },
          }}
          pageSizeOptions={[10, 20, 50, 100]}
          disableRowSelectionOnClick
          sx={{
            border: 'none',
            '& .MuiDataGrid-columnHeaders': { bgcolor: (theme) => theme.palette.mode === 'light' ? 'rgba(0,0,0,0.02)' : 'rgba(255,255,255,0.02)', borderBottom: '1px solid', borderColor: 'divider' },
            '& .MuiDataGrid-cell:focus': { outline: 'none' },
          }}
        />
      </Card>
    </Box>
  );
};

export default Classes;
