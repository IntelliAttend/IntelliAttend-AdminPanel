import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, Stack, Button,
  TextField, InputAdornment, Snackbar, Select, MenuItem, alpha, useTheme
} from '@mui/material'
import { DataGrid, type GridColDef } from '@mui/x-data-grid'
import { Search, RefreshCw, Download } from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import { usePrincipalFaculty } from '../hooks/usePrincipal'
import { downloadCsvReport } from '@shared/utils/csv'

const AllFaculty = () => {
  const navigate = useNavigate()
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'

  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All')
  const [deptFilter, setDeptFilter] = useState('All')
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' as 'success' | 'error' })

  const { data: faculty, isLoading, error, refetch } = usePrincipalFaculty(500, 0)

  const deptOptions = useMemo(() => {
    if (!faculty) return ['All']
    const depts = new Set(faculty.map((f) => f.department || f.department_id).filter(Boolean))
    return ['All', ...Array.from(depts)]
  }, [faculty])

  const filtered = useMemo(() => {
    if (!faculty) return []
    return faculty.filter((f) => {
      if (statusFilter !== 'All' && f.status !== statusFilter) return false
      if (deptFilter !== 'All' && (f.department || f.department_id) !== deptFilter) return false
      if (search) {
        const q = search.toLowerCase()
        return (f.name?.toLowerCase().includes(q) || f.email?.toLowerCase().includes(q) || f.department?.toLowerCase().includes(q))
      }
      return true
    })
  }, [faculty, search, statusFilter, deptFilter])

  const handleExport = () => {
    downloadCsvReport({
      filename: `all-faculty-${new Date().toISOString().split('T')[0]}.csv`,
      title: 'All Faculty',
      generatedAt: new Date().toLocaleString(),
      filters: [
        ['Status', statusFilter],
        ['Department', deptFilter],
        ...(search ? [['Search', search]] as Array<[string, string]> : []),
      ],
      summary: [['Records', filtered.length]],
      columns: ['Name', 'Email', 'Employee ID', 'Department', 'Designation', 'Status'],
      rows: filtered.map((f) => [f.name, f.email, f.employee_id || '', f.department || '', f.designation || '', f.status || 'active']),
    })
    setSnackbar({ open: true, message: 'Faculty exported.', severity: 'success' })
  }

  const columns: GridColDef[] = [
    { field: 'name', headerName: 'Name', flex: 1.5, minWidth: 180, renderCell: (p) => <Typography variant="body2" sx={{ fontWeight: 600 }}>{p.value}</Typography> },
    { field: 'email', headerName: 'Email', flex: 1, minWidth: 200 },
    { field: 'employee_id', headerName: 'Employee ID', width: 130 },
    { field: 'department', headerName: 'Department', flex: 1, minWidth: 120 },
    { field: 'designation', headerName: 'Designation', width: 140 },
    { field: 'status', headerName: 'Status', width: 100, renderCell: (p) => <Chip label={p.value || 'active'} size="small" variant="outlined" color={p.value === 'active' ? 'success' : 'default'} /> },
  ]

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, minHeight: '100%' }}>
      <Reveal as="div" delay={0.05} y={9}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} gap={2}>
        <Box>
          <Typography variant="h4" fontWeight="800" sx={{ letterSpacing: '-0.025em' }}>All Faculty</Typography>
          <Typography variant="body2" color="text.secondary">College-wide faculty roster across all departments.</Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" startIcon={<RefreshCw size={16} />} onClick={() => refetch()} sx={{ borderRadius: 3 }}>Refresh</Button>
          <Button variant="outlined" startIcon={<Download size={16} />} onClick={handleExport} sx={{ borderRadius: 3 }}>Export</Button>
        </Stack>
      </Stack>
      </Reveal>

      {error && <Alert severity="error">Failed to load faculty.</Alert>}

      <Reveal as="div" delay={0.19} y={9}>
      <Card sx={{ p: 2, borderRadius: 3 }}>
        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap alignItems="center">
          <TextField size="small" placeholder="Search by name, email, or dept..." value={search} onChange={(e) => setSearch(e.target.value)} sx={{ minWidth: 260 }}
            slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search size={16} /></InputAdornment> } }} />
          <Select size="small" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} displayEmpty
            sx={{ minWidth: 130, height: 36, borderRadius: 2, fontSize: '0.8rem', '& .MuiSelect-select': { py: 0.8, px: 1.5, display: 'flex', alignItems: 'center' } }}>
            <MenuItem value="All">All Status</MenuItem>
            <MenuItem value="active">Active</MenuItem>
            <MenuItem value="inactive">Inactive</MenuItem>
          </Select>
          <Select size="small" value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} displayEmpty
            sx={{ minWidth: 150, height: 36, borderRadius: 2, fontSize: '0.8rem', '& .MuiSelect-select': { py: 0.8, px: 1.5, display: 'flex', alignItems: 'center' } }}>
            {deptOptions.map((d) => <MenuItem key={d} value={d}>{d === 'All' ? 'All Departments' : d}</MenuItem>)}
          </Select>
          <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.8rem' }}>{filtered.length} faculty</Typography>
        </Stack>
      </Card>
      </Reveal>

      <Reveal as="div" delay={0.26} y={9}>
      <Card sx={{ height: 650, position: 'relative', borderRadius: 3 }}>
        {isLoading && <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: alpha(isDark ? '#121212' : '#ffffff', 0.7), zIndex: 10 }}><CircularProgress /></Box>}
        <DataGrid rows={filtered} columns={columns}
          getRowId={(r) => r.id || r.employee_id || ''}
          initialState={{ pagination: { paginationModel: { page: 0, pageSize: 20 } } }}
          pageSizeOptions={[10, 20, 50, 100]} disableRowSelectionOnClick
          onRowClick={(params) => navigate(`/dashboard/oversight/faculty/${params.row.id || params.row.employee_id}`)}
          sx={{ border: 0, cursor: 'pointer' }} />
      </Card>
      </Reveal>

      <Snackbar open={snackbar.open} autoHideDuration={3000} onClose={() => setSnackbar((s) => ({ ...s, open: false }))}>
        <Alert severity={snackbar.severity} variant="filled">{snackbar.message}</Alert>
      </Snackbar>
    </Box>
  )
}

export default AllFaculty
