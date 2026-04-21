import React from 'react';
import { Box, Typography, Card, Chip, Stack, Alert, CircularProgress, Tooltip, LinearProgress } from '@mui/material';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { Activity, ShieldOff } from 'lucide-react';
import { useRealTimeSessions } from '../hooks/useRealTimeData';

const columns: GridColDef[] = [
  { field: 'session_id', headerName: 'Session ID', width: 150 },
  { field: 'subject_name', headerName: 'Subject', width: 220, renderCell: (params) => <Typography sx={{ fontWeight: 600 }}>{params.value || 'Theory Class'}</Typography> },
  { field: 'faculty_id', headerName: 'Faculty', width: 200 },
  { field: 'room_id', headerName: 'Room', width: 120 },
  { 
    field: 'attendance_progress', 
    headerName: 'Live Attendance', 
    width: 250,
    renderCell: (params) => {
      const present = params.row.present_count || 0;
      const total = params.row.student_count || 1;
      const progress = (present / total) * 100;
      return (
        <Box sx={{ width: '100%', mr: 1, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ flexGrow: 1 }}>
            <LinearProgress variant="determinate" value={progress} sx={{ height: 6, borderRadius: 3 }} />
          </Box>
          <Typography variant="caption" color="text.secondary" sx={{ minWidth: 65 }}>
            {present}/{total} ({progress.toFixed(0)}%)
          </Typography>
        </Box>
      );
    }
  },
  { 
    field: 'status', 
    headerName: 'Status', 
    width: 120,
    renderCell: (params) => (
      <Chip 
        label={params.value || 'Active'} 
        size="small" 
        icon={params.value === 'active' ? <Activity size={14} /> : undefined}
        color={params.value === 'active' ? 'success' : 'default'}
        sx={{ fontWeight: 600, animation: params.value === 'active' ? 'pulse 2s infinite' : 'none' }}
      />
    )
  },
];

const Sessions: React.FC = () => {
  const { data: sessions, loading: isLoading, error } = useRealTimeSessions();

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 4 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
            Live Sessions
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Real-time monitoring of ongoing attendance sessions across campus.
          </Typography>
        </Box>
        <Stack direction="row" spacing={2}>
           <Tooltip title="Real-time data feed active">
            <Chip label="Live Feed" variant="filled" color="success" size="small" />
           </Tooltip>
        </Stack>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          Connection error: Failed to connect to the live attendance stream.
        </Alert>
      )}

      <Card sx={{ height: 650, width: '100%', position: 'relative' }}>
        {isLoading && (
          <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1, bgcolor: 'rgba(255,255,255,0.7)' }}>
            <CircularProgress color="primary" />
          </Box>
        )}
        <DataGrid
          rows={sessions || []}
          getRowId={(row) => row.id || row.session_id}
          columns={columns}
          initialState={{
            pagination: {
              paginationModel: { page: 0, pageSize: 10 },
            },
          }}
          pageSizeOptions={[10, 25, 50]}
          disableRowSelectionOnClick
          sx={{
            border: 'none',
            '& .MuiDataGrid-columnHeaders': {
              bgcolor: 'rgba(0,0,0,0.02)',
              borderBottom: '1px solid rgba(0,0,0,0.1)',
            },
          }}
        />
      </Card>
    </Box>
  );
};

export default Sessions;
