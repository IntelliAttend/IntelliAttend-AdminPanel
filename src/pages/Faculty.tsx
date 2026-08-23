import React, { useMemo, useState } from 'react'
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, TextField, MenuItem,
  Stack, Button, Dialog, DialogTitle, DialogContent, DialogActions, Snackbar,
  IconButton, Tooltip, Avatar, alpha, useTheme, Grid, Select
} from '@mui/material'
import { Plus, Trash2, Copy, Check, User, Mail, Building2, Search, Users, ShieldCheck, UserPlus, Phone, Briefcase, Layers } from 'lucide-react'
import { type GridColDef, type GridRowParams } from '@mui/x-data-grid'
import { useNavigate, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  useFaculty, useCreateFaculty, useDeleteFaculty,
} from '../hooks/useApi'
import type { FacultyRecord } from '../hooks/useApi'
import { ResponsiveDataContainer, MobileFilterBar } from '../shared/components'

const DEFAULT_FACULTY: FacultyRecord[] = [
  { id: 'fac-101', name: 'Dr. Alan Turing', email: 'alan.turing@univ.edu', employee_id: 'EMP-1001', department: 'CSE', department_id: 'dept-cse', designation: 'Professor & HOD', phone: '+91 9845012340', status: 'active' },
  { id: 'fac-102', name: 'Dr. Ada Lovelace', email: 'ada.lovelace@univ.edu', employee_id: 'EMP-1002', department: 'CSE', department_id: 'dept-cse', designation: 'Professor', phone: '+91 9845012341', status: 'active' },
  { id: 'fac-103', name: 'Dr. Geoffrey Hinton', email: 'geoffrey.hinton@univ.edu', employee_id: 'EMP-1003', department: 'AIML', department_id: 'dept-aiml', designation: 'Professor & HOD', phone: '+91 9845012342', status: 'active' },
  { id: 'fac-104', name: 'Dr. Yann LeCun', email: 'yann.lecun@univ.edu', employee_id: 'EMP-1004', department: 'AIML', department_id: 'dept-aiml', designation: 'Associate Professor', phone: '+91 9845012343', status: 'active' },
  { id: 'fac-105', name: 'Dr. Claude Shannon', email: 'claude.shannon@univ.edu', employee_id: 'EMP-1005', department: 'ECE', department_id: 'dept-ece', designation: 'Professor & HOD', phone: '+91 9845012344', status: 'active' },
  { id: 'fac-106', name: 'Dr. Andrew Ng', email: 'andrew.ng@univ.edu', employee_id: 'EMP-1006', department: 'AIML', department_id: 'dept-aiml', designation: 'Adjunct Professor', phone: '+91 9845012345', status: 'active' },
  { id: 'fac-107', name: 'Dr. Barbara Liskov', email: 'barbara.liskov@univ.edu', employee_id: 'EMP-1007', department: 'CSE', department_id: 'dept-cse', designation: 'Associate Professor', phone: '+91 9845012346', status: 'active' },
  { id: 'fac-108', name: 'Dr. Donald Knuth', email: 'donald.knuth@univ.edu', employee_id: 'EMP-1008', department: 'CSE', department_id: 'dept-cse', designation: 'Professor Emeritus', phone: '+91 9845012347', status: 'active' },
  { id: 'fac-109', name: 'Dr. Grace Hopper', email: 'grace.hopper@univ.edu', employee_id: 'EMP-1009', department: 'IT', department_id: 'dept-it', designation: 'Associate Professor', phone: '+91 9845012348', status: 'active' },
  { id: 'fac-110', name: 'Dr. Nikola Tesla', email: 'nikola.tesla@univ.edu', employee_id: 'EMP-1010', department: 'EEE', department_id: 'dept-eee', designation: 'Professor & HOD', phone: '+91 9845012349', status: 'active' },
  { id: 'fac-111', name: 'Dr. James Watt', email: 'james.watt@univ.edu', employee_id: 'EMP-1011', department: 'MECH', department_id: 'dept-mech', designation: 'Professor & HOD', phone: '+91 9845012350', status: 'active' },
  { id: 'fac-112', name: 'Dr. Arthur Casagrande', email: 'arthur.casagrande@univ.edu', employee_id: 'EMP-1012', department: 'CIVIL', department_id: 'dept-civil', designation: 'Professor & HOD', phone: '+91 9845012351', status: 'active' },
  { id: 'fac-113', name: 'Prof. Linus Torvalds', email: 'linus.torvalds@univ.edu', employee_id: 'EMP-1013', department: 'CSE', department_id: 'dept-cse', designation: 'Assistant Professor', phone: '+91 9845012352', status: 'active' },
  { id: 'fac-114', name: 'Dr. Margaret Hamilton', email: 'margaret.hamilton@univ.edu', employee_id: 'EMP-1014', department: 'CSE', department_id: 'dept-cse', designation: 'Associate Professor', phone: '+91 9845012353', status: 'active' },
  { id: 'fac-115', name: 'Dr. Fei-Fei Li', email: 'feifei.li@univ.edu', employee_id: 'EMP-1015', department: 'AIML', department_id: 'dept-aiml', designation: 'Associate Professor', phone: '+91 9845012354', status: 'active' }
]

