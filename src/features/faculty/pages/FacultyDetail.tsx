import React from 'react';
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, Stack, Button,
  Grid, Avatar, IconButton, Tooltip,
} from '@mui/material';
import {
  ArrowLeft, User, Briefcase, RefreshCw,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useFaculty } from '../../../hooks/useApi';

const FacultyDetail: React.FC = () => {
  const { facultyId } = useParams<{ facultyId: string }>();
  const navigate = useNavigate();
  const { data: faculty, isLoading, error, refetch } = useFaculty(200);

  const member = faculty?.find((f) => f.id === facultyId || f.employee_id === facultyId);

  if (error || (!isLoading && !member)) {
    return (
      <Box sx={{ p: 4 }}>
        <Button
          variant="text"
          startIcon={<ArrowLeft size={18} />}
          onClick={() => navigate(-1)}
          sx={{ mb: 3 }}
        >
          Back to Faculty
        </Button>
        <Alert severity="error">
          {error ? `Failed to load faculty: ${error.message}` : 'Faculty member not found'}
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
                <Typography variant="body2" color="text.secondary">Loading faculty details...</Typography>
              </Box>
            ) : member ? (
              <>
                <Avatar sx={{ width: 48, height: 48, bgcolor: 'secondary.main', fontSize: 18 }}>
                  {getInitials(member.name || 'F')}
                </Avatar>
                <Box>
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>
                    {member.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {member.employee_id || 'N/A'} • {member.department || 'N/A'}
                  </Typography>
                </Box>
              </>
            ) : null}
          </Stack>

          {!isLoading && member && (
            <Stack direction="row" spacing={1}>
              <Chip
                label={member.status || 'active'}
                color={member.status === 'active' ? 'success' : 'default'}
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
        ) : member ? (
          <Grid container spacing={3}>
            {/* Faculty Info */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Card sx={{ p: 3, borderRadius: 3, height: '100%' }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <User size={20} /> Faculty Information
                </Typography>
                <InfoTable>
                  <InfoRow label="Employee ID" value={member.employee_id || '-'} />
                  <InfoRow label="Full Name" value={member.name || '-'} />
                  <InfoRow label="Email" value={member.email || '-'} />
                  <InfoRow label="Phone" value={member.phone || '-'} />
                  <InfoRow label="Department" value={member.department || '-'} />
                  <InfoRow label="Designation" value={member.designation || '-'} />
                  <InfoRow label="Status" value={member.status || '-'} />
                </InfoTable>
              </Card>
            </Grid>

            {/* Employment Info */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Card sx={{ p: 3, borderRadius: 3, height: '100%' }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Briefcase size={20} /> Employment Details
                </Typography>
                <InfoTable>
                  <InfoRow label="Department ID" value={member.department_id || '-'} />
                  <InfoRow label="Role" value={member.designation || 'Faculty'} />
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

export default FacultyDetail;
