import React, { useMemo, useState } from 'react'
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, TextField, MenuItem, Button,
  useTheme, alpha,
  Select, Avatar, Tooltip
} from '@mui/material'
import { type GridColDef, type GridRowParams } from '@mui/x-data-grid'
import { Search, Users, ShieldCheck, GraduationCap, Layers } from 'lucide-react'
import { useNavigate, useLocation } from 'react-router-dom'
import { Reveal } from '@shared/components/Reveal'
import { useStudents, useDepartments, useSections } from '../hooks/useApi'
import { ResponsiveDataContainer } from '@shared/components'

const formatClass = (s: { class_level?: string | null; section?: string | null }) =>
  s.class_level || (s.section ? `Sec ${s.section}` : '-')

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
  const { data: students, isLoading, error } = useStudents(2000)
  const { data: departmentsList } = useDepartments()
  const { data: sectionsList } = useSections()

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

  const departments = useMemo(() => {
    const list = departmentsList ? departmentsList.map(d => d.name) : effectiveStudents.map(s => s.department).filter(Boolean)
    return ['All', ...Array.from(new Set(list)).sort()]
  }, [departmentsList, effectiveStudents])

  const sections = useMemo(() => {
    const list = sectionsList ? sectionsList.map(s => s.name) : effectiveStudents.map(s => s.section).filter(Boolean)
    return ['All', ...Array.from(new Set(list)).sort()]
  }, [sectionsList, effectiveStudents])

  const classes = useMemo(() => {
    const set = new Set<string>()
    effectiveStudents.forEach((s) => { if (s.class_level) set.add(s.class_level) })
    return ['All', ...Array.from(set).sort((a, b) => Number(a.replace(/\D/g, '')) - Number(b.replace(/\D/g, '')) || a.localeCompare(b))]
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
      if (filterYear !== 'All' && formatClass(s) !== filterYear) return false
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
    const classes = new Set(effectiveStudents.map((s) => formatClass(s)).filter((c) => c !== '-')).size
    return { total, active, pending, depts: classes }
  }, [effectiveStudents])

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
      field: 'admission_no',
      headerName: 'Admission No',
      flex: 1,
      minWidth: 130,
      renderCell: (params) => (
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.78rem', fontFamily: 'monospace' }}>
          {params.value || '-'}
        </Typography>
      )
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
      headerName: 'Wing',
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
      field: 'class_level',
      headerName: 'Class',
      flex: 0.7,
      minWidth: 90,
      renderCell: (params) => (
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.76rem', fontWeight: 500 }}>
          {formatClass(params.row)}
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
    { label: 'Classes', value: metrics.depts, icon: <Layers size={17} />, color: '#0284c7' },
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
            School student roster — classes, sections, roll numbers and institutional email IDs.
          </Typography>
        </Box>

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
            {classes.map((c) => (
              <MenuItem key={c} value={c} sx={{ fontSize: '0.8rem' }}>
                {c === 'All' ? 'All Classes' : c}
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
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.62rem', display: 'block', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>CLASS</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.74rem', display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{formatClass(row)}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.62rem', display: 'block', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>SECTION</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.74rem' }}>{row.section ? `Sec ${row.section}` : '-'}</Typography>
                </Box>
                <Box sx={{ textAlign: 'right' }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.62rem', display: 'block', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>ADMISSION NO</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.74rem', color: brandTeal }}>
                    {row.admission_no || '-'}
                  </Typography>
                </Box>
              </Box>
            </Card>
          )}
        />
      </Card>
      </Reveal>

    </Box>
  )
}

export default Students
