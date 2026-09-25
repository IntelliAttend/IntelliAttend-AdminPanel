import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, Stack, Button,
  Snackbar, Select, MenuItem, alpha, useTheme
} from '@mui/material'
import { DataGrid, type GridColDef } from '@mui/x-data-grid'
import { RefreshCw, Download } from 'lucide-react'
import { useHodSessions } from '../hooks/useHod'
import { Reveal } from '@shared/components/Reveal'

const STATUS_OPTIONS = ['All', 'ACTIVE', 'CLOSED', 'IGNITING', 'SCHEDULED', 'EXPIRED']

const DepartmentSessions = () => {
  const navigate = useNavigate()
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'

  const [statusFilter, setStatusFilter] = useState('All')
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' as 'success' | 'error' })

  const { data: sessions, isLoading, error, refetch } = useHodSessions(500, 0)

  const filtered = useMemo(() => {
    if (!sessions) return []
    return sessions.filter((s) => {
      if (statusFilter !== 'All' && s.status !== statusFilter) return false
      return true
    })
  }, [sessions, statusFilter])

  const handleExport = () => {
    const headers = ['Course', 'Section', 'Faculty', 'Type', 'Status', 'Present', 'Date']
    const rows = filtered.map((s) => [
      s.course_code || '',
      s.section_id || '',
      s.faculty_name || s.faculty_id || '',
      s.session_type || '',
      s.status,
      String(s.present_count ?? ''),
      s.created_at ? new Date(s.created_at).toLocaleDateString() : '',
    ])
    const csv = [headers, ...rows].map((r) => r.join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `hod-sessions-${new Date().toISOString().split('T')[0]}.csv`
    a.click()
    URL.revokeObjectURL(url)
    setSnackbar({ open: true, message: 'Sessions exported.', severity: 'success' })
  }

  const columns: GridColDef[] = [
    {
      field: 'course_code', headerName: 'Course', flex: 1, minWidth: 140,
      renderCell: (params) => <Typography variant="body2" sx={{ fontWeight: 600 }}>{params.value || '-'}</Typography>,
    },
    { field: 'section_id', headerName: 'Section', width: 140 },
    { field: 'faculty_name', headerName: 'Faculty', flex: 1, minWidth: 140,
      renderCell: (params) => params.value || params.row.faculty_id || '-',
    },
    { field: 'session_type', headerName: 'Type', width: 100,
      renderCell: (params) => <Typography variant="caption">{params.value || '-'}</Typography>,
    },
    {
      field: 'status', headerName: 'Status', width: 110,
      renderCell: (params) => (
        <Chip label={params.value} size="small" variant="outlined"
          color={params.value === 'ACTIVE' ? 'success' : params.value === 'CLOSED' ? 'default' : params.value === 'IGNITING' ? 'warning' : 'info'} />
      ),
    },
    { field: 'present_count', headerName: 'Present', width: 90, type: 'number',
      renderCell: (params) => params.value ?? '-',
    },
    {
      field: 'created_at', headerName: 'Date', width: 120,
      renderCell: (params) => params.value ? new Date(params.value).toLocaleDateString() : '-',
    },
  ]

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, minHeight: '100%' }}>
      <Reveal as="div" delay={0.05} y={9}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} gap={2}>
        <Box>
          <Typography variant="h4" fontWeight="800" sx={{ letterSpacing: '-0.025em' }}>Session History</Typography>
          <Typography variant="body2" color="text.secondary">All attendance sessions conducted in your department.</Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" startIcon={<RefreshCw size={16} />} onClick={() => refetch()} sx={{ borderRadius: 3 }}>Refresh</Button>
          <Button variant="outlined" startIcon={<Download size={16} />} onClick={handleExport} sx={{ borderRadius: 3 }}>Export</Button>
        </Stack>
      </Stack>
      </Reveal>

      {error && (
        <Reveal as="div" delay={0.12} y={9}>
        <Alert severity="error">Failed to load sessions.</Alert>
        </Reveal>
      )}

      <Reveal as="div" delay={0.19} y={9}>
      <Card sx={{ p: 2, borderRadius: 3 }}>
        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap alignItems="center">
          <Select size="small" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} displayEmpty
            sx={{ minWidth: 150, height: 36, borderRadius: 2, fontSize: '0.8rem', '& .MuiSelect-select': { py: 0.8, px: 1.5, display: 'flex', alignItems: 'center' } }}>
            {STATUS_OPTIONS.map((s) => <MenuItem key={s} value={s}>{s === 'All' ? 'All Statuses' : s}</MenuItem>)}
          </Select>
          <Typography variant="body2" color="text.secondary" sx={{ alignSelf: 'center', ml: 1, fontSize: '0.8rem' }}>{filtered.length} sessions</Typography>
        </Stack>
      </Card>
      </Reveal>

      <Reveal as="div" delay={0.26} y={9}>
      <Card sx={{ height: 650, position: 'relative', borderRadius: 3 }}>
        {isLoading && (
          <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: alpha(isDark ? '#121212' : '#ffffff', 0.7), zIndex: 10 }}><CircularProgress /></Box>
        )}
        <DataGrid rows={filtered} columns={columns} initialState={{ pagination: { paginationModel: { page: 0, pageSize: 20 } } }}
          pageSizeOptions={[10, 20, 50, 100]} disableRowSelectionOnClick
          onRowClick={(params) => navigate(`/dashboard/hod/sessions/${params.row.id}`)}
          sx={{ border: 0, cursor: 'pointer' }} />
      </Card>
      </Reveal>

      <Snackbar open={snackbar.open} autoHideDuration={3000} onClose={() => setSnackbar((s) => ({ ...s, open: false }))}>
        <Alert severity={snackbar.severity} variant="filled">{snackbar.message}</Alert>
      </Snackbar>
    </Box>
  )
}

export default DepartmentSessions
