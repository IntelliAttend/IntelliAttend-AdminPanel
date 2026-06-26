import React from 'react';
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, Stack, Button,
  Grid, Avatar, IconButton, Tooltip,
} from '@mui/material';
import {
  ArrowLeft, User, GraduationCap, RefreshCw,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useStudents } from '../../../hooks/useApi';

const StudentDetail: React.FC = () => {
  const { studentId } = useParams<{ studentId: string }>();
  const navigate = useNavigate();
  const { data: students, isLoading, error, refetch } = useStudents(500);

  const student = students?.find((s) => s.id === studentId || s.student_id === studentId || s.roll_number === studentId);

  if (error || (!isLoading && !student)) {
    return (
      <Box sx={{ p: 4 }}>
        <Button
          variant="text"
          startIcon={<ArrowLeft size={18} />}
          onClick={() => navigate(-1)}
          sx={{ mb: 3 }}
        >
          Back to Students
        </Button>
        <Alert severity="error">
          {error ? `Failed to load student: ${error.message}` : 'Student not found'}
        </Alert>
      </Box>
    );
  }

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      {/* Header */}
      <Box sx={{ p: 3, borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', maxWidth: 1400, mx: 'auto' }}>
          <Stack direction="row" spacing={2} alignItems="center">
            <IconButton onClick={() => navigate(-1)} aria-label="Go back">
              <ArrowLeft size={24} />
            </IconButton>
            {isLoading ? (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <CircularProgress size={24} />
                <Typography variant="body2" color="text.secondary">Loading student details...</Typography>
              </Box>
            ) : student ? (
              <>
                <Avatar sx={{ width: 48, height: 48, bgcolor: 'primary.main', fontSize: 18 }}>
                  {getInitials(student.name || student.full_name || 'S')}
                </Avatar>
                <Box>
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>
                    {student.name || student.full_name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {student.roll_number || student.student_id} • {student.department || 'N/A'}
                  </Typography>
                </Box>
              </>
            ) : null}
          </Stack>

          {!isLoading && student && (
            <Stack direction="row" spacing={1}>
              <Chip
                label={student.status || 'active'}
                color={student.status === 'active' ? 'success' : 'default'}
                size="medium"
                sx={{ textTransform: 'capitalize' }}
              />
              <Tooltip title="Refresh data">
                <IconButton onClick={() => refetch()}>
                  <RefreshCw size={20} />
                </IconButton>
              </Tooltip>
            </Stack>
          )}
        </Box>
      </Box>

      {/* Content */}
      <Box sx={{ p: 3, maxWidth: 1400, mx: 'auto' }}>
        {isLoading ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}>
            <CircularProgress />
          </Box>
        ) : student ? (
          <Grid container spacing={3}>
            {/* Student Info */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Card sx={{ p: 3, borderRadius: 3, height: '100%' }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <User size={20} /> Student Information
                </Typography>
                <InfoTable>
                  <InfoRow label="Student ID" value={student.student_id || '-'} />
                  <InfoRow label="Roll Number" value={student.roll_number || '-'} />
                  <InfoRow label="Full Name" value={student.name || student.full_name || '-'} />
                  <InfoRow label="Email" value={student.email || '-'} />
                  <InfoRow label="Department" value={student.department || '-'} />
                  <InfoRow label="Section" value={student.section || '-'} />
                  <InfoRow label="Year" value={student.year || '-'} />
                  <InfoRow label="Status" value={student.status || '-'} />
                </InfoTable>
              </Card>
            </Grid>

            {/* Academic Info */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Card sx={{ p: 3, borderRadius: 3, height: '100%' }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <GraduationCap size={20} /> Academic Details
                </Typography>
                <InfoTable>
                  <InfoRow label="Department ID" value={student.department_id || '-'} />
                  <InfoRow label="Section ID" value={student.section_id || '-'} />
                  <InfoRow label="Academic Year" value={student.year ? `Year ${student.year}` : '-'} />
                </InfoTable>
              </Card>
            </Grid>
          </Grid>
        ) : null}
      </Box>
    </Box>
  );
};

// Helper Components
const InfoTable: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
    {children}
  </Box>
);

const InfoRow: React.FC<{ label: string; value: string | number }> = ({ label, value }) => (
  <Box component="tr" sx={{ borderBottom: '1px solid', borderColor: 'divider' }}>
    <Box
      component="td"
      sx={{
        py: 1.5,
        pr: 2,
        fontWeight: 600,
        color: 'text.secondary',
        width: 140,
        verticalAlign: 'top',
      }}
    >
      {label}
    </Box>
    <Box
      component="td"
      sx={{
        py: 1.5,
        color: 'text.primary',
      }}
    >
      {value}
    </Box>
  </Box>
);

export default StudentDetail;
