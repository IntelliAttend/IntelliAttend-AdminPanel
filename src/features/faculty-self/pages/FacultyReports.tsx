import { useState } from 'react'
import {
  Box, Typography, Card, Chip, Grid, Stack, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Tabs, Tab, CircularProgress, alpha, useTheme,
} from '@mui/material'
import { BarChart3, AlertTriangle, Trophy, Flame } from 'lucide-react'
import { useFacultyReportOverview, useFacultyAtRiskStudents, useFacultyTopStudents, useFacultyAbsentStreak } from '../hooks/useFaculty'

const FacultyReports = () => {
  const theme = useTheme()
  const [tab, setTab] = useState(0)
  const { data: overview, isLoading: overviewLoading } = useFacultyReportOverview()
  const { data: atRisk, isLoading: atRiskLoading } = useFacultyAtRiskStudents()
  const { data: topStudents, isLoading: topLoading } = useFacultyTopStudents()
  const { data: streaks, isLoading: streakLoading } = useFacultyAbsentStreak()

  const getColor = (pct: number) => pct >= 75 ? 'success' as const : pct >= 50 ? 'warning' as const : 'error' as const

  return (
    <Box>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>Reports</Typography>
        <Typography variant="body1" color="text.secondary">
          Analytics and insights for your assigned courses.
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
                <Typography variant="h4" sx={{ fontWeight: 700 }}>
                  {overviewLoading ? '—' : overview?.total_sessions ?? 0}
                </Typography>
                <Typography variant="body2" color="text.secondary">Total Sessions</Typography>
              </Box>
            </Stack>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Card sx={{ p: 3 }}>
            <Stack direction="row" spacing={2} alignItems="center">
              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: alpha(theme.palette.info.main, 0.1), color: 'info.main' }}>
                <Trophy size={24} />
              </Box>
              <Box>
                <Typography variant="h4" sx={{ fontWeight: 700 }}>
                  {overviewLoading ? '—' : overview?.total_students ?? 0}
                </Typography>
                <Typography variant="body2" color="text.secondary">Total Students</Typography>
              </Box>
            </Stack>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <Card sx={{ p: 3 }}>
            <Stack direction="row" spacing={2} alignItems="center">
              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: alpha(theme.palette.success.main, 0.1), color: 'success.main' }}>
                <BarChart3 size={24} />
              </Box>
              <Box>
                <Typography variant="h4" sx={{ fontWeight: 700 }}>
                  {overviewLoading ? '—' : `${overview?.avg_attendance_pct?.toFixed(1) ?? 0}%`}
                </Typography>
                <Typography variant="body2" color="text.secondary">Avg Attendance</Typography>
              </Box>
            </Stack>
          </Card>
        </Grid>
      </Grid>

      <Card sx={{ mb: 3 }}>
        <Tabs
          value={tab}
          onChange={(_, v) => setTab(v)}
          sx={{
            borderBottom: `1px solid ${theme.palette.divider}`,
            '& .MuiTab-root': { fontWeight: 700, textTransform: 'none' },
          }}
        >
          <Tab icon={<BarChart3 size={18} />} iconPosition="start" label="Course Breakdown" />
          <Tab icon={<AlertTriangle size={18} />} iconPosition="start" label={`At-Risk Students (${atRisk?.length || 0})`} />
          <Tab icon={<Trophy size={18} />} iconPosition="start" label="Top Performers" />
          <Tab icon={<Flame size={18} />} iconPosition="start" label={`Absent Streaks (${streaks?.length || 0})`} />
        </Tabs>

        {tab === 0 && (
          <Box sx={{ p: 2 }}>
            {overviewLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>
            ) : overview?.courses && overview.courses.length > 0 ? (
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>Course</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Section</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Sessions</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Avg Attendance</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {overview.courses.map((c) => (
                      <TableRow key={`${c.course_code}-${c.section_id}`} hover>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>{c.course_code}</Typography>
                        </TableCell>
                        <TableCell>
                          <Chip label={c.section_id} size="small" variant="outlined" />
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">{c.total_sessions}</Typography>
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={`${c.avg_attendance_pct.toFixed(1)}%`}
                            size="small"
                            color={getColor(c.avg_attendance_pct)}
                            variant="outlined"
                            sx={{ fontWeight: 700 }}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            ) : (
              <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
                No course data available
              </Typography>
            )}
          </Box>
        )}

        {tab === 1 && (
          <Box sx={{ p: 2 }}>
            {atRiskLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>
            ) : atRisk && atRisk.length > 0 ? (
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>Student</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Course</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Section</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Attendance</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Absent Streak</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {atRisk.map((s) => (
                      <TableRow key={`${s.student_id}-${s.course_code}`} hover>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>{s.name}</Typography>
                          <Typography variant="caption" color="text.secondary">{s.student_id}</Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">{s.course_code}</Typography>
                        </TableCell>
                        <TableCell>
                          <Chip label={s.section_id} size="small" variant="outlined" />
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={`${s.attendance_pct.toFixed(1)}%`}
                            size="small"
                            color={getColor(s.attendance_pct)}
                            variant="outlined"
                            sx={{ fontWeight: 700 }}
                          />
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={`${s.absent_streak} sessions`}
                            size="small"
                            color="error"
                            variant="outlined"
                            icon={<Flame size={14} />}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            ) : (
              <Box sx={{ textAlign: 'center', py: 4 }}>
                <AlertTriangle size={40} style={{ color: theme.palette.success.main, marginBottom: 8 }} />
                <Typography variant="body2" color="text.secondary">
                  No at-risk students — all attendance looks good!
                </Typography>
              </Box>
            )}
          </Box>
        )}

        {tab === 2 && (
          <Box sx={{ p: 2 }}>
            {topLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>
            ) : topStudents && topStudents.length > 0 ? (
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>Rank</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Student</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Course</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Section</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Attendance</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {topStudents.map((s, idx) => (
                      <TableRow key={`${s.student_id}-${s.course_code}`} hover>
                        <TableCell>
                          <Chip
                            label={`#${idx + 1}`}
                            size="small"
                            color={idx < 3 ? 'primary' : 'default'}
                            variant={idx < 3 ? 'filled' : 'outlined'}
                            sx={{ fontWeight: 700 }}
                          />
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>{s.name}</Typography>
                          <Typography variant="caption" color="text.secondary">{s.student_id}</Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">{s.course_code}</Typography>
                        </TableCell>
                        <TableCell>
                          <Chip label={s.section_id} size="small" variant="outlined" />
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={`${s.attendance_pct.toFixed(1)}%`}
                            size="small"
                            color="success"
                            variant="outlined"
                            sx={{ fontWeight: 700 }}
                          />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            ) : (
              <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>
                No performance data available yet
              </Typography>
            )}
          </Box>
        )}

        {tab === 3 && (
          <Box sx={{ p: 2 }}>
            {streakLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}><CircularProgress /></Box>
            ) : streaks && streaks.length > 0 ? (
              <TableContainer>
                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell sx={{ fontWeight: 700 }}>Student</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Course</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Section</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Streak</TableCell>
                      <TableCell sx={{ fontWeight: 700 }}>Last Session</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {streaks.map((s) => (
                      <TableRow key={`${s.student_id}-${s.course_code}`} hover>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>{s.name}</Typography>
                          <Typography variant="caption" color="text.secondary">{s.student_id}</Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2">{s.course_code}</Typography>
                        </TableCell>
                        <TableCell>
                          <Chip label={s.section_id} size="small" variant="outlined" />
                        </TableCell>
                        <TableCell>
                          <Chip
                            label={`${s.streak} sessions`}
                            size="small"
                            color="error"
                            variant="filled"
                            icon={<Flame size={14} />}
                            sx={{ fontWeight: 700 }}
                          />
                        </TableCell>
                        <TableCell>
                          <Typography variant="caption">
                            {s.last_session_date ? new Date(s.last_session_date).toLocaleDateString() : '—'}
                          </Typography>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            ) : (
              <Box sx={{ textAlign: 'center', py: 4 }}>
                <Flame size={40} style={{ color: theme.palette.success.main, marginBottom: 8 }} />
                <Typography variant="body2" color="text.secondary">
                  No consecutive absent streaks detected
                </Typography>
              </Box>
            )}
          </Box>
        )}
      </Card>
    </Box>
  )
}

export default FacultyReports
