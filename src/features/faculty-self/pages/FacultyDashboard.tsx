import { useMemo, useState, useEffect } from 'react'
import { useQueries } from '@tanstack/react-query'
import {
  Box, Typography, Card, Stack, alpha, useTheme, Button, Grid, Chip, CircularProgress,
  Dialog, DialogContent, IconButton,
} from '@mui/material'
import { BookOpen, Users, Calendar, ArrowRight, ChevronRight, X, UserX } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  useFacultyProfile, useFacultySessionHistory, useFacultyTimetable,
  useFacultyStudents,
} from '../hooks/useFaculty'
import FacultySessionDetailModal from '../components/FacultySessionDetailModal'
import apiClient from '@config/apiClient'

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.06 } }
}
const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3 } }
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
  const [h, m] = t.split(':').map(Number)
  return h * 60 + m
}

const normalizeRoom = (room: string | null | undefined): string => {
  if (!room) return ''
  const cleaned = String(room).replace(/^(room|ROOM)[_\-]*/i, '').trim()
  return cleaned ? `ROOM: ${cleaned}` : ''
}

const SESSION_STATUS: Record<string, { label: string; color: string; bg: string }> = {
  ACTIVE:   { label: 'Live',      color: '#0891b2', bg: 'rgba(8,145,178,0.12)' },
  IGNITING: { label: 'Starting',  color: '#F59E0B', bg: 'rgba(245,158,11,0.12)' },
  CLOSED:   { label: 'Completed', color: '#10B981', bg: 'rgba(16,185,129,0.10)' },
  EXPIRED:  { label: 'Expired',   color: '#EF4444', bg: 'rgba(239,68,68,0.12)'  },
}

type StatKey = 'subjects' | 'classes' | 'students' | 'absentees'

