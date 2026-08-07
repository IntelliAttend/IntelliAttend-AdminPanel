import React, { useMemo, useState } from 'react';
import { Box, Typography, Card, Chip, Alert, CircularProgress, TextField, MenuItem, Stack } from '@mui/material';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { useNavigate, useLocation } from 'react-router-dom';
import { useSessions } from '../hooks/useApi';

const Sessions: React.FC = () => {
  const { data: sessions, isLoading, error } = useSessions(200);
  const navigate = useNavigate();
  const location = useLocation();

  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [filterType, setFilterType] = useState<string>('All');

  const statuses = useMemo(() => {
    const set = new Set<string>();
    sessions?.forEach((s) => { if (s.status) set.add(s.status); });
    return ['All', ...Array.from(set).sort()];
  }, [sessions]);

  const types = useMemo(() => {
    const set = new Set<string>();
    sessions?.forEach((s) => { if (s.session_type) set.add(s.session_type); });
    return ['All', ...Array.from(set).sort()];
  }, [sessions]);

  const rows = useMemo(() => {
    return (sessions || []).filter((s) => {
      if (filterStatus !== 'All' && s.status !== filterStatus) return false;
      if (filterType !== 'All' && s.session_type !== filterType) return false;
      return true;
    }).map((s) => ({ ...s, id: s.id }));
  }, [sessions, filterStatus, filterType]);

  const columns: GridColDef[] = [
    {
      field: 'subject_name',
      headerName: 'Subject',
      flex: 1.5,
      minWidth: 160,
      renderCell: (params) => (
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {params.value || params.row.course_code || '-'}
        </Typography>
      )
    },
    { field: 'section_id', headerName: 'Section', flex: 0.8, minWidth: 100 },
    { field: 'faculty_id', headerName: 'Faculty ID', flex: 1.2, minWidth: 140 },
    { field: 'room_id', headerName: 'Room', flex: 0.8, minWidth: 90 },
    {
      field: 'status',
      headerName: 'Status',
      flex: 0.8,
      minWidth: 100,
      renderCell: (params) => (
        <Chip
          label={params.value || 'unknown'}
          color={params.value === 'active' ? 'success' : params.value === 'completed' ? 'default' : params.value === 'scheduled' ? 'info' : 'warning'}
          size="small"
          sx={{ textTransform: 'capitalize', fontWeight: 600 }}
        />
      )
    },
    { field: 'session_type', headerName: 'Type', flex: 0.8, minWidth: 90 },
    { field: 'present_count', headerName: 'Present', flex: 0.6, minWidth: 80, type: 'number' },
    {
      field: 'created_at',
      headerName: 'Started',
      flex: 1.2,
      minWidth: 150,
      renderCell: (params) => (
        <Typography variant="body2">
          {params.value ? new Date(params.value).toLocaleString() : '-'}
        </Typography>
      )
    },
  ];

  return (
    <Box>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
          Session Management
        </Typography>
        <Typography variant="body1" color="text.secondary">
          {rows.length} of {sessions?.length || 0} attendance sessions
        </Typography>
      </Box>

      {error && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          Failed to load sessions. {error.message || 'Sign in to view data.'}
        </Alert>
      )}

      <Card sx={{ mb: 3, p: 2, borderRadius: 3 }}>
        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
          <TextField select size="small" label="Status" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} sx={{ minWidth: 140 }}>
            {statuses.map((s) => <MenuItem key={s} value={s}>{s === 'All' ? 'All Statuses' : s}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="Type" value={filterType} onChange={(e) => setFilterType(e.target.value)} sx={{ minWidth: 140 }}>
            {types.map((t) => <MenuItem key={t} value={t}>{t === 'All' ? 'All Types' : t}</MenuItem>)}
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
          initialState={{
            pagination: { paginationModel: { page: 0, pageSize: 20 } },
          }}
          pageSizeOptions={[10, 20, 50, 100]}
          disableRowSelectionOnClick
          onRowClick={(params) => {
            const basePath = location.pathname.replace(/\/sessions\/?$/, '');
            navigate(`${basePath}/sessions/${params.row.id}`);
          }}
          sx={{
            border: 'none',
            cursor: 'pointer',
            '& .MuiDataGrid-columnHeaders': { bgcolor: (theme) => theme.palette.mode === 'light' ? 'rgba(0,0,0,0.02)' : 'rgba(255,255,255,0.02)', borderBottom: '1px solid', borderColor: 'divider' },
            '& .MuiDataGrid-cell:focus': { outline: 'none' },
            '& .MuiDataGrid-row:hover': { bgcolor: (theme) => theme.palette.mode === 'light' ? 'rgba(0,0,0,0.02)' : 'rgba(255,255,255,0.04)' },
          }}
        />
      </Card>
    </Box>
  );
};

export default Sessions;
