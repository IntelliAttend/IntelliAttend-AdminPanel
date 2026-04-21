import React from 'react';
import { Box, Typography, Card, Chip, Stack, Alert, CircularProgress, Tooltip } from '@mui/material';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { UserCheck, ShieldOff, Search, Download } from 'lucide-react';
import { useRealTimeStudents } from '../hooks/useRealTimeData';
import { Button } from '@mui/material';

const columns: GridColDef[] = [
  { 
    field: 'roll_number', 
    headerName: 'Roll Number', 
    width: 150,
    renderCell: (params) => (
      <Typography variant="body2" sx={{ fontWeight: 600, textTransform: 'uppercase' }}>
        {params.value}
      </Typography>
    )
  },
  { field: 'name', headerName: 'Full Name', width: 220 },
  { field: 'department_id', headerName: 'Dept ID', width: 140 },
  { field: 'section_id', headerName: 'Section', width: 100 },
  { field: 'year', headerName: 'Year', width: 80, type: 'number' },
  { 
    field: 'attendance_percentage', 
    headerName: 'Attendance', 
    width: 140,
    renderCell: (params) => {
      const value = params.value as number || 0;
      const color = value < 75 ? 'error' : value < 85 ? 'warning' : 'success';
      return (
        <Chip 
          label={`${value.toFixed(1)}%`} 
          color={color} 
          size="small" 
          variant="filled"
          sx={{ fontWeight: 700 }}
        />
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
        variant="outlined" 
        size="small" 
        color={params.value === 'active' ? 'primary' : 'default'}
        sx={{ textTransform: 'capitalize' }}
      />
    )
  },
];
const Students: React.FC = () => {
  const { data: students, loading: isLoading, error } = useRealTimeStudents();

  // Mapping Firestore docs to DataGrid rows (ensuring 'id' field exists)
  const rows = students?.map((s, idx) => ({
    id: s.roll_number || s.email || idx,
    ...s
  })) || [];

  const handleExportCSV = () => {
    if (!students || students.length === 0) return;
    
    const headers = ['Roll Number', 'Full Name', 'Department', 'Section', 'Year', 'Attendance %', 'Status'];
    const csvRows = [
      headers.join(','),
      ...students.map(s => [
        s.roll_number,
        `"${s.full_name || ''}"`,
        s.department_id,
        s.section_id,
        s.year,
        s.attendance_percentage?.toFixed(2) || '0',
        s.status || 'active'
      ].join(','))
    ];

    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.setAttribute('href', url);
    a.setAttribute('download', `Student_Registry_${new Date().toISOString().split('T')[0]}.csv`);
    a.click();
  };

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 4 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
            Student Registry
          </Typography>
          <Typography variant="body1" color="text.secondary">
            Comprehensive directory of all enrolled students and their current standing.
          </Typography>
        </Box>
        <Stack direction="row" spacing={2}>
           <Button 
            variant="outlined" 
            startIcon={<Download size={18} />} 
            onClick={handleExportCSV}
            disabled={!students || students.length === 0}
           >
            Export CSV
           </Button>
           <Tooltip title="Read-only mode enforcement">
            <Chip icon={<ShieldOff size={14} />} label="No Write Access" variant="outlined" color="error" />
           </Tooltip>
        </Stack>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3 }}>
          Connection error: Failed to sync with real-time student registry.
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

export default Students;
