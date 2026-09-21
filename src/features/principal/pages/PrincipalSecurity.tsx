import { Box, Typography, Card, Chip, Alert, CircularProgress } from '@mui/material'
import { DataGrid, type GridColDef } from '@mui/x-data-grid'
import { ShieldAlert, Info, AlertTriangle } from 'lucide-react'
import { usePrincipalSecurityEvents } from '../hooks/usePrincipal'
import { Reveal } from '@shared/components/Reveal'

const columns: GridColDef[] = [
  {
    field: 'severity', headerName: 'Severity', width: 130,
    renderCell: (params) => {
      const severity = params.value as string
      const color = severity === 'HIGH' ? 'error' : severity === 'MEDIUM' ? 'warning' : 'info'
      const Icon = severity === 'HIGH' ? ShieldAlert : severity === 'MEDIUM' ? AlertTriangle : Info
      return <Chip icon={<Icon size={14} />} label={severity} color={color} size="small" variant="filled" sx={{ fontWeight: 700, width: 100 }} />
    },
  },
  { field: 'created_at', headerName: 'Timestamp', width: 200,
    renderCell: (params) => params.value ? new Date(params.value).toLocaleString() : 'Just now',
  },
  { field: 'action_type', headerName: 'Event Type', width: 220 },
  { field: 'actor_id', headerName: 'Actor', width: 180 },
  { field: 'description', headerName: 'Description', width: 400, flex: 1 },
  { field: 'resolved', headerName: 'Status', width: 130,
    renderCell: (params) => <Chip label={params.value ? 'Resolved' : 'Unresolved'} variant="outlined" size="small" color={params.value ? 'success' : 'error'} />,
  },
]

const PrincipalSecurity = () => {
  const { data: events, isLoading, isError } = usePrincipalSecurityEvents(100)

  return (
    <Box>
      <Reveal as="div" delay={0.05} y={9}>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>Security Audit</Typography>
        <Typography variant="body1" color="text.secondary">Institution-wide security incidents and audit trail.</Typography>
      </Box>
      </Reveal>

      {isError && (
        <Reveal as="div" delay={0.12} y={9}>
        <Alert severity="error" sx={{ mb: 3 }}>Failed to load security events.</Alert>
        </Reveal>
      )}

      <Reveal as="div" delay={0.19} y={9}>
      <Card sx={{ height: 700, width: '100%', position: 'relative' }}>
        {isLoading && (
          <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1, bgcolor: (t) => t.palette.mode === 'light' ? 'rgba(255,255,255,0.7)' : 'rgba(5,5,5,0.7)' }}>
            <CircularProgress />
          </Box>
        )}
        <DataGrid rows={events || []} columns={columns} getRowId={(r) => r.event_id || r.id || Math.random()}
          initialState={{ pagination: { paginationModel: { page: 0, pageSize: 25 } } }}
          pageSizeOptions={[10, 25, 50]} disableRowSelectionOnClick sx={{ border: 0 }} />
      </Card>
      </Reveal>
    </Box>
  )
}

export default PrincipalSecurity
