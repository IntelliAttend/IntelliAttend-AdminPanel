import React, { useMemo, useState } from 'react';
import { Box, Typography, Card, Chip, Alert, CircularProgress, TextField, MenuItem, Stack } from '@mui/material';
import { DataGrid, type GridColDef, type GridRowParams } from '@mui/x-data-grid';
import { ShieldOff } from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useStudents } from '../hooks/useApi';

const Students: React.FC = () => {
  const { data: students, isLoading, error } = useStudents(500);
  const navigate = useNavigate();
  const location = useLocation();

  const [filterDept, setFilterDept] = useState<string>('All');
  const [filterSection, setFilterSection] = useState<string>('All');
  const [filterYear, setFilterYear] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<string>('All');

  const departments = useMemo(() => {
    const set = new Set<string>();
    students?.forEach((s) => { if (s.department) set.add(s.department); });
    return ['All', ...Array.from(set).sort()];
  }, [students]);

  const sections = useMemo(() => {
    const set = new Set<string>();
    students?.forEach((s) => { if (s.section) set.add(s.section); });
    return ['All', ...Array.from(set).sort()];
  }, [students]);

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

  const columns: GridColDef[] = [
    {
      field: 'roll_number',
      headerName: 'Roll No',
      width: 130,
      renderCell: (params) => (
        <Typography variant="body2" sx={{ fontWeight: 600, textTransform: 'uppercase' }}>
          {params.value || '-'}
        </Typography>
      )
    },
    { field: 'name', headerName: 'Full Name', width: 200 },
    { field: 'email', headerName: 'Email', width: 220 },
    { field: 'department', headerName: 'Department', width: 140 },
    { field: 'section', headerName: 'Section', width: 90 },
    { field: 'year', headerName: 'Year', width: 70, type: 'number' },
    {
      field: 'status',
      headerName: 'Status',
      width: 100,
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
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>Student Registry</Typography>
          <Typography variant="body1" color="text.secondary">
            {rows.length} of {students?.length || 0} students
          </Typography>
        </Box>
        <Chip icon={<ShieldOff size={14} />} label="Read Only" variant="outlined" color="error" />
      </Box>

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
    </Box>
  );
};

export default Students;