const FacultyDashboard = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const brandTeal = '#0d9488'
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const navigate = useNavigate()
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null)
  const [clock, setClock] = useState(new Date())
  const [statModal, setStatModal] = useState<StatKey | null>(null)

  useEffect(() => {
    const id = setInterval(() => setClock(new Date()), 60_000)
    return () => clearInterval(id)
  }, [])

  const { data: profile, isLoading: profileLoading } = useFacultyProfile()
  const { data: sessionData, isLoading: sessionsLoading } = useFacultySessionHistory(5, 0)
  const rawSessions: any[] = sessionData?.sessions || []
  const { data: timetable = [] } = useFacultyTimetable()
  const { data: allStudents = [] } = useFacultyStudents()

  const timetableLookup = useMemo(() => {
    const map = new Map<string, string>()
    for (const slot of timetable as any[]) {
      map.set(`${slot.course_code}__${slot.section_id}`, slot.subject_name || '')
    }
    return map
  }, [timetable])

  const sessions = useMemo(() =>
    rawSessions.map((s: any) => {
      const key = `${s.course_code}__${s.section_id}`
      return {
        ...s,
        subject_name: timetableLookup.get(key) || s.course_code || 'Session',
      }
    }),
  [rawSessions, timetableLookup])

  const h = clock.getHours()
  const greeting = h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening'
  const dateStr = clock.toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
  const timeStr = clock.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false })
  const [timePart, periodPart] = timeStr.split(' ')

  const todayDay = clock.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase()
  const todayClasses = timetable.filter((s: any) => s.day_of_week?.toLowerCase() === todayDay)

  const nowMin = clock.getHours() * 60 + clock.getMinutes()
  // ── Derived stats ──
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
  const attendanceResults = useQueries({
    queries: todaySessionIds.map((id: string) => ({
      queryKey: ['faculty-attendance-summary', id],
      queryFn: async () => {
        const { data } = await apiClient.get(`/api/v1/faculty/attendance-summary/${id}`)
        return data as { absent?: number; records?: any[]; course_code?: string; section_id?: string } | null
      },
      enabled: !!id,
      staleTime: 60_000,
    })),
  })

  // ── Attendance summaries for recent sessions ──
  const recentSessionIds = useMemo(() => sessions.map((s: any) => s.id).filter(Boolean), [sessions])
  const recentAttendanceResults = useQueries({
    queries: recentSessionIds.map((id: string) => ({
      queryKey: ['faculty-attendance-summary', id],
      queryFn: async () => {
        const { data } = await apiClient.get(`/api/v1/faculty/attendance-summary/${id}`)
        return data as { present?: number; absent?: number; total_students?: number } | null
      },
      enabled: !!id,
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

  // ── Subjects list for modal ──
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

  // ── Absent students — today only, resolve from roster ──
  const todayAbsentList = useMemo(() => {
    const studentLookup = new Map<string, any>()
    for (const s of allStudents as any[]) {
      const id = s.student_id || s.email || ''
      if (id) studentLookup.set(id.toLowerCase(), s)
    }
    const deduped = new Map<string, any>()
    for (const r of attendanceResults) {
      if (!r.data?.records) continue
      for (const rec of r.data.records) {
        if (rec.status !== 'absent') continue
        const sid = (rec.student_id || '').toLowerCase()
        if (!sid || deduped.has(sid)) continue
        const roster = studentLookup.get(sid)
        deduped.set(sid, {
          student_id: rec.student_id || '',
          name: rec.student_name || rec.name || roster?.name || '',
          roll_number: rec.roll_number || rec.roll || roster?.roll_number || '',
          section_id: rec.section_id || r.data.section_id || roster?.section_id || '',
        })
      }
    }
    return Array.from(deduped.values())
  }, [attendanceResults, allStudents])
  const totalAbsentees = todayAbsentList.length

  const statCards = [
    { key: 'subjects' as StatKey, label: 'Assigned Subjects', value: String(uniqueSubjects), icon: BookOpen, accent: brandTeal },
    { key: 'classes' as StatKey, label: "Today's Classes", value: String(todayClasses.length), icon: Calendar, accent: '#6366f1' },
    { key: 'students' as StatKey, label: 'Total Students', value: String(uniqueStudents), icon: Users, accent: '#0ea5e9' },
    { key: 'absentees' as StatKey, label: 'Absentees', value: String(totalAbsentees), icon: UserX, accent: '#ef4444' },
  ]

  return (
    <Box
      component={motion.div}
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      {/* ── Hero ── */}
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
          py: 2.5,
          px: 3.5,
          border: '1px solid',
          borderColor: border,
          bgcolor: isDark ? alpha('#fff', 0.02) : '#fff',
        }}
      >
        <Box>
          <Typography
            variant="caption"
            sx={{ color: brandTeal, fontWeight: 700, letterSpacing: 1.5, textTransform: 'uppercase', fontSize: '0.68rem' }}
          >
            {greeting}
          </Typography>
          <Typography variant="h4" sx={{ fontWeight: 800, mt: 0.5, color: 'text.primary', letterSpacing: '-0.02em' }}>
            {profileLoading ? '…' : ((profile as any)?.profile?.name || profile?.name || profile?.full_name || 'Faculty')}
          </Typography>
          <Box sx={{ mt: 0.75, display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography variant="body2" sx={{ fontWeight: 400, color: 'text.secondary' }}>
              {dateStr}
            </Typography>
            {sessions.length > 0 && (
              <Chip
                label={`${sessions.length} recent session${sessions.length !== 1 ? 's' : ''}`}
                size="small"
                sx={{
                  height: 20, fontSize: '0.65rem', fontWeight: 600,
                  color: brandTeal, bgcolor: alpha(brandTeal, isDark ? 0.1 : 0.06), border: 'none',
                }}
              />
            )}
          </Box>
        </Box>
        <Box sx={{ textAlign: { xs: 'left', md: 'right' }, flexShrink: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: { xs: 'flex-start', md: 'flex-end' }, gap: 0.5 }}>
            <Typography sx={{ fontWeight: 800, lineHeight: 1, letterSpacing: '-0.04em', color: brandTeal, fontSize: { xs: '2.25rem', md: '3.25rem' }, fontVariantNumeric: 'tabular-nums' }}>
              {timePart}
            </Typography>
            {periodPart && (
              <Typography sx={{ fontWeight: 800, lineHeight: 1, color: brandTeal, fontSize: { xs: '0.95rem', md: '1.3rem' }, letterSpacing: '0.01em' }}>
                {periodPart}
              </Typography>
            )}
          </Box>
        </Box>
      </Box>

      {/* ── Stat Cards ── */}
      <Grid container spacing={2} component={motion.div} variants={itemVariants}>
        {statCards.map(({ key, label, value, icon: Icon, accent }) => (
          <Grid key={key} size={{ xs: 6, md: 3 }}>
            <Card
              onClick={() => key === 'students' ? navigate('/dashboard/faculty/students') : setStatModal(key)}
              sx={{
                p: 2, borderRadius: 3, boxShadow: 'none', border: '1px solid', borderColor: border,
                display: 'flex', alignItems: 'center', gap: 1.5,
                bgcolor: isDark ? alpha('#fff', 0.02) : '#fff',
                cursor: 'pointer', transition: 'all 0.2s ease',
                '&:hover': {
                  borderColor: alpha(accent, 0.35),
                  boxShadow: `0 4px 20px ${alpha(accent, 0.08)}`,
                  transform: 'translateY(-1px)',
                },
              }}
            >
              <Box sx={{ width: 40, height: 40, borderRadius: 2, bgcolor: alpha(accent, isDark ? 0.12 : 0.08), display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Icon size={18} color={accent} strokeWidth={1.8} />
              </Box>
              <Box>
                <Typography variant="h5" sx={{ fontWeight: 800, lineHeight: 1, letterSpacing: '-0.02em' }}>{value}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500, mt: 0.15, display: 'block', fontSize: '0.68rem' }}>{label}</Typography>
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* ── Main Grid ── */}
      <Grid container spacing={2.5} component={motion.div} variants={itemVariants} sx={{ alignItems: 'stretch' }}>

        {/* Today's Schedule */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ borderRadius: 3, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? alpha('#fff', 0.02) : '#fff', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <Box sx={{ px: 3, py: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid', borderColor: isDark ? alpha('#fff', 0.07) : '#f1f5f9' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: brandTeal }} />
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Today's Schedule</Typography>
              </Box>
              <Button component={Link} to="/dashboard/faculty/timetable" variant="text" size="small" endIcon={<ArrowRight size={13} />} sx={{ color: brandTeal, fontWeight: 600, textTransform: 'none', fontSize: '0.78rem', minWidth: 0, p: '2px 6px' }}>
                View Timetable
              </Button>
            </Box>
            <Box sx={{ px: 2, py: todayClasses.length === 0 ? 5 : 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: todayClasses.length === 0 ? 'center' : 'flex-start', flex: 1 }}>
              {todayClasses.length === 0 ? (
                <>
                  <Calendar size={32} color={isDark ? alpha('#fff', 0.12) : '#cbd5e1'} strokeWidth={1.4} />
                  <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.disabled', mt: 2 }}>No classes scheduled today</Typography>
                </>
              ) : (
                <Stack spacing={0.5} sx={{ width: '100%' }}>
                  {todayClasses.map((cls: any, idx: number) => {
                    const sectionLabel = formatSectionLabel(cls.section_id)
                    const roomDisplay = normalizeRoom(cls.room_id)
                    const timeDisplay = `${cls.start_time || cls.startTime || '—'} – ${cls.end_time || cls.endTime || '—'}`
                    const metaParts = [timeDisplay]
                    if (roomDisplay) metaParts.push(roomDisplay)

                    const sMin = cls.start_time || cls.startTime ? toMinutes(cls.start_time || cls.startTime) : null
                    const eMin = cls.end_time || cls.endTime ? toMinutes(cls.end_time || cls.endTime) : null
                    const isActive = sMin !== null && eMin !== null && nowMin >= sMin && nowMin < eMin
                    const isPast = eMin !== null && nowMin >= eMin

                    return (
                      <Box key={idx} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1.1, px: 1.5, borderRadius: 2, transition: 'all 0.15s ease', borderLeft: '3px solid', borderColor: isActive ? '#0891b2' : alpha(brandTeal, 0.2), bgcolor: isActive ? (isDark ? 'rgba(8,145,178,0.06)' : 'rgba(8,145,178,0.04)') : 'transparent', opacity: isPast ? 0.5 : 1, '&:hover': { bgcolor: isDark ? alpha('#fff', 0.03) : '#f8fafc', borderLeftColor: brandTeal } }}>
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 0.15 }}>
                            <Typography variant="body2" noWrap sx={{ fontWeight: 600, fontSize: '0.82rem' }}>{cls.subject_name || cls.subjectName || 'N/A'}</Typography>
                            {isActive && <Chip label="Now" size="small" sx={{ height: 16, fontSize: '0.58rem', fontWeight: 700, color: '#0891b2', bgcolor: 'rgba(8,145,178,0.1)', border: '1px solid rgba(8,145,178,0.2)', flexShrink: 0 }} />}
                          </Box>
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', display: 'block' }}>{sectionLabel}</Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', fontWeight: 600, fontFamily: '"SF Mono", "Cascadia Code", "Consolas", monospace', fontVariantNumeric: 'tabular-nums', letterSpacing: '0.01em', display: 'block' }}>{metaParts.join(' · ')}</Typography>
                        </Box>
                        <Chip label={cls.slot_type || 'regular'} size="small" sx={{ height: 20, fontSize: '0.65rem', fontWeight: 600, flexShrink: 0, bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9' }} />
                      </Box>
                    )
                  })}
                </Stack>
              )}
            </Box>
          </Card>
        </Grid>

        {/* Recent Sessions */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ borderRadius: 3, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? alpha('#fff', 0.02) : '#fff', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            <Box sx={{ px: 3, py: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid', borderColor: isDark ? alpha('#fff', 0.07) : '#f1f5f9' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#6366f1' }} />
                <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Recent Sessions</Typography>
              </Box>
              <Button component={Link} to="/dashboard/faculty/sessions" variant="text" size="small" endIcon={<ArrowRight size={13} />} sx={{ color: brandTeal, fontWeight: 600, textTransform: 'none', fontSize: '0.78rem', minWidth: 0, p: '2px 6px' }}>
                View All
              </Button>
            </Box>
            <Stack divider={null} sx={{ flex: 1 }}>
              {sessionsLoading ? (
                <Box sx={{ py: 4, display: 'flex', justifyContent: 'center', flex: 1 }}><CircularProgress size={24} /></Box>
              ) : sessions.length === 0 ? (
                <Box sx={{ py: 4, textAlign: 'center', flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}><Typography variant="body2" color="text.secondary">No recent sessions</Typography></Box>
              ) : (
                sessions.map((session: any) => {
                  const statusInfo = SESSION_STATUS[session.status?.toUpperCase()] || SESSION_STATUS.CLOSED
                  const sectionLabel = formatSectionLabel(session.section_id)
                  const sessionDate = session.started_at ? new Date(session.started_at).toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' }) : ''
                  const att = recentAttendanceMap.get(session.id)
                  return (
                    <Box key={session.id} onClick={() => setSelectedSessionId(session.id)} sx={{ px: 3, py: 1.75, display: 'flex', alignItems: 'center', gap: 1.5, cursor: 'pointer', transition: 'all 0.15s ease', borderBottom: '1px solid', borderColor: isDark ? alpha('#fff', 0.04) : '#f1f5f9', '&:hover': { bgcolor: isDark ? alpha('#fff', 0.03) : '#f8fafc' }, '&:last-of-type': { borderBottom: 'none' } }}>
                      <Box sx={{ width: 36, height: 36, borderRadius: 1.5, bgcolor: alpha(brandTeal, isDark ? 0.12 : 0.08), display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <BookOpen size={16} color={brandTeal} strokeWidth={1.8} />
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="body2" noWrap sx={{ fontWeight: 600, fontSize: '0.82rem' }}>{session.subject_name}</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>{sectionLabel}{sessionDate ? ` · ${sessionDate}` : ''}</Typography>
                      </Box>
                      {att && att.total > 0 && (
                        <Chip
                          label={`${att.present}/${att.total}`}
                          size="small"
                          sx={{
                            height: 20, fontSize: '0.65rem', fontWeight: 700, flexShrink: 0,
                            color: '#10B981', bgcolor: 'rgba(16,185,129,0.1)',
                            border: '1px solid rgba(16,185,129,0.2)',
                            '& .MuiChip-label': { px: 0.75 },
                          }}
                        />
                      )}
                      <Chip label={statusInfo.label} size="small" sx={{ height: 20, fontSize: '0.65rem', fontWeight: 700, color: statusInfo.color, bgcolor: statusInfo.bg, border: 'none', flexShrink: 0, '& .MuiChip-label': { px: 0.75 } }} />
                      <ChevronRight size={16} color={isDark ? alpha('#fff', 0.2) : '#cbd5e1'} strokeWidth={2} />
                    </Box>
                  )
                })
              )}
            </Stack>
          </Card>
        </Grid>
      </Grid>

      <FacultySessionDetailModal open={!!selectedSessionId} sessionId={selectedSessionId} onClose={() => setSelectedSessionId(null)} />

      {/* ── Stat Detail Modals ── */}
      <Dialog open={statModal === 'subjects'} onClose={() => setStatModal(null)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3, maxHeight: '80vh' } }}>
        <DialogContent sx={{ p: 0 }}>
          <Box sx={{ px: 3, py: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid', borderColor: 'divider' }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Assigned Subjects</Typography>
            <IconButton size="small" onClick={() => setStatModal(null)}><X size={18} /></IconButton>
          </Box>
          <Box sx={{ p: 2, maxHeight: 400, overflowY: 'auto' }}>
            {subjectList.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>No subjects assigned</Typography>
            ) : subjectList.map((subj, i) => (
              <Box key={subj.course_code} sx={{ py: 1.5, borderBottom: i < subjectList.length - 1 ? '1px solid' : 'none', borderColor: 'divider' }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{subj.subject_name}</Typography>
                <Typography variant="caption" color="text.secondary">{subj.course_code} · {subj.sections.map(s => formatSectionLabel(s)).sort((a, b) => {
                  const aId = a.split(/[-\s]/).pop() || ''
                  const bId = b.split(/[-\s]/).pop() || ''
                  return aId.localeCompare(bId, undefined, { numeric: true, sensitivity: 'base' })
                }).join(', ')}</Typography>
              </Box>
            ))}
          </Box>
        </DialogContent>
      </Dialog>

      <Dialog open={statModal === 'classes'} onClose={() => setStatModal(null)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3, maxHeight: '80vh' } }}>
        <DialogContent sx={{ p: 0 }}>
          <Box sx={{ px: 3, py: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid', borderColor: 'divider' }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Today's Classes</Typography>
            <IconButton size="small" onClick={() => setStatModal(null)}><X size={18} /></IconButton>
          </Box>
          <Box sx={{ p: 2, maxHeight: 400, overflowY: 'auto' }}>
            {todayClasses.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>No classes today</Typography>
            ) : todayClasses.map((cls: any, i: number) => (
              <Box key={i} sx={{ py: 1.5, borderBottom: i < todayClasses.length - 1 ? '1px solid' : 'none', borderColor: 'divider' }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{cls.subject_name || cls.subjectName || 'N/A'}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {formatSectionLabel(cls.section_id)} · {cls.start_time || cls.startTime || '—'} – {cls.end_time || cls.endTime || '—'}{cls.room_id ? ` · ${normalizeRoom(cls.room_id)}` : ''}
                </Typography>
              </Box>
            ))}
          </Box>
        </DialogContent>
      </Dialog>

      <Dialog open={statModal === 'absentees'} onClose={() => setStatModal(null)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3, maxHeight: '80vh' } }}>
        <DialogContent sx={{ p: 0 }}>
          <Box sx={{ px: 3, py: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid', borderColor: 'divider' }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Absentees ({totalAbsentees})</Typography>
            <IconButton size="small" onClick={() => setStatModal(null)}><X size={18} /></IconButton>
          </Box>
          <Box sx={{ maxHeight: 400, overflowY: 'auto' }}>
            {todayAbsentList.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center', px: 2 }}>No absentees today</Typography>
            ) : (
              <Box>
                <Box sx={{ px: 3, py: 1, display: 'grid', gridTemplateColumns: '1fr 140px 120px', gap: 1, borderBottom: '1px solid', borderColor: 'divider', bgcolor: isDark ? alpha('#fff', 0.03) : '#f8fafc' }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', fontSize: '0.68rem' }}>STUDENT</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', fontSize: '0.68rem' }}>ROLL NUMBER</Typography>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', fontSize: '0.68rem' }}>SECTION</Typography>
                </Box>
                {todayAbsentList.map((stu: any, i: number) => (
                  <Box key={stu.student_id || i} sx={{ px: 3, py: 1.25, display: 'grid', gridTemplateColumns: '1fr 140px 120px', gap: 1, borderBottom: i < todayAbsentList.length - 1 ? '1px solid' : 'none', borderColor: isDark ? alpha('#fff', 0.04) : '#f1f5f9', '&:hover': { bgcolor: isDark ? alpha('#fff', 0.02) : '#f8fafc' } }}>
                    <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{stu.name || stu.student_id || '—'}</Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontFamily: '"SF Mono", "Cascadia Code", "Consolas", monospace', fontSize: '0.72rem', alignSelf: 'center' }}>{stu.roll_number || '—'}</Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', alignSelf: 'center' }}>{formatSectionLabel(stu.section_id)}</Typography>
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
