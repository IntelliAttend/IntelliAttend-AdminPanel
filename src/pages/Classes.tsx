import React, { useMemo, useState } from 'react'
import {
  Box, Typography, Card, Alert, CircularProgress, Chip, TextField, MenuItem,
  Stack, Button, Dialog, DialogTitle, DialogContent, DialogActions,
  Avatar, Tabs, Tab, TablePagination, alpha, useTheme, Select
} from '@mui/material'
import { DataGrid, type GridColDef } from '@mui/x-data-grid'
import {
  Plus, BookOpen, Users, GraduationCap, Clock,
  Layers
} from 'lucide-react'
import {
  useSubjects, useTimetableSlots, useSections, useCreateSection, useDeleteSection,
  useEnrollments, useCreateSubject, useDepartments as useDepartmentRecords,
  type DepartmentRecord,
} from '../hooks/useApi'
import { useNavigate, useLocation } from 'react-router-dom'
import { Reveal } from '@shared/components/Reveal'
import { useTabParam } from '@shared/hooks/useTabParam'
import { useTerminology } from '@hooks/useTerminology'
import { useBatches, usePrograms, useTerms } from '@features/structure/api/useStructure'
import SetupGuide from '@features/structure/components/SetupGuide'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

// FastAPI validation errors are arrays of {msg, loc}; rendering them directly
// as a React child crashes the page. Keep the error surface textual.
const errorText = (err: any, fallback: string): string => {
  const detail = err?.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) return detail.map((d: any) => d?.msg ?? String(d)).join('; ')
  if (detail && typeof detail === 'object') return detail.message ?? detail.error_code ?? fallback
  return err?.message ?? fallback
}

const DEPT_COLORS: Record<string, { color: string; bg: string }> = {
  'CSE': { color: '#0d9488', bg: 'rgba(13, 148, 136, 0.12)' },
  'AIML': { color: '#0284c7', bg: 'rgba(2, 132, 199, 0.12)' },
  'ECE': { color: '#10b981', bg: 'rgba(16, 185, 129, 0.12)' },
  'EEE': { color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.12)' },
  'MECH': { color: '#ef4444', bg: 'rgba(239, 68, 68, 0.12)' },
  'CIVIL': { color: '#6366f1', bg: 'rgba(99, 102, 241, 0.12)' },
}

const getDeptColor = (name: string) => {
  const upper = name.toUpperCase()
  for (const [key, val] of Object.entries(DEPT_COLORS)) {
    if (upper.includes(key)) return val
  }
  return { color: '#71717a', bg: 'rgba(113, 113, 122, 0.12)' }
}