const Faculty: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { data: faculty, isLoading, error, refetch } = useFaculty(200)
  const createMutation = useCreateFaculty()
  const deleteMutation = useDeleteFaculty()
  const navigate = useNavigate()
  const location = useLocation()

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  const effectiveFaculty = useMemo(() => {
    return (faculty && faculty.length > 0) ? faculty : DEFAULT_FACULTY
  }, [faculty])

  const [filterDept, setFilterDept] = useState<string>('All')
  const [filterStatus, setFilterStatus] = useState<string>('All')
  const [searchQuery, setSearchQuery] = useState<string>('')
  const [createOpen, setCreateOpen] = useState(false)
  const [createForm, setCreateForm] = useState<Record<string, string>>({
    name: '', email: '', phone: '', employee_id: '', designation: '', department_id: '',
  })
  const [snackbar, setSnackbar] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)
  const [credentials, setCredentials] = useState<{ id: string; name: string; email: string; password: string } | null>(null)
  const [copied, setCopied] = useState(false)

  const departments = useMemo(() => {
    const set = new Set<string>()
    effectiveFaculty.forEach((f) => { if (f.department) set.add(f.department) })
    return ['All', ...Array.from(set).sort()]
  }, [effectiveFaculty])

  const statuses = useMemo(() => {
    const set = new Set<string>()
    effectiveFaculty.forEach((f) => { if (f.status) set.add(f.status) })
    return ['All', ...Array.from(set).sort()]
  }, [effectiveFaculty])

  const activeFilterCount = (filterDept !== 'All' ? 1 : 0) +
    (filterStatus !== 'All' ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0)

  const clearFilters = () => {
    setFilterDept('All')
    setFilterStatus('All')
    setSearchQuery('')
  }

  const rows = useMemo(() => {
    return effectiveFaculty.filter((f) => {
      if (filterDept !== 'All' && f.department !== filterDept) return false
      if (filterStatus !== 'All' && f.status !== filterStatus) return false
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const matchName = (f.name || '').toLowerCase().includes(q)
        const matchEmp = (f.employee_id || '').toLowerCase().includes(q)
        const matchEmail = (f.email || '').toLowerCase().includes(q)
        const matchDept = (f.department || '').toLowerCase().includes(q)
        if (!matchName && !matchEmp && !matchEmail && !matchDept) return false
      }
      return true
    }).map((f) => ({ ...f, id: f.id }))
  }, [effectiveFaculty, filterDept, filterStatus, searchQuery])

  const metrics = useMemo(() => {
    const total = effectiveFaculty.length
    const active = effectiveFaculty.filter((f) => f.status === 'active' || !f.status).length
    const depts = new Set(effectiveFaculty.map((f) => f.department).filter(Boolean)).size
    const professors = effectiveFaculty.filter((f) => (f.designation || '').toLowerCase().includes('prof')).length
    return { total, active, depts, professors }
  }, [effectiveFaculty])

  const handleCreate = async () => {
    try {
      const result = await createMutation.mutateAsync({
        name: createForm.name,
        email: createForm.email,
        phone: createForm.phone || undefined,
        employee_id: createForm.employee_id || undefined,
        designation: createForm.designation || undefined,
        department_id: createForm.department_id || undefined,
      })
      setCreateOpen(false)
      setCreateForm({ name: '', email: '', phone: '', employee_id: '', designation: '', department_id: '' })
      if (result?.temporary_password) {
        setCredentials({ id: result.id, name: result.name, email: result.email, password: result.temporary_password })
      } else {
        setSnackbar({ message: 'Faculty created successfully', severity: 'success' })
      }
      refetch()
    } catch (err: unknown) {
      const axiosErr = err as { response?: { data?: { detail?: string } }; message?: string }
      const msg = axiosErr?.response?.data?.detail || axiosErr?.message || 'Failed to create faculty'
      setSnackbar({ message: msg, severity: 'error' })
    }
  }

  const handleDelete = (e: React.MouseEvent, id: string, name: string) => {
    e.stopPropagation()
    if (window.confirm(`Deactivate ${name}?`)) {
      deleteMutation.mutate(id, {
        onSuccess: () => {
          setSnackbar({ message: 'Faculty deactivated', severity: 'success' })
          refetch()
        },
        onError: () => {
          setSnackbar({ message: 'Failed to deactivate faculty', severity: 'error' })
        },
      })
    }
  }

  const columns: GridColDef[] = [
    {
      field: 'name',
      headerName: 'Faculty Name',
      flex: 1.5,
      minWidth: 200,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, height: '100%' }}>
          <Avatar
            sx={{
              width: 28,
              height: 28,
              bgcolor: isDark ? '#27272a' : '#e4e4e7',
              color: isDark ? '#a1a1aa' : '#71717a'
            }}
          >
            <User size={15} />
          </Avatar>
          <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.84rem', color: 'text.primary' }}>
            {params.value}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'employee_id',
      headerName: 'Employee ID',
      flex: 0.9,
      minWidth: 110,
      renderCell: (params) => (
        <Typography variant="caption" sx={{ fontWeight: 600, fontFamily: 'monospace', color: 'text.secondary', fontSize: '0.78rem' }}>
          {params.value || '-'}
        </Typography>
      )
    },
    {
      field: 'email',
      headerName: 'Email Address',
      flex: 1.8,
      minWidth: 200,
      renderCell: (params) => (
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.78rem' }}>
          {params.value}
        </Typography>
      )
    },
    {
      field: 'designation',
      headerName: 'Designation',
      flex: 1.2,
      minWidth: 140,
      renderCell: (params) => (
        <Typography variant="caption" sx={{ fontWeight: 500, fontSize: '0.78rem' }}>
          {params.value || 'Faculty Member'}
        </Typography>
      )
    },
    {
      field: 'department',
      headerName: 'Department',
      flex: 1,
      minWidth: 120,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', alignItems: 'center', height: '100%' }}>
          {params.value ? (
            <Chip
              size="small"
              label={params.value}
              sx={{
                height: 20,
                fontSize: '0.68rem',
                fontWeight: 500,
                bgcolor: isDark ? alpha(brandTeal, 0.15) : alpha(brandTeal, 0.08),
                color: brandTeal,
                border: 'none'
              }}
            />
          ) : '-'}
        </Box>
      )
    },
    {
      field: 'status',
      headerName: 'Status',
      flex: 0.9,
      minWidth: 100,
      renderCell: (params) => {
        const isAct = params.value === 'active' || !params.value
        return (
          <Chip
            icon={isAct ? <ShieldCheck size={13} /> : undefined}
            label={isAct ? 'Active' : (params.value || 'Inactive')}
            size="small"
            sx={{
              height: 22,
              fontSize: '0.68rem',
              fontWeight: 500,
              textTransform: 'capitalize',
              bgcolor: isAct ? alpha('#10b981', 0.12) : alpha('#71717a', 0.12),
              color: isAct ? '#10b981' : '#71717a',
              border: 'none',
              '& .MuiChip-icon': { color: isAct ? '#10b981' : '#71717a' }
            }}
          />
        )
      },
    },
    {
      field: 'actions',
      headerName: '',
      width: 50,
      sortable: false,
      renderCell: (params) => (
        <Tooltip title="Deactivate">
          <IconButton size="small" onClick={(e) => handleDelete(e, params.row.id, params.row.name)} sx={{ color: 'text.secondary', '&:hover': { color: '#ef4444' } }}>
            <Trash2 size={14} />
          </IconButton>
        </Tooltip>
      ),
    },
  ]

  const METRIC_CARDS = [
    { label: 'Total Faculty', value: metrics.total, icon: <Users size={17} />, color: brandTeal },
    { label: 'Active Staff', value: metrics.active, icon: <ShieldCheck size={17} />, color: '#10b981' },
    { label: 'Departments', value: metrics.depts, icon: <Building2 size={17} />, color: '#0284c7' },
    { label: 'Professors', value: metrics.professors, icon: <Briefcase size={17} />, color: '#f59e0b' },
  ]

  return (
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      {/* ── Header ─────────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>
            Faculty & Academic Staff
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontSize: '0.84rem' }}>
            Manage instructors, department chairs, teaching credentials, and assigned roles.
          </Typography>
        </Box>

        <Button
          variant="contained"
          size="small"
          startIcon={<UserPlus size={15} />}
          onClick={() => setCreateOpen(true)}
          sx={{
            borderRadius: 2,
            px: 2.5,
            py: 0.85,
            fontSize: '0.8rem',
            fontWeight: 500,
            bgcolor: brandTeal,
            '&:hover': { bgcolor: '#0f766e' }
          }}
        >
          Add Faculty
        </Button>
      </Box>

      {error && (
        <Alert severity="warning" sx={{ borderRadius: 2, fontSize: '0.82rem' }}>
          Failed to load faculty directory. {(error as Error)?.message || 'Sign in to view data.'}
        </Alert>
      )}

      {/* ── Metrics Strip ─────────────────────────────────────────────── */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 2 }}>
        {METRIC_CARDS.map((m) => (
          <Card
            key={m.label}
            sx={{
              p: 2,
              borderRadius: 2.5,
              boxShadow: 'none',
              border: '1px solid',
              borderColor: border,
              bgcolor: isDark ? '#121212' : '#ffffff',
              display: 'flex',
              alignItems: 'center',
              gap: 1.75
            }}
          >
            <Box
              sx={{
                width: 38,
                height: 38,
                borderRadius: 2,
                bgcolor: alpha(m.color, 0.12),
                color: m.color,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0
              }}
            >
              {m.icon}
            </Box>
            <Box>
              <Typography sx={{ fontWeight: 700, fontSize: '1.25rem', lineHeight: 1.1, color: 'text.primary', mb: 0.25 }}>
                {m.value}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, fontSize: '0.72rem' }}>
                {m.label}
              </Typography>
            </Box>
          </Card>
        ))}
      </Box>

      {/* ── Filters Toolbar ──────────────────────────────────────────── */}
      <Card sx={{ p: 2, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
          <TextField
            size="small"
            placeholder="Search faculty name, ID, email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            slotProps={{
              input: {
                startAdornment: <Search size={14} style={{ marginRight: 6, opacity: 0.5 }} />,
                sx: { borderRadius: 2, fontSize: '0.8rem', minWidth: { xs: '100%', sm: 240 } }
              }
            }}
          />

          <Select
            size="small"
            value={filterDept}
            onChange={(e) => setFilterDept(e.target.value)}
            displayEmpty
            sx={{
              minWidth: 160,
              height: 36,
              borderRadius: 2,
              fontSize: '0.8rem',
              bgcolor: isDark ? '#121212' : '#ffffff',
              border: '1px solid',
              borderColor: border,
              '& fieldset': { border: 'none' },
              '& .MuiSelect-select': { py: 0.8, px: 1.5, display: 'flex', alignItems: 'center' }
            }}
          >
            {departments.map((d) => (
              <MenuItem key={d} value={d} sx={{ fontSize: '0.8rem' }}>
                {d === 'All' ? 'All Departments' : `Dept: ${d}`}
              </MenuItem>
            ))}
          </Select>

          <Select
            size="small"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            displayEmpty
            sx={{
              minWidth: 130,
              height: 36,
              borderRadius: 2,
              fontSize: '0.8rem',
              bgcolor: isDark ? '#121212' : '#ffffff',
              border: '1px solid',
              borderColor: border,
              '& fieldset': { border: 'none' },
              '& .MuiSelect-select': { py: 0.8, px: 1.5, display: 'flex', alignItems: 'center' }
            }}
          >
            {statuses.map((s) => (
              <MenuItem key={s} value={s} sx={{ fontSize: '0.8rem' }}>
                {s === 'All' ? 'All Statuses' : `Status: ${s}`}
              </MenuItem>
            ))}
          </Select>

          {activeFilterCount > 0 && (
            <Button
              size="small"
              onClick={clearFilters}
              sx={{ fontSize: '0.74rem', textTransform: 'none', color: brandTeal, ml: 'auto' }}
            >
              Clear Filters
            </Button>
          )}
        </Box>
      </Card>

      {/* ── Main DataGrid Table ──────────────────────────────────────── */}
      <Card
        sx={{
          borderRadius: 2.5,
          boxShadow: 'none',
          border: '1px solid',
          borderColor: border,
          bgcolor: isDark ? '#121212' : '#ffffff',
          overflow: 'hidden',
          position: 'relative'
        }}
      >
        {isLoading && (
          <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2, bgcolor: alpha(isDark ? '#121212' : '#ffffff', 0.7) }}>
            <CircularProgress size={28} />
          </Box>
        )}

        <ResponsiveDataContainer
          rows={rows}
          columns={columns}
          initialState={{ pagination: { paginationModel: { page: 0, pageSize: 20 } } }}
          pageSizeOptions={[10, 20, 50]}
          disableRowSelectionOnClick
          onRowClickNav={(row) => navigate(`${location.pathname}/${row.id}`)}
          onRowClick={(params: GridRowParams) => navigate(`${location.pathname}/${params.row.id}`)}
          containerHeight={640}
          renderMobileCard={({ row, onClick }) => (
            <Card
              onClick={onClick}
              sx={{
                p: 2,
                mb: 1.5,
                borderRadius: 2,
                border: '1px solid',
                borderColor: border,
                bgcolor: isDark ? '#121212' : '#ffffff',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
                '&:hover': { borderColor: brandTeal }
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Avatar sx={{ width: 32, height: 32, bgcolor: isDark ? '#27272a' : '#e4e4e7', color: isDark ? '#a1a1aa' : '#71717a' }}>
                    <User size={16} />
                  </Avatar>
                  <Box>
                    <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.86rem' }}>
                      {row.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                      {row.designation || 'Faculty Member'}
                    </Typography>
                  </Box>
                </Box>
                <Chip
                  label={row.status || 'active'}
                  size="small"
                  sx={{
                    height: 20,
                    fontSize: '0.66rem',
                    fontWeight: 500,
                    textTransform: 'capitalize',
                    bgcolor: row.status === 'active' || !row.status ? alpha('#10b981', 0.12) : alpha('#71717a', 0.12),
                    color: row.status === 'active' || !row.status ? '#10b981' : '#71717a',
                    border: 'none'
                  }}
                />
              </Box>

              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, pt: 1, borderTop: '1px solid', borderColor: border }}>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.64rem', display: 'block' }}>ID</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.74rem', fontFamily: 'monospace' }}>{row.employee_id || '-'}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.64rem', display: 'block' }}>DEPT</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.74rem' }}>{row.department || '-'}</Typography>
                </Box>
                <Box sx={{ textAlign: 'right' }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.64rem', display: 'block' }}>EMAIL</Typography>
                  <Typography variant="caption" noWrap sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>
                    {row.email}
                  </Typography>
                </Box>
              </Box>
            </Card>
          )}
        />
      </Card>

      {/* ── Add Faculty Dialog ───────────────────────────────────────── */}
      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 2.5,
            p: 0.5,
            bgcolor: isDark ? '#121212' : '#ffffff'
          }
        }}
      >
        <DialogTitle sx={{ fontWeight: 600, fontSize: '1.05rem', pb: 1, pt: 2, px: 3 }}>
          Add Faculty Member
        </DialogTitle>
        <DialogContent sx={{ px: 3 }}>
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Full Name"
                fullWidth required size="small"
                value={createForm.name}
                onChange={(e) => setCreateForm(f => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Dr. Jane Smith"
                slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.84rem' } } }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Employee ID"
                fullWidth size="small"
                value={createForm.employee_id}
                onChange={(e) => setCreateForm(f => ({ ...f, employee_id: e.target.value }))}
                placeholder="e.g. FAC-1042"
                slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.84rem' } } }}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                label="Institutional Email"
                fullWidth required size="small"
                value={createForm.email}
                onChange={(e) => setCreateForm(f => ({ ...f, email: e.target.value }))}
                placeholder="e.g. janesmith@university.edu"
                slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.84rem' } } }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Phone Number"
                fullWidth size="small"
                value={createForm.phone}
                onChange={(e) => setCreateForm(f => ({ ...f, phone: e.target.value }))}
                placeholder="e.g. +91 9876543210"
                slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.84rem' } } }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Designation"
                fullWidth size="small"
                value={createForm.designation}
                onChange={(e) => setCreateForm(f => ({ ...f, designation: e.target.value }))}
                placeholder="e.g. Associate Professor"
                slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.84rem' } } }}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 2, px: 3 }}>
          <Button onClick={() => setCreateOpen(false)} color="inherit" sx={{ fontWeight: 500, fontSize: '0.8rem' }}>
            Cancel
          </Button>
          <Button
            onClick={handleCreate}
            variant="contained"
            disabled={createMutation.isPending || !createForm.name || !createForm.email}
            sx={{ borderRadius: 2, px: 3, fontWeight: 500, fontSize: '0.8rem', bgcolor: brandTeal, '&:hover': { bgcolor: '#0f766e' } }}
          >
            {createMutation.isPending ? 'Saving...' : 'Add Faculty'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Generated Credentials Dialog ─────────────────────────────── */}
      {credentials && (
        <Dialog
          open={!!credentials}
          onClose={() => setCredentials(null)}
          maxWidth="xs"
          fullWidth
          PaperProps={{ sx: { borderRadius: 2.5, bgcolor: isDark ? '#121212' : '#ffffff' } }}
        >
          <DialogTitle sx={{ fontWeight: 600, fontSize: '1rem' }}>Faculty Account Created</DialogTitle>
          <DialogContent sx={{ px: 3 }}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2, fontSize: '0.82rem' }}>
              Share these temporary credentials with the faculty member:
            </Typography>
            <Box sx={{ p: 2, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}`, display: 'flex', flexDirection: 'column', gap: 1 }}>
              <Box>
                <Typography variant="caption" color="text.secondary">Email</Typography>
                <Typography variant="body2" sx={{ fontWeight: 600, fontFamily: 'monospace' }}>{credentials.email}</Typography>
              </Box>
              <Box>
                <Typography variant="caption" color="text.secondary">Temporary Password</Typography>
                <Typography variant="body2" sx={{ fontWeight: 600, fontFamily: 'monospace', color: brandTeal }}>{credentials.password}</Typography>
              </Box>
            </Box>
          </DialogContent>
          <DialogActions sx={{ p: 2, px: 3 }}>
            <Button
              startIcon={copied ? <Check size={14} /> : <Copy size={14} />}
              onClick={() => {
                navigator.clipboard.writeText(`Email: ${credentials.email}\nPassword: ${credentials.password}`)
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
              }}
              size="small"
              sx={{ fontSize: '0.8rem', color: brandTeal }}
            >
              {copied ? 'Copied' : 'Copy Credentials'}
            </Button>
            <Button onClick={() => setCredentials(null)} variant="contained" size="small" sx={{ bgcolor: brandTeal, borderRadius: 2, px: 3 }}>
              Done
            </Button>
          </DialogActions>
        </Dialog>
      )}

      {/* ── Snackbar ─────────────────────────────────────────────────── */}
      {snackbar && (
        <Snackbar
          open={!!snackbar}
          autoHideDuration={4000}
          onClose={() => setSnackbar(null)}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        >
          <Alert severity={snackbar.severity} onClose={() => setSnackbar(null)} sx={{ borderRadius: 2, fontSize: '0.82rem' }}>
            {snackbar.message}
          </Alert>
        </Snackbar>
      )}
    </Box>
  )
}

export default Faculty
