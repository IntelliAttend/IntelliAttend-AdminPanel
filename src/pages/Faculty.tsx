import React, { useMemo, useState } from 'react';
import { Box, Typography, Card, Chip, Alert, CircularProgress, TextField, MenuItem, Stack } from '@mui/material';
import { DataGrid, type GridColDef, type GridRowParams } from '@mui/x-data-grid';
import { useNavigate, useLocation } from 'react-router-dom';
import { useFaculty } from '../hooks/useApi';

const Faculty: React.FC = () => {
  const { data: faculty, isLoading, error } = useFaculty(200);
  const navigate = useNavigate();
  const location = useLocation();

  const [filterDept, setFilterDept] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<string>('All');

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

  const rows = useMemo(() => {
    return (faculty || []).filter((f) => {
      if (filterDept !== 'All' && f.department !== filterDept) return false;
      if (filterStatus !== 'All' && f.status !== filterStatus) return false;
      return true;
    }).map((f) => ({ ...f, id: f.id }));
  }, [faculty, filterDept, filterStatus]);

  const columns: GridColDef[] = [
    {
      field: 'employee_id',
      headerName: 'Employee ID',
      width: 130,
      renderCell: (params) => (
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {params.value || '-'}
        </Typography>
      )
    },
    { field: 'name', headerName: 'Full Name', width: 200 },
    { field: 'email', headerName: 'Email', width: 240 },
    { field: 'phone', headerName: 'Phone', width: 140 },
    { field: 'department', headerName: 'Department', width: 150 },
    { field: 'designation', headerName: 'Designation', width: 160 },
    {
      field: 'status',
      headerName: 'Status',
      width: 110,
      renderCell: (params) => (
        <Chip
          label={params.value || 'active'}
          variant="outlined"
          size="small"
          color={params.value === 'active' ? 'primary' : 'default'}
          sx={{ textTransform: 'capitalize' }}
        />
      )
    },
  ];

  return (
    <Box>
      <Box sx={{ mb: 3 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>Faculty Directory</Typography>
        <Typography variant="body1" color="text.secondary">
          {rows.length} of {faculty?.length || 0} faculty members
        </Typography>
      </Box>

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
    </Box>
  );
};

export default Faculty;
