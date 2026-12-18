import { useState, useMemo, useEffect, useRef } from 'react'
import { useSearchParams, useLocation, useNavigate } from 'react-router-dom'
import {
  Box, Typography, Card, TextField, MenuItem, Chip, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TablePagination, InputAdornment, Skeleton,
  useTheme, Avatar, IconButton, alpha, Tooltip,
  Dialog, DialogContent, DialogActions, Button, Snackbar, Alert
} from '@mui/material'
import {
  Search, Users, Mail, Phone, AlertTriangle, X, Send, PhoneCall,
  CheckCircle2, RotateCcw, Sparkles
} from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import { useFacultyStudents, useFacultyProfile, useFacultyAssignedSections } from '../hooks/useFaculty'
import type { FacultyStudent } from '../types'
import { CircleProgress } from '@/components/ui/circle-progress'
import { useAuthStore } from '@store/authStore'
import { formatSectionLabel } from '@shared/utils/sectionLabel'

const getRollPriority = (roll: string): number => {
  const r = roll.trim().toUpperCase()
  if (r.startsWith('23N31')) return 1
  if (r.startsWith('24N35')) return 2
  return 3
}

const sortStudents = (a: FacultyStudent, b: FacultyStudent): number => {
  // Apply ordering independently for every section
  const secA = a.section_id || ''
  const secB = b.section_id || ''
  const secCmp = secA.localeCompare(secB, undefined, { numeric: true, sensitivity: 'base' })
  if (secCmp !== 0) return secCmp

  // Within section: 23N31... first, followed by 24N35...
  const rollA = (a.roll_number || a.roll || a.student_id || '').trim()
  const rollB = (b.roll_number || b.roll || b.student_id || '').trim()

  const prioA = getRollPriority(rollA)
  const prioB = getRollPriority(rollB)
  if (prioA !== prioB) {
    return prioA - prioB
  }

  // Within each prefix group, keep the existing roll-number/natural numeric order
  const rollCmp = rollA.localeCompare(rollB, undefined, { numeric: true, sensitivity: 'base' })
  if (rollCmp !== 0) return rollCmp

  return (a.name || '').localeCompare(b.name || '', undefined, { sensitivity: 'base' })
}

const getInitials = (name?: string): string => {
  if (!name) return 'ST'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

/* ── Skeleton Loading Component ── */
const FacultyStudentsSkeleton = ({ isDark }: { isDark: boolean }) => {
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const headerBg = isDark ? alpha('#fff', 0.025) : '#f8fafc'

  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box>
          <Skeleton variant="text" width={200} height={34} sx={{ borderRadius: 1 }} />
          <Skeleton variant="text" width={300} height={20} sx={{ mt: 0.5, borderRadius: 1 }} />
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5 }}>
          <Skeleton variant="rounded" width={150} height={64} sx={{ borderRadius: 2.5 }} />
          <Skeleton variant="rounded" width={150} height={64} sx={{ borderRadius: 2.5 }} />
          <Skeleton variant="rounded" width={150} height={64} sx={{ borderRadius: 2.5 }} />
        </Box>
      </Box>

      <Card sx={{ p: 1.75, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border }}>
        <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
          <Skeleton variant="rounded" height={40} sx={{ flexGrow: 1, borderRadius: 2 }} />
          <Skeleton variant="rounded" width={180} height={40} sx={{ borderRadius: 2 }} />
        </Box>
      </Card>

      <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden' }}>
        <Box sx={{ p: 2, bgcolor: headerBg, borderBottom: '1px solid', borderColor: border }}>
          <Skeleton variant="text" width="40%" height={24} />
        </Box>
        <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {[...Array(6)].map((_, i) => (
            <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 1 }}>
              <Skeleton variant="circular" width={36} height={36} />
              <Box sx={{ flexGrow: 1 }}>
                <Skeleton variant="text" width="28%" height={20} />
                <Skeleton variant="text" width="22%" height={16} />
              </Box>
              <Skeleton variant="rounded" width={100} height={26} sx={{ borderRadius: 1 }} />
              <Skeleton variant="rounded" width={80} height={24} sx={{ borderRadius: 1 }} />
              <Skeleton variant="rounded" width={120} height={34} sx={{ borderRadius: 1 }} />
              <Skeleton variant="rounded" width={70} height={30} sx={{ borderRadius: 1 }} />
            </Box>
          ))}
        </Box>
      </Card>
    </Box>
  )
}

