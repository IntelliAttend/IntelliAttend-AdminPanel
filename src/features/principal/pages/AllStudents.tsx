import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, Stack, Button,
  TextField, InputAdornment, Snackbar, Select, MenuItem, alpha, useTheme
} from '@mui/material'
import { DataGrid, type GridColDef } from '@mui/x-data-grid'
import { Search, RefreshCw, Download } from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import { usePrincipalStudents } from '../hooks/usePrincipal'
import { downloadCsvReport } from '@shared/utils/csv'

const AllStudents = () => {
  const navigate = useNavigate()
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [deptFilter, setDeptFilter] = useState('All')
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' as 'success' | 'error' })

  const { data: students, isLoading, error, refetch } = usePrincipalStudents(500, 0)

  const deptOptions = useMemo(() => {
    if (!students) return ['All']
    const depts = new Set(students.map((s) => s.department || s.department_id).filter(Boolean))
    return ['All', ...Array.from(depts)]
  }, [students])

  const filtered = useMemo(() => {
    if (!students) return []
    return students.filter((s) => {
      if (statusFilter !== 'All' && s.status !== statusFilter) return false
      if (deptFilter !== 'All' && (s.department || s.department_id) !== deptFilter) return false
      if (search) {
        const q = search.toLowerCase()
        return (s.name?.toLowerCase().includes(q) || s.roll_number?.toLowerCase().includes(q) || s.department?.toLowerCase().includes(q))
      }
      return true
    })
  }, [students, search, statusFilter, deptFilter])

  const handleExport = () => {
    downloadCsvReport({
      filename: `all-students-${new Date().toISOString().split('T')[0]}.csv`,
      title: 'All Students',
      generatedAt: new Date().toLocaleString(),
      filters: [
        ['Status', statusFilter],
        ['Department', deptFilter],
        ...(search ? [['Search', search]] as Array<[string, string]> : []),
      ],
      summary: [['Records', filtered.length]],
      columns: ['Name', 'Roll Number', 'Email', 'Department', 'Section', 'Year', 'Status'],
      rows: filtered.map((s) => [s.name, s.roll_number || '', s.email || '', s.department || '', s.section_id || '', String(s.year ?? ''), s.status || 'active']),
    })
    setSnackbar({ open: true, message: 'Students exported.', severity: 'success' })
  }

  const columns: GridColDef[] = [
    { field: 'name', headerName: 'Name', flex: 1.5, minWidth: 180, renderCell: (p) => <Typography variant="body2" sx={{ fontWeight: 600 }}>{p.value}</Typography> },
    { field: 'roll_number', headerName: 'Roll Number', width: 140 },
    { field: 'department', headerName: 'Department', flex: 1, minWidth: 120 },
    { field: 'section_id', headerName: 'Section', width: 140 },
    { field: 'year', headerName: 'Year', width: 80, type: 'number' },
    { field: 'status', headerName: 'Status', width: 100, renderCell: (p) => <Chip label={p.value || 'active'} size="small" variant="outlined" color={p.value === 'active' ? 'success' : 'default'} /> },
  ]

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, minHeight: '100%' }}>
      <Reveal as="div" delay={0.05} y={9}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} gap={2}>
        <Box>
          <Typography variant="h4" fontWeight="800" sx={{ letterSpacing: '-0.025em' }}>All Students</Typography>
          <Typography variant="body2" color="text.secondary">College-wide student roster across all departments.</Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" startIcon={<RefreshCw size={16} />} onClick={() => refetch()} sx={{ borderRadius: 3 }}>Refresh</Button>
          <Button variant="outlined" startIcon={<Download size={16} />} onClick={handleExport} sx={{ borderRadius: 3 }}>Export</Button>
        </Stack>
      </Stack>
      </Reveal>

      {error && <Alert severity="error">Failed to load students.</Alert>}

      <Reveal as="div" delay={0.19} y={9}>
      <Card sx={{ p: 2, borderRadius: 3 }}>
        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap alignItems="center">
          <TextField size="small" placeholder="Search by name, roll, or dept..." value={search} onChange={(e) => setSearch(e.target.value)} sx={{ minWidth: 260 }}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search size={16} /></InputAdornment> } }} />
          <Select size="small" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} displayEmpty
            sx={{ minWidth: 130, height: 36, borderRadius: 2, fontSize: '0.8rem', '& .MuiSelect-select': { py: 0.8, px: 1.5, display: 'flex', alignItems: 'center' } }}>
            <MenuItem value="All">All Status</MenuItem>
            <MenuItem value="active">Active</MenuItem>
            <MenuItem value="inactive">Inactive</MenuItem>
            <MenuItem value="graduated">Graduated</MenuItem>
          </Select>
          <Select size="small" value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} displayEmpty
            sx={{ minWidth: 150, height: 36, borderRadius: 2, fontSize: '0.8rem', '& .MuiSelect-select': { py: 0.8, px: 1.5, display: 'flex', alignItems: 'center' } }}>
            {deptOptions.map((d) => <MenuItem key={d} value={d}>{d === 'All' ? 'All Departments' : d}</MenuItem>)}
          </Select>
          <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.8rem' }}>{filtered.length} students</Typography>
        </Stack>
      </Card>
      </Reveal>

      <Reveal as="div" delay={0.26} y={9}>
      <Card sx={{ height: 650, position: 'relative', borderRadius: 3 }}>
        {isLoading && <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: alpha(isDark ? '#121212' : '#ffffff', 0.7), zIndex: 10 }}><CircularProgress /></Box>}
        <DataGrid rows={filtered} columns={columns}
          getRowId={(r) => r.id || r.student_id || ''}
          initialState={{ pagination: { paginationModel: { page: 0, pageSize: 20 } } }}
          pageSizeOptions={[10, 20, 50, 100]} disableRowSelectionOnClick
          onRowClick={(params) => navigate(`/dashboard/oversight/students/${params.row.id || params.row.student_id}`)}
          sx={{ border: 0, cursor: 'pointer' }} />
      </Card>
      </Reveal>

      <Snackbar open={snackbar.open} autoHideDuration={3000} onClose={() => setSnackbar((s) => ({ ...s, open: false }))}>
        <Alert severity={snackbar.severity} variant="filled">{snackbar.message}</Alert>
      </Snackbar>
    </Box>
  )
}

export default AllStudents
