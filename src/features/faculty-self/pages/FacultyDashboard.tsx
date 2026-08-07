import { useState, useCallback } from 'react'
import { Box, Typography, Card, Stack, Chip, Grid, alpha, useTheme, Button } from '@mui/material'
import { BookOpen, Users, Calendar, AlertTriangle, ArrowRight, Clock } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useFacultyProfile, useFacultyCohorts, useFacultyTimetable, useFacultySessionHistory, useFacultyAtRiskStudents } from '../hooks/useFaculty'
import SessionControlCard from '../components/SessionControlCard'
import OtpDisplayModal from '../components/OtpDisplayModal'
import type { SessionRecord, SessionStartResponse, TimetableSlot } from '../types'

const FacultyDashboard = () => {
  const theme = useTheme()
  const { data: profile } = useFacultyProfile()
  const { data: cohorts } = useFacultyCohorts()
  const { data: timetable } = useFacultyTimetable()
  const { data: sessionHistory } = useFacultySessionHistory(5, 0)
  const { data: atRisk } = useFacultyAtRiskStudents()

  const [otpModalOpen, setOtpModalOpen] = useState(false)
  const [activeSessionData, setActiveSessionData] = useState<SessionStartResponse | null>(null)
  const [activeSlot, setActiveSlot] = useState<TimetableSlot | null>(null)

  const handleStartSession = useCallback((data: SessionStartResponse, slot: TimetableSlot) => {
    setActiveSessionData(data)
    setActiveSlot(slot)
    setOtpModalOpen(true)
  }, [])

  const handleSessionActivated = useCallback(() => {
    setOtpModalOpen(false)
    setActiveSessionData(null)
    setActiveSlot(null)
  }, [])

  const today = new Date().getDay() || 7
  const todaySlots = timetable?.filter((s) => s.day_of_week === today) || []
  const studentCount = profile?.rosters
    ? Object.values(profile.rosters).reduce((acc: number, r) => acc + (Array.isArray(r) ? r.length : 0), 0)
    : 0

  const greeting = (() => {
    const h = new Date().getHours()
    if (h < 12) return 'Good Morning'
    if (h < 17) return 'Good Afternoon'
    return 'Good Evening'
  })()

  return (
    <Box>
      {/* Header */}
      <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 1, fontSize: { xs: '0.65rem', sm: '0.7rem' } }}>
        {greeting}
      </Typography>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 2.5, fontSize: { xs: '1.25rem', sm: '1.5rem' } }}>
        {profile?.profile?.name || profile?.user?.name || 'Faculty'}
      </Typography>

      {/* Session Control */}
      <Box sx={{ mb: 3 }}>
        <SessionControlCard schedule={timetable || []} onStartSession={handleStartSession} />
      </Box>

      {/* Stats Cards */}
      <Grid container spacing={{ xs: 1.5, sm: 2 }} sx={{ mb: 3 }}>
        {[
          { icon: <BookOpen size={22} />, label: 'Assigned Subjects', value: cohorts?.length || 0, color: 'primary' as const },
          { icon: <Calendar size={22} />, label: "Today's Classes", value: todaySlots.length, color: 'info' as const },
          { icon: <Users size={22} />, label: 'Total Students', value: studentCount, color: 'success' as const },
        ].map((stat) => (
          <Grid key={stat.label} size={{ xs: 4 }}>
            <Card sx={{ p: { xs: 1.5, sm: 2.5 }, height: '100%' }}>
              <Stack direction="row" spacing={{ xs: 1, sm: 2 }} alignItems="center">
                <Box sx={{ p: { xs: 1, sm: 1.5 }, borderRadius: 2, bgcolor: alpha(theme.palette[stat.color].main, 0.1), color: `${stat.color}.main`, display: 'flex' }}>
                  {stat.icon}
                </Box>
                <Box>
                  <Typography variant="h5" sx={{ fontWeight: 700, fontSize: { xs: '1.25rem', sm: '1.5rem' } }}>
                    {stat.value}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ fontSize: { xs: '0.65rem', sm: '0.8rem' } }}>
                    {stat.label}
                  </Typography>
                </Box>
              </Stack>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* At-Risk Alert */}
      {atRisk && atRisk.length > 0 && (
        <Card
          sx={{
            mb: 3,
            border: `1px solid ${alpha(theme.palette.warning.main, 0.2)}`,
            bgcolor: alpha(theme.palette.warning.main, 0.03),
          }}
        >
          <Box sx={{ p: { xs: 1.5, sm: 2 } }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
              <AlertTriangle size={16} color={theme.palette.warning.main} />
              <Typography variant="subtitle2" sx={{ color: 'warning.main', fontWeight: 700 }}>
                At-Risk Students ({atRisk.length})
              </Typography>
            </Stack>
            <Stack spacing={0.5}>
              {atRisk.slice(0, 3).map((s) => (
                <Stack key={`${s.student_id}-${s.course_code}`} direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                  <Typography variant="body2" sx={{ fontWeight: 600, fontSize: { xs: '0.75rem', sm: '0.875rem' } }}>{s.name}</Typography>
                  <Chip label={s.course_code} size="small" variant="outlined" sx={{ height: 20, fontSize: '0.6rem' }} />
                  <Chip label={`${s.attendance_pct.toFixed(0)}%`} size="small" color="error" variant="outlined" sx={{ height: 20, fontSize: '0.6rem', fontWeight: 700 }} />
                </Stack>
              ))}
              {atRisk.length > 3 && (
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                  +{atRisk.length - 3} more
                </Typography>
              )}
            </Stack>
          </Box>
        </Card>
      )}

      {/* Schedule + Sessions */}
      <Grid container spacing={{ xs: 1.5, sm: 2 }}>
        {/* Today's Schedule */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ p: { xs: 1.5, sm: 2.5 }, height: '100%' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, fontSize: { xs: '0.95rem', sm: '1.25rem' } }}>
                Today's Schedule
              </Typography>
              <Button component={Link} to="/dashboard/faculty/timetable" size="small" endIcon={<ArrowRight size={14} />} sx={{ textTransform: 'none', fontSize: { xs: '0.7rem', sm: '0.8rem' } }}>
                View Timetable
              </Button>
            </Stack>
            {todaySlots.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                No classes scheduled today
              </Typography>
            ) : (
              <Stack spacing={1}>
                {todaySlots.map((slot) => (
                  <Box
                    key={slot.id}
                    sx={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      p: { xs: 1, sm: 1.5 },
                      borderRadius: 2,
                      bgcolor: alpha(theme.palette.primary.main, 0.03),
                      border: `1px solid ${alpha(theme.palette.primary.main, 0.08)}`,
                    }}
                  >
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: { xs: '0.8rem', sm: '0.875rem' } }}>
                        {slot.subject_name || slot.course_code}
                      </Typography>
                      <Stack direction="row" spacing={0.5} sx={{ mt: 0.5 }} flexWrap="wrap">
                        <Chip label={slot.section_id} size="small" variant="outlined" sx={{ height: 18, fontSize: '0.6rem' }} />
                        {slot.room_id && <Chip label={slot.room_id} size="small" variant="outlined" sx={{ height: 18, fontSize: '0.6rem' }} />}
                      </Stack>
                    </Box>
                    <Stack direction="row" spacing={0.5} alignItems="center" sx={{ ml: 1, flexShrink: 0 }}>
                      <Clock size={11} color={theme.palette.text.secondary} />
                      <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace', fontWeight: 600, fontSize: { xs: '0.6rem', sm: '0.7rem' } }}>
                        {slot.start_time?.slice(0, 5) || '--'} - {slot.end_time?.slice(0, 5) || '--'}
                      </Typography>
                    </Stack>
                  </Box>
                ))}
              </Stack>
            )}
          </Card>
        </Grid>

        {/* Recent Sessions */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ p: { xs: 1.5, sm: 2.5 }, height: '100%' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, fontSize: { xs: '0.95rem', sm: '1.25rem' } }}>
                Recent Sessions
              </Typography>
              <Button component={Link} to="/dashboard/faculty/sessions" size="small" endIcon={<ArrowRight size={14} />} sx={{ textTransform: 'none', fontSize: { xs: '0.7rem', sm: '0.8rem' } }}>
                View All
              </Button>
            </Stack>
            {sessionHistory?.sessions?.length > 0 ? (
              <Stack spacing={1}>
                {sessionHistory.sessions.map((s: SessionRecord) => (
                  <Stack key={s.id} direction="row" justifyContent="space-between" alignItems="center" sx={{ py: 0.5 }}>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600, fontSize: { xs: '0.8rem', sm: '0.875rem' } }}>
                        {s.course_code}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: { xs: '0.65rem', sm: '0.75rem' } }}>
                        {s.section_id} · {s.created_at ? new Date(s.created_at).toLocaleDateString() : '-'}
                      </Typography>
                    </Box>
                    <Chip
                      label={s.status}
                      size="small"
                      color={s.status === 'ACTIVE' ? 'success' : 'default'}
                      variant="outlined"
                      sx={{ height: 20, fontSize: '0.6rem', fontWeight: 600 }}
                    />
                  </Stack>
                ))}
              </Stack>
            ) : (
              <Typography variant="body2" color="text.secondary">
                No sessions yet
              </Typography>
            )}
          </Card>
        </Grid>
      </Grid>

      {/* Quick Links */}
      <Grid container spacing={{ xs: 1, sm: 1.5 }} sx={{ mt: 1 }}>
        {[
          { to: '/dashboard/faculty/students', icon: <Users size={18} />, label: 'View My Students' },
          { to: '/dashboard/faculty/attendance', icon: <Calendar size={18} />, label: 'Attendance Overview' },
          { to: '/dashboard/faculty/reports', icon: <BookOpen size={18} />, label: 'View Reports' },
        ].map((link) => (
          <Grid key={link.to} size={{ xs: 12, sm: 4 }}>
            <Button
              component={Link}
              to={link.to}
              fullWidth
              variant="outlined"
              startIcon={link.icon}
              sx={{ py: { xs: 1.25, sm: 1.75 }, borderRadius: 2, fontWeight: 700, textTransform: 'none' }}
            >
              {link.label}
            </Button>
          </Grid>
        ))}
      </Grid>

      {/* OTP Modal */}
      {activeSessionData && activeSlot && (
        <OtpDisplayModal
          open={otpModalOpen}
          onClose={() => setOtpModalOpen(false)}
          sessionData={activeSessionData}
          subjectName={activeSlot.subject_name}
          subjectCode={activeSlot.course_code}
          roomNumber={activeSlot.room_id || 'TBD'}
          sectionId={activeSlot.section_id}
          onSessionActivated={handleSessionActivated}
        />
      )}
    </Box>
  )
}

export default FacultyDashboard
