import { useMemo, useState, useEffect } from 'react'
import { useQueries } from '@tanstack/react-query'
import {
  Box, Typography, Card, Stack, alpha, useTheme, Button, Grid, Chip,
  Dialog, DialogContent, IconButton, Tooltip, Skeleton,
} from '@mui/material'
import {
  BookOpen, Users, Calendar, ArrowRight, ChevronRight, X, UserX,
  CheckCircle2, Clock, History
} from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, type Variants } from 'framer-motion'
import {
  useFacultyProfile, useFacultySessionHistory, useFacultyTimetable,
  useFacultyStudents,
} from '../hooks/useFaculty'
import FacultySessionDetailModal from '../components/FacultySessionDetailModal'
import apiClient from '@config/apiClient'
import { formatDateShortIN } from '../../../shared/utils/date'
import { useAuthStore } from '@store/authStore'

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.07 } }
}
const itemVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' } }
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V']
const CURRENT_YEAR = new Date().getFullYear()

const formatSectionLabel = (sectionId: string | null | undefined): string => {
  if (!sectionId) return '—'
  const m = String(sectionId).match(/^(.+?)_(\d{4})$/)
  if (!m) return sectionId
  const [, name, yearStr] = m
  const gradYear = Number(yearStr)
  const studyYear = CURRENT_YEAR - gradYear + 4
  if (studyYear >= 1 && studyYear <= 4) return `${ROMAN[studyYear]} ${name}`
  return sectionId
}

const toMinutes = (t: string): number => {
  if (!t) return 0
  const [h, m] = t.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

const normalizeRoom = (room: string | null | undefined): string => {
  if (!room) return ''
  const cleaned = String(room).replace(/^(room|ROOM)[_-]*/i, '').trim()
  return cleaned ? `ROOM: ${cleaned}` : ''
}

type StatKey = 'subjects' | 'classes' | 'students' | 'absentees'

/* ── Zero Layout Shift Skeleton ── */
const FacultyDashboardSkeleton = ({ isDark }: { isDark: boolean }) => {
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'

  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Welcome Hero Skeleton */}
      <Box
        sx={{
          p: 3.5,
          borderRadius: 3,
          border: '1px solid',
          borderColor: border,
          bgcolor: isDark ? alpha('#fff', 0.02) : '#fff',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 2
        }}
      >
        <Box>
          <Skeleton variant="text" width={120} height={20} />
          <Skeleton variant="text" width={240} height={40} sx={{ mt: 0.5 }} />
          <Skeleton variant="text" width={180} height={20} sx={{ mt: 0.5 }} />
        </Box>
        <Skeleton variant="rounded" width={140} height={56} sx={{ borderRadius: 2 }} />
      </Box>

      {/* 4 Stat Cards */}
      <Grid container spacing={2}>
        {[...Array(4)].map((_, i) => (
          <Grid key={i} size={{ xs: 6, md: 3 }}>
            <Card sx={{ p: 2.25, borderRadius: 3, border: '1px solid', borderColor: border, boxShadow: 'none' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.75 }}>
                <Skeleton variant="rounded" width={44} height={44} sx={{ borderRadius: 2.5 }} />
                <Box sx={{ flex: 1 }}>
                  <Skeleton variant="text" width="60%" height={28} />
                  <Skeleton variant="text" width="80%" height={16} />
                </Box>
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* 2 Main Columns */}
      <Grid container spacing={2.5}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ borderRadius: 3, border: '1px solid', borderColor: border, boxShadow: 'none', p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
              <Skeleton variant="text" width={160} height={24} />
              <Skeleton variant="text" width={90} height={20} />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {[...Array(3)].map((_, idx) => (
                <Skeleton key={idx} variant="rounded" height={68} sx={{ borderRadius: 2 }} />
              ))}
            </Box>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ borderRadius: 3, border: '1px solid', borderColor: border, boxShadow: 'none', p: 3 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 2 }}>
              <Skeleton variant="text" width={160} height={24} />
              <Skeleton variant="text" width={90} height={20} />
            </Box>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {[...Array(3)].map((_, idx) => (
                <Skeleton key={idx} variant="rounded" height={58} sx={{ borderRadius: 2 }} />
              ))}
            </Box>
          </Card>
        </Grid>
      </Grid>
    </Box>
  )
}

