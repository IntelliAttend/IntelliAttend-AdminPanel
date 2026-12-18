import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, Stack, Button,
  TextField, InputAdornment, Snackbar, Select, MenuItem, alpha, useTheme
} from '@mui/material'
import { DataGrid, type GridColDef } from '@mui/x-data-grid'
import { Search, RefreshCw, Download } from 'lucide-react'
import { useHodStudents } from '../hooks/useHod'
import { Reveal } from '@shared/components/Reveal'
import { downloadCsvReport } from '@shared/utils/csv'

const DepartmentStudents = () => {
  const navigate = useNavigate()
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' as 'success' | 'error' })

  const { data: students, isLoading, error, refetch } = useHodStudents(500, 0)

  const filtered = useMemo(() => {
    if (!students) return []
    return students.filter((s) => {
      if (statusFilter !== 'All' && s.status !== statusFilter) return false
      if (search) {
        const q = search.toLowerCase()
        return (s.name?.toLowerCase().includes(q) || s.roll_number?.toLowerCase().includes(q) || s.email?.toLowerCase().includes(q))
      }
      return true
    })
  }, [students, search, statusFilter])

  const handleExport = () => {
    downloadCsvReport({
      filename: `hod-students-${new Date().toISOString().split('T')[0]}.csv`,
      title: 'Department Students',
      generatedAt: new Date().toLocaleString(),
      filters: [
        ['Status', statusFilter],
        ...(search ? [['Search', search]] as Array<[string, string]> : []),
      ],
      summary: [['Records', filtered.length]],
      columns: ['Name', 'Roll Number', 'Email', 'Section', 'Year', 'Status', 'Attendance %'],
      rows: filtered.map((s) => [
        s.name, s.roll_number || '', s.email || '', s.section_id || '', String(s.year ?? ''), s.status || 'active', String(s.attendance_pct ?? ''),
      ]),
    })
    setSnackbar({ open: true, message: 'Students exported.', severity: 'success' })
  }

  const columns: GridColDef[] = [
    { field: 'name', headerName: 'Name', flex: 1, minWidth: 180,
      renderCell: (params) => <Typography variant="body2" sx={{ fontWeight: 600 }}>{params.value}</Typography>,
    },
    { field: 'roll_number', headerName: 'Roll Number', width: 140 },
    { field: 'section_id', headerName: 'Section', width: 140 },
    { field: 'year', headerName: 'Year', width: 80, type: 'number' },
    {
      field: 'status', headerName: 'Status', width: 100,
      renderCell: (params) => (
        <Chip label={params.value || 'active'} size="small" variant="outlined"
          color={params.value === 'active' ? 'success' : 'default'} />
      ),
    },
    {
      field: 'attendance_pct', headerName: 'Attendance', width: 110, type: 'number',
      renderCell: (params) => {
        const pct = params.value
        if (pct == null) return '-'
        return <Chip label={`${Math.round(pct)}%`} size="small"
          color={pct >= 75 ? 'success' : pct >= 50 ? 'warning' : 'error'} variant="outlined" />
      },
    },
  ]

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, minHeight: '100%' }}>
      <Reveal as="div" delay={0.05} y={9}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} gap={2}>
        <Box>
          <Typography variant="h4" fontWeight="800" sx={{ letterSpacing: '-0.025em' }}>Department Students</Typography>
          <Typography variant="body2" color="text.secondary">All students enrolled in your department.</Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" startIcon={<RefreshCw size={16} />} onClick={() => refetch()} sx={{ borderRadius: 3 }}>Refresh</Button>
          <Button variant="outlined" startIcon={<Download size={16} />} onClick={handleExport} sx={{ borderRadius: 3 }}>Export</Button>
        </Stack>
      </Stack>
      </Reveal>

      {error && (
        <Reveal as="div" delay={0.12} y={9}>
        <Alert severity="error">Failed to load students.</Alert>
        </Reveal>
      )}

      <Reveal as="div" delay={0.19} y={9}>
      <Card sx={{ p: 2, borderRadius: 3 }}>
        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap alignItems="center">
          <TextField size="small" placeholder="Search by name, roll, or email..." value={search} onChange={(e) => setSearch(e.target.value)} sx={{ minWidth: 280 }}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search size={16} /></InputAdornment> } }} />
          <Select size="small" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} displayEmpty
            sx={{ minWidth: 130, height: 36, borderRadius: 2, fontSize: '0.8rem', '& .MuiSelect-select': { py: 0.8, px: 1.5, display: 'flex', alignItems: 'center' } }}>
            <MenuItem value="All">All Status</MenuItem>
            <MenuItem value="active">Active</MenuItem>
            <MenuItem value="inactive">Inactive</MenuItem>
            <MenuItem value="graduated">Graduated</MenuItem>
          </Select>
          <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.8rem' }}>{filtered.length} students</Typography>
        </Stack>
      </Card>
      </Reveal>

      <Reveal as="div" delay={0.26} y={9}>
      <Card sx={{ height: 650, position: 'relative', borderRadius: 3 }}>
        {isLoading && (
          <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: alpha(isDark ? '#121212' : '#ffffff', 0.7), zIndex: 10 }}><CircularProgress /></Box>
        )}
        <DataGrid rows={filtered} columns={columns} getRowId={(row) => row.id || row.student_id}
          initialState={{ pagination: { paginationModel: { page: 0, pageSize: 20 } } }}
          pageSizeOptions={[10, 20, 50, 100]} disableRowSelectionOnClick
          onRowClick={(params) => navigate(`/dashboard/hod/students/${params.row.id || params.row.student_id}`)}
          sx={{ border: 0, cursor: 'pointer' }} />
      </Card>
      </Reveal>

      <Snackbar open={snackbar.open} autoHideDuration={3000} onClose={() => setSnackbar((s) => ({ ...s, open: false }))}>
        <Alert severity={snackbar.severity} variant="filled">{snackbar.message}</Alert>
      </Snackbar>
    </Box>
  )
}

export default DepartmentStudents
