import { useEffect, useMemo, useState, useRef } from 'react'
import { useQueries } from '@tanstack/react-query'
import {
  Box, Typography, Card, Chip, alpha, useTheme, IconButton, Tooltip, Avatar,
  Skeleton, Checkbox, TextField, MenuItem, Button, Dialog, DialogContent, DialogActions,
  Snackbar, Alert
} from '@mui/material'
import {
  Mail, Phone, PhoneCall, Send, X, UserX, CheckCircle2, Sparkles, Pencil, Calendar, ArrowRight
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { DayPicker } from 'react-day-picker'
import 'react-day-picker/dist/style.css'
import { motion } from 'framer-motion'
import { useFacultySessionHistory, useFacultyStudents, useFacultyProfile, useFacultyAssignedSections } from '../hooks/useFaculty'
import type { FacultyStudent, SessionRecord } from '../types'
import apiClient from '@config/apiClient'
import { useAuthStore } from '@store/authStore'
import { formatSectionLabel } from '@shared/utils/sectionLabel'
import {
  readFacultyFollowups as readFollowups,
  persistFacultyFollowups as persistFollowups,
  type FacultyFollowup as Followup,
} from '@shared/utils/facultyFollowups'

const getInitials = (name?: string): string => {
  if (!name) return 'ST'
  const parts = name.trim().split(/\s+/)
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

// Same local "today" convention as the Faculty Dashboard's Today's Absentees
// card (browser-local en-IN dd/mm/yyyy string comparison against started_at).
const todayStr = () => new Date().toLocaleDateString('en-IN', { year: 'numeric', month: '2-digit', day: '2-digit' })
const toDayKey = (iso?: string | null): string => {
  if (!iso) return ''
  const d = new Date(iso)
  return isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { year: 'numeric', month: '2-digit', day: '2-digit' })
}

interface AbsenteeEntry {
  student_id: string
  name: string
  roll_number: string
  email: string
  phone: string
  father_name?: string
  father_phone?: string
  section_id: string
  course_code: string
  subject_name?: string
}

interface AbsenceRecord {
  student_id?: string
  student_name?: string
  name?: string
  roll_number?: string
  roll?: string
  email?: string
  phone?: string
  status?: string
  course_code?: string
  section_id?: string
}

interface AbsenceSummary {
  records?: AbsenceRecord[]
  course_code?: string
  section_id?: string
}

type TemplateKey = 'warning' | 'meeting' | 'assignment'

// Preset remark options shown in the per-student remark dropdown. The last
// option routes to a free-text input; all values are stored in the same
// existing followup.remark string state (frontend-only persistence).
const REMARK_OPTIONS = [
  'Student contacted',
  'Parent contacted',
  'Student sick',
  'Parent informed',
  'Medical reason',
  'Personal reason',
  'No response',
]
const REMARK_CUSTOM = 'Custom'

/* ── Zero Layout Shift Skeleton ── */
const FacultyAbsenteesSkeleton = ({ isDark }: { isDark: boolean }) => {
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box>
          <Skeleton variant="text" width={220} height={34} sx={{ borderRadius: 1 }} />
          <Skeleton variant="text" width={320} height={20} sx={{ mt: 0.5, borderRadius: 1 }} />
        </Box>
        <Box sx={{ display: 'flex', gap: 1.5 }}>
          <Skeleton variant="rounded" width={140} height={64} sx={{ borderRadius: 2.5 }} />
          <Skeleton variant="rounded" width={140} height={64} sx={{ borderRadius: 2.5 }} />
        </Box>
      </Box>
      <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden' }}>
        <Box sx={{ p: 2, bgcolor: isDark ? alpha('#fff', 0.025) : '#f8fafc', borderBottom: '1px solid', borderColor: border }}>
          <Skeleton variant="text" width="35%" height={24} />
        </Box>
        <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {[...Array(5)].map((_, i) => (
            <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 1 }}>
              <Skeleton variant="circular" width={36} height={36} />
              <Box sx={{ flexGrow: 1 }}>
                <Skeleton variant="text" width="30%" height={20} />
                <Skeleton variant="text" width="22%" height={16} />
              </Box>
              <Skeleton variant="rounded" width={90} height={26} sx={{ borderRadius: 1 }} />
              <Skeleton variant="rounded" width={80} height={24} sx={{ borderRadius: 1 }} />
              <Skeleton variant="rounded" width={100} height={34} sx={{ borderRadius: 1 }} />
              <Skeleton variant="rounded" width={70} height={30} sx={{ borderRadius: 1 }} />
            </Box>
          ))}
        </Box>
      </Card>
    </Box>
  )
}

