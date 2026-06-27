import { Box, Typography, Card, Stack, Grid, Chip, CircularProgress } from '@mui/material'
import { BookOpen, CalendarCheck, BarChart3 } from 'lucide-react'
import { useStudentProfile, useStudentAttendance, useStudentTimetable } from '../hooks/useStudent'

const DAY_NAMES = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const StudentDashboard = () => {
  const { data: profile } = useStudentProfile()
  const { data: attendance } = useStudentAttendance()
  const { data: timetable } = useStudentTimetable()

  const today = new Date().getDay() || 7
  const todaySlots = timetable?.filter((s) => s.day_of_week === today) || []
  const overallPct = attendance?.length
    ? (attendance.reduce((s, a) => s + a.attendance_percentage, 0) / attendance.length).toFixed(1)
    : 'N/A'

  return (
    <Box>
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>Student Dashboard</Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
        Welcome, {profile?.name || profile?.email || 'Student'}
      </Typography>

      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Card sx={{ p: 3 }}>
            <Stack direction="row" spacing={2} alignItems="center">
              <BookOpen size={28} />
              <Box>
                <Typography variant="h4" sx={{ fontWeight: 700 }}>{profile?.enrollments?.length || 0}</Typography>
                <Typography variant="body2" color="text.secondary">Enrolled Subjects</Typography>
              </Box>
            </Stack>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Card sx={{ p: 3 }}>
            <Stack direction="row" spacing={2} alignItems="center">
              <CalendarCheck size={28} />
              <Box>
                <Typography variant="h4" sx={{ fontWeight: 700 }}>{todaySlots.length}</Typography>
                <Typography variant="body2" color="text.secondary">Today's Classes</Typography>
              </Box>
            </Stack>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Card sx={{ p: 3 }}>
            <Stack direction="row" spacing={2} alignItems="center">
              <BarChart3 size={28} />
              <Box>
                <Typography variant="h4" sx={{ fontWeight: 700 }}>{overallPct}%</Typography>
                <Typography variant="body2" color="text.secondary">Overall Attendance</Typography>
              </Box>
            </Stack>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>Today's Schedule</Typography>
            {todaySlots.length === 0 ? (
              <Typography variant="body2" color="text.secondary">No classes today</Typography>
            ) : (
              <Stack spacing={1.5}>
                {todaySlots.map((slot) => (
                  <Box key={slot.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1.5, bgcolor: 'action.hover', borderRadius: 2 }}>
                    <Box>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{slot.course_code}</Typography>
                      <Typography variant="caption" color="text.secondary">{slot.faculty_id}</Typography>
                    </Box>
                    <Chip label={`${slot.start_time?.slice(0, 5)} - ${slot.end_time?.slice(0, 5)}`} size="small" variant="outlined" />
                  </Box>
                ))}
              </Stack>
            )}
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ p: 3 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>Attendance by Subject</Typography>
            {attendance?.length === 0 || !attendance ? (
              <Typography variant="body2" color="text.secondary">No attendance data yet</Typography>
            ) : (
              <Stack spacing={1.5}>
                {attendance.map((a) => (
                  <Box key={`${a.course_code}-${a.section_id}`} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1.5, bgcolor: 'action.hover', borderRadius: 2 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{a.course_code}</Typography>
                    <Chip
                      label={`${a.attendance_percentage.toFixed(1)}%`}
                      size="small"
                      color={a.attendance_percentage >= 75 ? 'success' : a.attendance_percentage >= 50 ? 'warning' : 'error'}
                    />
                  </Box>
                ))}
              </Stack>
            )}
          </Card>
        </Grid>
      </Grid>
    </Box>
  )
}

export default StudentDashboard
