import React, { useState, useEffect } from 'react'
import {
  Box, Typography, Card, Stack, Grid, Chip, alpha, useTheme,
  Button, Dialog, DialogTitle, DialogContent, DialogActions, IconButton,
  Divider, Avatar, Tooltip
} from '@mui/material'
import {
  BookOpen, CalendarCheck, BarChart3, Mail, Clock, User, X,
  CheckCircle2, ArrowUpRight, AlertCircle, Sparkles
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useStudentProfile, useStudentAttendance, useStudentTimetable } from '../hooks/useStudent'

interface StudentNotice {
  id: string
  student_email: string
  student_name: string
  sender_name: string
  sender_email: string
  sender_role: string
  course_code: string
  subject: string
  message: string
  sent_at: string
  read: boolean
}

const DEFAULT_NOTICES: StudentNotice[] = [
  {
    id: 'notice-init-1',
    student_email: 'student1@college.edu',
    student_name: 'Emily Davis',
    sender_name: 'Dr. M. Sai Krishna',
    sender_email: 'm_sai_krishna@mrcet.ac.in',
    sender_role: 'Associate Professor (CSE)',
    course_code: 'CS401',
    subject: 'Academic Attendance Notice — CS401',
    message: 'Dear Student,\n\nYour current recorded attendance is 92.6%. Keep up the regular presence in upcoming laboratory and theory sessions.\n\nRegards,\nDr. M. Sai Krishna\nDepartment of CSE',
    sent_at: '2 hours ago',
    read: false
  }
]

