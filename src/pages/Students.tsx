import React, { useMemo, useState } from 'react'
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, TextField, MenuItem, Button,
  Dialog, DialogTitle, DialogContent, DialogActions, Grid, useTheme, alpha,
  Select, Avatar, Tooltip
} from '@mui/material'
import { type GridColDef, type GridRowParams } from '@mui/x-data-grid'
import { UserPlus, Search, Users, ShieldCheck, GraduationCap, Layers } from 'lucide-react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Reveal } from '@shared/components/Reveal'
import { useStudents, useCreateStudent, useDepartments, useSections } from '../hooks/useApi'
import { usePrograms } from '../features/structure/api/useStructure'
import apiClient from '../config/apiClient'
import { uploadStudentPhoto } from '../features/id-cards/utils/photoUpload'
import { ResponsiveDataContainer } from '@shared/components'

const formatYear = (val: string | number | undefined | null) => {
  if (!val) return '-'
  const num = Number(val)
  if (isNaN(num)) return String(val)
  if (num === 1) return '1st Year'
  if (num === 2) return '2nd Year'
  if (num === 3) return '3rd Year'
  if (num >= 4) return `${num}th Year`
  return `${val} Year`
}

const getInitials = (name?: string): string => {
  if (!name) return 'ST'
  const letters = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0])
    .join('')
    .toUpperCase()
  return letters.slice(0, 2) || 'ST'
}

