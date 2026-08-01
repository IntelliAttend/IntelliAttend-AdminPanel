import { Box, Typography, Card, Stack, Chip, Grid, CircularProgress, Table, TableBody, TableCell, TableHead, TableRow, Button, alpha, useTheme } from '@mui/material'
import { BookOpen, Users, Calendar, AlertTriangle, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useFacultyProfile, useFacultyCohorts, useFacultyTimetable, useFacultySessionHistory, useFacultyAtRiskStudents } from '../hooks/useFaculty'
import type { SessionRecord } from '../types'

const FacultyDashboard = () => {
  const theme = useTheme()
  const { data: profile, isLoading: profileLoading } = useFacultyProfile()
  const { data: cohorts } = useFacultyCohorts()
  const { data: timetable } = useFacultyTimetable()
  const { data: sessionHistory } = useFacultySessionHistory(5, 0)
  const { data: atRisk } = useFacultyAtRiskStudents()

  if (profileLoading) return <CircularProgress />

  const today = new Date().getDay() || 7
  const todaySlots = timetable?.filter((s) => s.day_of_week === today) || []
  const studentCount = profile?.rosters ? Object.values(profile.rosters).reduce((acc: number, r) => acc + (Array.isArray(r) ? r.length : 0), 0) : 0

  return (
    <Box>
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>Faculty Dashboard</Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>
        Welcome back, {profile?.profile?.name || profile?.user?.name || 'Faculty'}
      </Typography>

      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Card sx={{ p: 3 }}>
            <Stack direction="row" spacing={2} alignItems="center">
              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main' }}>
                <BookOpen size={24} />
              </Box>
              <Box>
                <Typography variant="h4" sx={{ fontWeight: 700 }}>{cohorts?.length || 0}</Typography>
                <Typography variant="body2" color="text.secondary">Assigned Subjects</Typography>
              </Box>
            </Stack>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Card sx={{ p: 3 }}>
            <Stack direction="row" spacing={2} alignItems="center">
              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: alpha(theme.palette.info.main, 0.1), color: 'info.main' }}>
                <Calendar size={24} />
              </Box>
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
              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: alpha(theme.palette.success.main, 0.1), color: 'success.main' }}>
                <Users size={24} />
              </Box>
              <Box>
                <Typography variant="h4" sx={{ fontWeight: 700 }}>{studentCount}</Typography>
                <Typography variant="body2" color="text.secondary">Total Students</Typography>
              </Box>
            </Stack>
          </Card>
        </Grid>
      </Grid>

      {atRisk && atRisk.length > 0 && (
        <Card
          sx={{
            mb: 3,
            border: `1px solid ${alpha(theme.palette.warning.main, 0.3)}`,
            bgcolor: alpha(theme.palette.warning.main, 0.03),
          }}
        >
          <Box sx={{ p: 2.5 }}>
            <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 1.5 }}>
              <AlertTriangle size={20} color={theme.palette.warning.main} />
              <Typography variant="h6" sx={{ fontWeight: 700, color: 'warning.main' }}>
                At-Risk Students ({atRisk.length})
              </Typography>
            </Stack>
            <Stack spacing={1}>
              {atRisk.slice(0, 3).map((s) => (
                <Stack key={`${s.student_id}-${s.course_code}`} direction="row" spacing={2} alignItems="center">
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{s.name}</Typography>
                  <Chip label={s.course_code} size="small" variant="outlined" sx={{ height: 20, fontSize: '0.65rem' }} />
                  <Chip
                    label={`${s.attendance_pct.toFixed(0)}%`}
                    size="small"
                    color="error"
                    variant="outlined"
                    sx={{ height: 20, fontSize: '0.65rem', fontWeight: 700 }}
                  />
                </Stack>
              ))}
              {atRisk.length > 3 && (
                <Typography variant="caption" color="text.secondary">
                  +{atRisk.length - 3} more
                </Typography>
              )}
            </Stack>
          </Box>
        </Card>
      )}

      <Grid container spacing={3}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ p: 3 }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>Today's Schedule</Typography>
              <Button component={Link} to="/dashboard/faculty/timetable" size="small" endIcon={<ArrowRight size={14} />}>
                View Timetable
              </Button>
            </Stack>
            {todaySlots.length === 0 ? (
              <Typography variant="body2" color="text.secondary">No classes scheduled today</Typography>
            ) : (
              <Stack spacing={1.5}>
                {todaySlots.map((slot) => (
                  <Box key={slot.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1.5, bgcolor: alpha(theme.palette.primary.main, 0.03), borderRadius: 2, border: `1px solid ${alpha(theme.palette.primary.main, 0.08)}` }}>
                    <Box>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{slot.subject_name || slot.course_code}</Typography>
                      <Stack direction="row" spacing={1} sx={{ mt: 0.5 }}>
                        <Chip label={slot.section_id} size="small" variant="outlined" sx={{ height: 18, fontSize: '0.6rem' }} />
                        {slot.room_id && (
                          <Chip label={slot.room_id} size="small" variant="outlined" sx={{ height: 18, fontSize: '0.6rem' }} />
                        )}
                      </Stack>
                    </Box>
                    <Chip label={`${slot.start_time?.slice(0, 5) || '--'} - ${slot.end_time?.slice(0, 5) || '--'}`} size="small" variant="outlined" sx={{ fontFamily: 'monospace', fontWeight: 600 }} />
                  </Box>
                ))}
              </Stack>
            )}
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Card>
            <Box sx={{ p: 3, pb: 0 }}>
              <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
                <Typography variant="h6" sx={{ fontWeight: 700 }}>Recent Sessions</Typography>
                <Button component={Link} to="/dashboard/faculty/sessions" size="small" endIcon={<ArrowRight size={14} />}>
                  View All
                </Button>
              </Stack>
            </Box>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Course</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Section</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                  <TableCell sx={{ fontWeight: 700 }}>Date</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {sessionHistory?.sessions?.map((s: SessionRecord) => (
                  <TableRow key={s.id} hover>
                    <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{s.course_code}</Typography></TableCell>
                    <TableCell><Typography variant="caption">{s.section_id}</Typography></TableCell>
                    <TableCell><Chip label={s.status} size="small" color={s.status === 'ACTIVE' ? 'success' : 'default'} variant="outlined" /></TableCell>
                    <TableCell><Typography variant="caption">{s.created_at ? new Date(s.created_at).toLocaleDateString() : '-'}</Typography></TableCell>
                  </TableRow>
                ))}
                {!sessionHistory?.sessions?.length && (
                  <TableRow>
                    <TableCell colSpan={4} align="center">
                      <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>No sessions yet</Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
        </Grid>
      </Grid>

      <Grid container spacing={3} sx={{ mt: 1 }}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Button
            component={Link}
            to="/dashboard/faculty/students"
            fullWidth
            variant="outlined"
            startIcon={<Users size={18} />}
            sx={{ py: 2, borderRadius: 3, fontWeight: 700, textTransform: 'none' }}
          >
            View My Students
          </Button>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Button
            component={Link}
            to="/dashboard/faculty/attendance"
            fullWidth
            variant="outlined"
            startIcon={<Calendar size={18} />}
            sx={{ py: 2, borderRadius: 3, fontWeight: 700, textTransform: 'none' }}
          >
            Attendance Overview
          </Button>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Button
            component={Link}
            to="/dashboard/faculty/reports"
            fullWidth
            variant="outlined"
            startIcon={<BookOpen size={18} />}
            sx={{ py: 2, borderRadius: 3, fontWeight: 700, textTransform: 'none' }}
          >
            View Reports
          </Button>
        </Grid>
      </Grid>
    </Box>
  )
}

export default FacultyDashboard
