import { Box, Typography, Card, Stack, alpha, useTheme, Button, Grid, Divider, Chip, CircularProgress } from '@mui/material'
import { BookOpen, Users, Calendar, ArrowRight, Clock } from 'lucide-react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useFacultyProfile, useFacultySessionHistory, useFacultyTimetable, useFacultyCohorts } from '../hooks/useFaculty'

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.06 } }
}
const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3 } }
}

const FacultyDashboard = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'

  const { data: profile, isLoading: profileLoading } = useFacultyProfile()
  // API returns { total, sessions: [...] } — unwrap the array
  const { data: sessionData, isLoading: sessionsLoading } = useFacultySessionHistory(10)
  const sessions: any[] = sessionData?.sessions || []
  const { data: timetable = [] } = useFacultyTimetable()
  const { data: cohorts = [] } = useFacultyCohorts()

  const now = new Date()
  const h = now.getHours()
  const greeting = h < 12 ? 'Good Morning' : h < 17 ? 'Good Afternoon' : 'Good Evening'
  const dateStr = now.toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })

  const todayDay = now.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase()
  const todayClasses = timetable.filter((s: any) => s.day_of_week?.toLowerCase() === todayDay)

  const totalStudents = cohorts.reduce((sum: number, c: any) => sum + (c.student_count || 0), 0)

  const statCards = [
    { label: 'Assigned Subjects', value: String(cohorts.length || 0), icon: BookOpen },
    { label: "Today's Classes", value: String(todayClasses.length), icon: Calendar },
    { label: 'Total Students', value: String(totalStudents || 0), icon: Users },
  ]

  return (
    <Box
      component={motion.div}
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      {/* ── Header ── */}
      <Box component={motion.div} variants={itemVariants}>
        <Typography
          variant="caption"
          sx={{ color: 'text.disabled', fontWeight: 600, letterSpacing: 1.5, textTransform: 'uppercase' }}
        >
          {greeting}
        </Typography>
        <Typography variant="h5" sx={{ fontWeight: 700, mt: 0.25, color: 'text.primary' }}>
          {profileLoading ? '...' : ((profile as any)?.profile?.name || profile?.name || profile?.full_name || 'Faculty')}
        </Typography>
        <Typography variant="body2" color="text.disabled" sx={{ mt: 0.5, fontWeight: 400 }}>
          {dateStr}
        </Typography>
      </Box>

      {/* ── Alert Banner ── */}
      <Box
        component={motion.div}
        variants={itemVariants}
        sx={{
          bgcolor: isDark ? alpha('#fff', 0.03) : '#f8fafc',
          border: '1px solid',
          borderColor: isDark ? alpha('#fff', 0.07) : '#e2e8f0',
          borderRadius: 3,
          py: 1.75,
          px: 3,
          display: 'flex',
          alignItems: 'center',
          gap: 2,
        }}
      >
        <Clock size={16} color={theme.palette.text.disabled} strokeWidth={1.8} />
        <Typography variant="body2" sx={{ fontWeight: 500, color: 'text.secondary', flex: 1, textAlign: 'center' }}>
          {todayClasses.length > 0
            ? `${todayClasses.length} class${todayClasses.length !== 1 ? 'es' : ''} scheduled today — next at ${todayClasses[0]?.start_time?.slice(0, 5) || '—'}`
            : 'No classes scheduled for today'}
        </Typography>
        <Typography
          variant="caption"
          sx={{
            fontWeight: 600,
            fontSize: '0.7rem',
            color: todayClasses.length > 0 ? 'primary.main' : 'text.disabled',
            border: '1px solid',
            borderColor: todayClasses.length > 0 ? alpha(theme.palette.primary.main, 0.3) : 'divider',
            borderRadius: 5,
            px: 1.5,
            py: 0.35,
          }}
        >
          {todayClasses.length > 0 ? 'Teaching Day' : 'Holiday'}
        </Typography>
      </Box>

      {/* ── Stat Cards ── */}
      <Grid container spacing={2} component={motion.div} variants={itemVariants}>
        {statCards.map(({ label, value, icon: Icon }) => (
          <Grid key={label} size={{ xs: 12, md: 4 }}>
            <Card
              sx={{
                p: 2.5,
                borderRadius: 3,
                boxShadow: 'none',
                border: '1px solid',
                borderColor: isDark ? alpha('#fff', 0.07) : '#e2e8f0',
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                bgcolor: isDark ? alpha('#fff', 0.02) : '#fff',
                transition: 'box-shadow 0.2s, border-color 0.2s',
                '&:hover': {
                  borderColor: alpha(theme.palette.primary.main, 0.35),
                  boxShadow: `0 2px 16px ${alpha(theme.palette.primary.main, 0.06)}`,
                },
              }}
            >
              <Box
                sx={{
                  p: 1.25,
                  borderRadius: 2,
                  bgcolor: isDark ? alpha(theme.palette.primary.main, 0.1) : alpha(theme.palette.primary.main, 0.07),
                  display: 'flex',
                  flexShrink: 0,
                }}
              >
                <Icon size={20} color={theme.palette.primary.main} strokeWidth={1.8} />
              </Box>
              <Box>
                <Typography variant="h5" sx={{ fontWeight: 700, lineHeight: 1 }}>{value}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>{label}</Typography>
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* ── Main Grid ── */}
      <Grid container spacing={2} component={motion.div} variants={itemVariants} sx={{ alignItems: 'stretch' }}>

        {/* Today's Schedule */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card
            sx={{
              borderRadius: 3,
              boxShadow: 'none',
              border: '1px solid',
              borderColor: isDark ? alpha('#fff', 0.07) : '#e2e8f0',
              bgcolor: isDark ? alpha('#fff', 0.02) : '#fff',
              height: '100%',
              overflow: 'hidden',
            }}
          >
            <Box sx={{ px: 3, py: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid', borderColor: isDark ? alpha('#fff', 0.07) : '#f1f5f9' }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Today's Schedule</Typography>
              <Button
                component={Link}
                to="/dashboard/faculty/timetable"
                variant="text"
                size="small"
                endIcon={<ArrowRight size={13} />}
                sx={{ color: 'primary.main', fontWeight: 600, textTransform: 'none', fontSize: '0.78rem', minWidth: 0, p: '2px 6px' }}
              >
                View Timetable
              </Button>
            </Box>

            <Box sx={{ px: 3, py: 5, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 220 }}>
              {todayClasses.length === 0 ? (
                <>
                  <Calendar size={32} color={isDark ? alpha('#fff', 0.12) : '#cbd5e1'} strokeWidth={1.4} />
                  <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.disabled', mt: 2 }}>No classes scheduled today</Typography>
                </>
              ) : (
                <Stack spacing={1} sx={{ width: '100%' }}>
                  {todayClasses.map((cls: any, idx: number) => (
                    <Box key={idx} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', py: 1, px: 1, borderRadius: 1, '&:hover': { bgcolor: isDark ? alpha('#fff', 0.03) : '#f8fafc' } }}>
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem' }}>{cls.subject_name || cls.subjectName || 'N/A'}</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>{cls.start_time || cls.startTime} - {cls.end_time || cls.endTime}</Typography>
                      </Box>
                      <Chip label={cls.slot_type || 'regular'} size="small" sx={{ height: 20, fontSize: '0.65rem', fontWeight: 600 }} />
                    </Box>
                  ))}
                </Stack>
              )}
            </Box>
          </Card>
        </Grid>

        {/* Recent Sessions */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card
            sx={{
              borderRadius: 3,
              boxShadow: 'none',
              border: '1px solid',
              borderColor: isDark ? alpha('#fff', 0.07) : '#e2e8f0',
              bgcolor: isDark ? alpha('#fff', 0.02) : '#fff',
              height: '100%',
              overflow: 'hidden',
            }}
          >
            <Box sx={{ px: 3, py: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid', borderColor: isDark ? alpha('#fff', 0.07) : '#f1f5f9' }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Recent Sessions</Typography>
              <Button
                component={Link}
                to="/dashboard/academic/sessions"
                variant="text"
                size="small"
                endIcon={<ArrowRight size={13} />}
                sx={{ color: 'primary.main', fontWeight: 600, textTransform: 'none', fontSize: '0.78rem', minWidth: 0, p: '2px 6px' }}
              >
                View All
              </Button>
            </Box>

            <Stack divider={<Divider />}>
              {sessionsLoading ? (
                <Box sx={{ py: 4, display: 'flex', justifyContent: 'center' }}>
                  <CircularProgress size={24} />
                </Box>
              ) : sessions.length === 0 ? (
                <Box sx={{ py: 4, textAlign: 'center' }}>
                  <Typography variant="body2" color="text.secondary">No recent sessions</Typography>
                </Box>
              ) : (
                sessions.slice(0, 5).map((session: any) => (
                  <Box
                    key={session.id}
                    sx={{
                      px: 3, py: 1.75,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      transition: 'background 0.15s',
                      '&:hover': { bgcolor: isDark ? alpha('#fff', 0.02) : '#fafcff' },
                    }}
                  >
                    <Box>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>{session.course_code || session.subject_name || 'N/A'}</Typography>
                      <Typography variant="caption" color="text.disabled" sx={{ fontWeight: 400 }}>
                        {session.section_name || session.section_id || ''} · {session.started_at ? new Date(session.started_at).toLocaleDateString() : ''}
                      </Typography>
                    </Box>
                    <Typography
                      variant="caption"
                      sx={{
                        fontWeight: 600,
                        fontSize: '0.65rem',
                        letterSpacing: 0.5,
                        color: session.status === 'completed' ? 'text.disabled' : 'primary.main',
                        border: '1px solid',
                        borderColor: 'divider',
                        borderRadius: 1,
                        px: 1,
                        py: 0.25,
                      }}
                    >
                      {session.status?.toUpperCase() || 'UNKNOWN'}
                    </Typography>
                  </Box>
                ))
              )}
            </Stack>
          </Card>
        </Grid>
      </Grid>
    </Box>
  )
}

export default FacultyDashboard
