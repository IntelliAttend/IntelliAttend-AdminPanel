import { useMemo } from 'react'
import {
  Box, Typography, Card, Grid, CircularProgress,
  alpha, useTheme, Table, TableHead, TableBody, TableRow, TableCell, TableContainer
} from '@mui/material'
import { BarChart3, CheckCircle2, GraduationCap, Calendar } from 'lucide-react'
import { motion } from 'framer-motion'
import { useFacultySessionHistory } from '../hooks/useFaculty'

const DUMMY_COURSE_STATS = [
  { courseCode: 'CS401', subjectName: 'Machine Learning',  sectionId: 'CSE-AIML-A', total: 42, completed: 40, avgAttendance: 88.5, students: 64 },
  { courseCode: 'CS401', subjectName: 'Machine Learning',  sectionId: 'CSE-AIML-B', total: 42, completed: 41, avgAttendance: 82.1, students: 62 },
  { courseCode: 'DS302', subjectName: 'Data Structures',   sectionId: 'DS-A',        total: 28, completed: 28, avgAttendance: 91.0, students: 58 },
  { courseCode: 'EC201', subjectName: 'Digital Logic',     sectionId: 'ECE-B',       total: 36, completed: 32, avgAttendance: 74.5, students: 55 },
]

const RECENT_SESSIONS = [
  { id: 1, date: 'Today',     time: '10:00 AM', course: 'Machine Learning', code: 'CS401', type: 'Lecture', present: 58, total: 64 },
  { id: 2, date: 'Yesterday', time: '02:00 PM', course: 'Data Structures',  code: 'DS302', type: 'Lab',     present: 55, total: 58 },
  { id: 3, date: 'Aug 21',    time: '09:00 AM', course: 'Digital Logic',    code: 'EC201', type: 'Lecture', present: 41, total: 55 },
  { id: 4, date: 'Aug 20',    time: '11:00 AM', course: 'Machine Learning', code: 'CS401', type: 'Lecture', present: 60, total: 64 },
]

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.07 } }
}
const item = { hidden: { opacity: 0, y: 14 }, visible: { opacity: 1, y: 0, transition: { duration: 0.3 } } }