const Classes: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const navigate = useNavigate()
  const location = useLocation()
  const t = useTerminology()
  const { data: programs = [] } = usePrograms()
  const { data: terms = [] } = useTerms()
  const { data: batches = [] } = useBatches()
  const basePath = location.pathname.replace(/\/classes\/?$/, '')

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  const { data: subjects, isLoading: subjectsLoading } = useSubjects()
  const { data: slots, isLoading: slotsLoading } = useTimetableSlots()
  const { data: sections, isLoading: sectionsLoading } = useSections()
  const { data: enrollments, isLoading: enrollmentsLoading } = useEnrollments()
  const createSection = useCreateSection()
  const deleteSection = useDeleteSection()
  const createSubject = useCreateSubject()
  const { data: departmentRecords = [] } = useDepartmentRecords()

  const [activeTab, setActiveTab] = useTabParam(0)
  const [addSectionOpen, setAddSectionOpen] = useState(false)
  const [sectionName, setSectionName] = useState('')
  const [sectionYear, setSectionYear] = useState('2026-27')
  const [sectionSemester, setSectionSemester] = useState('')
  const [sectionProgram, setSectionProgram] = useState('')
  const [sectionTerm, setSectionTerm] = useState('')
  const [sectionBatch, setSectionBatch] = useState('')
  const [sectionError, setSectionError] = useState<string | null>(null)

  const [filterDept, setFilterDept] = useState<string>('All')
  const [filterSection, setFilterSection] = useState<string>('All')
  const [filterDay, setFilterDay] = useState<string>('All')
  const [confirmDeleteSection, setConfirmDeleteSection] = useState<string | null>(null)
  const [subjectSearch, setSubjectSearch] = useState('')
  const [addSubjectOpen, setAddSubjectOpen] = useState(false)
  const [subjectCode, setSubjectCode] = useState('')
  const [subjectName, setSubjectName] = useState('')
  const [subjectCredits, setSubjectCredits] = useState('')
  const [subjectDept, setSubjectDept] = useState('')
  const [subjectShortName, setSubjectShortName] = useState('')
  const [subjectRegulation, setSubjectRegulation] = useState('')
  const [subjectError, setSubjectError] = useState<string | null>(null)

  const [sectionPage, setSectionPage] = useState(0)
  const [sectionRowsPerPage, setSectionRowsPerPage] = useState(20)

  // ── Derived data ────────────────────────────────────────────────

  const departments = useMemo(() => {
    const set = new Set<string>()
    slots?.forEach((s) => { if (s.department) set.add(s.department) })
    return ['All', ...Array.from(set).sort()]
  }, [slots])

  const sectionNames = useMemo(() => {
    const set = new Set<string>()
    slots?.forEach((s) => { if (s.section) set.add(s.section) })
    return ['All', ...Array.from(set).sort()]
  }, [slots])

  const days = useMemo(() => {
    const set = new Set<string>()
    slots?.forEach((s) => { if (s.day_of_week) set.add(s.day_of_week) })
    return ['All', ...DAYS.filter((d) => set.has(d))]
  }, [slots])

  // ── Section metrics ─────────────────────────────────────────────

  const sectionMetrics = useMemo(() => {
    if (!sections) return { total: 0, totalStudents: 0, byYear: {} as Record<string, number> }
    const byYear: Record<string, number> = {}
    let totalStudents = 0
    sections.forEach((s) => {
      totalStudents += s.student_count || 0
      byYear[s.academic_year] = (byYear[s.academic_year] || 0) + 1
    })
    return { total: sections.length, totalStudents, byYear }
  }, [sections])

  const filteredSections = useMemo(() => {
    return (sections || []).filter((s) => {
      if (filterSection !== 'All' && s.name !== filterSection) return false
      return true
    })
  }, [sections, filterSection])

  const paginatedSections = useMemo(() => {
    return filteredSections.slice(sectionPage * sectionRowsPerPage, sectionPage * sectionRowsPerPage + sectionRowsPerPage)
  }, [filteredSections, sectionPage, sectionRowsPerPage])

  // ── Subject metrics ─────────────────────────────────────────────

  const subjectMetrics = useMemo(() => {
    if (!subjects) return { total: 0, byDept: {} as Record<string, number> }
    const byDept: Record<string, number> = {}
    subjects.forEach((s: any) => {
      const dept = s.department || 'Unassigned'
      byDept[dept] = (byDept[dept] || 0) + 1
    })
    return { total: subjects.length, byDept }
  }, [subjects])

  // ── Slot metrics ────────────────────────────────────────────────

  const slotMetrics = useMemo(() => {
    if (!slots) return { total: 0, byDay: {} as Record<string, number> }
    const byDay: Record<string, number> = {}
    slots.forEach((s) => {
      if (s.day_of_week) byDay[s.day_of_week] = (byDay[s.day_of_week] || 0) + 1
    })
    return { total: slots.length, byDay }
  }, [slots])

  const slotRows = useMemo(() => {
    return (slots || []).filter((s) => {
      if (filterDept !== 'All' && s.department !== filterDept) return false
      if (filterSection !== 'All' && s.section !== filterSection) return false
      if (filterDay !== 'All' && s.day_of_week !== filterDay) return false
      return true
    }).map((s) => ({ ...s, id: s.id }))
  }, [slots, filterDept, filterSection, filterDay])

  // ── Enrollment metrics ──────────────────────────────────────────

  const enrollmentMetrics = useMemo(() => {
    if (!enrollments) return { total: 0, active: 0, dropped: 0, byCourse: {} as Record<string, number> }
    const byCourse: Record<string, number> = {}
    let active = 0
    let dropped = 0
    enrollments.forEach((e: any) => {
      if (e.status === 'active') active++
      else dropped++
      const course = e.course_code || e.course_name || 'Unknown'
      byCourse[course] = (byCourse[course] || 0) + 1
    })
    return { total: enrollments.length, active, dropped, byCourse }
  }, [enrollments])

  // ── Handlers ────────────────────────────────────────────────────

  const handleCreateSection = async () => {
    if (!sectionName.trim()) return
    setSectionError(null)
    try {
      await createSection.mutateAsync({
        name: sectionName.trim(),
        academic_year: sectionYear,
        semester: sectionSemester,
        program_id: sectionProgram || undefined,
        term_id: sectionTerm || undefined,
        batch_id: sectionBatch ? Number(sectionBatch) : undefined,
      })
      setAddSectionOpen(false)
      setSectionName('')
    } catch (err: any) {
      setSectionError(errorText(err, 'Failed to create section'))
    }
  }

  const handleCreateSubject = async () => {
    if (!subjectCode.trim() || !subjectName.trim()) return
    setSubjectError(null)
    try {
      await createSubject.mutateAsync({
        code: subjectCode.trim().toUpperCase(),
        name: subjectName.trim(),
        credits: subjectCredits ? Number(subjectCredits) : null,
        department_id: subjectDept || undefined,
        short_name: subjectShortName.trim() || undefined,
        regulation_code: subjectRegulation.trim() || undefined,
      })
      setAddSubjectOpen(false)
      setSubjectCode('')
      setSubjectName('')
      setSubjectCredits('')
      setSubjectDept('')
      setSubjectShortName('')
      setSubjectRegulation('')
    } catch (err: any) {
      setSubjectError(errorText(err, 'Failed to create course'))
    }
  }

  const handleDeleteSection = async (id: string) => {
    try {
      await deleteSection.mutateAsync(id)
      setConfirmDeleteSection(null)
    } catch (err: any) {
      alert(errorText(err, 'Failed to delete section'))
    }
  }

  // ── Column definitions for DataGrid tabs ────────────────────────

  const slotColumns: GridColDef[] = [
    { field: 'subject_code', headerName: 'Code', flex: 0.8, minWidth: 80 },
    { field: 'subject_name', headerName: 'Subject', flex: 1.5, minWidth: 150 },
    { field: 'department', headerName: 'Dept', flex: 1, minWidth: 100 },
    { field: 'section', headerName: 'Section', flex: 0.8, minWidth: 80 },
    { field: 'class_teacher', headerName: 'Teacher', flex: 1.5, minWidth: 150 },
    { field: 'room', headerName: 'Room', flex: 0.8, minWidth: 80 },
    {
      field: 'day_of_week', headerName: 'Day', flex: 0.9, minWidth: 90,
      renderCell: (params) => (
        <Chip label={params.value} size="small" variant="outlined" sx={{ textTransform: 'capitalize', fontSize: '0.72rem' }} />
      ),
    },
    { field: 'start_time', headerName: 'Start', flex: 0.7, minWidth: 70 },
    { field: 'end_time', headerName: 'End', flex: 0.7, minWidth: 70 },
  ]

  const enrollmentColumns: GridColDef[] = [
    { field: 'student', headerName: 'Student', flex: 1.5, minWidth: 160 },
    { field: 'course', headerName: 'Course', flex: 1, minWidth: 100 },
    { field: 'section', headerName: 'Section', flex: 1, minWidth: 100 },
    {
      field: 'status', headerName: 'Status', flex: 0.8, minWidth: 90,
      renderCell: (params) => (
        <Chip
          label={params.value}
          size="small"
          sx={{
            textTransform: 'capitalize',
            fontWeight: 500,
            fontSize: '0.68rem',
            bgcolor: params.value === 'active' ? alpha('#10b981', 0.12) : alpha('#71717a', 0.12),
            color: params.value === 'active' ? '#10b981' : '#71717a',
            border: 'none'
          }}
        />
      ),
    },
  ]

  const enrollmentRows = useMemo(() => {
    return (enrollments || []).map((e: any, idx: number) => ({
      id: e.id || idx,
      student: e.student_name || e.student_id,
      course: e.course_code || e.course_name,
      section: e.section_id,
      status: e.status,
    }))
  }, [enrollments])

  const METRIC_CARDS = [
    { label: 'Sections', key: 'total', icon: <Layers size={18} />, color: '#0d9488', value: sectionMetrics.total },
    { label: 'Students', key: 'students', icon: <Users size={18} />, color: '#10b981', value: sectionMetrics.totalStudents },
    { label: 'Subjects', key: 'subjects', icon: <BookOpen size={18} />, color: '#6366f1', value: subjectMetrics.total },
    { label: 'Timetable Slots', key: 'slots', icon: <Clock size={18} />, color: '#f59e0b', value: slotMetrics.total },
    { label: 'Enrollments', key: 'enrollments', icon: <GraduationCap size={18} />, color: '#0284c7', value: enrollmentMetrics.total },
  ]

  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* ── Page Header ──────────────────────────────────────────────── */}
      <Reveal as="div" delay={0.05} y={9}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>
            {t.programs} &amp; {t.sections}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontSize: '0.84rem' }}>
            Manage departmental cohorts, course offerings, lecture timetables, and student enrollments.
          </Typography>
        </Box>
      </Box>
      </Reveal>

      <SetupGuide
        required={['campus', 'course']}
        contextLine="Sections and subjects belong to a course. Create the campus and the course first — then add sections and subjects here."
      />

      {/* ── Global Metrics Strip ─────────────────────────────────────── */}
      <Reveal as="div" delay={0.12} y={9}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(5, 1fr)' }, gap: 2 }}>
        {METRIC_CARDS.map((m) => (
          <Card
            key={m.key}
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
      </Reveal>

      {/* ── Tabs Navigation ──────────────────────────────────────────── */}
      <Reveal as="div" delay={0.19} y={9}>
      <Box sx={{ borderBottom: '1px solid', borderColor: border }}>
        <Tabs
          value={activeTab}
          onChange={(_, v) => setActiveTab(v)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            minHeight: 38,
            '& .MuiTab-root': {
              textTransform: 'none',
              fontWeight: 500,
              fontSize: '0.82rem',
              minHeight: 38,
              py: 0.5,
              px: 2,
              color: 'text.secondary',
              '&.Mui-selected': { color: `${brandTeal} !important`, fontWeight: 600 }
            },
            '& .MuiTabs-indicator': { height: 2, bgcolor: brandTeal },
          }}
        >
          <Tab label="Sections" icon={<Layers size={15} />} iconPosition="start" />
          <Tab label={t.programs} icon={<BookOpen size={15} />} iconPosition="start" />
          <Tab label="Timetable" icon={<Clock size={15} />} iconPosition="start" />
          <Tab label="Enrollments" icon={<GraduationCap size={15} />} iconPosition="start" />
        </Tabs>
      </Box>
      </Reveal>

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* SECTIONS TAB                                                  */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      {activeTab === 0 && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          {/* Section Overview by Academic Year */}
          {Object.keys(sectionMetrics.byYear).length > 0 && (
            <Card sx={{ p: 2, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 1.5, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Distribution by Academic Year
              </Typography>
              <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                {Object.entries(sectionMetrics.byYear).sort().map(([year, count]) => (
                  <Box key={year} sx={{ px: 2, py: 1.25, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}`, minWidth: 120 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', fontWeight: 500 }}>{year}</Typography>
                    <Typography variant="subtitle1" sx={{ fontWeight: 700, mt: 0.25, color: brandTeal }}>
                      {count} <Typography component="span" variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>sections</Typography>
                    </Typography>
                  </Box>
                ))}
              </Box>
            </Card>
          )}

          {/* Filter + Add Toolbar */}
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
            <Select
              size="small"
              value={filterSection}
              onChange={(e) => { setFilterSection(e.target.value); setSectionPage(0); }}
              displayEmpty
              sx={{
                minWidth: 180,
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
              <MenuItem value="All" sx={{ fontSize: '0.8rem' }}>All Sections</MenuItem>
              {sections?.map((s) => (
                <MenuItem key={s.id} value={s.name} sx={{ fontSize: '0.8rem' }}>
                  Section: {s.name}
                </MenuItem>
              ))}
            </Select>

            <Button
              variant="contained"
              size="small"
              startIcon={<Plus size={15} />}
              onClick={() => setAddSectionOpen(true)}
              sx={{
                borderRadius: 2,
                fontWeight: 500,
                fontSize: '0.78rem',
                bgcolor: brandTeal,
                '&:hover': { bgcolor: '#0f766e' }
              }}
            >
              Add Section
            </Button>
          </Box>

          {/* Section Cards */}
          {sectionsLoading && (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 8 }}>
              <CircularProgress size={28} />
            </Box>
          )}

          {filteredSections.length === 0 && !sectionsLoading && (
            <Box sx={{ py: 8, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">No sections found matching criteria.</Typography>
            </Box>
          )}

          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(auto-fill, minmax(260px, 1fr))' }, gap: 2 }}>
            {paginatedSections.map((section) => {
              const deptColor = getDeptColor(section.name)
              return (
                <Card
                  key={section.id}
                  onClick={() => navigate(`${basePath}/classes/${section.id}`)}
                  sx={{
                    p: 2,
                    borderRadius: 2.5,
                    boxShadow: 'none',
                    border: '1px solid',
                    borderColor: border,
                    bgcolor: isDark ? '#121212' : '#ffffff',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    '&:hover': {
                      borderColor: deptColor.color,
                      transform: 'translateY(-2px)',
                      bgcolor: isDark ? '#18181b' : '#fafafa'
                    },
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
                    <Avatar sx={{ width: 38, height: 38, borderRadius: 2, bgcolor: deptColor.bg, color: deptColor.color, fontSize: '0.8rem', fontWeight: 600 }}>
                      {section.name.slice(0, 3).toUpperCase()}
                    </Avatar>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.88rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'text.primary' }}>
                        {section.name}
                      </Typography>
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.72rem' }}>
                        {section.semester} Semester · {section.academic_year}
                      </Typography>
                    </Box>
                  </Box>

                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', pt: 1.5, borderTop: '1px solid', borderColor: border }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Users size={13} color="#10b981" />
                      <Typography variant="caption" sx={{ fontWeight: 500, color: '#10b981', fontSize: '0.74rem' }}>
                        {section.student_count || 0} Enrolled
                      </Typography>
                    </Box>
                    <Typography variant="caption" sx={{ color: brandTeal, fontWeight: 500, fontSize: '0.72rem' }}>
                      View Class →
                    </Typography>
                  </Box>
                </Card>
              )
            })}
          </Box>

          <TablePagination
            component="div"
            count={filteredSections.length}
            page={sectionPage}
            onPageChange={(_, newPage) => setSectionPage(newPage)}
            rowsPerPage={sectionRowsPerPage}
            onRowsPerPageChange={(e) => { setSectionRowsPerPage(parseInt(e.target.value, 10)); setSectionPage(0); }}
            sx={{ borderTop: '1px solid', borderColor: border, bgcolor: headerBg }}
          />

          {/* Add Section Dialog */}
          <Dialog
            open={addSectionOpen}
            onClose={() => setAddSectionOpen(false)}
            maxWidth="sm"
            fullWidth
            PaperProps={{ sx: { borderRadius: 2.5, p: 0.5, bgcolor: isDark ? '#121212' : '#ffffff' } }}
          >
            <DialogTitle sx={{ fontWeight: 600, fontSize: '1.05rem', pb: 1, pt: 2, px: 3 }}>
              Add Academic Section
            </DialogTitle>
            <DialogContent sx={{ px: 3 }}>
              {sectionError && <Alert severity="error" sx={{ mb: 2, borderRadius: 1.5, fontSize: '0.8rem' }}>{sectionError}</Alert>}
              <Stack spacing={2} sx={{ mt: 1 }}>
                <TextField label="Section Identifier" value={sectionName} onChange={(e) => setSectionName(e.target.value)}
                  fullWidth required placeholder="e.g. CSE-A, ECE-1" size="small" slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.84rem' } } }} />
                <TextField label="Academic Year" value={sectionYear} onChange={(e) => setSectionYear(e.target.value)}
                  fullWidth placeholder="e.g. 2026-27" size="small" slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.84rem' } } }} />
                <Select value={sectionProgram} onChange={(e) => setSectionProgram(e.target.value)} fullWidth size="small" displayEmpty>
                  <MenuItem value="">No {t.program.toLowerCase()} assigned</MenuItem>
                  {programs.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
                </Select>
                <Select value={sectionTerm} onChange={(e) => { setSectionTerm(e.target.value); const term = terms.find(x => x.id === e.target.value); if (term) setSectionSemester(term.semester); }} fullWidth size="small" displayEmpty>
                  <MenuItem value="">No {t.term.toLowerCase()} assigned</MenuItem>
                  {terms.map((term) => <MenuItem key={term.id} value={term.id}>{term.academic_year} {term.semester}</MenuItem>)}
                </Select>
                <Select value={sectionBatch} onChange={(e) => setSectionBatch(e.target.value)} fullWidth size="small" displayEmpty>
                  <MenuItem value="">No intake batch</MenuItem>
                  {batches.map((b) => <MenuItem key={b.id} value={String(b.id)}>{b.code} · {b.name}</MenuItem>)}
                </Select>
                <TextField label={t.term} value={sectionSemester} onChange={(e) => setSectionSemester(e.target.value)} fullWidth size="small" helperText="Defaults from the selected term, editable" />
              </Stack>
            </DialogContent>
            <DialogActions sx={{ p: 2, px: 3 }}>
              <Button onClick={() => setAddSectionOpen(false)} color="inherit" sx={{ fontWeight: 500, fontSize: '0.8rem' }}>Cancel</Button>
              <Button onClick={handleCreateSection} variant="contained" disabled={!sectionName.trim() || createSection.isPending} sx={{ fontWeight: 500, borderRadius: 2, px: 3, fontSize: '0.8rem', bgcolor: brandTeal, '&:hover': { bgcolor: '#0f766e' } }}>
                {createSection.isPending ? 'Creating...' : 'Create Section'}
              </Button>
            </DialogActions>
          </Dialog>

          {/* Delete Confirmation */}
          <Dialog open={!!confirmDeleteSection} onClose={() => setConfirmDeleteSection(null)} maxWidth="xs" PaperProps={{ sx: { borderRadius: 2.5, bgcolor: isDark ? '#121212' : '#ffffff' } }}>
            <DialogTitle sx={{ fontWeight: 600, fontSize: '1rem', pb: 1, pt: 2, px: 3 }}>Delete Section?</DialogTitle>
            <DialogContent sx={{ px: 3 }}>
              <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.82rem' }}>This section must have no active student enrollments to be deleted.</Typography>
            </DialogContent>
            <DialogActions sx={{ p: 2, px: 3 }}>
              <Button onClick={() => setConfirmDeleteSection(null)} color="inherit" sx={{ fontSize: '0.8rem' }}>Cancel</Button>
              <Button onClick={() => handleDeleteSection(confirmDeleteSection!)} variant="contained" color="error"
                disabled={deleteSection.isPending} sx={{ fontWeight: 500, borderRadius: 2, px: 3, fontSize: '0.8rem' }}>
                {deleteSection.isPending ? 'Deleting...' : 'Delete'}
              </Button>
            </DialogActions>
          </Dialog>
        </Box>
      )}

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* SUBJECTS TAB                                                  */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      {activeTab === 1 && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          {/* Search Bar */}
          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
            <TextField
              size="small"
              placeholder="Search subjects by name, code, or department..."
              value={subjectSearch}
              onChange={(e) => setSubjectSearch(e.target.value)}
              sx={{
                flex: 1,
                '& .MuiOutlinedInput-root': {
                  borderRadius: 2,
                  fontSize: '0.84rem',
                  bgcolor: isDark ? '#121212' : '#ffffff'
                }
              }}
            />
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem', whiteSpace: 'nowrap' }}>
              {subjects?.length || 0} total
            </Typography>
            <Button
              variant="contained"
              size="small"
              startIcon={<Plus size={15} />}
              onClick={() => setAddSubjectOpen(true)}
              sx={{ flexShrink: 0, borderRadius: 2, fontSize: '0.78rem', bgcolor: brandTeal, '&:hover': { bgcolor: '#0f766e' } }}
            >
              Add Course
            </Button>
          </Box>

          {/* Subject List */}
          <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', overflow: 'hidden' }}>
            {subjectsLoading && (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 8 }}>
                <CircularProgress size={28} />
              </Box>
            )}

            {!subjectsLoading && (!subjects || subjects.length === 0) && (
              <Box sx={{ py: 8, textAlign: 'center' }}>
                <Typography variant="body2" color="text.secondary">No subjects found in catalog.</Typography>
              </Box>
            )}

            {!subjectsLoading && subjects && subjects.length > 0 && (
              <Box sx={{ p: 2, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.25 }}>
                {(subjects || [])
                  .filter((subject: any) => {
                    if (!subjectSearch) return true
                    const q = subjectSearch.toLowerCase()
                    const name = (subject.name || subject.subject_name || '').toLowerCase()
                    const code = (subject.code || subject.subject_code || '').toLowerCase()
                    const dept = (subject.department || '').toLowerCase()
                    return name.includes(q) || code.includes(q) || dept.includes(q)
                  })
                  .map((subject: any, idx: number) => {
                    const deptColor = getDeptColor(subject.department || '')
                    return (
                      <Box
                        key={subject.code || subject.id || idx}
                        sx={{
                          p: 1.5,
                          borderRadius: 2,
                          bgcolor: isDark ? '#18181b' : '#fafafa',
                          border: '1px solid',
                          borderColor: border,
                          transition: 'all 0.12s',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 1.5,
                          '&:hover': { borderColor: brandTeal, bgcolor: isDark ? '#202024' : '#f1f5f9' }
                        }}
                      >
                        <Avatar sx={{ width: 34, height: 34, borderRadius: 1.5, bgcolor: deptColor.bg, color: deptColor.color, flexShrink: 0, fontSize: '0.72rem', fontWeight: 600 }}>
                          {subject.code || subject.subject_code || '?'}
                        </Avatar>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography variant="body2" noWrap sx={{ fontWeight: 600, fontSize: '0.84rem', color: 'text.primary' }}>
                            {subject.name || subject.subject_name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                            {subject.department || 'General'}
                          </Typography>
                        </Box>
                        {subject.credits != null && (
                          <Chip label={`${subject.credits} Credits`} size="small" sx={{ height: 20, fontSize: '0.66rem', fontWeight: 500 }} />
                        )}
                      </Box>
                    )
                  })}
              </Box>
            )}
          </Card>

          {/* Add Course Dialog */}
          <Dialog
            open={addSubjectOpen}
            onClose={() => setAddSubjectOpen(false)}
            maxWidth="sm"
            fullWidth
            PaperProps={{ sx: { borderRadius: 2.5, p: 0.5, bgcolor: isDark ? '#121212' : '#ffffff' } }}
          >
            <DialogTitle sx={{ fontWeight: 600, fontSize: '1.05rem', pb: 1, pt: 2, px: 3 }}>
              Add Course / Subject
            </DialogTitle>
            <DialogContent sx={{ px: 3 }}>
              {subjectError && <Alert severity="error" sx={{ mb: 2, borderRadius: 1.5, fontSize: '0.8rem' }}>{subjectError}</Alert>}
              <Stack spacing={2} sx={{ mt: 1 }}>
                <TextField label="Course code" value={subjectCode} onChange={(e) => setSubjectCode(e.target.value)}
                  fullWidth required size="small" placeholder="e.g. CSE101" slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.84rem' } } }} />
                <TextField label="Course name" value={subjectName} onChange={(e) => setSubjectName(e.target.value)}
                  fullWidth required size="small" placeholder="e.g. Introduction to Programming" slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.84rem' } } }} />
                <TextField label="Credits" type="number" value={subjectCredits} onChange={(e) => setSubjectCredits(e.target.value)}
                  fullWidth size="small" slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.84rem' } } }} />
                <TextField select label={`${t.department} / Wing`} value={subjectDept} onChange={(e) => setSubjectDept(e.target.value)}
                  fullWidth size="small" helperText="Optional — links the course to a real tenant department">
                  <MenuItem value="">None</MenuItem>
                  {departmentRecords.map((d: DepartmentRecord) => (
                    <MenuItem key={d.id} value={d.id}>{d.name} ({d.code})</MenuItem>
                  ))}
                </TextField>
                <Stack direction="row" spacing={2}>
                  <TextField label="Short name" value={subjectShortName} onChange={(e) => setSubjectShortName(e.target.value)}
                    fullWidth size="small" placeholder="e.g. PPS" />
                  <TextField label="Regulation code" value={subjectRegulation} onChange={(e) => setSubjectRegulation(e.target.value)}
                    fullWidth size="small" placeholder="e.g. R22" />
                </Stack>
              </Stack>
            </DialogContent>
            <DialogActions sx={{ p: 2, px: 3 }}>
              <Button onClick={() => setAddSubjectOpen(false)} color="inherit" sx={{ fontWeight: 500, fontSize: '0.8rem' }}>Cancel</Button>
              <Button onClick={handleCreateSubject} variant="contained"
                disabled={!subjectCode.trim() || !subjectName.trim() || createSubject.isPending}
                sx={{ fontWeight: 500, borderRadius: 2, px: 3, fontSize: '0.8rem', bgcolor: brandTeal, '&:hover': { bgcolor: '#0f766e' } }}>
                {createSubject.isPending ? 'Creating...' : 'Create Course'}
              </Button>
            </DialogActions>
          </Dialog>
        </Box>
      )}

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* TIMETABLE TAB                                                 */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      {activeTab === 2 && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          {/* Filters Bar */}
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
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
              value={filterSection}
              onChange={(e) => setFilterSection(e.target.value)}
              displayEmpty
              sx={{
                minWidth: 150,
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
              {sectionNames.map((s) => (
                <MenuItem key={s} value={s} sx={{ fontSize: '0.8rem' }}>
                  {s === 'All' ? 'All Sections' : `Section ${s}`}
                </MenuItem>
              ))}
            </Select>

            <Select
              size="small"
              value={filterDay}
              onChange={(e) => setFilterDay(e.target.value)}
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
              {days.map((d) => (
                <MenuItem key={d} value={d} sx={{ fontSize: '0.8rem' }}>
                  {d === 'All' ? 'All Days' : d}
                </MenuItem>
              ))}
            </Select>

            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem', ml: 'auto' }}>
              {slotRows.length} slots
            </Typography>
          </Box>

          {/* DataGrid */}
          <Card sx={{ height: 520, width: '100%', borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', overflow: 'hidden' }}>
            <DataGrid
              rows={slotRows}
              columns={slotColumns}
              loading={slotsLoading}
              initialState={{ pagination: { paginationModel: { page: 0, pageSize: 20 } } }}
              pageSizeOptions={[10, 20, 50]}
              disableRowSelectionOnClick
              sx={{
                border: 'none',
                '& .MuiDataGrid-columnHeaders': { bgcolor: headerBg, borderBottom: '1px solid', borderColor: border },
                '& .MuiDataGrid-cell': { borderBottom: '1px solid', borderColor: border, fontSize: '0.82rem' }
              }}
            />
          </Card>
        </Box>
      )}

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* ENROLLMENTS TAB                                               */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      {activeTab === 3 && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          {/* Enrollment summary */}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2 }}>
            <Card sx={{ p: 2, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Box sx={{ p: 1, borderRadius: 2, bgcolor: alpha(brandTeal, 0.12), color: brandTeal }}><GraduationCap size={20} /></Box>
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1 }}>{enrollmentMetrics.total}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>Total Enrollments</Typography>
              </Box>
            </Card>
            <Card sx={{ p: 2, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Box sx={{ p: 1, borderRadius: 2, bgcolor: alpha('#10b981', 0.12), color: '#10b981' }}><Users size={20} /></Box>
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1, color: '#10b981' }}>{enrollmentMetrics.active}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>Active</Typography>
              </Box>
            </Card>
            <Card sx={{ p: 2, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Box sx={{ p: 1, borderRadius: 2, bgcolor: alpha('#ef4444', 0.12), color: '#ef4444' }}><Users size={20} /></Box>
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1, color: '#ef4444' }}>{enrollmentMetrics.dropped}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>Dropped</Typography>
              </Box>
            </Card>
          </Box>

          {/* DataGrid */}
          <Card sx={{ height: 520, width: '100%', borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', overflow: 'hidden' }}>
            <DataGrid
              rows={enrollmentRows}
              columns={enrollmentColumns}
              loading={enrollmentsLoading}
              initialState={{ pagination: { paginationModel: { page: 0, pageSize: 20 } } }}
              pageSizeOptions={[10, 20, 50]}
              disableRowSelectionOnClick
              sx={{
                border: 'none',
                '& .MuiDataGrid-columnHeaders': { bgcolor: headerBg, borderBottom: '1px solid', borderColor: border },
                '& .MuiDataGrid-cell': { borderBottom: '1px solid', borderColor: border, fontSize: '0.82rem' }
              }}
            />
          </Card>
        </Box>
      )}
    </Box>
  )
}

export default Classes
