import React from 'react';
import { Box, Typography, Card, Chip, Stack, Alert, CircularProgress, Tooltip } from '@mui/material';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { UserCheck, ShieldOff } from 'lucide-react';
import { useStudents } from '../hooks/useApi';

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
  const { data: students, isLoading, isError } = useStudents();

  // Mapping Firestore docs to DataGrid rows (ensuring 'id' field exists)
  const rows = students?.map((s, idx) => ({
    id: s.roll_number || s.email || idx,
    ...s
  })) || [];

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
           <Tooltip title="Read-only mode enforcement">
            <Chip icon={<ShieldOff size={14} />} label="No Write Access" variant="outlined" color="error" />
           </Tooltip>
        </Stack>
      </Box>

      {isError && (
        <Alert severity="error" sx={{ mb: 3 }}>
          Failed to fetch student data from backend.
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