const FacultyAbsentees = () => {
  const navigate = useNavigate()
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const brandTeal = '#0d9488'
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const headerBg = isDark ? alpha('#fff', 0.025) : '#f8fafc'

  // Shared compact width for the remark dropdown / custom input / static custom
  // display — reduced horizontal width on sm+ while staying row-filling on xs.
  const remarkControlSx = { flex: { xs: 1, sm: '0 0 auto' }, width: { xs: 'auto', sm: 300 }, minWidth: 0 }

  // Shared "view student details" arrow pinned to the far right of a remark row.
  // The selected absentee date travels via router state so StudentDetail can show
  // the called pill for the exact same date the faculty was viewing.
  const StudentDetailsArrow = ({ studentId, name, followupDateKey }: { studentId: string; name?: string; followupDateKey: string }) => (
    <Tooltip title="View student details" arrow placement="top">
      <IconButton
        size="small"
        aria-label={`View details for ${name || studentId}`}
        onClick={(e) => {
          e.stopPropagation()
          navigate(`/dashboard/faculty/students/${studentId}`, { state: { followupDateKey } })
        }}
        sx={{
          flexShrink: 0,
          ml: 'auto',
          width: 32,
          height: 32,
          borderRadius: 1.75,
          color: 'text.secondary',
          border: `1px solid ${border}`,
          '&:hover': { color: brandTeal, bgcolor: alpha(brandTeal, 0.1), borderColor: alpha(brandTeal, 0.3) },
        }}
      >
        <ArrowRight size={16} />
      </IconButton>
    </Tooltip>
  )

  const user = useAuthStore((s) => s.user)
  const facultyKey = user?.uid || user?.email || ''

  const { data: sessionData, isLoading: sessionsLoading } = useFacultySessionHistory(200, 0)
  const { data: rosterStudents = [], isLoading: studentsLoading } = useFacultyStudents()
  const { data: profile } = useFacultyProfile()
  const { data: assignedSections = [] } = useFacultyAssignedSections()

  const facultyName = profile?.profile?.name || profile?.name || profile?.full_name || 'Faculty'
  const facultyEmail = profile?.profile?.email || profile?.email || ''
  const facultyDept = profile?.profile?.department || profile?.department || ''

  const [mailAbsentee, setMailAbsentee] = useState<AbsenteeEntry | null>(null)
  const [contactAbsentee, setContactAbsentee] = useState<AbsenteeEntry | null>(null)
  const [snack, setSnack] = useState<string | null>(null)
  const [emailSubject, setEmailSubject] = useState('')
  const [emailBody, setEmailBody] = useState('')
  const [activeTemplate, setActiveTemplate] = useState<TemplateKey | null>(null)

  // Selectable date — the absentee list always reflects the exact selected date
  // (defaults to today). Picked via the calendar icon next to the filters.
  const [selectedDate, setSelectedDate] = useState<Date | null>(null)
  const [datePickerOpen, setDatePickerOpen] = useState(false)
  const dateKey = useMemo(() => {
    return selectedDate
      ? selectedDate.toLocaleDateString('en-IN', { year: 'numeric', month: '2-digit', day: '2-digit' })
      : todayStr()
  }, [selectedDate])
  const displayDateStr = useMemo(() => {
    const d = selectedDate ?? new Date()
    return d.toLocaleDateString('en-US', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })
  }, [selectedDate])

  // KPI label reacts to the selected date: "ABSENT TODAY" on the current day,
  // otherwise "ABSENT ON <short date>" for any other picked date.
  const kpiCaption = useMemo(() => {
    const chosen = selectedDate ?? new Date()
    const today = new Date()
    const isToday =
      chosen.getFullYear() === today.getFullYear() &&
      chosen.getMonth() === today.getMonth() &&
      chosen.getDate() === today.getDate()
    if (isToday) return 'Absent Today'
    return `Absent on ${chosen.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}`
  }, [selectedDate])

  const [followups, setFollowups] = useState<Record<string, Followup>>(() => readFollowups(facultyKey, dateKey))

  // Which student's custom-remark editor is open, if any. Transient on purpose:
  // it is never persisted, so a saved custom remark renders as static text after
  // a refresh instead of reopening in edit mode.
  const [customEditId, setCustomEditId] = useState<string | null>(null)

  // Reload persistence when the faculty account or date changes
  useEffect(() => {
    setFollowups(readFollowups(facultyKey, dateKey))
  }, [facultyKey, dateKey])

  const updateFollowup = (studentId: string, patch: Partial<Followup>) => {
    setFollowups((prev) => {
      const current = prev[studentId] || { called: false, remark: '' }
      const next = { ...current, ...patch }
      persistFollowups(facultyKey, dateKey, { ...prev, [studentId]: next })
      return { ...prev, [studentId]: next }
    })
  }

  const rawSessions = useMemo<SessionRecord[]>(
    () => (sessionData?.sessions as SessionRecord[]) || [],
    [sessionData]
  )

  const todaySessions = useMemo(
    () => rawSessions.filter((s) => toDayKey(s.started_at || s.created_at) === dateKey),
    [rawSessions, dateKey]
  )
  const todaySessionIds = useMemo(() => todaySessions.map((s) => s.id).filter(Boolean), [todaySessions])

  // Aggregate absent-marked records from the current (logged-in) faculty's own
  // today sessions — the summaries are scoped to /api/v1/faculty/* so students
  // from other faculty members' sections never appear.
  const attendanceResults = useQueries({
    queries: todaySessionIds.map((id: string) => ({
      queryKey: ['faculty-attendance-summary', facultyKey, id],
      queryFn: async (): Promise<AbsenceSummary | null> => {
        const { data } = await apiClient.get(`/api/v1/faculty/attendance-summary/${id}`)
        return data as AbsenceSummary | null
      },
      enabled: !!id && !!facultyKey,
      staleTime: 60_000,
    })),
  })

  const rosterById = useMemo(() => {
    const byId = new Map<string, FacultyStudent>()
    const byEmail = new Map<string, FacultyStudent>()
    for (const s of rosterStudents) {
      const id = String(s.student_id || '').trim().toLowerCase()
      if (id) byId.set(id, s)
      const em = String(s.email || '').trim().toLowerCase()
      if (em) byEmail.set(em, s)
    }
    return { byId, byEmail }
  }, [rosterStudents])

  const absentees = useMemo<AbsenteeEntry[]>(() => {
    const seen = new Set<string>()
    const out: AbsenteeEntry[] = []
    for (const r of attendanceResults) {
      const d: AbsenceSummary | null | undefined = r.data
      if (!d?.records) continue
      for (const rec of d.records) {
        if ((rec.status || '').toLowerCase() !== 'absent') continue
        const sid = String(rec.student_id || '').trim()
        const key = sid.toLowerCase()
        if (!key || seen.has(key)) continue
        seen.add(key)
        const roster = rosterById.byId.get(key) ||
          (rec.email ? rosterById.byEmail.get(String(rec.email).trim().toLowerCase()) : undefined)
        out.push({
          student_id: sid,
          name: String(rec.student_name || rec.name || roster?.name || ''),
          roll_number: String(rec.roll_number || rec.roll || roster?.roll_number || ''),
          email: String(roster?.email || rec.email || ''),
          phone: String(roster?.phone || roster?.father_phone || rec.phone || ''),
          father_name: roster?.father_name ? String(roster.father_name) : undefined,
          father_phone: roster?.father_phone ? String(roster.father_phone) : undefined,
          section_id: String(rec.section_id || d.section_id || roster?.section_id || ''),
          course_code: String(d.course_code || rec.course_code || roster?.course_code || ''),
        })
      }
    }
    return out.sort((a, b) =>
      (a.roll_number || '').localeCompare(b.roll_number || '', undefined, { numeric: true, sensitivity: 'base' })
    )
  }, [attendanceResults, rosterById])

  const calledCount = absentees.filter((a) => followups[a.student_id]?.called).length
  const remarksCount = absentees.filter((a) => (followups[a.student_id]?.remark || '').trim().length > 0).length

  // Called / Not Called filter — derived client-side from the existing followup
  // state; never duplicates the absentee data.
  const calledFilterOptions = ['all', 'called', 'not_called'] as const
  type CalledFilter = (typeof calledFilterOptions)[number]
  const [calledFilter, setCalledFilter] = useState<CalledFilter>('all')

  // Section filter — same section dropdown data + selection logic as Faculty My
  // Students: prefer the faculty's assigned sections, fall back to the sections
  // present in the roster.
  const [filterSection, setFilterSection] = useState('all')

  // Reset the section filter to "all" when switching faculty accounts — same
  // reset behaviour as Faculty My Students.
  const prevUidRef = useRef(user?.uid)
  useEffect(() => {
    if (prevUidRef.current !== user?.uid) {
      prevUidRef.current = user?.uid
      queueMicrotask(() => {
        setFilterSection('all')
      })
    }
  })

  const sections = useMemo(() => {
    return assignedSections.length > 0
      ? assignedSections
      : [...new Set(rosterStudents.map((c) => c.section_id).filter(Boolean))].sort()
  }, [assignedSections, rosterStudents])

  // Absentee counts per section (for the dropdown labels) — derived from the
  // existing aggregated absentee data, never roster/total-student counts.
  const sectionCounts = useMemo(() => {
    const map = new Map<string, number>()
    for (const a of absentees) {
      const sec = a.section_id || 'Unknown'
      map.set(sec, (map.get(sec) || 0) + 1)
    }
    return map
  }, [absentees])

  const filteredAbsentees = useMemo<AbsenteeEntry[]>(() => {
    return absentees.filter((a) => {
      if (filterSection !== 'all' && a.section_id !== filterSection) return false
      if (calledFilter !== 'all') {
        const wanted = calledFilter === 'called'
        if (Boolean(followups[a.student_id]?.called) !== wanted) return false
      }
      return true
    })
  }, [absentees, filterSection, calledFilter, followups])

  const summariesPending = attendanceResults.length > 0 && attendanceResults.some((r) => r.isPending)
  const isLoading = sessionsLoading || summariesPending || (studentsLoading && todaySessions.length > 0)

  const handleOpenEmailDialog = (a: AbsenteeEntry) => {
    setMailAbsentee(a)
    setActiveTemplate(null)
    setEmailSubject(`Today's Absence Notice — ${a.course_code || 'Course'}`)
    setEmailBody(`Dear ${a.name},\n\nYou were marked absent in today's session (${formatSectionLabel(a.section_id)}${a.course_code ? ` — ${a.course_code}` : ''}).\n\nPlease ensure your regular attendance in upcoming sessions to fulfill institutional requirements.\n\nRegards,\n${facultyName}${facultyDept ? '\n' + facultyDept : ''}`)
  }

  const handleApplyTemplate = (type: TemplateKey) => {
    if (!mailAbsentee) return
    setActiveTemplate(type)
    const c = mailAbsentee.course_code || 'Course'
    const sec = formatSectionLabel(mailAbsentee.section_id)
    if (type === 'warning') {
      setEmailSubject(`URGENT: Absence Follow-up — ${c}`)
      setEmailBody(`Dear ${mailAbsentee.name},\n\nYou were marked absent today in ${c} (${sec}). Repeated unexcused absences may lead to exam hall ticket withholding.\n\nKindly meet the undersigned during faculty counseling hours.\n\nRegards,\n${facultyName}${facultyDept ? '\n' + facultyDept : ''}`)
    } else if (type === 'meeting') {
      setEmailSubject(`Faculty Counseling Appointment — ${c}`)
      setEmailBody(`Dear ${mailAbsentee.name},\n\nPlease report to the Faculty Office for an academic counseling session regarding your absence today in ${c} (${sec}).\n\nRegards,\n${facultyName}${facultyDept ? '\n' + facultyDept : ''}`)
    } else {
      setEmailSubject(`Assignment & Academic Notice — ${c}`)
      setEmailBody(`Dear ${mailAbsentee.name},\n\nThis is a reminder about today's class ${c} (${sec}) and any pending assignments or lab records.\n\nRegards,\n${facultyName}${facultyDept ? '\n' + facultyDept : ''}`)
    }
  }

  const handleSendEmail = () => {
    if (!mailAbsentee?.email) return
    const recipientName = mailAbsentee.name
    const recipientEmail = mailAbsentee.email

    const newNotice = {
      id: `notice-${Date.now()}`,
      student_email: recipientEmail,
      student_name: recipientName,
      sender_name: facultyName,
      sender_email: facultyEmail,
      sender_role: profile?.role || 'Faculty',
      course_code: mailAbsentee.course_code || '',
      subject: emailSubject,
      message: emailBody,
      sent_at: 'Just now',
      read: false,
    }

    try {
      const existing = JSON.parse(localStorage.getItem('ia_student_messages') || '[]')
      localStorage.setItem('ia_student_messages', JSON.stringify([newNotice, ...existing]))
    } catch (e) {
      console.error(e)
    }

    const mailtoUrl = `mailto:${recipientEmail}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`
    window.open(mailtoUrl, '_blank', 'noopener,noreferrer')
    setMailAbsentee(null)
    setSnack(`Email notice dispatched to ${recipientName} (${recipientEmail}).`)
  }

  if (isLoading && absentees.length === 0) {
    return <FacultyAbsenteesSkeleton isDark={isDark} />
  }

  return (
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, ease: 'easeOut' }}
sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3, maxWidth: '100%', overflowX: 'clip' }}
    >
      {/* ── Page Header ──────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2.5, justifyContent: 'space-between', alignItems: 'center' }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
            Absentees
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontWeight: 400 }}>
            Students marked absent across the selected date's conducted sessions, with follow-up and remark tracking.
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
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
                boxShadow: 'none',
                flex: { xs: '1 1 100%', sm: '0 0 auto' },
                minWidth: 0,
              }}
          >
            <Box sx={{ width: 36, height: 36, borderRadius: 2, bgcolor: alpha('#ef4444', 0.12), color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <UserX size={18} />
            </Box>
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 600 }}>
                {kpiCaption}
              </Typography>
              <Typography sx={{ fontWeight: 800, fontSize: '1.05rem', lineHeight: 1.1 }}>
                {absentees.length}
              </Typography>
            </Box>
          </Card>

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
                boxShadow: 'none',
                flex: { xs: '1 1 100%', sm: '0 0 auto' },
                minWidth: 0,
              }}
          >
            <Box sx={{ width: 36, height: 36, borderRadius: 2, bgcolor: alpha('#0d9488', 0.12), color: '#0d9488', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <PhoneCall size={18} />
            </Box>
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 600 }}>
                Contacted
              </Typography>
              <Typography sx={{ fontWeight: 800, fontSize: '1.05rem', lineHeight: 1.1, color: '#0d9488' }}>
                {calledCount}
              </Typography>
            </Box>
          </Card>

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
                boxShadow: 'none',
                flex: { xs: '1 1 100%', sm: '0 0 auto' },
                minWidth: 0,
              }}
          >
            <Box sx={{ width: 36, height: 36, borderRadius: 2, bgcolor: alpha('#f59e0b', 0.12), color: '#f59e0b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Sparkles size={18} />
            </Box>
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 600 }}>
                Remarks
              </Typography>
              <Typography sx={{ fontWeight: 800, fontSize: '1.05rem', lineHeight: 1.1, color: '#f59e0b' }}>
                {remarksCount}
              </Typography>
            </Box>
          </Card>
        </Box>
      </Box>

      {/* ── Absentee List Card ───────────────────────────────────────── */}
      <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden' }}>
        <Box sx={{ px: 2.5, py: 2, bgcolor: headerBg, borderBottom: '1px solid', borderColor: border, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#ef4444' }} />
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Absent Students ({filteredAbsentees.length})
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center', width: { xs: '100%', sm: 'auto' } }}>
            <TextField
              select
              size="small"
              value={filterSection}
              onChange={(e) => setFilterSection(e.target.value)}
              sx={{ minWidth: { xs: '100%', sm: 180 }, maxWidth: { xs: '100%', sm: 220 }, bgcolor: isDark ? alpha('#fff', 0.03) : '#ffffff' }}
              slotProps={{ input: { sx: { borderRadius: 2, fontSize: '0.85rem' } } }}
            >
              <MenuItem value="all">
                All Sections {absentees.length > 0 ? `(${absentees.length})` : ''}
              </MenuItem>
              {sections.map((s) => {
                const count = sectionCounts.get(s)
                return (
                  <MenuItem key={s} value={s}>
                    {formatSectionLabel(s)} {count !== undefined ? `(${count})` : ''}
                  </MenuItem>
                )
              })}
            </TextField>
            <Box
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.5,
                p: 0.25,
                borderRadius: 8,
                bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9',
                border: '1px solid',
                borderColor: border,
                flexWrap: { xs: 'wrap', sm: 'nowrap' },
              }}
            >
              {calledFilterOptions.map((opt) => {
                const active = calledFilter === opt
                const isCalledTint = opt === 'called'
                const isNotCalledTint = opt === 'not_called'
                const tintColor = isCalledTint ? '#10b981' : isNotCalledTint ? '#ef4444' : brandTeal
                return (
                  <Box
                    key={opt}
                    component="button"
                    onClick={() => setCalledFilter(opt)}
                    sx={{
                      border: 'none',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                      px: 1.1,
                      py: 0.55,
                      borderRadius: 6,
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      textTransform: 'capitalize',
                      whiteSpace: 'nowrap',
                      transition: 'all 0.15s ease',
                      bgcolor: active ? tintColor : 'transparent',
                      color: active ? '#fff' : 'text.secondary',
                      '&:hover': { bgcolor: active ? tintColor : alpha(tintColor, 0.12), color: active ? '#fff' : tintColor },
                    }}
                  >
                    {opt === 'not_called' ? 'Not Called' : opt}
                  </Box>
                )
              })}
            </Box>
            <Tooltip title="Select date" arrow placement="top">
              <Box
                component="button"
                onClick={() => setDatePickerOpen(true)}
                sx={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 0.5,
                  height: 20,
                  px: 1,
                  borderRadius: 20,
                  fontSize: '0.66rem',
                  fontWeight: 700,
                  border: 'none',
                  cursor: 'pointer',
                  color: 'text.secondary',
                  bgcolor: isDark ? alpha('#fff', 0.06) : '#f1f5f9',
                  transition: 'all 0.15s ease',
                  '&:hover': { color: brandTeal, bgcolor: alpha(brandTeal, 0.12) },
                }}
              >
                <Calendar size={11} />
                {displayDateStr}
              </Box>
            </Tooltip>
          </Box>
        </Box>

        {filteredAbsentees.length === 0 ? (
          <Box sx={{ py: 8, textAlign: 'center', px: 3 }}>
            <Box sx={{ p: 2, borderRadius: 3, bgcolor: alpha('#10b981', 0.1), display: 'inline-flex', mb: 1.5 }}>
              <CheckCircle2 size={32} color="#10b981" strokeWidth={1.6} />
            </Box>
            {absentees.length === 0 || (filterSection !== 'all' && !absentees.some((a) => a.section_id === filterSection)) ? (
              <>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  {filterSection !== 'all'
                    ? `No absentees in ${formatSectionLabel(filterSection)}`
                    : todaySessions.length > 0 ? 'No absentees recorded on this date' : 'No sessions conducted on this date'}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, maxWidth: 360, mx: 'auto' }}>
                  {filterSection !== 'all'
                    ? `None of this date's absentees belong to ${formatSectionLabel(filterSection)}. Try All Sections or another section.`
                    : todaySessions.length > 0
                      ? 'All students were marked present across the selected date’s sessions.'
                      : 'Absentees will automatically appear here once attendance sessions are held on the selected date.'}
                </Typography>
              </>
            ) : (
              <>
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  No {calledFilter === 'called' ? 'called' : 'not called'} students
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, maxWidth: 360, mx: 'auto' }}>
                  {calledFilter === 'called'
                    ? 'No absentee has the “Called” mark yet. Use the checkbox on each student to mark them as contacted.'
                    : 'Every absentee is currently marked as called. Clear the checkbox on a student to move them here.'}
                </Typography>
              </>
            )}
          </Box>
        ) : (
          <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            {filteredAbsentees.map((a) => {
              const fup = followups[a.student_id] || { called: false, remark: '' }
              const phone = a.phone || a.father_phone || ''
              return (
                <Card
                  key={a.student_id}
                  onClick={() => navigate(`/dashboard/faculty/students/${a.student_id}`, { state: { followupDateKey: dateKey } })}
                  sx={{
                    p: 2,
                    borderRadius: 2,
                    border: '1px solid',
                    borderColor: fup.called ? alpha('#10b981', 0.35) : border,
                    bgcolor: fup.called ? (isDark ? alpha('#10b981', 0.05) : alpha('#10b981', 0.03)) : (isDark ? alpha('#fff', 0.02) : '#ffffff'),
                    boxShadow: 'none',
                    cursor: 'pointer',
                    transition: 'all 0.15s ease',
                    '&:hover': { borderColor: alpha(brandTeal, 0.35) },
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, flexWrap: { xs: 'wrap', md: 'nowrap' } }}>
                    {/* Identity */}
                    <Avatar
                      sx={{
                        width: 36,
                        height: 36,
                        bgcolor: isDark ? alpha('#ef4444', 0.15) : alpha('#ef4444', 0.1),
                        color: '#ef4444',
                        border: `1px solid ${isDark ? alpha('#ef4444', 0.3) : alpha('#ef4444', 0.2)}`,
                        fontSize: '0.8rem',
                        fontWeight: 700,
                        letterSpacing: '0.02em',
                        flexShrink: 0,
                      }}
                    >
                      {getInitials(a.name)}
                    </Avatar>
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
                        <Typography variant="body2" noWrap sx={{ fontWeight: 600, fontSize: '0.86rem', color: 'text.primary', minWidth: 0, flex: 1 }}>
                          {a.name || a.student_id || 'Student'}
                        </Typography>
                        {a.roll_number && (
                          <Box
                            component="span"
                            sx={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              height: 22,
                              px: 1.25,
                              borderRadius: 11,
                              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
                              fontWeight: 700,
                              fontSize: '0.72rem',
                              letterSpacing: '0.01em',
                              color: 'text.secondary',
                              bgcolor: isDark ? alpha('#fff', 0.04) : '#f1f5f9',
                              border: '1px solid',
                              borderColor: border,
                              flexShrink: 0,
                            }}
                          >
                            {a.roll_number}
                          </Box>
                        )}
                      </Box>
                      <Typography variant="caption" noWrap sx={{ color: 'text.secondary', fontWeight: 400, fontSize: '0.74rem', display: 'block' }}>
                        {a.email || '—'}
                      </Typography>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap', mt: 0.75 }}>
                        <Chip
                          label={formatSectionLabel(a.section_id)}
                          size="small"
                          sx={{ height: 22, fontSize: '0.68rem', fontWeight: 600, borderRadius: 1.5, bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9', color: 'text.secondary', border: `1px solid ${border}` }}
                        />
                        {phone && (
                          <Typography variant="caption" sx={{ fontSize: '0.7rem', color: 'text.secondary', display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
                            <Phone size={11} /> {phone}
                          </Typography>
                        )}
                      </Box>
                    </Box>

                    {/* Contact & Called Controls */}
                    <Box onClick={(e) => e.stopPropagation()} sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexShrink: 0, width: { xs: '100%', sm: 'auto' } }}>
                      <Tooltip title={a.email ? 'Send Email Notice' : 'Email not available'} arrow placement="top">
                        <span>
                          <IconButton
                            size="small"
                            disabled={!a.email}
                            onClick={() => handleOpenEmailDialog(a)}
                            sx={{
                              width: 32,
                              height: 32,
                              borderRadius: 1.75,
                              color: 'text.secondary',
                              border: `1px solid ${border}`,
                              '&:hover': { color: '#0d9488', bgcolor: alpha('#0d9488', 0.1), borderColor: alpha('#0d9488', 0.3) },
                            }}
                          >
                            <Mail size={15} />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title={phone ? 'Call student' : 'Phone number not available'} arrow placement="top">
                        <span>
                          <IconButton
                            size="small"
                            disabled={!phone}
                            onClick={() => setContactAbsentee(a)}
                            sx={{
                              width: 32,
                              height: 32,
                              borderRadius: 1.75,
                              color: 'text.secondary',
                              border: `1px solid ${border}`,
                              '&:hover': { color: '#0284c7', bgcolor: alpha('#0284c7', 0.1), borderColor: alpha('#0284c7', 0.3) },
                            }}
                          >
                            <Phone size={15} />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title={fup.called ? 'Marked as contacted' : 'Mark as contacted'} arrow placement="top">
                        <Box sx={{ display: 'inline-flex', alignItems: 'center', pl: 0.5 }}>
                          <Checkbox
                            size="small"
                            checked={fup.called}
                            onChange={(e) => updateFollowup(a.student_id, { called: e.target.checked })}
                            sx={{
                              color: border,
                              '&.Mui-checked': { color: '#10b981' },
                              '& .MuiSvgIcon-root': { fontSize: 20 },
                            }}
                          />
                          <Typography variant="caption" sx={{ fontSize: '0.68rem', fontWeight: 600, color: fup.called ? '#10b981' : 'text.secondary' }}>
                            Called
                          </Typography>
                        </Box>
                      </Tooltip>
                    </Box>
                  </Box>

                  {/* Remarks */}
                  {(() => {
                    const isPreset = REMARK_OPTIONS.includes(fup.remark)
                    // A custom remark is any non-preset remark text. It is always
                    // persisted with the student's followup, but the editable input is
                    // only shown while the user is actively editing it (customEditId,
                    // transient). Otherwise a saved custom remark renders as static text.
                    const isCustom = !isPreset && fup.remark.trim().length > 0
                    const isEditingCustom = customEditId === a.student_id
                    if (isEditingCustom) {
                      return (
                        <Box onClick={(e) => e.stopPropagation()} sx={{ mt: 1.25, display: 'flex', alignItems: 'center', gap: 1 }}>
                          <TextField
                            size="small"
                            autoFocus
                            placeholder="Type a custom remark…"
                            value={fup.remark}
                            onChange={(e) => updateFollowup(a.student_id, { remark_custom: true, remark: e.target.value })}
                            onBlur={(e) => {
                              // Left empty -> give up custom mode and fall back to the
                              // preset dropdown; non-empty -> commit and show as static
                              // text until Custom is chosen again.
                              setCustomEditId(null)
                              if (!e.target.value.trim()) {
                                updateFollowup(a.student_id, { remark_custom: false, remark: '' })
                              }
                            }}
                            sx={remarkControlSx}
                            slotProps={{
                              input: {
                                sx: { borderRadius: 1.5, fontSize: '0.78rem' },
                                startAdornment: <Sparkles size={13} style={{ marginRight: 8, opacity: 0.5, color: '#f59e0b' }} />,
                              },
                            }}
                          />
                          <StudentDetailsArrow studentId={a.student_id} name={a.name} followupDateKey={dateKey} />
                        </Box>
                      )
                    }
                    if (isCustom) {
                      return (
                        <Box onClick={(e) => e.stopPropagation()} sx={{ mt: 1.25, display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Box
                            role="button"
                            tabIndex={0}
                            onClick={() => setCustomEditId(a.student_id)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault()
                                setCustomEditId(a.student_id)
                              }
                            }}
                            sx={{
                              flex: { xs: 1, sm: '0 0 auto' },
                              width: { xs: 'auto', sm: 300 },
                              minWidth: 0,
                              display: 'flex',
                              alignItems: 'center',
                              gap: 1,
                              cursor: 'pointer',
                              borderRadius: 1.5,
                              fontSize: '0.78rem',
                              px: 1.4,
                              py: 1.1,
                              bgcolor: alpha('#f59e0b', 0.08),
                              border: `1px solid ${alpha('#f59e0b', 0.25)}`,
                              color: 'text.primary',
                              '&:hover': { bgcolor: alpha('#f59e0b', 0.15), borderColor: alpha('#f59e0b', 0.4) },
                            }}
                          >
                            <Sparkles size={13} style={{ marginRight: 2, opacity: 0.5, color: '#f59e0b', flexShrink: 0 }} />
                            <Typography variant="body2" sx={{ fontSize: '0.78rem', flex: 1, wordBreak: 'break-word' }}>
                              {fup.remark}
                            </Typography>
                            <Pencil size={12} style={{ flexShrink: 0, opacity: 0.45 }} />
                          </Box>
                          <StudentDetailsArrow studentId={a.student_id} name={a.name} followupDateKey={dateKey} />
                        </Box>
                      )
                    }
                    return (
                      <Box onClick={(e) => e.stopPropagation()} sx={{ mt: 1.25, display: 'flex', alignItems: 'center', gap: 1 }}>
                        <TextField
                          select
                          size="small"
                          fullWidth
                          value={isPreset ? fup.remark : ''}
                          onChange={(e) => {
                            const v = e.target.value
                            if (v === REMARK_CUSTOM) {
                              setCustomEditId(a.student_id)
                              updateFollowup(a.student_id, { remark_custom: true, remark: '' })
                            } else {
                              setCustomEditId(null)
                              updateFollowup(a.student_id, { remark_custom: false, remark: v })
                            }
                          }}
sx={{ flex: { xs: 1, sm: '0 0 auto' }, width: { xs: 'auto', sm: 300 }, minWidth: 0 }}
                          slotProps={{
                            select: { displayEmpty: true, sx: { py: 0.55, fontSize: '0.78rem' } },
                            input: {
                              sx: { borderRadius: 1.5 },
                              startAdornment: <Sparkles size={13} style={{ marginRight: 8, opacity: 0.5, color: '#f59e0b' }} />,
                            },
                          }}
                        >
                          <MenuItem value="" disabled>
                            Select remark…
                          </MenuItem>
                          {REMARK_OPTIONS.map((opt) => (
                            <MenuItem key={opt} value={opt} sx={{ fontSize: '0.82rem' }}>
                              {opt}
                            </MenuItem>
                          ))}
                          <MenuItem value={REMARK_CUSTOM} sx={{ fontSize: '0.82rem' }}>
                            Custom
                          </MenuItem>
                        </TextField>
                        <StudentDetailsArrow studentId={a.student_id} name={a.name} followupDateKey={dateKey} />
                      </Box>
                    )
                  })()}
                </Card>
              )
            })}
          </Box>
        )}
      </Card>

      {/* ── "Select Date" calendar dialog ──────────────────────────── */}
      <Dialog
        open={datePickerOpen}
        onClose={() => setDatePickerOpen(false)}
        maxWidth="xs"
        PaperProps={{
          sx: {
            borderRadius: 2.5,
            border: '1px solid',
            borderColor: border,
            bgcolor: isDark ? '#121212' : '#ffffff',
            overflow: 'hidden',
          },
        }}
      >
        <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Calendar size={15} color={brandTeal} />
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Select Date
            </Typography>
          </Box>
          <IconButton size="small" onClick={() => setDatePickerOpen(false)}>
            <X size={16} />
          </IconButton>
        </Box>
        <Box
          sx={{
            p: 2,
            display: 'flex',
            justifyContent: 'center',
            '& .rdp': {
              '--rdp-accent-color': brandTeal,
              '--rdp-background-color': 'transparent',
              margin: 0,
            },
            '& .rdp-button': { border: 'none !important', outline: 'none !important' },
          }}
        >
          <DayPicker
            mode="single"
            selected={selectedDate ?? undefined}
            onSelect={(d) => {
              if (d) {
                setSelectedDate(d)
                setDatePickerOpen(false)
              }
            }}
            disabled={{ after: new Date() }}
            defaultMonth={selectedDate ?? new Date()}
          />
        </Box>
        <Box sx={{ px: 2, pb: 0.5, display: 'flex', justifyContent: 'center' }}>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.7rem' }}>
            Absentees shown for the selected date only.
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, px: 2, py: 1.5, borderTop: '1px solid', borderColor: border }}>
          <Button
            size="small"
            onClick={() => setDatePickerOpen(false)}
            sx={{ borderRadius: 2, fontWeight: 600, textTransform: 'none', color: brandTeal }}
          >
            Done
          </Button>
        </Box>
      </Dialog>

      {/* ── Direct Mail Dialog ───────────────────────────────────────── */}
      <Dialog
        open={!!mailAbsentee}
        onClose={() => setMailAbsentee(null)}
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
          <IconButton onClick={() => setMailAbsentee(null)} size="small" sx={{ color: 'text.secondary' }}>
            <X size={16} />
          </IconButton>
        </Box>

        <DialogContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {mailAbsentee && (
            <>
              <Box sx={{ p: 1.75, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}`, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, fontSize: '0.76rem' }}>
                    <strong>To:</strong> {mailAbsentee.name} &lt;{mailAbsentee.email}&gt;
                  </Typography>
                  <Chip
                    label={`Roll: ${mailAbsentee.roll_number}`}
                    size="small"
                    sx={{ height: 20, fontSize: '0.68rem', fontFamily: 'monospace', fontWeight: 600 }}
                  />
                </Box>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, fontSize: '0.74rem' }}>
                  <strong>From:</strong> {facultyName} {facultyEmail ? `<${facultyEmail}>` : ''} (Faculty)
                </Typography>
              </Box>

              <Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 1 }}>
                  <Sparkles size={13} color="#0d9488" />
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.6 }}>
                    Quick Academic Templates:
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  <Chip
                    label="Absence Warning"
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
                      '&:hover': { bgcolor: alpha('#0284c7', 0.12), color: '#0284c7', borderColor: '#0284c7' }
                    }}
                  />
                </Box>
              </Box>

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
          <Button onClick={() => setMailAbsentee(null)} color="inherit" sx={{ fontWeight: 600, fontSize: '0.8rem', borderRadius: 2 }}>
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

      {/* ── Student Contact Dialog ───────────────────────────────────── */}
      <Dialog
        open={!!contactAbsentee}
        onClose={() => setContactAbsentee(null)}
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
              Contact Student
            </Typography>
          </Box>
          <IconButton onClick={() => setContactAbsentee(null)} size="small" sx={{ color: 'text.secondary' }}>
            <X size={16} />
          </IconButton>
        </Box>
        <DialogContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {contactAbsentee && (
            <>
              <Box sx={{ p: 1.75, borderRadius: 2, bgcolor: headerBg, border: '1px solid', borderColor: border }}>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  Student: {contactAbsentee.name}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Roll: {contactAbsentee.roll_number} · Section: {formatSectionLabel(contactAbsentee.section_id)}
                </Typography>
              </Box>

              {contactAbsentee.phone && (
                <Card sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: border, boxShadow: 'none' }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    Student Phone
                  </Typography>
                  <Typography
                    variant="body2"
                    component="a"
                    href={`tel:${contactAbsentee.phone}`}
                    color="text.secondary"
                    sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 1, textDecoration: 'none' }}
                  >
                    <Phone size={14} /> {contactAbsentee.phone}
                  </Typography>
                </Card>
              )}

              {contactAbsentee.father_phone && (
                <Card sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: border, boxShadow: 'none' }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    Primary Guardian {contactAbsentee.father_name ? `(${contactAbsentee.father_name})` : ''}
                  </Typography>
                  <Typography
                    variant="body2"
                    component="a"
                    href={`tel:${contactAbsentee.father_phone}`}
                    color="text.secondary"
                    sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 1, textDecoration: 'none' }}
                  >
                    <Phone size={14} /> {contactAbsentee.father_phone}
                  </Typography>
                </Card>
              )}

              {!contactAbsentee.phone && !contactAbsentee.father_phone && (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  Phone contact details are not on file for this student.
                </Typography>
              )}

              <Typography variant="body2" color="text.secondary" sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Mail size={14} /> {contactAbsentee.email || '—'}
              </Typography>
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0, gap: 1 }}>
          <Button onClick={() => setContactAbsentee(null)} color="inherit" sx={{ fontWeight: 600, fontSize: '0.8rem', borderRadius: 2 }}>
            Close
          </Button>
          {(contactAbsentee?.phone || contactAbsentee?.father_phone) && (
            <Button
              variant="contained"
              startIcon={<PhoneCall size={14} />}
              component="a"
              href={`tel:${contactAbsentee?.phone || contactAbsentee?.father_phone}`}
              sx={{
                borderRadius: 2,
                fontWeight: 600,
                fontSize: '0.8rem',
                bgcolor: '#0284c7',
                '&:hover': { bgcolor: '#0369a1' }
              }}
            >
              Call Student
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

export default FacultyAbsentees