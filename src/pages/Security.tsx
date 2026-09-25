import React from 'react';
import { Box, Typography, Card, Chip, Alert, CircularProgress } from '@mui/material';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { ShieldAlert, Info, AlertTriangle } from 'lucide-react';
import { useSecurityEvents } from '../hooks/useApi';
import { Reveal } from '@shared/components/Reveal';

const columns: GridColDef[] = [
  { 
    field: 'severity', 
    headerName: 'Severity', 
    width: 130,
    renderCell: (params) => {
      const severity = params.value as string;
      const color = severity === 'HIGH' ? 'error' : severity === 'MEDIUM' ? 'warning' : 'info';
      const Icon = severity === 'HIGH' ? ShieldAlert : severity === 'MEDIUM' ? AlertTriangle : Info;
      return (
        <Chip 
          icon={<Icon size={14} />}
          label={severity} 
          color={color} 
          size="small" 
          variant="filled"
          sx={{ fontWeight: 700, width: 100 }}
        />
      );
    }
  },
  { 
    field: 'created_at', 
    headerName: 'Timestamp', 
    width: 200,
    renderCell: (params) => {
      if (!params.value) return 'Just now';
      const date = new Date(params.value);
      return date.toLocaleString();
    }
  },
  { field: 'action_type', headerName: 'Event Type', width: 220 },
  { field: 'user_id', headerName: 'User / Target', width: 180 },
  { field: 'description', headerName: 'Incident Description', width: 400, flex: 1 },
  { 
    field: 'resolved', 
    headerName: 'Resolution', 
    width: 130,
    renderCell: (params) => (
      <Chip 
        label={params.value ? 'Resolved' : 'Unresolved'} 
        variant="outlined" 
        size="small" 
        color={params.value ? 'success' : 'error'}
      />
    )
  },
];

const Security: React.FC = () => {
  const { data: events, isLoading, isError } = useSecurityEvents();

  return (
    <Box>
      <Reveal as="div" delay={0.05} y={9}>
      <Box sx={{ mb: 4, display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, justifyContent: 'space-between', alignItems: { xs: 'flex-start', sm: 'center' }, gap: 2 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 1, fontSize: { xs: '1.5rem', sm: '2.125rem' } }}>
            Security Audit
          </Typography>
          <Typography variant="body1" color="text.secondary">
            System-wide audit trail of security incidents, hardware handshakes, and administrative overrides.
          </Typography>
        </Box>
      </Box>
      </Reveal>

      {isError && (
        <Reveal as="div" delay={0.12} y={9}>
        <Alert severity="error" sx={{ mb: 3 }}>
          Failed to load security audit logs.
        </Alert>
        </Reveal>
      )}

      <Reveal as="div" delay={0.19} y={9}>
      <Card sx={{ height: 700, width: '100%', position: 'relative' }}>
        {isLoading && (
          <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1, bgcolor: (theme) => theme.palette.mode === 'light' ? 'rgba(255,255,255,0.7)' : 'rgba(5,5,5,0.7)' }}>
            <CircularProgress color="primary" />
          </Box>
        )}
        <DataGrid
          rows={events || []}
          getRowId={(row) => row.event_id || row.id || Math.random()}
          columns={columns}
          initialState={{
            pagination: {
              paginationModel: { page: 0, pageSize: 15 },
            },
            sorting: {
              sortModel: [{ field: 'created_at', sort: 'desc' }],
            },
          }}
          pageSizeOptions={[15, 30, 50]}
          disableRowSelectionOnClick
          sx={{
            border: 'none',
            '& .MuiDataGrid-columnHeaders': {
              bgcolor: (theme) => theme.palette.mode === 'light' ? 'rgba(0,0,0,0.02)' : 'rgba(255,255,255,0.02)',
              borderBottom: '1px solid',
              borderColor: 'divider',
            },
          }}
        />
      </Card>
      </Reveal>
    </Box>
  );
};

export default Security;
