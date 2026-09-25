import { useState, useMemo } from 'react'
import {
  Box, Typography, Card, Stack, Grid, Chip, alpha, useTheme,
  Button, Dialog, DialogContent, DialogActions, IconButton,
} from '@mui/material'
import {
  BookOpen, CalendarCheck, BarChart3, Mail, X, ChevronDown,
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useStudentProfile, useStudentAttendance, useStudentTimetable, useStudentAttendanceDetail } from '../hooks/useStudent'
import { useInbox } from '../../notifications/hooks/useNotifications'
import { Reveal } from '@shared/components/Reveal'

const getWeekStart = (d: Date) => {
  const date = new Date(d)
  const day = date.getDay()
  const diff = date.getDate() - day + (day === 0 ? -6 : 1)
  date.setDate(diff)
  return date.toISOString().split('T')[0]
}

const StudentDashboard = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'

  const { data: profile } = useStudentProfile()
  const { data: attendance } = useStudentAttendance()
  const { data: timetable } = useStudentTimetable(getWeekStart(new Date()))
  const { data: allDetails } = useStudentAttendanceDetail()
  const { data: inboxData } = useInbox()

  const [selectedNotice, setSelectedNotice] = useState<any | null>(null)
  const [noticesExpanded, setNoticesExpanded] = useState(false)

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  const courseDetailsMap = useMemo(() => {
    const map: Record<string, Map<string, { session_id: string; status: string; scanned_at: string | null }>> = {}
    if (allDetails) {
      for (const d of allDetails) {
        if (!map[d.course_code]) map[d.course_code] = new Map()
        map[d.course_code].set(d.session_id, { session_id: d.session_id, status: d.status, scanned_at: d.scanned_at })
      }
    }
    const result: Record<string, { session_id: string; status: string; scanned_at: string | null }[]> = {}
    for (const [code, sessionMap] of Object.entries(map)) {
      result[code] = Array.from(sessionMap.values())
    }
    return result
  }, [allDetails])

  const courseNameMap = useMemo(() => {
    const map: Record<string, string> = {}
    if (timetable) {
      for (const slot of timetable) {
        if (slot.course_code && slot.subject_name) {
          map[slot.course_code] = slot.subject_name
        }
      }
    }
    return map
  }, [timetable])

  const overallStats = useMemo(() => {
    const subjectSummaries = attendance?.filter((s) => s.course_code !== 'OVERALL') ?? []
    if (subjectSummaries.length === 0) {
      return { totalSessions: 0, attendedSessions: 0, overallPercentage: 0 }
    }
    let totalSessions = 0
    let attendedSessions = 0
    for (const s of subjectSummaries) {
      const records = courseDetailsMap[s.course_code] ?? []
      totalSessions += records.length
      attendedSessions += records.filter((r) => r.status.toLowerCase() === 'present').length
    }
    const overallPercentage = totalSessions > 0 ? (attendedSessions / totalSessions) * 100 : 0
    return { totalSessions, attendedSessions, overallPercentage }
  }, [attendance, courseDetailsMap])

  const notices = (inboxData?.notifications || []).map((n: any) => ({
    id: n.id,
    student_email: '',
    student_name: '',
    sender_name: n.sender || 'System',
    sender_email: '',
    sender_role: '',
    course_code: '',
    subject: n.title || n.subject || 'Notice',
    message: n.message || n.body || '',
    sent_at: n.created_at ? new Date(n.created_at).toLocaleString() : '',
    read: n.read || false,
  }))

  const handleOpenNotice = (notice: any) => {
    setSelectedNotice(notice)
  }

  const today = new Date().getDay() || 7
  const todaySlots = timetable?.filter((s) => s.day_of_week === today) || []

  const enrolledCourseCount = useMemo(() => {
    if (!attendance) return 0
    const unique = new Set(attendance.filter((s) => s.course_code !== 'OVERALL').map((s) => s.course_code))
    return unique.size
  }, [attendance])

  const nextClass = useMemo(() => {
    if (todaySlots.length === 0) return null
    const now = new Date()
    const currentMinutes = now.getHours() * 60 + now.getMinutes()
    for (const slot of todaySlots) {
      const [h, m] = slot.start_time.split(':').map(Number)
      if (h * 60 + m > currentMinutes) return slot
    }
    return null
  }, [todaySlots])

  const unreadCount = notices.filter((n: any) => !n.read).length

  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* ── Page Header ──────────────────────────────────────────────── */}
      <Reveal as="div" delay={0.05} y={9}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>
            Student Academic Dashboard
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontSize: '0.84rem' }}>
            Welcome, {profile?.name || 'Student'} ({profile?.enrollments?.[0]?.section_id || 'N/A'}) · {profile?.enrollments?.[0]?.academic_year || ''}
          </Typography>
        </Box>
      </Box>
      </Reveal>

      {/* ── Top Metric KPI Strip ─────────────────────────────────────── */}
      <Reveal as="div" delay={0.12} y={9}>
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2 }}>
        <Card sx={{ p: 2.25, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ p: 1.25, borderRadius: 2, bgcolor: alpha(brandTeal, 0.1), color: brandTeal }}>
            <BookOpen size={20} />
          </Box>
          <Box>
            <Typography sx={{ fontWeight: 700, fontSize: '1.4rem', color: brandTeal, lineHeight: 1, mb: 0.25 }}>
              {enrolledCourseCount}
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.8rem', color: 'text.primary' }}>
              Enrolled Courses
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.68rem' }}>
              {profile?.enrollments?.[0]?.semester || ''}
            </Typography>
          </Box>
        </Card>

        <Card sx={{ p: 2.25, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ p: 1.25, borderRadius: 2, bgcolor: alpha('#0284c7', 0.1), color: '#0284c7' }}>
            <CalendarCheck size={20} />
          </Box>
          <Box>
            <Typography sx={{ fontWeight: 700, fontSize: '1.4rem', color: '#0284c7', lineHeight: 1, mb: 0.25 }}>
              {todaySlots.length}
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.8rem', color: 'text.primary' }}>
              Today's Scheduled Slots
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.68rem' }}>
              {nextClass
                ? `Next: ${nextClass.subject_name} (${nextClass.start_time.slice(0, 5)})`
                : todaySlots.length > 0
                  ? 'No more classes today'
                  : 'No upcoming class'}
            </Typography>
          </Box>
        </Card>

        <Card sx={{ p: 2.25, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ p: 1.25, borderRadius: 2, bgcolor: alpha('#10b981', 0.1), color: '#10b981' }}>
            <BarChart3 size={20} />
          </Box>
          <Box>
            <Typography sx={{ fontWeight: 700, fontSize: '1.4rem', color: '#10b981', lineHeight: 1, mb: 0.25 }}>
              {overallStats.overallPercentage.toFixed(1)}%
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.8rem', color: 'text.primary' }}>
              Aggregate Attendance
            </Typography>
            <Typography variant="caption" sx={{ color: '#10b981', fontSize: '0.68rem', fontWeight: 500 }}>
              {overallStats.attendedSessions} / {overallStats.totalSessions} sessions
            </Typography>
          </Box>
        </Card>
      </Box>
      </Reveal>

      {/* ── Faculty Communication & Notices Inbox ────────────────────── */}
      <Reveal as="div" delay={0.19} y={9}>
      <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: unreadCount > 0 ? alpha(brandTeal, 0.4) : border, overflow: 'hidden', bgcolor: isDark ? '#121212' : '#ffffff' }}>
        <Box
          onClick={() => setNoticesExpanded((prev) => !prev)}
          sx={{ px: 2.5, py: 1.75, borderBottom: noticesExpanded ? '1px solid' : 'none', borderColor: border, bgcolor: headerBg, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1, cursor: 'pointer' }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
            <Mail size={16} color={brandTeal} />
            <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.92rem' }}>
              Faculty Notices & Direct Mails
            </Typography>
            {unreadCount > 0 && (
              <Chip
                label={`${unreadCount} New`}
                size="small"
                sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600, bgcolor: alpha(brandTeal, 0.15), color: brandTeal, border: 'none' }}
              />
            )}
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="caption" color="text.secondary">
              Received from course instructors & advisors
            </Typography>
            <Box
              component={motion.div}
              animate={{ rotate: noticesExpanded ? 180 : 0 }}
              transition={{ duration: 0.2 }}
              sx={{ display: 'flex', color: 'text.secondary' }}
            >
              <ChevronDown size={18} />
            </Box>
          </Box>
        </Box>

        <AnimatePresence initial={false}>
          {noticesExpanded && (
            <motion.div
              key="notices-list"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25, ease: 'easeInOut' }}
              style={{ overflow: 'hidden' }}
            >
              <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                {notices.map((notice: any) => (
                  <Box
                    key={notice.id}
                    onClick={() => handleOpenNotice(notice)}
                    sx={{
                      p: 2,
                      borderRadius: 2,
                      border: '1px solid',
                      borderColor: notice.read ? border : alpha(brandTeal, 0.5),
                      bgcolor: notice.read ? (isDark ? '#18181b' : '#fafafa') : (isDark ? alpha(brandTeal, 0.08) : alpha(brandTeal, 0.03)),
                      cursor: 'pointer',
                      transition: 'all 0.15s ease',
                      display: 'flex',
                      alignItems: 'flex-start',
                      justifyContent: 'space-between',
                      gap: 2,
                      '&:hover': { borderColor: brandTeal, bgcolor: isDark ? '#202024' : '#f1f5f9' }
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, minWidth: 0, flex: 1 }}>
                      <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: notice.read ? 'transparent' : brandTeal, mt: 0.75, flexShrink: 0 }} />
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', mb: 0.25 }}>
                          <Typography variant="subtitle2" sx={{ fontWeight: notice.read ? 500 : 600, fontSize: '0.86rem', color: 'text.primary' }}>
                            {notice.subject}
                          </Typography>
                          <Chip
                            label={notice.course_code}
                            size="small"
                            sx={{ height: 18, fontSize: '0.66rem', fontWeight: 600, bgcolor: isDark ? alpha('#fff', 0.06) : '#e2e8f0', color: 'text.secondary' }}
                          />
                        </Box>
                        <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.74rem', mb: 0.5 }}>
                          From: <strong>{notice.sender_name}</strong> &lt;{notice.sender_email}&gt;
                        </Typography>
                        <Typography variant="body2" noWrap sx={{ color: 'text.secondary', fontSize: '0.78rem' }}>
                          {notice.message.split('\n')[0]}
                        </Typography>
                      </Box>
                    </Box>

                    <Box sx={{ textAlign: 'right', flexShrink: 0 }}>
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.7rem', display: 'block', mb: 0.5 }}>
                        {notice.sent_at}
                      </Typography>
                      <Button size="small" sx={{ p: 0, fontSize: '0.72rem', color: brandTeal, fontWeight: 500 }}>
                        Read Notice →
                      </Button>
                    </Box>
                  </Box>
                ))}
              </Box>
            </motion.div>
          )}
        </AnimatePresence>
      </Card>
      </Reveal>

      {/* ── Schedule & Attendance Breakdown ──────────────────────────── */}
      <Reveal as="div" delay={0.26} y={9}>
      <Grid container spacing={2.5}>
        {/* Today's Schedule */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ p: 2.5, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.92rem', mb: 2 }}>
              Today's Lecture Schedule
            </Typography>
            <Stack spacing={1.25}>
              {todaySlots.length > 0 ? todaySlots.map((slot) => (
                <Box key={slot.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1.5, bgcolor: headerBg, borderRadius: 2, border: `1px solid ${border}` }}>
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem' }}>{slot.course_code} — {slot.subject_name}</Typography>
                    <Typography variant="caption" color="text.secondary">{slot.faculty_id} · {slot.room_id}</Typography>
                  </Box>
                  <Chip label={`${slot.start_time.slice(0,5)} – ${slot.end_time.slice(0,5)}`} size="small" sx={{ fontSize: '0.7rem', fontWeight: 500, bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9' }} />
                </Box>
              )) : (
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.84rem', p: 2, textAlign: 'center' }}>
                  No classes scheduled for today
                </Typography>
              )}
            </Stack>
          </Card>
        </Grid>

        {/* Subject Attendance Breakdown */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ p: 2.5, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.92rem', mb: 2 }}>
              Course Attendance Breakdown
            </Typography>
            <Stack spacing={1.25}>
              {attendance && attendance.length > 0 ? attendance.filter(a => a.course_code !== 'OVERALL').map((a) => {
                const records = courseDetailsMap[a.course_code] ?? []
                const totalFromRecords = records.length
                const attendedFromRecords = records.filter((r) => r.status.toLowerCase() === 'present').length
                const computedPct = totalFromRecords > 0 ? (attendedFromRecords / totalFromRecords) * 100 : 0
                return (
                  <Box key={a.course_code} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1.5, bgcolor: headerBg, borderRadius: 2, border: `1px solid ${border}` }}>
                    <Box>
                      <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem' }}>{courseNameMap[a.course_code] || a.course_code}</Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                        {attendedFromRecords} / {totalFromRecords} sessions
                      </Typography>
                    </Box>
                    <Chip
                      label={`${computedPct.toFixed(1)}%`}
                      size="small"
                      sx={{
                        fontSize: '0.72rem',
                        fontWeight: 600,
                        bgcolor: alpha(computedPct >= 75 ? '#10b981' : '#f59e0b', 0.12),
                        color: computedPct >= 75 ? '#10b981' : '#f59e0b',
                        border: 'none'
                      }}
                    />
                  </Box>
                )
              }) : (
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.84rem', p: 2, textAlign: 'center' }}>
                  No attendance data available
                </Typography>
              )}
            </Stack>
          </Card>
        </Grid>
      </Grid>
      </Reveal>

      {/* ── Notice Detail Reader Dialog ──────────────────────────────── */}
      <Dialog
        open={!!selectedNotice}
        onClose={() => setSelectedNotice(null)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 2.5, p: 0.5, bgcolor: isDark ? '#121212' : '#ffffff' } }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, borderBottom: '1px solid', borderColor: border }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.92rem' }}>
            Official Academic Notice
          </Typography>
          <IconButton onClick={() => setSelectedNotice(null)} size="small">
            <X size={16} />
          </IconButton>
        </Box>

        <DialogContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {selectedNotice && (
            <>
              <Box sx={{ p: 2, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.95rem', mb: 0.75, color: 'text.primary' }}>
                  {selectedNotice.subject}
                </Typography>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>
                    From: <strong>{selectedNotice.sender_name}</strong> ({selectedNotice.sender_role})
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.72rem' }}>
                    {selectedNotice.sent_at}
                  </Typography>
                </Box>
              </Box>

              <Box sx={{ p: 2, borderRadius: 2, bgcolor: isDark ? '#18181b' : '#fafafa', border: `1px solid ${border}` }}>
                <Typography variant="body2" sx={{ whiteSpace: 'pre-line', fontSize: '0.84rem', lineHeight: 1.6, color: 'text.primary' }}>
                  {selectedNotice.message}
                </Typography>
              </Box>
            </>
          )}
        </DialogContent>

        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button onClick={() => setSelectedNotice(null)} variant="contained" size="small" sx={{ borderRadius: 1.5, fontSize: '0.78rem', bgcolor: brandTeal }}>
            Close Notice
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

export default StudentDashboard
