import { Box, Typography, Card, Stack, Chip, Grid, CircularProgress, Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material'
import { BookOpen, Users, Calendar } from 'lucide-react'
import { useFacultyProfile, useFacultyCohorts, useFacultyTimetable, useFacultySessionHistory } from '../hooks/useFaculty'
import type { SessionRecord } from '../types'

const FacultyDashboard = () => {
  const { data: profile, isLoading: profileLoading } = useFacultyProfile()
  const { data: cohorts } = useFacultyCohorts()
  const { data: timetable } = useFacultyTimetable()
  const { data: sessionHistory } = useFacultySessionHistory(5, 0)

  if (profileLoading) return <CircularProgress />

  const today = new Date().getDay() || 7
  const todaySlots = timetable?.filter((s) => s.day_of_week === today) || []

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
              <BookOpen size={28} />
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
              <Calendar size={28} />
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
              <Users size={28} />
              <Box>
                <Typography variant="h4" sx={{ fontWeight: 700 }}>
                  {profile?.rosters ? Object.keys(profile.rosters).length : 0}
                </Typography>
                <Typography variant="body2" color="text.secondary">Student Cohorts</Typography>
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
              <Typography variant="body2" color="text.secondary">No classes scheduled today</Typography>
            ) : (
              <Stack spacing={1.5}>
                {todaySlots.map((slot) => (
                  <Box key={slot.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1.5, bgcolor: 'action.hover', borderRadius: 2 }}>
                    <Box>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{slot.course_code}</Typography>
                      <Typography variant="caption" color="text.secondary">{slot.section_id}</Typography>
                    </Box>
                    <Chip label={`${slot.start_time?.slice(0, 5) || '--'} - ${slot.end_time?.slice(0, 5) || '--'}`} size="small" variant="outlined" />
                  </Box>
                ))}
              </Stack>
            )}
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Card>
            <Box sx={{ p: 3, pb: 0 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>Recent Sessions</Typography>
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
              </TableBody>
            </Table>
          </Card>
        </Grid>
      </Grid>
    </Box>
  )
}

export default FacultyDashboard