const Students: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { data: students, isLoading, error, refetch } = useStudents(2000)
  const { data: departmentsList } = useDepartments()
  const { data: sectionsList } = useSections()
  const { data: programsList } = usePrograms()
  const createStudent = useCreateStudent()

  const navigate = useNavigate()
  const location = useLocation()

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const brandTeal = '#0d9488'

  // Shared filter-select styling so the toolbar reads as one coherent control set.
  const selectSx = (minW: number) => ({
    minWidth: { xs: '100%', sm: minW },
    height: 36,
    borderRadius: 2,
    fontSize: '0.8rem',
    bgcolor: isDark ? '#121212' : '#ffffff',
    border: '1px solid',
    borderColor: border,
    '& fieldset': { border: 'none' },
    '& .MuiSelect-select': { py: 0.8, px: 1.5, display: 'flex', alignItems: 'center', gap: 0.75 },
    '&:hover': { borderColor: alpha(brandTeal, 0.45) },
    '&.Mui-focused': { borderColor: brandTeal },
  })

  const effectiveStudents = students || []

  const [filterDept, setFilterDept] = useState<string>('All')
  const [filterSection, setFilterSection] = useState<string>('All')
  const [filterYear, setFilterYear] = useState<string>('All')
  const [filterStatus, setFilterStatus] = useState<string>('All')
  const [searchQuery, setSearchQuery] = useState<string>('')

  // Dynamic Current Year Default
  const currentAcademicYear = new Date().getFullYear()

  // Add Student Form State
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [credentials, setCredentials] = useState<{
    id: string; name: string; email: string; password: string
  } | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    roll_number: '',
    name: '',
    email: '',
    department_id: '',
    section_id: '',
    year: 1,
    enrollment_year: currentAcademicYear,
    // Optional ID-card fields (flower_new_one theme).
    phone: '',
    father_name: '',
    village: '',
    category: '',
    photo_url: '',
  })
  const [photoUploading, setPhotoUploading] = useState(false)

  // UI-014: section choices cascade from the selected department.
  const formSections = useMemo(() => {
    const all = sectionsList || []
    const dept = formData.department_id
    if (!dept) return all
    const programIds = new Set(
      (programsList || []).filter((p) => p.department_id === dept).map((p) => p.id),
    )
    return all.filter((s) => !s.program_id || programIds.has(s.program_id))
  }, [sectionsList, programsList, formData.department_id])

  const departments = useMemo(() => {
    const list = departmentsList ? departmentsList.map(d => d.name) : effectiveStudents.map(s => s.department).filter(Boolean)
    return ['All', ...Array.from(new Set(list)).sort()]
  }, [departmentsList, effectiveStudents])

  const sections = useMemo(() => {
    const list = sectionsList ? sectionsList.map(s => s.name) : effectiveStudents.map(s => s.section).filter(Boolean)
    return ['All', ...Array.from(new Set(list)).sort()]
  }, [sectionsList, effectiveStudents])

  const years = useMemo(() => {
    const set = new Set<string>()
    effectiveStudents.forEach((s) => { if (s.year != null) set.add(String(s.year)) })
    return ['All', ...Array.from(set).sort()]
  }, [effectiveStudents])

  const statuses = useMemo(() => {
    const set = new Set<string>()
    effectiveStudents.forEach((s) => { if (s.status) set.add(s.status) })
    return ['All', ...Array.from(set).sort()]
  }, [effectiveStudents])

  const activeFilterCount = (filterDept !== 'All' ? 1 : 0) +
    (filterSection !== 'All' ? 1 : 0) +
    (filterYear !== 'All' ? 1 : 0) +
    (filterStatus !== 'All' ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0)

  const clearFilters = () => {
    setFilterDept('All')
    setFilterSection('All')
    setFilterYear('All')
    setFilterStatus('All')
    setSearchQuery('')
  }

  const rows = useMemo(() => {
    return effectiveStudents.filter((s) => {
      if (filterDept !== 'All' && s.department !== filterDept) return false
      if (filterSection !== 'All' && s.section !== filterSection) return false
      if (filterYear !== 'All' && String(s.year) !== filterYear) return false
      if (filterStatus !== 'All' && s.status !== filterStatus) return false
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const matchName = (s.name || '').toLowerCase().includes(q)
        const matchRoll = (s.roll_number || '').toLowerCase().includes(q)
        const matchEmail = (s.email || '').toLowerCase().includes(q)
        if (!matchName && !matchRoll && !matchEmail) return false
      }
      return true
    }).map((s) => ({ ...s, id: s.roll_number || s.id }))
  }, [effectiveStudents, filterDept, filterSection, filterYear, filterStatus, searchQuery])

  const metrics = useMemo(() => {
    const total = effectiveStudents.length
    const active = effectiveStudents.filter((s) => s.status === 'active').length
    const pending = effectiveStudents.filter((s) => s.status === 'pending' || !s.status).length
    const depts = new Set(effectiveStudents.map((s) => s.department).filter(Boolean)).size
    return { total, active, pending, depts }
  }, [effectiveStudents])

  const handleAddStudent = async () => {
    if (!formData.roll_number || !formData.name || !formData.email) {
      setFormError('Please fill in all required fields.')
      return
    }
    try {
      setFormError(null)
      const result: any = await createStudent.mutateAsync({
        roll_number: formData.roll_number.trim(),
        name: formData.name.trim(),
        email: formData.email.trim(),
        department_id: formData.department_id || undefined,
        section_id: formData.section_id || undefined,
        year: formData.year,
        enrollment_year: formData.enrollment_year,
        phone: formData.phone.trim() || undefined,
        father_name: formData.father_name.trim() || undefined,
        village: formData.village.trim() || undefined,
        category: formData.category.trim() || undefined,
        photo_url: formData.photo_url || undefined,
      })
      const created = result?.student ?? result
      if (created?.temporary_password) {
        setCredentials({
          id: created.id, name: created.name,
          email: created.email, password: created.temporary_password,
        })
      }
      setAddDialogOpen(false)
      setFormData({
        roll_number: '',
        name: '',
        email: '',
        department_id: '',
        section_id: '',
        year: 1,
        enrollment_year: currentAcademicYear,
        phone: '',
        father_name: '',
        village: '',
        category: '',
        photo_url: '',
      })
      refetch()
    } catch (err: any) {
      setFormError(err?.response?.data?.detail || 'Failed to add student. Roll number or email might already be taken.')
    }
  }

  const handlePhotoSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setPhotoUploading(true)
    setFormError(null)
    try {
      const url = await uploadStudentPhoto(file, apiClient)
      setFormData((f) => ({ ...f, photo_url: url }))
    } catch (err: any) {
      setFormError(err?.message || err?.response?.data?.detail || 'Photo upload failed.')
    } finally {
      setPhotoUploading(false)
    }
  }

  const columns: GridColDef[] = [
    {
      field: 'roll_number',
      headerName: 'Roll Number',
      flex: 1.1,
      minWidth: 140,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, height: '100%' }}>
          <Avatar
            sx={{
              width: 30,
              height: 30,
              fontSize: '0.72rem',
              fontWeight: 700,
              bgcolor: isDark ? '#27272a' : '#e8f0ef',
              color: isDark ? '#a1a1aa' : brandTeal
            }}
          >
            {getInitials((params.row.name as string) ?? '')}
          </Avatar>
          <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.8rem', fontFamily: 'monospace' }}>
            {params.value || '-'}
          </Typography>
        </Box>
      ),
    },
    {
      field: 'name',
      headerName: 'Full Name',
      flex: 1.5,
      minWidth: 180,
      renderCell: (params) => (
        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.83rem', color: 'text.primary' }}>
          {params.value}
        </Typography>
      )
    },
    {
      field: 'email',
      headerName: 'Institutional Email',
      flex: 1.8,
      minWidth: 200,
      renderCell: (params) => (
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.78rem' }}>
          {params.value || '-'}
        </Typography>
      )
    },
    {
      field: 'department',
      headerName: 'Department',
      flex: 1,
      minWidth: 110,
      renderCell: (params) => (
        <Typography variant="caption" sx={{ fontWeight: 500, fontSize: '0.78rem' }}>
          {params.value || '-'}
        </Typography>
      )
    },
    {
      field: 'section',
      headerName: 'Section',
      flex: 0.8,
      minWidth: 90,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', alignItems: 'center', height: '100%' }}>
          {params.value ? (
            <Chip
              size="small"
              label={`Sec ${params.value}`}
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
      field: 'year',
      headerName: 'Year',
      flex: 0.7,
      minWidth: 80,
      renderCell: (params) => (
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.76rem', fontWeight: 500 }}>
          {formatYear(params.value)}
        </Typography>
      )
    },
    {
      field: 'status',
      headerName: 'Status',
      flex: 0.9,
      minWidth: 110,
      renderCell: (params) => {
        const isAct = params.value === 'active'
        return (
          <Chip
            icon={isAct ? <ShieldCheck size={13} /> : undefined}
            label={params.value || 'pending'}
            size="small"
            sx={{
              height: 22,
              fontSize: '0.68rem',
              fontWeight: 500,
              textTransform: 'capitalize',
              bgcolor: isAct ? alpha('#10b981', 0.12) : alpha('#f59e0b', 0.12),
              color: isAct ? '#10b981' : '#f59e0b',
              border: 'none',
              '& .MuiChip-icon': { color: isAct ? '#10b981' : '#f59e0b' }
            }}
          />
        )
      },
    },
  ]

  const METRICS_CARDS = [
    { label: 'Total Enrolled', value: metrics.total, icon: <Users size={17} />, color: brandTeal },
    { label: 'Active Students', value: metrics.active, icon: <ShieldCheck size={17} />, color: '#10b981' },
    { label: 'Pending Verification', value: metrics.pending, icon: <GraduationCap size={17} />, color: '#f59e0b' },
    { label: 'Departments', value: metrics.depts, icon: <Layers size={17} />, color: '#0284c7' },
  ]

  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* ── Page Header ──────────────────────────────────────────────── */}
      <Reveal as="div" delay={0.05} y={9}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>
            Student Registry & Cohorts
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontSize: '0.84rem' }}>
            Manage institutional roster, academic departments, section enrollments, and RFID credentials.
          </Typography>
        </Box>

        <Button
          variant="contained"
          size="small"
          startIcon={<UserPlus size={15} />}
          onClick={() => setAddDialogOpen(true)}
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
          Add Student
        </Button>
      </Box>
      </Reveal>

      {error && (
        <Reveal as="div" delay={0.12} y={9}>
        <Alert severity="warning" sx={{ borderRadius: 2, fontSize: '0.82rem' }}>
          Failed to load student registry. {(error as Error)?.message || 'Sign in to view data.'}
        </Alert>
        </Reveal>
      )}

      {/* ── Metric Strip ─────────────────────────────────────────────── */}
      <Reveal as="div" delay={0.19} y={9}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 2 }}>
        {METRICS_CARDS.map((m) => (
          <Card
            key={m.label}
            sx={{
              p: 2.25,
              borderRadius: 2.5,
              boxShadow: 'none',
              border: '1px solid',
              borderColor: border,
              bgcolor: isDark ? '#121212' : '#ffffff',
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              transition: 'all 0.18s ease',
              '&:hover': {
                borderColor: alpha(m.color, 0.45),
                boxShadow: `0 8px 24px ${alpha(isDark ? '#000000' : '#0d9488', isDark ? 0.35 : 0.08)}`,
                transform: 'translateY(-2px)'
              }
            }}
          >
            <Box
              sx={{
                width: 42,
                height: 42,
                borderRadius: 2.25,
                bgcolor: alpha(m.color, 0.12),
                color: m.color,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                boxShadow: `inset 0 0 0 1px ${alpha(m.color, 0.18)}`
              }}
            >
              {m.icon}
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontWeight: 750, fontSize: '1.35rem', lineHeight: 1.05, color: 'text.primary', mb: 0.5, letterSpacing: '-0.01em' }}>
                {m.value.toLocaleString()}
              </Typography>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.72rem', letterSpacing: '0.02em', textTransform: 'uppercase' }}>
                {m.label}
              </Typography>
            </Box>
          </Card>
        ))}
      </Box>
      </Reveal>

      {/* ── Filters Toolbar ──────────────────────────────────────────── */}
      <Reveal as="div" delay={0.26} y={9}>
      <Card sx={{ p: 2, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
          <Tooltip title="Search by name, roll number, or email" arrow>
            <TextField
              size="small"
              placeholder="Search name, roll no, email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              sx={{
                flex: { xs: '0 0 100%', sm: '1 1 260px' },
                '& .MuiOutlinedInput-root': {
                  bgcolor: isDark ? alpha('#fff', 0.03) : alpha('#f8fafc', 0.6),
                  transition: 'all 0.15s ease',
                  '&:hover': { bgcolor: isDark ? alpha('#fff', 0.05) : '#ffffff' },
                  '&.Mui-focused': { bgcolor: isDark ? '#121212' : '#ffffff' }
                }
              }}
              slotProps={{
                input: {
                  startAdornment: <Search size={14} style={{ marginRight: 6, opacity: 0.5 }} />,
                  sx: { borderRadius: 2, fontSize: '0.8rem' }
                }
              }}
            />
          </Tooltip>

          <Select
            size="small"
            value={filterDept}
            onChange={(e) => setFilterDept(e.target.value)}
            displayEmpty
            sx={selectSx(150)}
          >
            {departments.map((d) => (
              <MenuItem key={d} value={d} sx={{ fontSize: '0.8rem' }}>
                {d === 'All' ? 'All Depts' : `Dept: ${d}`}
              </MenuItem>
            ))}
          </Select>

          <Select
            size="small"
            value={filterSection}
            onChange={(e) => setFilterSection(e.target.value)}
            displayEmpty
            sx={selectSx(130)}
          >
            {sections.map((s) => (
              <MenuItem key={s} value={s} sx={{ fontSize: '0.8rem' }}>
                {s === 'All' ? 'All Secs' : `Sec ${s}`}
              </MenuItem>
            ))}
          </Select>

          <Select
            size="small"
            value={filterYear}
            onChange={(e) => setFilterYear(e.target.value)}
            displayEmpty
            sx={selectSx(130)}
          >
            {years.map((y) => (
              <MenuItem key={y} value={y} sx={{ fontSize: '0.8rem' }}>
                {y === 'All' ? 'All Years' : formatYear(y)}
              </MenuItem>
            ))}
          </Select>

          <Select
            size="small"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            displayEmpty
            sx={selectSx(140)}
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
              sx={{ fontSize: '0.74rem', textTransform: 'none', color: brandTeal, fontWeight: 600, ml: 'auto' }}
            >
              Clear Filters
            </Button>
          )}
        </Box>
      </Card>
      </Reveal>

      {/* ── Main DataGrid Registry Table ─────────────────────────────── */}
      <Reveal as="div" delay={0.33} y={9}>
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
          pageSizeOptions={[10, 20, 50, 100]}
          disableRowSelectionOnClick
          onRowClickNav={(row) => navigate(`${location.pathname}/${row.id}`)}
          onRowClick={(params: GridRowParams) => navigate(`${location.pathname}/${params.row.id}`)}
          containerHeight={640}
          getRowHeight={() => 56}
          sx={{
            '& .MuiDataGrid-columnHeaders': {
              bgcolor: isDark ? alpha('#fff', 0.04) : alpha(brandTeal, 0.04),
              borderBottom: `1px solid ${border}`,
            },
            '& .MuiDataGrid-columnHeader': {
              '&:last-of-type .MuiDataGrid-columnSeparator': { display: 'none' }
            },
            '& .MuiDataGrid-columnHeaderTitle': {
              fontWeight: 700,
              fontSize: '0.7rem',
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              color: 'text.secondary',
            },
            '& .MuiDataGrid-row': {
              cursor: 'pointer',
              borderBottom: `1px solid ${alpha(border, 0.7)}`,
              transition: 'background-color 0.12s ease',
            },
            '& .MuiDataGrid-row:nth-of-type(even)': {
              bgcolor: isDark ? alpha('#fff', 0.02) : alpha('#f8fafc', 0.7),
            },
            '& .MuiDataGrid-row:hover': {
              bgcolor: alpha(brandTeal, 0.07),
            },
            '& .MuiDataGrid-cell': {
              borderBottom: 'none',
              fontSize: '0.8rem',
              py: 0,
            },
            '& .MuiDataGrid-cell:focus, & .MuiDataGrid-cell:focus-within': {
              outline: 'none',
            },
            '& .MuiDataGrid-footerContainer': {
              borderTop: `1px solid ${border}`,
              bgcolor: isDark ? alpha('#fff', 0.02) : alpha('#f8fafc', 0.5),
            },
            '& .MuiTablePagination-selectLabel, & .MuiTablePagination-displayedRows': {
              fontSize: '0.75rem',
              fontWeight: 500,
            },
          }}
          renderMobileCard={({ row, onClick }) => (
            <Card
              onClick={onClick}
              sx={{
                p: 2,
                borderRadius: 2.25,
                border: '1px solid',
                borderColor: border,
                bgcolor: isDark ? '#121212' : '#ffffff',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
                '&:hover': { borderColor: brandTeal, transform: 'translateY(-1px)' }
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
                  <Avatar sx={{ width: 34, height: 34, fontSize: '0.74rem', fontWeight: 700, bgcolor: isDark ? '#27272a' : '#e8f0ef', color: isDark ? '#a1a1aa' : brandTeal }}>
                    {getInitials(row.name)}
                  </Avatar>
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.86rem', lineHeight: 1.3 }}>
                      {row.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', fontFamily: 'monospace', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {row.roll_number || '-'}
                    </Typography>
                  </Box>
                </Box>
                <Chip
                  label={row.status || 'pending'}
                  size="small"
                  sx={{
                    height: 20,
                    fontSize: '0.66rem',
                    fontWeight: 600,
                    textTransform: 'capitalize',
                    bgcolor: row.status === 'active' ? alpha('#10b981', 0.12) : alpha('#f59e0b', 0.12),
                    color: row.status === 'active' ? '#10b981' : '#f59e0b',
                    border: 'none',
                    flexShrink: 0
                  }}
                />
              </Box>

              {row.email && (
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', display: 'block', mt: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {row.email}
                </Typography>
              )}

              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, pt: 1.25, mt: 1.25, borderTop: '1px solid', borderColor: border }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.62rem', display: 'block', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>DEPT</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.74rem', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{row.department || '-'}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.62rem', display: 'block', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>SECTION</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.74rem' }}>{row.section || '-'}</Typography>
                </Box>
                <Box sx={{ textAlign: 'right' }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.62rem', display: 'block', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>YEAR</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.74rem', color: brandTeal }}>
                    {formatYear(row.year)}
                  </Typography>
                </Box>
              </Box>
            </Card>
          )}
        />
      </Card>
      </Reveal>

      {/* ── Add Student Dialog ───────────────────────────────────────── */}
      <Dialog
        open={addDialogOpen}
        onClose={() => setAddDialogOpen(false)}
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
          Onboard Student
        </DialogTitle>
        <DialogContent sx={{ px: 3 }}>
          {formError && <Alert severity="error" sx={{ mb: 2, borderRadius: 1.5, fontSize: '0.8rem' }}>{formError}</Alert>}
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Roll Number"
                fullWidth required size="small"
                value={formData.roll_number}
                onChange={(e) => setFormData(f => ({ ...f, roll_number: e.target.value }))}
                placeholder="e.g. 23N31A6601"
                slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.84rem' } } }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Full Name"
                fullWidth required size="small"
                value={formData.name}
                onChange={(e) => setFormData(f => ({ ...f, name: e.target.value }))}
                placeholder="e.g. John Doe"
                slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.84rem' } } }}
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                label="Institutional Email"
                fullWidth required size="small"
                value={formData.email}
                onChange={(e) => setFormData(f => ({ ...f, email: e.target.value }))}
                placeholder="e.g. student@college.edu"
                slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.84rem' } } }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Box>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.5, fontSize: '0.74rem' }}>
                  Department
                </Typography>
                <Select
                  fullWidth size="small" value={formData.department_id}
                  onChange={(e) => setFormData(f => ({ ...f, department_id: e.target.value, section_id: '' }))}
                  displayEmpty
                  sx={{ borderRadius: 1.5, fontSize: '0.82rem' }}
                >
                  <MenuItem value="" sx={{ fontSize: '0.8rem' }}>None</MenuItem>
                  {departmentsList?.map((d) => <MenuItem key={d.id} value={d.id} sx={{ fontSize: '0.8rem' }}>{d.name} ({d.code})</MenuItem>)}
                </Select>
              </Box>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Box>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.5, fontSize: '0.74rem' }}>
                  Section
                </Typography>
                <Select
                  fullWidth size="small" value={formData.section_id}
                  onChange={(e) => setFormData(f => ({ ...f, section_id: e.target.value }))}
                  displayEmpty
                  sx={{ borderRadius: 1.5, fontSize: '0.82rem' }}
                >
                  <MenuItem value="" sx={{ fontSize: '0.8rem' }}>None</MenuItem>
                  {formSections.map((s) => <MenuItem key={s.id} value={s.id} sx={{ fontSize: '0.8rem' }}>{s.name} ({s.academic_year})</MenuItem>)}
                </Select>
              </Box>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <Box>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.5, fontSize: '0.74rem' }}>
                  Year of Study
                </Typography>
                <Select
                  fullWidth size="small" value={formData.year}
                  onChange={(e) => setFormData(f => ({ ...f, year: Number(e.target.value) }))}
                  sx={{ borderRadius: 1.5, fontSize: '0.82rem' }}
                >
                  {[1, 2, 3, 4, 5].map(y => <MenuItem key={y} value={y} sx={{ fontSize: '0.8rem' }}>{y}{y === 1 ? 'st' : y === 2 ? 'nd' : y === 3 ? 'rd' : 'th'} Year</MenuItem>)}
                </Select>
              </Box>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Enrollment Year" type="number"
                fullWidth size="small" value={formData.enrollment_year}
                onChange={(e) => setFormData(f => ({ ...f, enrollment_year: Number(e.target.value) }))}
                slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.84rem' } } }}
              />
            </Grid>

            {/* Optional ID-card fields — used by the flower_new_one theme. */}
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField label="Father's Name" fullWidth size="small" value={formData.father_name}
                onChange={(e) => setFormData(f => ({ ...f, father_name: e.target.value }))} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField label="Phone No" fullWidth size="small" value={formData.phone}
                onChange={(e) => setFormData(f => ({ ...f, phone: e.target.value }))} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField label="Village" fullWidth size="small" value={formData.village}
                onChange={(e) => setFormData(f => ({ ...f, village: e.target.value }))} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField label="Category" fullWidth size="small" value={formData.category}
                onChange={(e) => setFormData(f => ({ ...f, category: e.target.value }))} />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, fontSize: '0.74rem' }}>
                Card Photo (JPG / PNG / WEBP, max 2 MB, cropped to 3:4)
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 0.5 }}>
                <Button component="label" size="small" variant="outlined" disabled={photoUploading}
                  sx={{ borderRadius: 1.5, textTransform: 'none', fontSize: '0.78rem' }}>
                  {photoUploading ? 'Uploading…' : 'Choose Photo'}
                  <input hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={handlePhotoSelected} />
                </Button>
                {photoUploading && <CircularProgress size={18} />}
                {formData.photo_url && (
                  <Avatar src={formData.photo_url} alt="Student photo" sx={{ width: 34, height: 34 }} />
                )}
              </Box>
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 2, px: 3 }}>
          <Button onClick={() => setAddDialogOpen(false)} color="inherit" sx={{ fontWeight: 500, fontSize: '0.8rem' }}>
            Cancel
          </Button>
          <Button
            onClick={handleAddStudent}
            variant="contained"
            disabled={createStudent.isPending || !formData.roll_number || !formData.name || !formData.email}
            sx={{ borderRadius: 2, px: 3, fontWeight: 500, fontSize: '0.8rem', bgcolor: brandTeal, '&:hover': { bgcolor: '#0f766e' } }}
          >
            {createStudent.isPending ? 'Saving...' : 'Onboard Student'}
          </Button>
        </DialogActions>
      </Dialog>

      {credentials && (
        <Dialog open onClose={() => setCredentials(null)} maxWidth="xs" fullWidth
          PaperProps={{ sx: { borderRadius: 2.5, bgcolor: isDark ? '#121212' : '#ffffff' } }}>
          <DialogTitle sx={{ fontWeight: 600, fontSize: '1rem' }}>Student Account Created</DialogTitle>
          <DialogContent sx={{ px: 3 }}>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2, fontSize: '0.82rem' }}>
              Share these temporary credentials with the student. They are shown once and cannot be retrieved again.
            </Typography>
            <Box sx={{ p: 2, borderRadius: 2, bgcolor: alpha(brandTeal, 0.06), border: `1px solid ${border}`, display: 'flex', flexDirection: 'column', gap: 1 }}>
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
            <Button size="small" sx={{ fontSize: '0.8rem', color: brandTeal }}
              onClick={() => navigator.clipboard?.writeText(`Email: ${credentials.email}\nPassword: ${credentials.password}`)}>
              Copy Credentials
            </Button>
            <Button onClick={() => setCredentials(null)} variant="contained" size="small"
              sx={{ bgcolor: brandTeal, borderRadius: 2, px: 3 }}>Done</Button>
          </DialogActions>
        </Dialog>
      )}
    </Box>
  )
}

export default Students
