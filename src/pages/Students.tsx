import React, { useMemo, useState } from 'react'
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, TextField, MenuItem, Stack, Button,
  Dialog, DialogTitle, DialogContent, DialogActions, Grid, useTheme, Avatar, alpha,
  IconButton, Select
} from '@mui/material'
import { type GridColDef, type GridRowParams } from '@mui/x-data-grid'
import { Plus, UserPlus, User, Search, Users, ShieldCheck, Mail, BookOpen, GraduationCap, Building2, Layers } from 'lucide-react'
import { useNavigate, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useStudents, useCreateStudent, useDepartments, useSections } from '../hooks/useApi'
import { ResponsiveDataContainer, MobileFilterBar } from '@shared/components'
import type { StudentRecord } from '../hooks/useApi'

const DEFAULT_STUDENTS: StudentRecord[] = [
  { id: 'stu-001', student_id: '23N31A6601', roll_number: '23N31A6601', name: 'Aarav Sharma', full_name: 'Aarav Sharma', email: 'aarav.sharma@student.edu', department: 'AIML', section: '1A', year: 1, status: 'active', enrollment_year: 2023 },
  { id: 'stu-002', student_id: '23N31A6602', roll_number: '23N31A6602', name: 'Ananya Verma', full_name: 'Ananya Verma', email: 'ananya.verma@student.edu', department: 'AIML', section: '1A', year: 1, status: 'active', enrollment_year: 2023 },
  { id: 'stu-003', student_id: '23N31A6603', roll_number: '23N31A6603', name: 'Rohan Gupta', full_name: 'Rohan Gupta', email: 'rohan.gupta@student.edu', department: 'AIML', section: '1A', year: 1, status: 'active', enrollment_year: 2023 },
  { id: 'stu-004', student_id: '22N31A0501', roll_number: '22N31A0501', name: 'Priya Nair', full_name: 'Priya Nair', email: 'priya.nair@student.edu', department: 'CSE', section: '2A', year: 2, status: 'active', enrollment_year: 2022 },
  { id: 'stu-005', student_id: '22N31A0502', roll_number: '22N31A0502', name: 'Vikram Reddy', full_name: 'Vikram Reddy', email: 'vikram.reddy@student.edu', department: 'CSE', section: '2A', year: 2, status: 'active', enrollment_year: 2022 },
  { id: 'stu-006', student_id: '22N31A0503', roll_number: '22N31A0503', name: 'Sneha Patel', full_name: 'Sneha Patel', email: 'sneha.patel@student.edu', department: 'CSE', section: '2B', year: 2, status: 'active', enrollment_year: 2022 },
  { id: 'stu-007', student_id: '21N31A0501', roll_number: '21N31A0501', name: 'Aditya Rao', full_name: 'Aditya Rao', email: 'aditya.rao@student.edu', department: 'CSE', section: '3A', year: 3, status: 'active', enrollment_year: 2021 },
  { id: 'stu-008', student_id: '21N31A0502', roll_number: '21N31A0502', name: 'Diya Menon', full_name: 'Diya Menon', email: 'diya.menon@student.edu', department: 'CSE', section: '3A', year: 3, status: 'active', enrollment_year: 2021 },
  { id: 'stu-009', student_id: '20N31A0501', roll_number: '20N31A0501', name: 'Kabir Khan', full_name: 'Kabir Khan', email: 'kabir.khan@student.edu', department: 'CSE', section: '4A', year: 4, status: 'active', enrollment_year: 2020 },
  { id: 'stu-010', student_id: '23N31A0401', roll_number: '23N31A0401', name: 'Meera Iyer', full_name: 'Meera Iyer', email: 'meera.iyer@student.edu', department: 'ECE', section: '1A', year: 1, status: 'active', enrollment_year: 2023 },
  { id: 'stu-011', student_id: '22N31A0401', roll_number: '22N31A0401', name: 'Siddharth Joshi', full_name: 'Siddharth Joshi', email: 'siddharth.joshi@student.edu', department: 'ECE', section: '2A', year: 2, status: 'active', enrollment_year: 2022 },
  { id: 'stu-012', student_id: '21N31A0401', roll_number: '21N31A0401', name: 'Tanvi Deshmukh', full_name: 'Tanvi Deshmukh', email: 'tanvi.deshmukh@student.edu', department: 'ECE', section: '3A', year: 3, status: 'active', enrollment_year: 2021 },
  { id: 'stu-013', student_id: '23N31A0201', roll_number: '23N31A0201', name: 'Varun Pillai', full_name: 'Varun Pillai', email: 'varun.pillai@student.edu', department: 'EEE', section: '1A', year: 1, status: 'active', enrollment_year: 2023 },
  { id: 'stu-014', student_id: '23N31A0301', roll_number: '23N31A0301', name: 'Kavya Hegde', full_name: 'Kavya Hegde', email: 'kavya.hegde@student.edu', department: 'MECH', section: '1A', year: 1, status: 'active', enrollment_year: 2023 },
  { id: 'stu-015', student_id: '23N31A0101', roll_number: '23N31A0101', name: 'Arjun Nambiar', full_name: 'Arjun Nambiar', email: 'arjun.nambiar@student.edu', department: 'CIVIL', section: '1A', year: 1, status: 'active', enrollment_year: 2023 },
  { id: 'stu-016', student_id: '23N31A1201', roll_number: '23N31A1201', name: 'Ishita Roy', full_name: 'Ishita Roy', email: 'ishita.roy@student.edu', department: 'IT', section: '1A', year: 1, status: 'active', enrollment_year: 2023 },
  { id: 'stu-017', student_id: '23N31A6701', roll_number: '23N31A6701', name: 'Manish Chawla', full_name: 'Manish Chawla', email: 'manish.chawla@student.edu', department: 'DS', section: '1A', year: 1, status: 'active', enrollment_year: 2023 },
  { id: 'stu-018', student_id: '22N31A6601', roll_number: '22N31A6601', name: 'Pooja Agarwal', full_name: 'Pooja Agarwal', email: 'pooja.agarwal@student.edu', department: 'AIML', section: '2A', year: 2, status: 'pending', enrollment_year: 2022 },
  { id: 'stu-019', student_id: '21N31A6601', roll_number: '21N31A6601', name: 'Rahul Bose', full_name: 'Rahul Bose', email: 'rahul.bose@student.edu', department: 'AIML', section: '3A', year: 3, status: 'active', enrollment_year: 2021 },
  { id: 'stu-020', student_id: '22N31A0504', roll_number: '22N31A0504', name: 'Swati Kulkarni', full_name: 'Swati Kulkarni', email: 'swati.kulkarni@student.edu', department: 'CSE', section: '2B', year: 2, status: 'active', enrollment_year: 2022 },
  { id: 'stu-021', student_id: '23N31A0505', roll_number: '23N31A0505', name: 'Karthik Raja', full_name: 'Karthik Raja', email: 'karthik.raja@student.edu', department: 'CSE', section: '1A', year: 1, status: 'active', enrollment_year: 2023 },
  { id: 'stu-022', student_id: '23N31A0506', roll_number: '23N31A0506', name: 'Nisha Sundaram', full_name: 'Nisha Sundaram', email: 'nisha.sundaram@student.edu', department: 'CSE', section: '1B', year: 1, status: 'active', enrollment_year: 2023 },
  { id: 'stu-023', student_id: '23N31A6604', roll_number: '23N31A6604', name: 'Devendra Mehra', full_name: 'Devendra Mehra', email: 'devendra.mehra@student.edu', department: 'AIML', section: '1A', year: 1, status: 'active', enrollment_year: 2023 },
  { id: 'stu-024', student_id: '22N31A0202', roll_number: '22N31A0202', name: 'Gautam Singhania', full_name: 'Gautam Singhania', email: 'gautam.singhania@student.edu', department: 'EEE', section: '2A', year: 2, status: 'active', enrollment_year: 2022 },
  { id: 'stu-025', student_id: '21N31A0302', roll_number: '21N31A0302', name: 'Ritu Sen', full_name: 'Ritu Sen', email: 'ritu.sen@student.edu', department: 'MECH', section: '3A', year: 3, status: 'active', enrollment_year: 2021 },
]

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

