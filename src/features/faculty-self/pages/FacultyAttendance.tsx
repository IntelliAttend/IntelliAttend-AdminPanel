import { useState, useMemo } from 'react'
import {
  Box, Typography, Card, Chip, Grid, CircularProgress, Table, TableBody, TableCell,
  TableHead, TableRow, Stack, alpha, useTheme,
} from '@mui/material'
import { BarChart3, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { useFacultyCohorts, useFacultySessionHistory, useFacultyAttendanceSummary } from '../hooks/useFaculty'
import type { SessionRecord, AttendanceRecord } from '../types'

const FacultyAttendance = () => {
  const theme = useTheme()
  const { data: cohorts, isLoading: cohortsLoading } = useFacultyCohorts()
  const { data: sessionHistory, isLoading: sessionsLoading } = useFacultySessionHistory(100, 0)
  const [selectedSession, setSelectedSession] = useState<string | null>(null)
  const { data: attendance, isLoading: attnLoading } = useFacultyAttendanceSummary(selectedSession || '')

  const isLoading = cohortsLoading || sessionsLoading

  const courseStats = useMemo(() => {
    if (!sessionHistory?.sessions) return []
    const map = new Map<string, { total: number; completed: number; sessions: SessionRecord[] }>()
    for (const s of sessionHistory.sessions) {
      const key = `${s.course_code}_${s.section_id}`
      if (!map.has(key)) map.set(key, { total: 0, completed: 0, sessions: [] })
      const entry = map.get(key)!
      entry.total++
      if (s.status === 'CLOSED' || s.status === 'ACTIVE') entry.completed++
      entry.sessions.push(s)
    }
    return Array.from(map.entries()).map(([key, val]) => {
      const [courseCode, sectionId] = key.split('_')
      return { courseCode, sectionId, ...val }
    })
  }, [sessionHistory])

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '40vh' }}>
        <CircularProgress />
      </Box>
    )
  }

  return (
    <Box>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>Attendance Overview</Typography>
        <Typography variant="body1" color="text.secondary">
          Track attendance across your assigned courses and sessions.
        </Typography>
      </Box>

      <Grid container spacing={3} sx={{ mb: 4 }}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Card sx={{ p: 3 }}>
            <Stack direction="row" spacing={2} alignItems="center">
              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main' }}>
                <BarChart3 size={24} />
              </Box>
              <Box>
                <Typography variant="h4" sx={{ fontWeight: 700 }}>{sessionHistory?.total || 0}</Typography>
                <Typography variant="body2" color="text.secondary">Total Sessions</Typography>
              </Box>
            </Stack>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Card sx={{ p: 3 }}>
            <Stack direction="row" spacing={2} alignItems="center">
              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: alpha(theme.palette.success.main, 0.1), color: 'success.main' }}>
                <CheckCircle2 size={24} />
              </Box>
              <Box>
                <Typography variant="h4" sx={{ fontWeight: 700 }}>{courseStats.length}</Typography>
                <Typography variant="body2" color="text.secondary">Course Sections</Typography>
              </Box>
            </Stack>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Card sx={{ p: 3 }}>
            <Stack direction="row" spacing={2} alignItems="center">
              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: alpha(theme.palette.info.main, 0.1), color: 'info.main' }}>
                <AlertTriangle size={24} />
              </Box>
              <Box>
                <Typography variant="h4" sx={{ fontWeight: 700 }}>{cohorts?.length || 0}</Typography>
                <Typography variant="body2" color="text.secondary">Assigned Cohorts</Typography>
              </Box>
            </Stack>
          </Card>
        </Grid>
      </Grid>

      <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>Course-wise Sessions</Typography>
      <Card sx={{ mb: 3 }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 700 }}>Course</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Section</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Total Sessions</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Completed</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {courseStats.map((c) => (
              <TableRow key={`${c.courseCode}-${c.sectionId}`} hover>
                <TableCell>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{c.courseCode}</Typography>
                </TableCell>
                <TableCell>
                  <Chip label={c.sectionId} size="small" variant="outlined" />
                </TableCell>
                <TableCell>
                  <Typography variant="body2">{c.total}</Typography>
                </TableCell>
                <TableCell>
                  <Typography variant="body2">{c.completed}</Typography>
                </TableCell>
                <TableCell>
                  <Chip
                    label={c.total > 0 ? `${Math.round((c.completed / c.total) * 100)}% conducted` : 'No sessions'}
                    size="small"
                    color={c.total > 0 ? 'primary' : 'default'}
                    variant="outlined"
                  />
                </TableCell>
              </TableRow>
            ))}
            {courseStats.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} align="center">
                  <Typography variant="body2" color="text.secondary" sx={{ py: 4 }}>
                    No session data available yet
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>Recent Sessions</Typography>
      <Card>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 700 }}>Course</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Section</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Date</TableCell>
              <TableCell sx={{ fontWeight: 700 }} align="right">Attendance</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {sessionHistory?.sessions?.slice(0, 10).map((s: SessionRecord) => (
              <TableRow
                key={s.id}
                hover
                sx={{ cursor: 'pointer' }}
                onClick={() => setSelectedSession(selectedSession === s.id ? null : s.id)}
              >
                <TableCell>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{s.course_code}</Typography>
                </TableCell>
                <TableCell>
                  <Chip label={s.section_id} size="small" variant="outlined" />
                </TableCell>
                <TableCell>
                  <Chip
                    label={s.status}
                    size="small"
                    color={s.status === 'ACTIVE' ? 'success' : s.status === 'CLOSED' ? 'default' : 'warning'}
                    variant="outlined"
                  />
                </TableCell>
                <TableCell>
                  <Typography variant="caption">
                    {s.created_at ? new Date(s.created_at).toLocaleDateString() : '—'}
                  </Typography>
                </TableCell>
                <TableCell align="right">
                  <Typography variant="caption" color="text.secondary">Click to view</Typography>
                </TableCell>
              </TableRow>
            ))}
            {!sessionsLoading && (!sessionHistory?.sessions || sessionHistory.sessions.length === 0) && (
              <TableRow>
                <TableCell colSpan={5} align="center">
                  <Typography variant="body2" color="text.secondary" sx={{ py: 4 }}>No sessions yet</Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      {selectedSession && (
        <Card sx={{ mt: 3 }}>
          <Box sx={{ p: 2, borderBottom: `1px solid ${theme.palette.divider}` }}>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>
              Attendance — {attendance?.course_code} ({attendance?.section_id})
            </Typography>
          </Box>
          {attnLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>
          ) : attendance ? (
            <Box sx={{ p: 2 }}>
              <Stack direction="row" spacing={3} sx={{ mb: 2 }}>
                <Chip label={`${attendance.present} Present`} color="success" variant="outlined" />
                <Chip label={`${attendance.absent} Absent`} color="error" variant="outlined" />
                <Chip label={`${attendance.total_students} Total`} variant="outlined" />
              </Stack>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>Student ID</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                    <TableCell sx={{ fontWeight: 700 }}>Time</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {attendance.records?.map((r: AttendanceRecord) => (
                    <TableRow key={r.student_id}>
                      <TableCell>
                        <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>{r.student_id}</Typography>
                      </TableCell>
                      <TableCell>
                        <Chip
                          label={r.status}
                          size="small"
                          color={r.status === 'present' ? 'success' : 'error'}
                          variant="outlined"
                        />
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption">
                          {r.scanned_at ? new Date(r.scanned_at).toLocaleTimeString() : '—'}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          ) : (
            <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>
              No attendance data available
            </Typography>
          )}
        </Card>
      )}
    </Box>
  )
}

export default FacultyAttendance