const FacultyStudents = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { data: students = [], isLoading } = useFacultyStudents()
  const { data: profile } = useFacultyProfile()
  const { data: assignedSections = [] } = useFacultyAssignedSections()

  const facultyName = profile?.profile?.name || profile?.name || profile?.full_name || 'Faculty'
  const facultyEmail = profile?.profile?.email || profile?.email || ''
  const facultyDepartment = profile?.profile?.department || profile?.department || ''

  const user = useAuthStore((s) => s.user)

  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()

  const querySection = useMemo(() => {
    return searchParams.get('section') || (location.state as { section?: string })?.section || 'all'
  }, [searchParams, location.state])

  const [search, setSearch] = useState('')
  const [filterSection, setFilterSection] = useState(querySection)
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [mailStudent, setMailStudent] = useState<FacultyStudent | null>(null)
  const [parentStudent, setParentStudent] = useState<FacultyStudent | null>(null)
  const [snack, setSnack] = useState<string | null>(null)
  const [emailSubject, setEmailSubject] = useState('')
  const [emailBody, setEmailBody] = useState('')
  const [activeTemplate, setActiveTemplate] = useState<string | null>(null)

  useEffect(() => {
    const s = searchParams.get('section') || (location.state as { section?: string })?.section
    if (s && s !== filterSection) {
      // The route `section` param is an external source of truth; syncing it
      // into local filter state is the documented pattern for URL -> state
      // (React "You Might Not Need an Effect"). Guarded (s !== filterSection)
      // so it cannot cascade.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFilterSection(s)
      setPage(0)
    }
  }, [searchParams, location.state, filterSection])

  // Reset filter and pagination when switching faculty accounts
  const prevUidRef = useRef(user?.uid)
  useEffect(() => {
    if (prevUidRef.current !== user?.uid) {
      prevUidRef.current = user?.uid
      queueMicrotask(() => {
        setFilterSection('all')
        setPage(0)
        setSearch('')
      })
    }
  })

  const handleOpenEmailDialog = (s: FacultyStudent) => {
    setMailStudent(s)
    setActiveTemplate(null)
    setEmailSubject(`Academic Attendance Notice — ${s.course_code || 'Course'}`)
    setEmailBody(`Dear ${s.name},\n\nThis is an official notice regarding your attendance record for course ${s.course_code || ''} (${formatSectionLabel(s.section_id)}). Your current recorded attendance is ${s.attendance_pct?.toFixed(1) || '0.0'}%.\n\nPlease ensure your regular attendance in upcoming sessions to fulfill institutional requirements.\n\nRegards,\n${facultyName}${facultyDepartment ? '\n' + facultyDepartment : ''}`)
  }

  const handleApplyTemplate = (type: 'warning' | 'meeting' | 'assignment') => {
    if (!mailStudent) return
    setActiveTemplate(type)
    if (type === 'warning') {
      setEmailSubject(`URGENT: Low Attendance Defaulter Warning — ${mailStudent.course_code || 'Course'}`)
      setEmailBody(`Dear ${mailStudent.name},\n\nYour attendance in ${mailStudent.course_code || 'Course'} (${formatSectionLabel(mailStudent.section_id)}) has fallen below the mandatory 75% threshold (Current: ${mailStudent.attendance_pct?.toFixed(1)}%).\n\nYou are advised to meet the undersigned during faculty counseling hours immediately to avoid exam hall ticket withholding.\n\nRegards,\n${facultyName}${facultyDepartment ? '\n' + facultyDepartment : ''}`)
    } else if (type === 'meeting') {
      setEmailSubject(`Faculty Counseling Appointment — ${mailStudent.course_code || 'Course'}`)
      setEmailBody(`Dear ${mailStudent.name},\n\nPlease report to the Faculty Office for an academic performance counseling session.\n\nRegards,\n${facultyName}${facultyDepartment ? '\n' + facultyDepartment : ''}`)
    } else {
      setEmailSubject(`Lab Assignment & Submission Notice — ${mailStudent.course_code || 'Course'}`)
      setEmailBody(`Dear ${mailStudent.name},\n\nThis is a reminder to submit pending lab observation records and code assignments for ${mailStudent.course_code || 'Course'}.\n\nRegards,\n${facultyName}${facultyDepartment ? '\n' + facultyDepartment : ''}`)
    }
  }

  const handleSendEmail = () => {
    if (!mailStudent) return
    const recipientName = mailStudent.name
    const recipientEmail = mailStudent.email

    // Save to shared inbox store so the Student Dashboard receives it immediately
    const newNotice = {
      id: `notice-${Date.now()}`,
      student_email: recipientEmail,
      student_name: recipientName,
      sender_name: facultyName,
      sender_email: facultyEmail,
      sender_role: profile?.role || 'Faculty',
      course_code: mailStudent.course_code || '',
      subject: emailSubject,
      message: emailBody,
      sent_at: 'Just now',
      read: false
    }

    try {
      const existing = JSON.parse(localStorage.getItem('ia_student_messages') || '[]')
      localStorage.setItem('ia_student_messages', JSON.stringify([newNotice, ...existing]))
    } catch (e) {
      console.error(e)
    }

    const mailtoUrl = `mailto:${recipientEmail}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`
    window.open(mailtoUrl, '_blank', 'noopener,noreferrer')
    setMailStudent(null)
    setSnack(`Official email notice dispatched to ${recipientName} (${recipientEmail}).`)
  }

  const sections = useMemo(() => {
    return assignedSections.length > 0 ? assignedSections : [...new Set(students.map((c) => c.section_id).filter(Boolean))].sort()
  }, [assignedSections, students])

  // Map student counts per section
  const sectionCounts = useMemo(() => {
    const map = new Map<string, number>()
    const seen = new Set<string>()
    for (const s of students) {
      const dedupKey = (s.student_id || s.roll_number || s.email || s.name || '').trim().toLowerCase()
      if (dedupKey && seen.has(dedupKey)) continue
      if (dedupKey) seen.add(dedupKey)
      const sec = s.section_id || 'Unknown'
      map.set(sec, (map.get(sec) || 0) + 1)
    }
    return map
  }, [students])

  const filtered = useMemo(() => {
    if (!students) return []
    const seen = new Set<string>()
    const uniqueList: FacultyStudent[] = []

    for (const s of students) {
      if (filterSection !== 'all') {
        const matchesSection =
          s.section_id === filterSection ||
          String(s.section_id || '').trim().toLowerCase() === filterSection.trim().toLowerCase()
        if (!matchesSection) continue
      }
      if (search) {
        const q = search.toLowerCase()
        const matches =
          (s.name && s.name.toLowerCase().includes(q)) ||
          (s.roll_number && s.roll_number.toLowerCase().includes(q)) ||
          (s.email && s.email.toLowerCase().includes(q)) ||
          (s.student_id && s.student_id.toLowerCase().includes(q))
        if (!matches) continue
      }
      const dedupKey = (s.student_id || s.roll_number || s.email || s.name || '').trim().toLowerCase()
      if (dedupKey && seen.has(dedupKey)) continue
      if (dedupKey) seen.add(dedupKey)
      uniqueList.push(s)
    }

    return uniqueList.sort(sortStudents)
  }, [students, filterSection, search])

  const paged = filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)

  const getAttendanceColor = (pct?: number) => {
    if (pct === undefined) return '#94a3b8'
    if (pct >= 80) return '#10B981'
    if (pct >= 65) return '#F59E0B'
    return '#EF4444'
  }

  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const headerBg = isDark ? alpha('#fff', 0.025) : '#f8fafc'

  if (isLoading && students.length === 0) {
    return <FacultyStudentsSkeleton isDark={isDark} />
  }

  // Calculated stats based on currently filtered cohort
  const totalCount = filtered.length
  const atRiskCount = filtered.filter(s => typeof s.attendance_pct === 'number' && s.attendance_pct < 75).length
  const goodStandingCount = filtered.filter(s => typeof s.attendance_pct === 'number' && s.attendance_pct >= 75).length

  const isFiltered = search.trim().length > 0 || filterSection !== 'all'

  const handleResetFilters = () => {
    setSearch('')
    setFilterSection('all')
    setPage(0)
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev)
      next.delete('section')
      return next
    }, { replace: true })
  }

  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Reveal as="div" delay={0.05} y={9}>
      {/* ── Page Header ──────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2.5, justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
            Student Directory
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontWeight: 400 }}>
            Attendance records, cohort performance, and direct communication for assigned students.
          </Typography>
        </Box>

        {/* Header Stats: 3 Polished Stat Cards */}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
          {/* Card 1: Total Enrolled */}
          <Card
            sx={{
              px: 2,
              py: 1.25,
              borderRadius: 2.5,
              border: '1px solid',
              borderColor: border,
              bgcolor: headerBg,
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              flex: { xs: 1, sm: 'none' },
              boxShadow: 'none',
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
              '&:hover': {
                transform: 'translateY(-2px)',
                borderColor: alpha('#0d9488', 0.35),
                boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.4)' : '0 4px 14px rgba(13,148,136,0.08)'
              }
            }}
          >
            <Box
              sx={{
                width: 36,
                height: 36,
                borderRadius: 2,
                bgcolor: alpha('#0d9488', 0.12),
                color: '#0d9488',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <Users size={18} />
            </Box>
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 600 }}>
                Total Enrolled
              </Typography>
              <Typography sx={{ fontWeight: 800, fontSize: '1.05rem', lineHeight: 1.1 }}>
                {totalCount}
              </Typography>
            </Box>
          </Card>

          {/* Card 2: Good Standing */}
          <Card
            sx={{
              px: 2,
              py: 1.25,
              borderRadius: 2.5,
              border: '1px solid',
              borderColor: border,
              bgcolor: headerBg,
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              flex: { xs: 1, sm: 'none' },
              boxShadow: 'none',
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
              '&:hover': {
                transform: 'translateY(-2px)',
                borderColor: alpha('#10b981', 0.35),
                boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.4)' : '0 4px 14px rgba(16,185,129,0.08)'
              }
            }}
          >
            <Box
              sx={{
                width: 36,
                height: 36,
                borderRadius: 2,
                bgcolor: alpha('#10b981', 0.12),
                color: '#10b981',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <CheckCircle2 size={18} />
            </Box>
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 600 }}>
                Good Standing
              </Typography>
              <Typography sx={{ fontWeight: 800, fontSize: '1.05rem', color: '#10b981', lineHeight: 1.1 }}>
                {goodStandingCount}
              </Typography>
            </Box>
          </Card>

          {/* Card 3: At Risk */}
          <Card
            sx={{
              px: 2,
              py: 1.25,
              borderRadius: 2.5,
              border: '1px solid',
              borderColor: border,
              bgcolor: headerBg,
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              flex: { xs: 1, sm: 'none' },
              boxShadow: 'none',
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
              '&:hover': {
                transform: 'translateY(-2px)',
                borderColor: alpha('#ef4444', 0.35),
                boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.4)' : '0 4px 14px rgba(239,68,68,0.08)'
              }
            }}
          >
            <Box
              sx={{
                width: 36,
                height: 36,
                borderRadius: 2,
                bgcolor: alpha('#ef4444', 0.12),
                color: '#ef4444',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <AlertTriangle size={18} />
            </Box>
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 600 }}>
                At Risk (&lt;75%)
              </Typography>
              <Typography sx={{ fontWeight: 800, fontSize: '1.05rem', color: '#ef4444', lineHeight: 1.1 }}>
                {atRiskCount}
              </Typography>
            </Box>
          </Card>
        </Box>
      </Box>
      </Reveal>

      <Reveal as="div" delay={0.12} y={9}>
      {/* ── Filter & Search Bar ───────────────────────────────────────── */}
      <Card sx={{ p: 1.75, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
          <TextField
            size="small"
            placeholder="Search by student name, roll number, or email..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0) }}
            sx={{ flexGrow: 1, minWidth: { xs: '100%', sm: 280 } }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Search size={16} color={theme.palette.text.disabled} />
                  </InputAdornment>
                ),
                endAdornment: search ? (
                  <InputAdornment position="end">
                    <IconButton
                      size="small"
                      onClick={() => { setSearch(''); setPage(0) }}
                      aria-label="Clear search"
                      sx={{ p: 0.5, color: 'text.secondary', '&:hover': { color: 'text.primary' } }}
                    >
                      <X size={14} />
                    </IconButton>
                  </InputAdornment>
                ) : null,
                sx: { borderRadius: 2, fontSize: '0.85rem' }
              },
            }}
          />
          <TextField
            select
            size="small"
            value={sections.find((s) => s.toLowerCase() === filterSection.toLowerCase()) || filterSection}
            onChange={(e) => {
              const val = e.target.value
              setFilterSection(val)
              setPage(0)
              setSearchParams((prev) => {
                const next = new URLSearchParams(prev)
                if (val === 'all') {
                  next.delete('section')
                } else {
                  next.set('section', val)
                }
                return next
              }, { replace: true })
            }}
            sx={{ minWidth: { xs: '100%', sm: 180 } }}
            slotProps={{ input: { sx: { borderRadius: 2, fontSize: '0.85rem' } } }}
          >
            <MenuItem value="all">
              All Sections {students.length > 0 ? `(${new Set(students.map(s => (s.student_id || s.roll_number || s.email || s.name || '').trim().toLowerCase())).size})` : ''}
            </MenuItem>
            {sections.map((s) => {
              const count = sectionCounts.get(s)
              return (
                <MenuItem key={s} value={s}>
                  {formatSectionLabel(s)} {count !== undefined ? `(${count})` : ''}
                </MenuItem>
              )
            })}
            {filterSection !== 'all' && !sections.some((s) => s.toLowerCase() === filterSection.toLowerCase()) && (
              <MenuItem key={filterSection} value={filterSection}>
                {formatSectionLabel(filterSection)}
              </MenuItem>
            )}
          </TextField>

          {isFiltered && (
            <Button
              size="small"
              variant="outlined"
              onClick={handleResetFilters}
              startIcon={<RotateCcw size={13} />}
              sx={{
                borderRadius: 2,
                fontSize: '0.78rem',
                textTransform: 'none',
                borderColor: border,
                color: 'text.secondary',
                '&:hover': { borderColor: 'text.secondary', bgcolor: alpha(theme.palette.text.primary, 0.04) }
              }}
            >
              Reset Filters
            </Button>
          )}
        </Box>
      </Card>
      </Reveal>

      <Reveal as="div" delay={0.19} y={9}>
      {/* ── Data Table ───────────────────────────────────────────────── */}
      <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden' }}>
        <TableContainer sx={{ display: { xs: 'none', sm: 'block' }, overflowX: 'auto' }}>
          <Table>
            <TableHead sx={{ bgcolor: headerBg }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.75 }}>
                  Student
                </TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.75 }}>
                  Roll Number
                </TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.75 }}>
                  Enrollment
                </TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.75, minWidth: 170 }}>
                  Overall Attendance
                </TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.75 }}>
                  Actions
                </TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {paged.map((s) => {
                const color = getAttendanceColor(s.attendance_pct)

                return (
                  <TableRow
                    key={s.student_id || s.roll_number || `${s.name}-${s.section_id}`}
                    hover
                    onClick={() => navigate(`/dashboard/faculty/students/${s.student_id}`)}
                    sx={{
                      cursor: 'pointer',
                      '&:last-child td': { borderBottom: 'none' },
                      transition: 'background-color 0.15s ease'
                    }}
                  >
                    {/* Student Info with Initials Avatar (Consistent IntelliAttend Brand Style) */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Avatar
                          sx={{
                            width: 36,
                            height: 36,
                            bgcolor: isDark ? alpha('#0d9488', 0.15) : alpha('#0d9488', 0.1),
                            color: '#0d9488',
                            border: `1px solid ${isDark ? alpha('#0d9488', 0.3) : alpha('#0d9488', 0.2)}`,
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            letterSpacing: '0.02em',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.05)'
                          }}
                        >
                          {getInitials(s.name)}
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.86rem', color: 'text.primary', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {s.name}
                          </Typography>
                          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 400, fontSize: '0.74rem', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {s.email}
                          </Typography>
                        </Box>
                      </Box>
                    </TableCell>

                    {/* Roll Number Pill (Exact Pill Design without Copy Icon) */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Box
                        sx={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          fontFamily: 'monospace',
                          fontWeight: 600,
                          fontSize: '0.78rem',
                          color: 'text.primary',
                          bgcolor: isDark ? alpha('#fff', 0.04) : '#f1f5f9',
                          px: 1.1,
                          py: 0.45,
                          borderRadius: 1.5,
                          border: '1px solid',
                          borderColor: border
                        }}
                      >
                        {s.roll_number}
                      </Box>
                    </TableCell>

                    {/* Enrollment Section */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Chip
                        label={formatSectionLabel(s.section_id)}
                        size="small"
                        sx={{
                          height: 24,
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          borderRadius: 1.5,
                          bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9',
                          color: 'text.secondary',
                          border: `1px solid ${border}`
                        }}
                      />
                    </TableCell>

                    {/* Overall Attendance with Dynamic Status */}
                    <TableCell sx={{ py: 1.5 }}>
                      {s.attendance_pct !== undefined ? (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                          <CircleProgress
                            value={Math.round(s.attendance_pct)}
                            maxValue={100}
                            size={34}
                            strokeWidth={3.5}
                            trackColor={isDark ? "rgba(255, 255, 255, 0.2)" : "#e2e8f0"}
                            useGradient={true}
                            gradientColors={
                              s.attendance_pct >= 80
                                ? ['#10b981', '#059669']
                                : s.attendance_pct >= 65
                                ? ['#f59e0b', '#d97706']
                                : ['#ef4444', '#dc2626']
                            }
                          />
                          <Box>
                            <Typography variant="body2" sx={{ fontWeight: 800, color, fontSize: '0.86rem', lineHeight: 1.1 }}>
                              {s.attendance_pct.toFixed(1)}%
                            </Typography>
                            <Box sx={{ mt: 0.25 }}>
                              <Chip
                                label={s.attendance_pct >= 75 ? 'Good Standing' : 'At Risk (<75%)'}
                                size="small"
                                sx={{
                                  height: 17,
                                  fontSize: '0.63rem',
                                  fontWeight: 600,
                                  px: 0.1,
                                  bgcolor: s.attendance_pct >= 75 ? alpha('#10b981', 0.1) : alpha('#ef4444', 0.1),
                                  color: s.attendance_pct >= 75 ? '#10b981' : '#ef4444',
                                  border: 'none'
                                }}
                              />
                            </Box>
                          </Box>
                        </Box>
                      ) : (
                        <Typography variant="caption" sx={{ color: 'text.disabled' }}>—</Typography>
                      )}
                    </TableCell>

                    {/* Actions with Subtle Tooltip & Hover Polish */}
                    <TableCell align="right" sx={{ py: 1.5 }}>
                      <Box sx={{ display: 'inline-flex', gap: 0.75 }}>
                        <Tooltip title="Send Direct Email" arrow placement="top">
                          <IconButton aria-label="Send Direct Email"
                            size="small"
onClick={(e) => { e.stopPropagation(); handleOpenEmailDialog(s) }}
                            sx={{
                              width: 32,
                              height: 32,
                              borderRadius: 1.75,
                              color: 'text.secondary',
                              border: `1px solid ${border}`,
                              transition: 'all 0.15s ease',
                              '&:hover': {
                                color: '#0d9488',
                                bgcolor: alpha('#0d9488', 0.1),
                                borderColor: alpha('#0d9488', 0.3),
                                transform: 'scale(1.05)'
                              }
                            }}
                          >
                            <Mail size={15} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Contact Guardian" arrow placement="top">
                          <IconButton aria-label="Contact Guardian"
                            size="small"
onClick={(e) => { e.stopPropagation(); setParentStudent(s) }}
                            sx={{
                              width: 32,
                              height: 32,
                              borderRadius: 1.75,
                              color: 'text.secondary',
                              border: `1px solid ${border}`,
                              transition: 'all 0.15s ease',
                              '&:hover': {
                                color: '#0284c7',
                                bgcolor: alpha('#0284c7', 0.1),
                                borderColor: alpha('#0284c7', 0.3),
                                transform: 'scale(1.05)'
                              }
                            }}
                          >
                            <Phone size={15} />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </TableCell>
                  </TableRow>
                )
              })}

              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 8 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5, maxWidth: 320, mx: 'auto' }}>
                      <Box
                        sx={{
                          width: 48,
                          height: 48,
                          borderRadius: 3,
                          bgcolor: alpha(theme.palette.text.disabled, 0.1),
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: 'text.disabled'
                        }}
                      >
                        <Search size={22} />
                      </Box>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700, color: 'text.primary' }}>
                        No students found
                      </Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.82rem', textAlign: 'center' }}>
                        {isFiltered
                          ? 'No student matches your current search or section filter criteria.'
                          : 'There are currently no students assigned to your faculty profile.'}
                      </Typography>
                      {isFiltered && (
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={handleResetFilters}
                          startIcon={<RotateCcw size={14} />}
                          sx={{ mt: 0.5, borderRadius: 2, fontSize: '0.78rem', textTransform: 'none' }}
                        >
                          Clear Filters
                        </Button>
                      )}
                    </Box>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>

        {/* ── Mobile Student Cards (xs only) ─────────────────────────── */}
        <Box sx={{ display: { xs: 'block', sm: 'none' } }}>
          <Box sx={{
            px: 2,
            py: 1.75,
            bgcolor: headerBg,
            borderBottom: '1px solid',
            borderColor: border,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1
          }}>
            <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7 }}>
              Students
            </Typography>
            <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.72rem', color: 'text.secondary' }}>
              {filtered.length}
            </Typography>
          </Box>

          {filtered.length === 0 ? (
            <Box sx={{ py: 8, px: 3, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5, textAlign: 'center' }}>
              <Box sx={{
                width: 48,
                height: 48,
                borderRadius: 3,
                bgcolor: alpha(theme.palette.text.disabled, 0.1),
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'text.disabled'
              }}>
                <Search size={22} />
              </Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: 'text.primary' }}>
                No students found
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.82rem' }}>
                {isFiltered
                  ? 'No student matches your current search or section filter criteria.'
                  : 'There are currently no students assigned to your faculty profile.'}
              </Typography>
              {isFiltered && (
                <Button
                  size="small"
                  variant="outlined"
                  onClick={handleResetFilters}
                  startIcon={<RotateCcw size={14} />}
                  sx={{ mt: 0.5, borderRadius: 2, fontSize: '0.78rem', textTransform: 'none' }}
                >
                  Clear Filters
                </Button>
              )}
            </Box>
          ) : (
            <Box sx={{ p: 1.25, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {paged.map((s) => {
                const color = getAttendanceColor(s.attendance_pct)

                return (
                  <Card
                    key={s.student_id || s.roll_number || `${s.name}-${s.section_id}`}
                    onClick={() => navigate(`/dashboard/faculty/students/${s.student_id}`)}
                    sx={{
                      p: 1.5,
                      borderRadius: 2,
                      boxShadow: 'none',
                      border: '1px solid',
                      borderColor: border,
                      bgcolor: isDark ? alpha('#fff', 0.015) : 'background.paper',
                      cursor: 'pointer',
                      transition: 'border-color 0.2s ease',
                      '&:hover': { borderColor: isDark ? alpha('#0d9488', 0.5) : alpha('#0d9488', 0.4) }
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Avatar
                        sx={{
                          width: 36,
                          height: 36,
                          bgcolor: isDark ? alpha('#0d9488', 0.15) : alpha('#0d9488', 0.1),
                          color: '#0d9488',
                          border: `1px solid ${isDark ? alpha('#0d9488', 0.3) : alpha('#0d9488', 0.2)}`,
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          letterSpacing: '0.02em',
                          boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                          flexShrink: 0
                        }}
                      >
                        {getInitials(s.name)}
                      </Avatar>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography
                          variant="body2"
                          sx={{
                            fontWeight: 600,
                            fontSize: '0.86rem',
                            color: 'text.primary',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                        >
                          {s.name}
                        </Typography>
                        <Typography
                          variant="caption"
                          sx={{
                            color: 'text.secondary',
                            fontSize: '0.74rem',
                            display: 'block',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                        >
                          {s.email}
                        </Typography>
                      </Box>
                    </Box>

                    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mt: 1.25 }}>
                      <Box
                        sx={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          fontFamily: 'monospace',
                          fontWeight: 600,
                          fontSize: '0.78rem',
                          color: 'text.primary',
                          bgcolor: isDark ? alpha('#fff', 0.04) : '#f1f5f9',
                          px: 1.1,
                          py: 0.45,
                          borderRadius: 1.5,
                          border: '1px solid',
                          borderColor: border,
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {s.roll_number}
                      </Box>
                      <Chip
                        label={formatSectionLabel(s.section_id)}
                        size="small"
                        sx={{
                          height: 24,
                          fontSize: '0.72rem',
                          fontWeight: 600,
                          borderRadius: 1.5,
                          bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9',
                          color: 'text.secondary',
                          border: `1px solid ${border}`
                        }}
                      />
                    </Box>

                    {s.attendance_pct !== undefined ? (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 1.5 }}>
                        <CircleProgress
                          value={Math.round(s.attendance_pct)}
                          maxValue={100}
                          size={34}
                          strokeWidth={3.5}
                          trackColor={isDark ? "rgba(255, 255, 255, 0.2)" : "#e2e8f0"}
                          useGradient={true}
                          gradientColors={
                            s.attendance_pct >= 80
                              ? ['#10b981', '#059669']
                              : s.attendance_pct >= 65
                              ? ['#f59e0b', '#d97706']
                              : ['#ef4444', '#dc2626']
                          }
                        />
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 800, color, fontSize: '0.86rem', lineHeight: 1.1 }}>
                            {s.attendance_pct.toFixed(1)}%
                          </Typography>
                          <Box sx={{ mt: 0.35 }}>
                            <Chip
                              label={s.attendance_pct >= 75 ? 'Good Standing' : 'At Risk (<75%)'}
                              size="small"
                              sx={{
                                height: 20,
                                fontSize: '0.63rem',
                                fontWeight: 600,
                                borderRadius: 1,
                                bgcolor: s.attendance_pct >= 75
                                  ? alpha('#10b981', 0.1)
                                  : alpha('#ef4444', 0.1),
                                color: s.attendance_pct >= 75 ? '#10b981' : '#ef4444'
                              }}
                            />
                          </Box>
                        </Box>
                      </Box>
                    ) : (
                      <Box sx={{ mt: 1.5 }}>
                        <Typography variant="caption" sx={{ color: 'text.disabled' }}>—</Typography>
                      </Box>
                    )}

                    <Box sx={{ display: 'flex', gap: 1, mt: 1.5 }}>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<Mail size={14} />}
                        onClick={(e) => { e.stopPropagation(); handleOpenEmailDialog(s) }}
                        sx={{
                          flex: 1,
                          fontWeight: 600,
                          fontSize: '0.75rem',
                          textTransform: 'none',
                          borderRadius: 2,
                          borderColor: isDark ? alpha('#fff', 0.15) : alpha('#0d9488', 0.3),
                          color: isDark ? alpha('#fff', 0.8) : '#0d9488',
                          '&:hover': { borderColor: '#0d9488', bgcolor: alpha('#0d9488', 0.08), color: '#0d9488' }
                        }}
                      >
                        Email
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<Phone size={14} />}
                        onClick={(e) => { e.stopPropagation(); setParentStudent(s) }}
                        sx={{
                          flex: 1,
                          fontWeight: 600,
                          fontSize: '0.75rem',
                          textTransform: 'none',
                          borderRadius: 2,
                          borderColor: isDark ? alpha('#fff', 0.15) : alpha('#0284c7', 0.3),
                          color: isDark ? alpha('#fff', 0.8) : '#0284c7',
                          '&:hover': { borderColor: '#0284c7', bgcolor: alpha('#0284c7', 0.08), color: '#0284c7' }
                        }}
                      >
                        Guardian
                      </Button>
                    </Box>
                  </Card>
                )
              })}
            </Box>
          )}
        </Box>

        <TablePagination
          component="div"
          count={filtered.length}
          page={page}
          onPageChange={(_, p) => setPage(p)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0) }}
          rowsPerPageOptions={[10, 25, 50]}
          sx={{ borderTop: '1px solid', borderColor: border, bgcolor: headerBg }}
        />

      </Card>
      </Reveal>

      {/* ── Direct Mail Dialog ───────────────────────────────────────── */}
      <Dialog
        open={!!mailStudent}
        onClose={() => setMailStudent(null)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 3,
            p: 0.5,
            bgcolor: isDark ? '#121212' : '#ffffff',
            boxShadow: isDark ? '0 20px 45px rgba(0,0,0,0.7)' : '0 20px 45px rgba(0,0,0,0.1)'
          }
        }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, borderBottom: '1px solid', borderColor: border }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box sx={{ width: 28, height: 28, borderRadius: 1.5, bgcolor: alpha('#0d9488', 0.12), color: '#0d9488', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Mail size={15} />
            </Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Send Email Notice
            </Typography>
          </Box>
          <IconButton onClick={() => setMailStudent(null)} size="small" sx={{ color: 'text.secondary' }}>
            <X size={16} />
          </IconButton>
        </Box>

        <DialogContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {mailStudent && (
            <>
              {/* Recipient & Sender Banner */}
              <Box sx={{ p: 1.75, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}`, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, fontSize: '0.76rem' }}>
                    <strong>To:</strong> {mailStudent.name} &lt;{mailStudent.email}&gt;
                  </Typography>
                  <Chip
                    label={`Roll: ${mailStudent.roll_number}`}
                    size="small"
                    sx={{ height: 20, fontSize: '0.68rem', fontFamily: 'monospace', fontWeight: 600 }}
                  />
                </Box>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, fontSize: '0.74rem' }}>
                  <strong>From:</strong> {facultyName} {facultyEmail ? `<${facultyEmail}>` : ''} (Faculty)
                </Typography>
              </Box>

              {/* Quick Academic Templates */}
              <Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 1 }}>
                  <Sparkles size={13} color="#0d9488" />
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.6 }}>
                    Quick Academic Templates:
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  <Chip
                    label="Attendance Warning (<75%)"
                    size="small"
                    onClick={() => handleApplyTemplate('warning')}
                    sx={{
                      fontSize: '0.72rem',
                      fontWeight: 500,
                      cursor: 'pointer',
                      border: '1px solid',
                      borderColor: activeTemplate === 'warning' ? '#ef4444' : border,
                      bgcolor: activeTemplate === 'warning' ? alpha('#ef4444', 0.15) : 'transparent',
                      color: activeTemplate === 'warning' ? '#ef4444' : 'text.secondary',
                      transition: 'all 0.15s ease',
                      '&:hover': { bgcolor: alpha('#ef4444', 0.12), color: '#ef4444', borderColor: '#ef4444' }
                    }}
                  />
                  <Chip
                    label="Counseling Meeting"
                    size="small"
                    onClick={() => handleApplyTemplate('meeting')}
                    sx={{
                      fontSize: '0.72rem',
                      fontWeight: 500,
                      cursor: 'pointer',
                      border: '1px solid',
                      borderColor: activeTemplate === 'meeting' ? '#0d9488' : border,
                      bgcolor: activeTemplate === 'meeting' ? alpha('#0d9488', 0.15) : 'transparent',
                      color: activeTemplate === 'meeting' ? '#0d9488' : 'text.secondary',
                      transition: 'all 0.15s ease',
                      '&:hover': { bgcolor: alpha('#0d9488', 0.12), color: '#0d9488', borderColor: '#0d9488' }
                    }}
                  />
                  <Chip
                    label="Assignment Notice"
                    size="small"
                    onClick={() => handleApplyTemplate('assignment')}
                    sx={{
                      fontSize: '0.72rem',
                      fontWeight: 500,
                      cursor: 'pointer',
                      border: '1px solid',
                      borderColor: activeTemplate === 'assignment' ? '#0284c7' : border,
                      bgcolor: activeTemplate === 'assignment' ? alpha('#0284c7', 0.15) : 'transparent',
                      color: activeTemplate === 'assignment' ? '#0284c7' : 'text.secondary',
                      transition: 'all 0.15s ease',
                      '&:hover': { bgcolor: alpha('#0284c7', 0.12), color: '#0284c7', borderColor: '#0284c7' }
                    }}
                  />
                </Box>
              </Box>

              {/* Subject */}
              <Box>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 0.5, fontSize: '0.72rem' }}>
                  Subject Line
                </Typography>
                <TextField
                  size="small"
                  fullWidth
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  placeholder="Subject line..."
                  slotProps={{ input: { sx: { borderRadius: 2, fontSize: '0.85rem' } } }}
                />
              </Box>

              {/* Message Body */}
              <Box>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 0.5, fontSize: '0.72rem' }}>
                  Message Content
                </Typography>
                <TextField
                  multiline
                  rows={5}
                  fullWidth
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  placeholder="Write message to student..."
                  slotProps={{ input: { sx: { borderRadius: 2, fontSize: '0.85rem' } } }}
                />
              </Box>
            </>
          )}
        </DialogContent>

        <DialogActions sx={{ p: 2, pt: 0, gap: 1 }}>
          <Button onClick={() => setMailStudent(null)} color="inherit" sx={{ fontWeight: 600, fontSize: '0.8rem', borderRadius: 2 }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            endIcon={<Send size={14} />}
            onClick={handleSendEmail}
            disabled={!emailSubject.trim() || !emailBody.trim()}
            sx={{
              borderRadius: 2,
              fontWeight: 600,
              fontSize: '0.8rem',
              bgcolor: '#0d9488',
              '&:hover': { bgcolor: '#0f766e' },
              '&.Mui-disabled': { bgcolor: alpha('#0d9488', 0.3) }
            }}
          >
            Dispatch Email
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Guardian Contact Dialog ───────────────────────────────────── */}
      <Dialog
        open={!!parentStudent}
        onClose={() => setParentStudent(null)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 3,
            p: 0.5,
            bgcolor: isDark ? '#121212' : '#ffffff',
            boxShadow: isDark ? '0 20px 45px rgba(0,0,0,0.7)' : '0 20px 45px rgba(0,0,0,0.1)'
          }
        }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, borderBottom: '1px solid', borderColor: border }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box sx={{ width: 28, height: 28, borderRadius: 1.5, bgcolor: alpha('#0284c7', 0.12), color: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Phone size={15} />
            </Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
              Guardian Contact
            </Typography>
          </Box>
          <IconButton onClick={() => setParentStudent(null)} size="small" sx={{ color: 'text.secondary' }}>
            <X size={16} />
          </IconButton>
        </Box>
        <DialogContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {parentStudent && (
            <>
              <Box sx={{ p: 1.75, borderRadius: 2, bgcolor: headerBg, border: '1px solid', borderColor: border }}>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  Student: {parentStudent.name}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Roll: {parentStudent.roll_number} · Section: {formatSectionLabel(parentStudent.section_id)} · Attendance: {parentStudent.attendance_pct?.toFixed(1)}%
                </Typography>
              </Box>

              <Card sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: border, boxShadow: 'none' }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Primary Guardian
                </Typography>
                {parentStudent.father_name || parentStudent.father_phone ? (
                  <>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, mt: 0.5 }}>
                      {parentStudent.father_name || 'Guardian'} (Father)
                    </Typography>
                    <Typography
                      variant="body2"
                      component={parentStudent.father_phone ? 'a' : 'span'}
                      href={parentStudent.father_phone ? `tel:${parentStudent.father_phone}` : undefined}
                      color="text.secondary"
                      sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 1, textDecoration: 'none' }}
                    >
                      <Phone size={14} /> {parentStudent.father_phone || 'Not available'}
                    </Typography>
                  </>
                ) : (
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                    Guardian contact details are not on file for this student.
                  </Typography>
                )}
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Mail size={14} /> {parentStudent.email || '—'}
                </Typography>
              </Card>
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0, gap: 1 }}>
          <Button onClick={() => setParentStudent(null)} color="inherit" sx={{ fontWeight: 600, fontSize: '0.8rem', borderRadius: 2 }}>
            Close
          </Button>
          {parentStudent?.father_phone && (
            <Button
              variant="contained"
              startIcon={<PhoneCall size={14} />}
              component="a"
              href={`tel:${parentStudent.father_phone}`}
              sx={{
                borderRadius: 2,
                fontWeight: 600,
                fontSize: '0.8rem',
                bgcolor: '#0284c7',
                '&:hover': { bgcolor: '#0369a1' }
              }}
            >
              Call Guardian
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* ── Snackbar Alert ────────────────────────────────────────── */}
      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={3500}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={() => setSnack(null)} severity="success" sx={{ borderRadius: 2, fontSize: '0.82rem', fontWeight: 500 }}>
          {snack}
        </Alert>
      </Snackbar>
    </Box>
  )
}

export default FacultyStudents
