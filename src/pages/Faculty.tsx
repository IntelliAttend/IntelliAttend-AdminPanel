import React from 'react';
import { Box, Typography, Card, Chip, Stack, Alert, CircularProgress, Tooltip, Avatar, Button } from '@mui/material';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { ShieldOff, Download } from 'lucide-react';
import { useRealTimeFaculty } from '../hooks/useRealTimeData';

const columns: GridColDef[] = [
  { 
    field: 'avatar', 
    headerName: '', 
    width: 60,
    sortable: false,
    renderCell: (params) => (
      <Avatar sx={{ width: 32, height: 32, bgcolor: 'primary.main', fontSize: '0.8rem' }}>
        {params.row.name?.charAt(0).toUpperCase()}
      </Avatar>
    )
  },
  { field: 'name', headerName: 'Full Name', width: 220, renderCell: (params) => <Typography sx={{ fontWeight: 600 }}>{params.value}</Typography> },
  { field: 'email', headerName: 'Email Address', width: 250 },
  { field: 'department_id', headerName: 'Department', width: 140 },
  { field: 'designation', headerName: 'Designation', width: 160 },
  { 
    field: 'account_status', 
    headerName: 'Status', 
    width: 120,
    renderCell: (params) => (
      <Chip 
        label={params.value || 'Active'} 
        variant="filled" 
        size="small" 
        color={params.value === 'ACTIVE' ? 'success' : 'default'}
        sx={{ textTransform: 'capitalize', fontWeight: 600 }}
      />
    )
  },
];
const Faculty: React.FC = () => {
  const { data: faculty, loading: isLoading, error } = useRealTimeFaculty();

  const rows = faculty?.map((f, idx) => ({
    id: f.email || idx,
    ...f
  })) || [];

  const handleExportCSV = () => {
    if (!faculty || faculty.length === 0) return;
    
    const headers = ['Full Name', 'Email Address', 'Department', 'Designation', 'Status'];
    const csvRows = [
      headers.join(','),
      ...faculty.map(f => [
        `"${f.name || ''}"`,
        f.email,
        f.department_id || '',
        f.designation || '',
        f.account_status || 'ACTIVE'
      ].join(','))
    ];

    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', `Faculty_Directory_${new Date().toISOString().split('T')[0]}.csv`);
    a.click();
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 4 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
            Faculty Directory
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Management overview of all academic staff and teaching assignments.
          </Typography>
        </Box>
        <Stack direction="row" spacing={2}>
           <Button 
            variant="outlined" 
            startIcon={<Download size={18} />} 
            onClick={handleExportCSV}
            disabled={!faculty || faculty.length === 0}
           >
            Export CSV
           </Button>
           <Tooltip title="Administrative control disabled">
            <Chip icon={<ShieldOff size={14} />} label="View Only" variant="outlined" color="error" />
           </Tooltip>
        </Stack>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          Connection error: Failed to sync with real-time faculty directory.
        </Alert>
      )}

      <Card sx={{ height: 650, width: '100%', position: 'relative' }}>
        {isLoading && (
          <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1, bgcolor: 'rgba(255,255,255,0.7)' }}>
            <CircularProgress color="primary" />
          </Box>
        )}
        <DataGrid
          rows={rows}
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
            '& .MuiDataGrid-cell:focus': {
              outline: 'none',
            },
          }}
        />
      </Card>
    </Box>
  );
};

export default Faculty;