const FacultyDashboard = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const brandTeal = '#0d9488'
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const navigate = useNavigate()
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null)
  const [clock, setClock] = useState(new Date())
  const [statModal, setStatModal] = useState<StatKey | null>(null)

  // Dynamic live clock (ticks every second for smooth state transitions)
  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  const { data: profile, isLoading: profileLoading } = useFacultyProfile()
  const { data: sessionData, isLoading: sessionsLoading } = useFacultySessionHistory(20, 0)
  const rawSessions: any[] = sessionData?.sessions || []
  const { data: timetable = [], isLoading: timetableLoading } = useFacultyTimetable()
  const { data: allStudents = [], isLoading: studentsLoading } = useFacultyStudents()

  const isInitialLoading = profileLoading && timetableLoading && sessionsLoading

  const timetableLookup = useMemo(() => {
    const map = new Map<string, string>()
    for (const slot of timetable as any[]) {
      map.set(`${slot.course_code}__${slot.section_id}`, slot.subject_name || '')
    }
    return map
  }, [timetable])

  // Sessions sorted chronologically descending
  const sessions = useMemo(() =>
    rawSessions
      .map((s: any) => {
        const key = `${s.course_code}__${s.section_id}`
        return {
          ...s,
          subject_name: timetableLookup.get(key) || s.course_code || 'Session',
        }
      })
      .sort((a: any, b: any) => {
        const aTime = a.started_at ? new Date(a.started_at).getTime() : 0
        const bTime = b.started_at ? new Date(b.started_at).getTime() : 0
        return bTime - aTime
      }),
  [rawSessions, timetableLookup])

  // Header Greeting & Clock
  const h = clock.getHours()
  const greeting = h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening'
  const dateStr = clock.toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
  const timeFormatted = clock.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true })
  const [timePart, periodPart] = timeFormatted.split(' ')

  const facultyName = (profile as any)?.profile?.name || profile?.name || profile?.full_name || 'Faculty'
  const facultyDept = (profile as any)?.profile?.department || profile?.department || ''

  // Schedule filtering & Chronological sorting
  const todayDay = clock.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase()
  const todayClasses = useMemo(() => {
    return (timetable as any[]).filter((s: any) => s.day_of_week?.toLowerCase() === todayDay)
  }, [timetable, todayDay])

  const sortedTodayClasses = useMemo(() => {
    return [...todayClasses].sort((a: any, b: any) => {
      const aStart = a.start_time || a.startTime || '00:00'
      const bStart = b.start_time || b.startTime || '00:00'
      return toMinutes(aStart) - toMinutes(bStart)
    })
  }, [todayClasses])

  const nowMin = clock.getHours() * 60 + clock.getMinutes()

  // Find next upcoming class index
  const nextUpcomingIndex = useMemo(() => {
    return sortedTodayClasses.findIndex((cls: any) => {
      const sMin = cls.start_time || cls.startTime ? toMinutes(cls.start_time || cls.startTime) : null
      return sMin !== null && nowMin < sMin
    })
  }, [sortedTodayClasses, nowMin])

  const allCompletedToday = useMemo(() => {
    if (sortedTodayClasses.length === 0) return false
    return sortedTodayClasses.every((cls: any) => {
      const eMin = cls.end_time || cls.endTime ? toMinutes(cls.end_time || cls.endTime) : null
      return eMin !== null && nowMin >= eMin
    })
  }, [sortedTodayClasses, nowMin])

  // Derived stats
  const uniqueSubjects = useMemo(() => {
    const seen = new Set<string>()
    for (const slot of timetable as any[]) {
      if (!slot.is_break && slot.course_code) seen.add(slot.course_code)
    }
    return seen.size
  }, [timetable])

  const uniqueStudents = useMemo(() => {
    const seen = new Set<string>()
    for (const s of allStudents as any[]) {
      const id = s.student_id || s.id || ''
      if (id) seen.add(id)
    }
    return seen.size
  }, [allStudents])

  // Absentees — today only
  const todayStr = clock.toLocaleDateString('en-IN', { year: 'numeric', month: '2-digit', day: '2-digit' })
  const todaySessions = useMemo(() => {
    return sessions.filter((s: any) => {
      const d = s.started_at ? new Date(s.started_at).toLocaleDateString('en-IN', { year: 'numeric', month: '2-digit', day: '2-digit' }) : ''
      return d === todayStr
    })
  }, [sessions, todayStr])

  const todaySessionIds = useMemo(() => todaySessions.map((s: any) => s.id).filter(Boolean), [todaySessions])
  const user = useAuthStore((s) => s.user)
  const facultyKey = user?.uid || user?.email || ''

  const attendanceResults = useQueries({
    queries: todaySessionIds.map((id: string) => ({
      queryKey: ['faculty-attendance-summary', facultyKey, id],
      queryFn: async (): Promise<{ absent?: number; records?: any[]; course_code?: string; section_id?: string } | null> => {
        const { data } = await apiClient.get(`/api/v1/faculty/attendance-summary/${id}`)
        return data as { absent?: number; records?: any[]; course_code?: string; section_id?: string } | null
      },
      enabled: !!id && !!facultyKey,
      staleTime: 60_000,
    })),
  })

  // Attendance summaries for recent sessions
  const recentSessionIds = useMemo(() => sessions.slice(0, 5).map((s: any) => s.id).filter(Boolean), [sessions])
  const recentAttendanceResults = useQueries({
    queries: recentSessionIds.map((id: string) => ({
      queryKey: ['faculty-attendance-summary', facultyKey, id],
      queryFn: async (): Promise<{ present?: number; absent?: number; total_students?: number } | null> => {
        const { data } = await apiClient.get(`/api/v1/faculty/attendance-summary/${id}`)
        return data as { present?: number; absent?: number; total_students?: number } | null
      },
      enabled: !!id && !!facultyKey,
      staleTime: 60_000,
    })),
  })

  const recentAttendanceMap = useMemo(() => {
    const map = new Map<string, { present: number; absent: number; total: number }>()
    recentAttendanceResults.forEach((r, i) => {
      const id = recentSessionIds[i]
      if (id && r.data) {
        map.set(id, {
          present: r.data.present ?? 0,
          absent: r.data.absent ?? 0,
          total: r.data.total_students ?? 0,
        })
      }
    })
    return map
  }, [recentAttendanceResults, recentSessionIds])

  // Subjects list for modal
  const subjectList = useMemo(() => {
    const seen = new Map<string, { course_code: string; subject_name: string; sections: Set<string> }>()
    for (const slot of timetable as any[]) {
      if (slot.is_break || !slot.course_code) continue
      if (!seen.has(slot.course_code)) {
        seen.set(slot.course_code, { course_code: slot.course_code, subject_name: slot.subject_name || slot.course_code, sections: new Set() })
      }
      if (slot.section_id) seen.get(slot.course_code)!.sections.add(slot.section_id)
    }
    return Array.from(seen.values()).map(s => ({ ...s, sections: Array.from(s.sections) }))
  }, [timetable])

  // Absent students list for modal
  const todayAbsentList = useMemo(() => {
    const studentLookup = new Map<string, any>()
    for (const s of allStudents as any[]) {
      const id = s.student_id || s.email || ''
      if (id) studentLookup.set(id.toLowerCase(), s)
    }
    const deduped = new Map<string, any>()
    for (const r of attendanceResults as any[]) {
      const d = r.data as { records?: any[]; section_id?: string } | null | undefined
      if (!d?.records) continue
      for (const rec of d.records) {
        if (rec.status !== 'absent') continue
        const sid = (rec.student_id || '').toLowerCase()
        if (!sid || deduped.has(sid)) continue
        const roster = studentLookup.get(sid)
        deduped.set(sid, {
          student_id: rec.student_id || '',
          name: rec.student_name || rec.name || roster?.name || '',
          roll_number: rec.roll_number || rec.roll || roster?.roll_number || '',
          section_id: rec.section_id || d.section_id || roster?.section_id || '',
        })
      }
    }
    return Array.from(deduped.values())
  }, [attendanceResults, allStudents])

  const totalAbsentees = todayAbsentList.length

  if (isInitialLoading) {
    return <FacultyDashboardSkeleton isDark={isDark} />
  }

  const statCards = [
    {
      key: 'subjects' as StatKey,
      label: 'Assigned Subjects',
      value: timetableLoading ? '…' : String(uniqueSubjects),
      helper: `${subjectList.reduce((acc, s) => acc + s.sections.length, 0)} total sections`,
      icon: BookOpen,
      accent: brandTeal,
      onClick: () => setStatModal('subjects'),
    },
    {
      key: 'classes' as StatKey,
      label: "Today's Classes",
      value: timetableLoading ? '…' : String(todayClasses.length),
      helper: allCompletedToday ? 'All completed' : `${todayClasses.length} scheduled today`,
      icon: Calendar,
      accent: '#6366f1',
      onClick: () => navigate('/dashboard/faculty/timetable'),
    },
    {
      key: 'students' as StatKey,
      label: 'Total Students',
      value: studentsLoading ? '…' : String(uniqueStudents),
      helper: 'Across assigned cohorts',
      icon: Users,
      accent: '#0ea5e9',
      onClick: () => navigate('/dashboard/faculty/students'),
    },
    {
      key: 'absentees' as StatKey,
      label: "Today's Absentees",
      value: String(totalAbsentees),
      helper: todaySessions.length > 0 ? `From ${todaySessions.length} session${todaySessions.length !== 1 ? 's' : ''} today` : 'No sessions today yet',
      icon: UserX,
      accent: '#ef4444',
      onClick: () => setStatModal('absentees'),
    },
  ]

  return (
    <Box
      component={motion.div}
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      {/* ── Header / Welcome Hero ── */}
      <Box
        component={motion.div}
        variants={itemVariants}
        sx={{
          display: 'flex',
          alignItems: { xs: 'flex-start', md: 'center' },
          justifyContent: 'space-between',
          flexDirection: { xs: 'column', md: 'row' },
          gap: 3,
          borderRadius: 3,
          py: 2.75,
          px: 3.5,
          border: '1px solid',
          borderColor: border,
          bgcolor: isDark ? alpha('#fff', 0.02) : '#ffffff',
          boxShadow: isDark ? 'none' : '0 1px 3px rgba(0,0,0,0.02)',
        }}
      >
        <Box sx={{ minWidth: 0 }}>
          <Typography
            variant="caption"
            sx={{
              color: brandTeal,
              fontWeight: 700,
              letterSpacing: 1.2,
              textTransform: 'uppercase',
              fontSize: '0.7rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 0.75,
            }}
          >
            <Clock size={12} strokeWidth={2.5} />
            {greeting}
          </Typography>

          <Typography
            variant="h4"
            noWrap
            sx={{
              fontWeight: 800,
              mt: 0.5,
              color: 'text.primary',
              letterSpacing: '-0.025em',
              fontSize: { xs: '1.5rem', sm: '1.75rem', md: '2rem' },
            }}
          >
            {profileLoading ? (
              <Skeleton width={220} height={40} sx={{ borderRadius: 1.5 }} />
            ) : (
              facultyName
            )}
          </Typography>

          <Box sx={{ mt: 0.75, display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
            <Typography variant="body2" sx={{ fontWeight: 500, color: 'text.secondary', fontSize: '0.84rem' }}>
              {dateStr}
            </Typography>
            {facultyDept && (
              <>
                <Typography variant="caption" sx={{ color: 'text.disabled' }}>•</Typography>
                <Chip
                  label={facultyDept}
                  size="small"
                  sx={{
                    height: 20,
                    fontSize: '0.68rem',
                    fontWeight: 600,
                    bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9',
                    color: 'text.secondary',
                    border: `1px solid ${border}`
                  }}
                />
              </>
            )}
          </Box>
        </Box>

        {/* Live Digital Clock */}
        <Box sx={{ textAlign: { xs: 'left', md: 'right' }, flexShrink: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: { xs: 'flex-start', md: 'flex-end' }, gap: 0.75 }}>
            <Typography
              sx={{
                fontWeight: 800,
                lineHeight: 1,
                letterSpacing: '-0.04em',
                color: brandTeal,
                fontSize: { xs: '2.4rem', md: '3.25rem' },
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {timePart}
            </Typography>
            {periodPart && (
              <Typography
                sx={{
                  fontWeight: 800,
                  lineHeight: 1,
                  color: brandTeal,
                  fontSize: { xs: '0.95rem', md: '1.25rem' },
                  letterSpacing: '0.02em',
                }}
              >
                {periodPart}
              </Typography>
            )}
          </Box>
        </Box>
      </Box>

      {/* ── Stat Summary Cards ── */}
      <Grid container spacing={2} component={motion.div} variants={itemVariants}>
        {statCards.map(({ key, label, value, helper, icon: Icon, accent, onClick }) => (
          <Grid key={key} size={{ xs: 6, md: 3 }}>
            <Card
              onClick={onClick}
              sx={{
                p: 2.25,
                borderRadius: 3,
                boxShadow: 'none',
                border: '1px solid',
                borderColor: border,
                display: 'flex',
                alignItems: 'center',
                gap: 1.75,
                bgcolor: isDark ? alpha('#fff', 0.02) : '#ffffff',
                cursor: 'pointer',
                transition: 'all 0.2s ease',
                '&:hover': {
                  borderColor: alpha(accent, 0.4),
                  boxShadow: `0 4px 20px ${alpha(accent, 0.08)}`,
                  transform: 'translateY(-2px)',
                  '& .stat-chevron': { transform: 'translateX(2px)', opacity: 0.9 },
                },
              }}
            >
              <Box
                sx={{
                  width: 46,
                  height: 46,
                  borderRadius: 2.5,
                  bgcolor: alpha(accent, isDark ? 0.14 : 0.08),
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Icon size={20} color={accent} strokeWidth={1.8} />
              </Box>
              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Typography variant="h5" sx={{ fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.02em' }}>
                  {isInitialLoading ? <Skeleton width={45} /> : value}
                </Typography>
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{
                    fontWeight: 600,
                    mt: 0.4,
                    display: 'block',
                    fontSize: '0.72rem',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {label}
                </Typography>
                <Typography
                  variant="caption"
                  color="text.disabled"
                  sx={{
                    fontSize: '0.66rem',
                    display: 'block',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {helper}
                </Typography>
              </Box>
              <ChevronRight
                size={16}
                className="stat-chevron"
                color={accent}
                style={{ opacity: 0.35, transition: 'all 0.2s ease', flexShrink: 0 }}
              />
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* ── Main Section: Today's Schedule & Recent Sessions ── */}
      <Grid container spacing={2.5} component={motion.div} variants={itemVariants} sx={{ alignItems: 'flex-start' }}>

        {/* ── Today's Schedule Card ── */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card
            sx={{
              borderRadius: 3,
              boxShadow: 'none',
              border: '1px solid',
              borderColor: border,
              bgcolor: isDark ? alpha('#fff', 0.02) : '#ffffff',
              height: 'fit-content',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            <Box
              sx={{
                px: 3,
                py: 2,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderBottom: '1px solid',
                borderColor: isDark ? alpha('#fff', 0.07) : '#f1f5f9',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: brandTeal }} />
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  Today's Schedule
                </Typography>
                {sortedTodayClasses.length > 0 && (
                  <Chip
                    label={`${sortedTodayClasses.length} class${sortedTodayClasses.length !== 1 ? 'es' : ''}`}
                    size="small"
                    sx={{
                      height: 18,
                      fontSize: '0.62rem',
                      fontWeight: 600,
                      bgcolor: isDark ? alpha('#fff', 0.06) : '#f1f5f9',
                      border: 'none',
                    }}
                  />
                )}
              </Box>
              <Button
                component={Link}
                to="/dashboard/faculty/timetable"
                variant="text"
                size="small"
                endIcon={<ArrowRight size={13} />}
                sx={{
                  color: brandTeal,
                  fontWeight: 600,
                  textTransform: 'none',
                  fontSize: '0.78rem',
                  minWidth: 0,
                  p: '2px 6px',
                  '&:hover': { bgcolor: alpha(brandTeal, 0.06) },
                }}
              >
                View Timetable
              </Button>
            </Box>

            <Box
              sx={{
                px: 2.5,
                py: 2,
                display: 'flex',
                flexDirection: 'column',
                flex: 1,
              }}
            >
              {sortedTodayClasses.length === 0 ? (
                <Box sx={{ py: 6, textAlign: 'center', flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <Box sx={{ p: 2, borderRadius: 3, bgcolor: isDark ? alpha('#fff', 0.03) : '#f8fafc', mb: 1.5 }}>
                    <Calendar size={32} color={isDark ? alpha('#fff', 0.2) : '#94a3b8'} strokeWidth={1.4} />
                  </Box>
                  <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>
                    No classes scheduled today
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, maxWidth: 280 }}>
                    You have no lectures or lab sessions assigned for {clock.toLocaleDateString('en-US', { weekday: 'long' })}.
                  </Typography>
                </Box>
              ) : (
                <Stack spacing={1} sx={{ width: '100%' }}>
                  {allCompletedToday && (
                    <Box
                      sx={{
                        px: 2,
                        py: 1,
                        mb: 0.5,
                        borderRadius: 2,
                        bgcolor: isDark ? alpha('#10b981', 0.08) : alpha('#10b981', 0.06),
                        border: `1px solid ${alpha('#10b981', 0.2)}`,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1,
                      }}
                    >
                      <CheckCircle2 size={15} color="#10b981" />
                      <Typography variant="caption" sx={{ color: '#10b981', fontWeight: 600 }}>
                        All scheduled classes completed for today
                      </Typography>
                    </Box>
                  )}

                  {sortedTodayClasses.map((cls: any, idx: number) => {
                    const sectionLabel = formatSectionLabel(cls.section_id)
                    const roomDisplay = normalizeRoom(cls.room_id)
                    const timeDisplay = `${cls.start_time || cls.startTime || '—'} – ${cls.end_time || cls.endTime || '—'}`
                    const metaParts = [timeDisplay]
                    if (roomDisplay) metaParts.push(roomDisplay)

                    const sMin = cls.start_time || cls.startTime ? toMinutes(cls.start_time || cls.startTime) : null
                    const eMin = cls.end_time || cls.endTime ? toMinutes(cls.end_time || cls.endTime) : null

                    const isCurrent = sMin !== null && eMin !== null && nowMin >= sMin && nowMin < eMin
                    const isPast = eMin !== null && nowMin >= eMin
                    const isNext = !isCurrent && idx === nextUpcomingIndex

                    let borderLeftColor = alpha(brandTeal, 0.25)
                    let rowBg = 'transparent'
                    if (isCurrent) {
                      borderLeftColor = brandTeal
                      rowBg = isDark ? alpha(brandTeal, 0.1) : alpha(brandTeal, 0.04)
                    } else if (isNext) {
                      borderLeftColor = '#6366f1'
                      rowBg = isDark ? alpha('#6366f1', 0.08) : alpha('#6366f1', 0.03)
                    }

                    return (
                      <Box
                        key={idx}
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 1.5,
                          py: 1.25,
                          px: 1.75,
                          borderRadius: 2,
                          transition: 'all 0.15s ease',
                          borderLeft: '3px solid',
                          borderColor: borderLeftColor,
                          bgcolor: rowBg,
                          opacity: isPast ? 0.55 : 1,
                          '&:hover': {
                            bgcolor: isDark ? alpha('#fff', 0.03) : '#f8fafc',
                            borderColor: isCurrent ? brandTeal : isNext ? '#6366f1' : brandTeal,
                          },
                        }}
                      >
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.25 }}>
                            <Typography variant="body2" noWrap sx={{ fontWeight: 600, fontSize: '0.84rem' }}>
                              {cls.subject_name || cls.subjectName || cls.course_code || 'Subject'}
                            </Typography>
                            {isCurrent && (
                              <Chip
                                label="In Progress"
                                size="small"
                                sx={{
                                  height: 18,
                                  fontSize: '0.6rem',
                                  fontWeight: 700,
                                  color: brandTeal,
                                  bgcolor: alpha(brandTeal, 0.12),
                                  border: `1px solid ${alpha(brandTeal, 0.25)}`,
                                  flexShrink: 0,
                                }}
                              />
                            )}
                            {isNext && (
                              <Chip
                                label="Next Up"
                                size="small"
                                sx={{
                                  height: 18,
                                  fontSize: '0.6rem',
                                  fontWeight: 700,
                                  color: '#6366f1',
                                  bgcolor: alpha('#6366f1', 0.1),
                                  border: `1px solid ${alpha('#6366f1', 0.25)}`,
                                  flexShrink: 0,
                                }}
                              />
                            )}
                          </Box>

                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', display: 'block' }}>
                            {sectionLabel}
                          </Typography>

                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{
                              fontSize: '0.7rem',
                              fontWeight: 600,
                              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
                              fontVariantNumeric: 'tabular-nums',
                              letterSpacing: '0.01em',
                              display: 'block',
                              mt: 0.2,
                            }}
                          >
                            {metaParts.join(' · ')}
                          </Typography>
                        </Box>

                        <Chip
                          label={isPast ? 'Done' : (cls.slot_type || 'Lecture')}
                          size="small"
                          sx={{
                            height: 20,
                            fontSize: '0.65rem',
                            fontWeight: 600,
                            flexShrink: 0,
                            bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9',
                            color: isPast ? 'text.disabled' : 'text.secondary',
                            border: 'none',
                          }}
                        />
                      </Box>
                    )
                  })}
                </Stack>
              )}
            </Box>
          </Card>
        </Grid>

        {/* ── Recent Sessions Card ── */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card
            sx={{
              borderRadius: 3,
              boxShadow: 'none',
              border: '1px solid',
              borderColor: border,
              bgcolor: isDark ? alpha('#fff', 0.02) : '#ffffff',
              height: 'fit-content',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            <Box
              sx={{
                px: 3,
                py: 2,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                borderBottom: '1px solid',
                borderColor: isDark ? alpha('#fff', 0.07) : '#f1f5f9',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#6366f1' }} />
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                  Recent Sessions
                </Typography>
              </Box>
              <Button
                component={Link}
                to="/dashboard/faculty/sessions"
                variant="text"
                size="small"
                endIcon={<ArrowRight size={13} />}
                sx={{
                  color: brandTeal,
                  fontWeight: 600,
                  textTransform: 'none',
                  fontSize: '0.78rem',
                  minWidth: 0,
                  p: '2px 6px',
                  '&:hover': { bgcolor: alpha(brandTeal, 0.06) },
                }}
              >
                View All
              </Button>
            </Box>

            <Stack>
              {sessions.length === 0 ? (
                <Box sx={{ py: 6, textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                  <Box sx={{ p: 2, borderRadius: 3, bgcolor: isDark ? alpha('#fff', 0.03) : '#f8fafc', mb: 1.5 }}>
                    <History size={32} color={isDark ? alpha('#fff', 0.2) : '#94a3b8'} strokeWidth={1.4} />
                  </Box>
                  <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary' }}>
                    No recent sessions
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ mt: 0.5, maxWidth: 280 }}>
                    Class attendance sessions will show up here once initiated.
                  </Typography>
                </Box>
              ) : (
                sessions.slice(0, 5).map((session: any) => {
                  const sectionLabel = formatSectionLabel(session.section_id)
                  const sessionDate = formatDateShortIN(session.started_at)
                  const att = recentAttendanceMap.get(session.id)
                  return (
                    <Box
                      key={session.id}
                      onClick={() => setSelectedSessionId(session.id)}
                      sx={{
                        px: 3,
                        py: 1.75,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1.5,
                        cursor: 'pointer',
                        transition: 'all 0.15s ease',
                        borderBottom: '1px solid',
                        borderColor: isDark ? alpha('#fff', 0.04) : '#f1f5f9',
                        '&:hover': {
                          bgcolor: isDark ? alpha('#0d9488', 0.06) : alpha('#0d9488', 0.03),
                          '& .session-chevron': { color: '#0d9488', transform: 'translateX(2px)' }
                        },
                        '&:last-of-type': { borderBottom: 'none' }
                      }}
                    >
                      <Box
                        sx={{
                          width: 36,
                          height: 36,
                          borderRadius: 2,
                          bgcolor: alpha(brandTeal, isDark ? 0.12 : 0.08),
                          color: brandTeal,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                          border: `1px solid ${alpha(brandTeal, 0.2)}`
                        }}
                      >
                        <BookOpen size={16} />
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="body2" noWrap sx={{ fontWeight: 600, fontSize: '0.84rem' }}>
                          {session.subject_name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                          {sectionLabel}{sessionDate ? ` · ${sessionDate}` : ''}
                        </Typography>
                      </Box>
                      {att && att.total > 0 && (
                        <Tooltip title={`${att.present} present out of ${att.total} students`} arrow>
                          <Chip
                            label={`${att.present}/${att.total}`}
                            size="small"
                            sx={{
                              height: 22,
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              flexShrink: 0,
                              color: '#10B981',
                              bgcolor: alpha('#10B981', 0.1),
                              border: `1px solid ${alpha('#10B981', 0.2)}`,
                              '& .MuiChip-label': { px: 0.75 },
                            }}
                          />
                        </Tooltip>
                      )}
                      <Chip
                        label={session.status?.toUpperCase() === 'OPEN' || session.status?.toUpperCase() === 'IN_PROGRESS' ? 'Live' : 'Done'}
                        size="small"
                        sx={{
                          height: 22,
                          fontSize: '0.67rem',
                          fontWeight: 700,
                          flexShrink: 0,
                          color: session.status?.toUpperCase() === 'OPEN' || session.status?.toUpperCase() === 'IN_PROGRESS' ? '#0891b2' : 'text.disabled',
                          bgcolor: session.status?.toUpperCase() === 'OPEN' || session.status?.toUpperCase() === 'IN_PROGRESS' ? alpha('#0891b2', 0.12) : (isDark ? alpha('#fff', 0.05) : '#f1f5f9'),
                          border: session.status?.toUpperCase() === 'OPEN' || session.status?.toUpperCase() === 'IN_PROGRESS' ? `1px solid ${alpha('#0891b2', 0.25)}` : 'none',
                          '& .MuiChip-label': { px: 0.75 },
                        }}
                      />
                      <ChevronRight
                        size={16}
                        className="session-chevron"
                        color={isDark ? alpha('#fff', 0.25) : '#94a3b8'}
                        style={{ transition: 'all 0.15s ease' }}
                      />
                    </Box>
                  )
                })
              )}
            </Stack>
          </Card>
        </Grid>
      </Grid>

      {/* ── Session Detail Modal ── */}
      <FacultySessionDetailModal
        open={!!selectedSessionId}
        sessionId={selectedSessionId}
        onClose={() => setSelectedSessionId(null)}
      />

      {/* ── Assigned Subjects Modal ── */}
      <Dialog
        open={statModal === 'subjects'}
        onClose={() => setStatModal(null)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 3,
            maxHeight: '80vh',
            bgcolor: isDark ? '#141414' : '#ffffff',
            border: `1px solid ${border}`,
            boxShadow: isDark ? '0 20px 45px rgba(0,0,0,0.7)' : '0 20px 45px rgba(0,0,0,0.1)'
          },
        }}
      >
        <DialogContent sx={{ p: 0 }}>
          <Box
            sx={{
              px: 3,
              py: 2,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '1px solid',
              borderColor: border,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ width: 28, height: 28, borderRadius: 1.5, bgcolor: alpha(brandTeal, 0.12), color: brandTeal, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <BookOpen size={16} />
              </Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                Assigned Subjects ({subjectList.length})
              </Typography>
            </Box>
            <IconButton size="small" onClick={() => setStatModal(null)}>
              <X size={18} />
            </IconButton>
          </Box>

          <Box sx={{ p: 2.5, maxHeight: 380, overflowY: 'auto' }}>
            {subjectList.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                No subjects assigned in your current timetable.
              </Typography>
            ) : (
              <Stack spacing={1.5}>
                {subjectList.map((subj) => (
                  <Card
                    key={subj.course_code}
                    sx={{
                      p: 2,
                      borderRadius: 2,
                      border: '1px solid',
                      borderColor: border,
                      boxShadow: 'none',
                      bgcolor: isDark ? alpha('#fff', 0.02) : '#f8fafc',
                    }}
                  >
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                        {subj.subject_name}
                      </Typography>
                      <Chip
                        label={subj.course_code}
                        size="small"
                        sx={{
                          height: 20,
                          fontSize: '0.68rem',
                          fontFamily: 'monospace',
                          fontWeight: 700,
                          color: brandTeal,
                          bgcolor: alpha(brandTeal, 0.1),
                          border: `1px solid ${alpha(brandTeal, 0.2)}`,
                        }}
                      />
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
                      <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                        Sections:
                      </Typography>
                      {subj.sections.sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })).map((sec) => (
                        <Chip
                          key={sec}
                          label={formatSectionLabel(sec)}
                          size="small"
                          sx={{
                            height: 20,
                            fontSize: '0.68rem',
                            fontWeight: 600,
                            bgcolor: isDark ? alpha('#fff', 0.06) : '#ffffff',
                            border: `1px solid ${border}`,
                          }}
                        />
                      ))}
                    </Box>
                  </Card>
                ))}
              </Stack>
            )}
          </Box>

          <Box
            sx={{
              p: 2,
              borderTop: '1px solid',
              borderColor: border,
              display: 'flex',
              justifyContent: 'flex-end',
              bgcolor: isDark ? alpha('#fff', 0.02) : '#fafafa',
            }}
          >
            <Button
              variant="outlined"
              size="small"
              endIcon={<ArrowRight size={14} />}
              onClick={() => {
                setStatModal(null)
                navigate('/dashboard/faculty/curriculum')
              }}
              sx={{
                borderRadius: 2,
                textTransform: 'none',
                fontWeight: 600,
                fontSize: '0.78rem',
                color: brandTeal,
                borderColor: alpha(brandTeal, 0.4),
                '&:hover': {
                  borderColor: brandTeal,
                  bgcolor: alpha(brandTeal, 0.05),
                },
              }}
            >
              View Curriculum & Syllabus
            </Button>
          </Box>
        </DialogContent>
      </Dialog>

      {/* ── Today's Absentees Modal ── */}
      <Dialog
        open={statModal === 'absentees'}
        onClose={() => setStatModal(null)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: 3,
            maxHeight: '80vh',
            bgcolor: isDark ? '#141414' : '#ffffff',
            border: `1px solid ${border}`,
            boxShadow: isDark ? '0 20px 45px rgba(0,0,0,0.7)' : '0 20px 45px rgba(0,0,0,0.1)'
          },
        }}
      >
        <DialogContent sx={{ p: 0 }}>
          <Box
            sx={{
              px: 3,
              py: 2,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              borderBottom: '1px solid',
              borderColor: border,
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ width: 28, height: 28, borderRadius: 1.5, bgcolor: alpha('#ef4444', 0.12), color: '#ef4444', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <UserX size={16} />
              </Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                Today's Absentees ({totalAbsentees})
              </Typography>
            </Box>
            <IconButton size="small" onClick={() => setStatModal(null)}>
              <X size={18} />
            </IconButton>
          </Box>

          <Box sx={{ maxHeight: 380, overflowY: 'auto' }}>
            {todayAbsentList.length === 0 ? (
              <Box sx={{ py: 6, textAlign: 'center', px: 3 }}>
                <Box sx={{ p: 1.5, borderRadius: 3, bgcolor: alpha('#10b981', 0.1), display: 'inline-flex', mb: 1.5 }}>
                  <CheckCircle2 size={28} color="#10b981" />
                </Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                  {todaySessions.length > 0 ? 'No absentees recorded today!' : 'No sessions conducted today yet'}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                  {todaySessions.length > 0
                    ? 'All students were marked present across today’s sessions.'
                    : 'Absentees will automatically appear here once attendance sessions are held today.'}
                </Typography>
              </Box>
            ) : (
              <Box>
                <Box
                  sx={{
                    px: 3,
                    py: 1.25,
                    display: 'grid',
                    gridTemplateColumns: '1.2fr 130px 100px',
                    gap: 1,
                    borderBottom: '1px solid',
                    borderColor: border,
                    bgcolor: isDark ? alpha('#fff', 0.03) : '#f8fafc',
                  }}
                >
                  <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', fontSize: '0.68rem', letterSpacing: '0.04em' }}>
                    STUDENT
                  </Typography>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', fontSize: '0.68rem', letterSpacing: '0.04em' }}>
                    ROLL NUMBER
                  </Typography>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', fontSize: '0.68rem', letterSpacing: '0.04em' }}>
                    SECTION
                  </Typography>
                </Box>
                {todayAbsentList.map((stu: any, i: number) => (
                  <Box
                    key={stu.student_id || i}
                    sx={{
                      px: 3,
                      py: 1.35,
                      display: 'grid',
                      gridTemplateColumns: '1.2fr 130px 100px',
                      gap: 1,
                      borderBottom: i < todayAbsentList.length - 1 ? '1px solid' : 'none',
                      borderColor: isDark ? alpha('#fff', 0.04) : '#f1f5f9',
                      '&:hover': { bgcolor: isDark ? alpha('#fff', 0.02) : '#f8fafc' },
                    }}
                  >
                    <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {stu.name || stu.student_id || '—'}
                    </Typography>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{
                        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
                        fontSize: '0.74rem',
                        alignSelf: 'center',
                      }}
                    >
                      {stu.roll_number || '—'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', alignSelf: 'center' }}>
                      {formatSectionLabel(stu.section_id)}
                    </Typography>
                  </Box>
                ))}
              </Box>
            )}
          </Box>
        </DialogContent>
      </Dialog>
    </Box>
  )
}

export default FacultyDashboard
