import { useState } from 'react'
import { Box, Typography, Card, Chip, Grid, CircularProgress, Table, TableBody, TableCell, TableHead, TableRow, alpha, useTheme } from '@mui/material'
import { useStudentAttendance, useStudentAttendanceDetail } from '../hooks/useStudent'

const StudentAttendance = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { data: summaries, isLoading } = useStudentAttendance()
  const [selectedCourse, setSelectedCourse] = useState<string | undefined>(undefined)
  const { data: details } = useStudentAttendanceDetail(selectedCourse)

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'

  const getColor = (pct: number) => pct >= 75 ? 'success' as const : pct >= 50 ? 'warning' as const : 'error' as const

  return (
    <Box>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>My Attendance</Typography>
        <Typography variant="body1" color="text.secondary">Track your attendance across subjects.</Typography>
      </Box>

      {isLoading ? <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress size={28} /></Box> : (
        <Grid container spacing={3}>
          {summaries?.map((s) => (
            <Grid key={`${s.course_code}-${s.section_id}`} size={{ xs: 12, sm: 6, md: 4 }}>
              <Card
                sx={{ p: 3, cursor: 'pointer', borderRadius: 2.5, boxShadow: 'none', border: selectedCourse === s.course_code ? 2 : '1px solid', borderColor: selectedCourse === s.course_code ? 'primary.main' : border, '&:hover': { bgcolor: isDark ? alpha('#fff', 0.04) : '#f8fafc' } }}
                onClick={() => setSelectedCourse(selectedCourse === s.course_code ? undefined : s.course_code)}
              >
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 1 }}>{s.course_code}</Typography>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1 }}>
                  <Typography variant="body2" color="text.secondary">{s.section_id}</Typography>
                  <Chip label={`${s.attendance_percentage.toFixed(1)}%`} color={getColor(s.attendance_percentage)} size="small" />
                </Box>
                <Typography variant="caption" color="text.secondary">
                  {s.attended_sessions} / {s.total_sessions} sessions attended
                </Typography>
              </Card>
            </Grid>
          ))}
          {summaries?.length === 0 && (
            <Grid size={12}><Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>No attendance data available</Typography></Grid>
          )}
        </Grid>
      )}

      {selectedCourse && (
        <Card sx={{ mt: 3, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border }}>
          <Box sx={{ p: 2 }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>Session Details — {selectedCourse}</Typography>
          </Box>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>Date</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {details?.map((d) => (
                <TableRow key={d.session_id} hover>
                  <TableCell><Typography variant="caption">{d.scanned_at ? new Date(d.scanned_at).toLocaleString() : '-'}</Typography></TableCell>
                  <TableCell><Chip label={d.status} size="small" color={d.status === 'present' ? 'success' : 'error'} variant="outlined" /></TableCell>
                </TableRow>
              ))}
              {details?.length === 0 && (
                <TableRow><TableCell colSpan={2}><Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>No records</Typography></TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </Card>
      )}
    </Box>
  )
}

export default StudentAttendance