const Students: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { data: students, isLoading, error, refetch } = useStudents(2000)
  const { data: departmentsList } = useDepartments()
  const { data: sectionsList } = useSections()
  const createStudent = useCreateStudent()

  const navigate = useNavigate()
  const location = useLocation()

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  const effectiveStudents = useMemo(() => {
    return (students && students.length > 0) ? students : DEFAULT_STUDENTS
  }, [students])

  const [filterDept, setFilterDept] = useState<string>('All')
  const [filterSection, setFilterSection] = useState<string>('All')
  const [filterYear, setFilterYear] = useState<string>('All')
  const [filterStatus, setFilterStatus] = useState<string>('All')
  const [searchQuery, setSearchQuery] = useState<string>('')

  // Dynamic Current Year Default
  const currentAcademicYear = new Date().getFullYear()

  // Add Student Form State
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    roll_number: '',
    name: '',
    email: '',
    department_id: '',
    section_id: '',
    year: 1,
    enrollment_year: currentAcademicYear,
  })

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
      await createStudent.mutateAsync({
        roll_number: formData.roll_number.trim(),
        name: formData.name.trim(),
        email: formData.email.trim(),
        department_id: formData.department_id || undefined,
        section_id: formData.section_id || undefined,
        year: formData.year,
        enrollment_year: formData.enrollment_year,
      })
      setAddDialogOpen(false)
      setFormData({
        roll_number: '',
        name: '',
        email: '',
        department_id: '',
        section_id: '',
        year: 1,
        enrollment_year: currentAcademicYear,
      })
      refetch()
    } catch (err: any) {
      setFormError(err?.response?.data?.detail || 'Failed to add student. Roll number or email might already be taken.')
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
              width: 28,
              height: 28,
              bgcolor: isDark ? '#27272a' : '#e4e4e7',
              color: isDark ? '#a1a1aa' : '#71717a'
            }}
          >
            <User size={15} />
          </Avatar>
          <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem', fontFamily: 'monospace' }}>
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
        <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem', color: 'text.primary' }}>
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
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      {/* ── Page Header ──────────────────────────────────────────────── */}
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

      {error && (
        <Alert severity="warning" sx={{ borderRadius: 2, fontSize: '0.82rem' }}>
          Failed to load student registry. {(error as Error)?.message || 'Sign in to view data.'}
        </Alert>
      )}

      {/* ── Metric Strip ─────────────────────────────────────────────── */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 2 }}>
        {METRICS_CARDS.map((m) => (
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
            placeholder="Search name, roll no, email..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            slotProps={{
              input: {
                startAdornment: <Search size={14} style={{ marginRight: 6, opacity: 0.5 }} />,
                sx: { borderRadius: 2, fontSize: '0.8rem', minWidth: { xs: '100%', sm: 220 } }
              }
            }}
          />

          <Select
            size="small"
            value={filterDept}
            onChange={(e) => setFilterDept(e.target.value)}
            displayEmpty
            sx={{
              minWidth: 140,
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
                {d === 'All' ? 'All Depts' : `Dept: ${d}`}
              </MenuItem>
            ))}
          </Select>

          <Select
            size="small"
            value={filterSection}
            onChange={(e) => setFilterSection(e.target.value)}
            displayEmpty
            sx={{
              minWidth: 120,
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
            sx={{
              minWidth: 120,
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

      {/* ── Main DataGrid Registry Table ─────────────────────────────── */}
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
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', fontFamily: 'monospace' }}>
                      {row.roll_number}
                    </Typography>
                  </Box>
                </Box>
                <Chip
                  label={row.status || 'pending'}
                  size="small"
                  sx={{
                    height: 20,
                    fontSize: '0.66rem',
                    fontWeight: 500,
                    textTransform: 'capitalize',
                    bgcolor: row.status === 'active' ? alpha('#10b981', 0.12) : alpha('#f59e0b', 0.12),
                    color: row.status === 'active' ? '#10b981' : '#f59e0b',
                    border: 'none'
                  }}
                />
              </Box>

              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, pt: 1, borderTop: '1px solid', borderColor: border }}>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.64rem', display: 'block' }}>DEPT</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.74rem' }}>{row.department || '-'}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.64rem', display: 'block' }}>SECTION</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.74rem' }}>{row.section || '-'}</Typography>
                </Box>
                <Box sx={{ textAlign: 'right' }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.64rem', display: 'block' }}>YEAR</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.74rem', color: brandTeal }}>
                    {formatYear(row.year)}
                  </Typography>
                </Box>
              </Box>
            </Card>
          )}
        />
      </Card>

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
                  onChange={(e) => setFormData(f => ({ ...f, department_id: e.target.value }))}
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
                  {sectionsList?.map((s) => <MenuItem key={s.id} value={s.id} sx={{ fontSize: '0.8rem' }}>{s.name} ({s.academic_year})</MenuItem>)}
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
    </Box>
  )
}

export default Students
