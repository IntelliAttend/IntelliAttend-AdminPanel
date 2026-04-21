import { Box, Typography, Card } from '@mui/material';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';

// For now, this lists sections and departments. 
// In a full implementation, this would read from a 'timetable' or 'classes' collection.
const columns: GridColDef[] = [
  { field: 'department', headerName: 'Department', width: 150 },
  { field: 'year', headerName: 'Year', width: 100 },
  { field: 'section', headerName: 'Section', width: 100 },
  { field: 'classTeacher', headerName: 'Class Teacher', width: 200 },
  { field: 'room', headerName: 'Allocated Room', width: 150 },
  { 
    field: 'studentCount', 
    headerName: 'Students', 
    width: 120 
  },
];

const mockClasses = [
  { id: 1, department: 'CSE', year: 3, section: 'A', classTeacher: 'Dr. Smith', room: 'CI-301', studentCount: 60 },
  { id: 2, department: 'CSE', year: 3, section: 'B', classTeacher: 'Prof. Jones', room: 'CI-302', studentCount: 58 },
  { id: 3, department: 'ECE', year: 2, section: 'A', classTeacher: 'Dr. Williams', room: 'EC-101', studentCount: 62 },
];

const Classes: React.FC = () => {
  return (
    <Box>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>Class Management</Typography>
        <Typography variant="body1" color="text.secondary">View and manage sections, subjects, and department relationships.</Typography>
      </Box>

      <Card sx={{ height: 650, width: '100%' }}>
        <DataGrid
          rows={mockClasses}
          columns={columns}
          sx={{ border: 'none' }}
        />
      </Card>
    </Box>
  );
};

export default Classes;