const FacultyAttendance = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { data: sessionHistory, isLoading } = useFacultySessionHistory(100, 0)

  const courseStats = useMemo(() => {
    if (!sessionHistory?.sessions || sessionHistory.sessions.length === 0) return DUMMY_COURSE_STATS
    const map = new Map<string, any>()
    for (const s of sessionHistory.sessions) {
      const key = `${s.course_code}_${s.section_id}`
      if (!map.has(key)) map.set(key, { total: 0, completed: 0, avgAttendance: 85, students: 50, subjectName: s.course_code })
      const entry = map.get(key)!
      entry.total++
      if (s.status === 'CLOSED' || s.status === 'ACTIVE') entry.completed++
    }
    return Array.from(map.entries()).map(([key, val]) => {
      const [courseCode, sectionId] = key.split('_')
      return { courseCode, sectionId, ...val }
    })
  }, [sessionHistory])

  if (isLoading && !sessionHistory) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '40vh' }}>
        <CircularProgress size={32} thickness={2} />
      </Box>
    )
  }

  const overallAvg = (courseStats.reduce((a, c) => a + c.avgAttendance, 0) / courseStats.length).toFixed(1)
  const totalCompleted = courseStats.reduce((a, c) => a + c.completed, 0)
  const totalStudents = courseStats.reduce((a, c) => a + c.students, 0)

  const kpis = [
    { label: 'Sessions Completed', value: totalCompleted, icon: CheckCircle2, color: theme.palette.primary.main },
    { label: 'Avg Attendance',     value: `${overallAvg}%`, icon: BarChart3,    color: '#F59E0B' },
    { label: 'Students Managed',   value: totalStudents,   icon: GraduationCap, color: '#6366f1' },
  ]

  return (
    <Box
      component={motion.div}
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      {/* Header */}
      <Box component={motion.div} variants={item}>
        <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.01em' }}>
          Attendance Overview
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontWeight: 400 }}>
          Track attendance compliance across all your assigned courses.
        </Typography>
      </Box>

      {/* KPI strip */}
      <Grid container spacing={2} component={motion.div} variants={item}>
        {kpis.map(({ label, value, icon: Icon, color }) => (
          <Grid key={label} size={{ xs: 12, sm: 4 }}>
            <Card sx={{
              p: 2.5,
              borderRadius: 3,
              boxShadow: 'none',
              border: '1px solid',
              borderColor: isDark ? alpha('#fff', 0.07) : '#e2e8f0',
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              transition: 'border-color 0.2s',
              '&:hover': { borderColor: alpha(color, 0.4) }
            }}>
              <Box sx={{ p: 1.25, borderRadius: 2, bgcolor: alpha(color, 0.08), display: 'flex', flexShrink: 0 }}>
                <Icon size={20} color={color} strokeWidth={1.8} />
              </Box>
              <Box>
                <Typography variant="h5" sx={{ fontWeight: 700, lineHeight: 1 }}>{value}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>{label}</Typography>
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Course breakdown */}
      <Box component={motion.div} variants={item}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.8, fontSize: '0.7rem' }}>
          Course Breakdown
        </Typography>
        <TableContainer component={Card} sx={{ borderRadius: 3, boxShadow: 'none', border: '1px solid', borderColor: isDark ? alpha('#fff', 0.07) : '#e2e8f0' }}>
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: isDark ? alpha('#fff', 0.03) : '#f8fafc' }}>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Course</TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Section</TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Total Sessions</TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Completed</TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {courseStats.map((stat) => (
                <TableRow key={`${stat.courseCode}_${stat.sectionId}`} hover>
                  <TableCell sx={{ py: 2 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{stat.subjectName}</Typography>
                    <Typography variant="caption" color="text.secondary">{stat.courseCode}</Typography>
                  </TableCell>
                  <TableCell>{stat.sectionId}</TableCell>
                  <TableCell>{stat.total}</TableCell>
                  <TableCell>{stat.completed}</TableCell>
                  <TableCell>
                    <Typography variant="caption" sx={{ color: stat.completed === stat.total ? 'success.main' : '#84cc16', fontWeight: 600 }}>
                      {stat.completed === stat.total ? 'Complete' : 'In Progress'}
                    </Typography>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>

      {/* Recent Sessions */}
      <Box component={motion.div} variants={item}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.8, fontSize: '0.7rem' }}>
          Recent Sessions
        </Typography>
        <TableContainer component={Card} sx={{ borderRadius: 3, boxShadow: 'none', border: '1px solid', borderColor: isDark ? alpha('#fff', 0.07) : '#e2e8f0' }}>
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: isDark ? alpha('#fff', 0.03) : '#f8fafc' }}>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Date</TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Time</TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Course</TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }}>Type</TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem' }} align="right">Attendance</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {RECENT_SESSIONS.map((session, idx) => {
                const pct = (session.present / session.total) * 100
                const color = pct >= 80 ? '#10B981' : pct >= 70 ? '#F59E0B' : '#EF4444'
                return (
                  <TableRow
                    key={session.id}
                    component={motion.tr}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, delay: idx * 0.05 }}
                    hover
                    sx={{ '&:last-child td': { borderBottom: 'none' } }}
                  >
                    <TableCell sx={{ py: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Calendar size={13} color={theme.palette.text.disabled} strokeWidth={1.8} />
                        <Typography variant="caption" sx={{ fontWeight: 600 }}>{session.date}</Typography>
                      </Box>
                    </TableCell>
                    <TableCell sx={{ py: 1.5 }}>
                      <Typography variant="caption" color="text.secondary">{session.time}</Typography>
                    </TableCell>
                    <TableCell sx={{ py: 1.5 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{session.course}</Typography>
                      <Typography variant="caption" sx={{ color: 'text.disabled', fontFamily: 'monospace' }}>{session.code}</Typography>
                    </TableCell>
                    <TableCell sx={{ py: 1.5 }}>
                      <Typography variant="caption" color="text.secondary">{session.type}</Typography>
                    </TableCell>
                    <TableCell sx={{ py: 1.5 }} align="right">
                      <Typography variant="body2" sx={{ fontWeight: 700, color }}>{session.present}<Typography component="span" variant="caption" color="text.disabled">/{session.total}</Typography></Typography>
                      <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: '0.7rem', display: 'block' }}>{pct.toFixed(0)}%</Typography>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    </Box>
  )
}

export default FacultyAttendance