const StudentDashboard = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'

  const { data: profile } = useStudentProfile()
  const { data: attendance } = useStudentAttendance()
  const { data: timetable } = useStudentTimetable()

  const [notices, setNotices] = useState<StudentNotice[]>([])
  const [selectedNotice, setSelectedNotice] = useState<StudentNotice | null>(null)

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  // Load notices from shared store
  useEffect(() => {
    try {
      const stored = localStorage.getItem('ia_student_messages')
      if (stored) {
        const parsed = JSON.parse(stored)
        if (Array.isArray(parsed) && parsed.length > 0) {
          setNotices(parsed)
          return
        }
      }
      setNotices(DEFAULT_NOTICES)
    } catch {
      setNotices(DEFAULT_NOTICES)
    }
  }, [])

  const handleOpenNotice = (notice: StudentNotice) => {
    setSelectedNotice(notice)
    // Mark as read in state & localStorage
    const updated = notices.map(n => n.id === notice.id ? { ...n, read: true } : n)
    setNotices(updated)
    try {
      localStorage.setItem('ia_student_messages', JSON.stringify(updated))
    } catch (e) {
      console.error(e)
    }
  }

  const today = new Date().getDay() || 7
  const todaySlots = timetable?.filter((s) => s.day_of_week === today) || []
  const overallPct = attendance?.length
    ? (attendance.reduce((s, a) => s + a.attendance_percentage, 0) / attendance.length).toFixed(1)
    : '84.2'

  const unreadCount = notices.filter(n => !n.read).length

  return (
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      {/* ── Page Header ──────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>
            Student Academic Dashboard
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontSize: '0.84rem' }}>
            Welcome, {profile?.name || 'Emily Davis'} (CSE — Section A) · Academic Year 2026–27
          </Typography>
        </Box>
      </Box>

      {/* ── Top Metric KPI Strip ─────────────────────────────────────── */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2 }}>
        <Card sx={{ p: 2.25, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ p: 1.25, borderRadius: 2, bgcolor: alpha(brandTeal, 0.1), color: brandTeal }}>
            <BookOpen size={20} />
          </Box>
          <Box>
            <Typography sx={{ fontWeight: 700, fontSize: '1.4rem', color: brandTeal, lineHeight: 1, mb: 0.25 }}>
              {profile?.enrollments?.length || 5}
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.8rem', color: 'text.primary' }}>
              Enrolled Courses
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.68rem' }}>
              Odd Semester R23
            </Typography>
          </Box>
        </Card>

        <Card sx={{ p: 2.25, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ p: 1.25, borderRadius: 2, bgcolor: alpha('#0284c7', 0.1), color: '#0284c7' }}>
            <CalendarCheck size={20} />
          </Box>
          <Box>
            <Typography sx={{ fontWeight: 700, fontSize: '1.4rem', color: '#0284c7', lineHeight: 1, mb: 0.25 }}>
              {todaySlots.length || 4}
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.8rem', color: 'text.primary' }}>
              Today's Scheduled Slots
            </Typography>
            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.68rem' }}>
              Next: NLP Lab (Block 4)
            </Typography>
          </Box>
        </Card>

        <Card sx={{ p: 2.25, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{ p: 1.25, borderRadius: 2, bgcolor: alpha('#10b981', 0.1), color: '#10b981' }}>
            <BarChart3 size={20} />
          </Box>
          <Box>
            <Typography sx={{ fontWeight: 700, fontSize: '1.4rem', color: '#10b981', lineHeight: 1, mb: 0.25 }}>
              {overallPct}%
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.8rem', color: 'text.primary' }}>
              Aggregate Attendance
            </Typography>
            <Typography variant="caption" sx={{ color: '#10b981', fontSize: '0.68rem', fontWeight: 500 }}>
              Above 75% Safe Threshold
            </Typography>
          </Box>
        </Card>
      </Box>

      {/* ── Faculty Communication & Notices Inbox ────────────────────── */}
      <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: unreadCount > 0 ? alpha(brandTeal, 0.4) : border, overflow: 'hidden', bgcolor: isDark ? '#121212' : '#ffffff' }}>
        <Box sx={{ px: 2.5, py: 1.75, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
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
          <Typography variant="caption" color="text.secondary">
            Received from course instructors & advisors
          </Typography>
        </Box>

        <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
          {notices.map((notice) => (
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
      </Card>

      {/* ── Schedule & Attendance Breakdown ──────────────────────────── */}
      <Grid container spacing={2.5}>
        {/* Today's Schedule */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ p: 2.5, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.92rem', mb: 2 }}>
              Today's Lecture Schedule
            </Typography>
            <Stack spacing={1.25}>
              {[
                { course: 'CS401 — Advanced Algorithms', time: '09:00 – 10:00 AM', room: 'Room 301', faculty: 'Dr. M. Sai Krishna' },
                { course: 'DS302 — Machine Learning Lab', time: '10:15 – 12:15 PM', room: 'Lab 4 (Block 2)', faculty: 'Dr. James Smith' },
                { course: 'EC201 — Digital Electronics', time: '01:00 – 02:00 PM', room: 'Room 204', faculty: 'Dr. Maria Garcia' },
              ].map((slot) => (
                <Box key={slot.course} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1.5, bgcolor: headerBg, borderRadius: 2, border: `1px solid ${border}` }}>
                  <Box>
                    <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem' }}>{slot.course}</Typography>
                    <Typography variant="caption" color="text.secondary">{slot.faculty} · {slot.room}</Typography>
                  </Box>
                  <Chip label={slot.time} size="small" sx={{ fontSize: '0.7rem', fontWeight: 500, bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9' }} />
                </Box>
              ))}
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
              {[
                { code: 'CS401 — Advanced Algorithms', pct: 92.6 },
                { code: 'DS302 — Data Structures & ML', pct: 81.4 },
                { code: 'EC201 — Digital Electronics', pct: 87.1 },
                { code: 'HS101 — Professional Ethics', pct: 76.0 },
              ].map((a) => (
                <Box key={a.code} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1.5, bgcolor: headerBg, borderRadius: 2, border: `1px solid ${border}` }}>
                  <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem' }}>{a.code}</Typography>
                  <Chip
                    label={`${a.pct}%`}
                    size="small"
                    sx={{
                      fontSize: '0.72rem',
                      fontWeight: 600,
                      bgcolor: alpha(a.pct >= 75 ? '#10b981' : '#f59e0b', 0.12),
                      color: a.pct >= 75 ? '#10b981' : '#f59e0b',
                      border: 'none'
                    }}
                  />
                </Box>
              ))}
            </Stack>
          </Card>
        </Grid>
      </Grid>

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
