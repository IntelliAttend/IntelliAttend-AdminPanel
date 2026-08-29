import React, { useMemo } from 'react'
import {
  Box,
  Typography,
  Card,
  LinearProgress,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  alpha,
  useTheme,
  CircularProgress,
} from '@mui/material'
import { BarChart3, CheckCircle2, Clock, TrendingUp } from 'lucide-react'
import { motion } from 'framer-motion'
import { useStudentAttendance } from '../hooks/useStudent'

const brandTeal = '#0d9488'

const StudentProgress: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'

  const { data: summaries, isLoading } = useStudentAttendance()

  const stats = useMemo(() => {
    if (!summaries || summaries.length === 0) {
      return { totalSessions: 0, attendedSessions: 0, overallPercentage: 0 }
    }
    const totalSessions = summaries.reduce((acc, s) => acc + s.total_sessions, 0)
    const attendedSessions = summaries.reduce((acc, s) => acc + s.attended_sessions, 0)
    const overallPercentage = totalSessions > 0 ? (attendedSessions / totalSessions) * 100 : 0
    return { totalSessions, attendedSessions, overallPercentage }
  }, [summaries])

  const getPercentageColor = (pct: number) => {
    if (pct >= 75) return '#10b981'
    if (pct >= 60) return '#f59e0b'
    return '#ef4444'
  }

  const getPercentageLabel = (pct: number) => {
    if (pct >= 75) return 'Good'
    if (pct >= 60) return 'Warning'
    return 'Critical'
  }

  return (
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      {/* Page Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <Box
          sx={{
            p: 0.85,
            borderRadius: 1.5,
            bgcolor: alpha(brandTeal, 0.1),
            color: brandTeal,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <BarChart3 size={22} />
        </Box>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, fontSize: { xs: '1.25rem', sm: '1.45rem' }, letterSpacing: '-0.02em' }}>
            Academic Progress
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.84rem' }}>
            Track your attendance and academic performance.
          </Typography>
        </Box>
      </Box>

      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
          <CircularProgress size={28} />
        </Box>
      ) : (
        <>
          {/* Summary Cards */}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2 }}>
            <Card
              sx={{
                p: 2.2,
                borderRadius: 2.5,
                border: '1px solid',
                borderColor: border,
                bgcolor: isDark ? '#121212' : '#ffffff',
                boxShadow: 'none',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Total Sessions
                </Typography>
                <Box sx={{ p: 0.6, borderRadius: 1.5, bgcolor: alpha(brandTeal, 0.12), color: brandTeal }}>
                  <Clock size={16} />
                </Box>
              </Box>
              <Typography variant="h4" sx={{ fontWeight: 700 }}>
                {stats.totalSessions}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem' }}>
                Across all enrolled subjects
              </Typography>
            </Card>

            <Card
              sx={{
                p: 2.2,
                borderRadius: 2.5,
                border: '1px solid',
                borderColor: border,
                bgcolor: isDark ? '#121212' : '#ffffff',
                boxShadow: 'none',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Attended
                </Typography>
                <Box sx={{ p: 0.6, borderRadius: 1.5, bgcolor: alpha('#10b981', 0.12), color: '#10b981' }}>
                  <CheckCircle2 size={16} />
                </Box>
              </Box>
              <Typography variant="h4" sx={{ fontWeight: 700, color: '#10b981' }}>
                {stats.attendedSessions}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem' }}>
                Sessions successfully marked
              </Typography>
            </Card>

            <Card
              sx={{
                p: 2.2,
                borderRadius: 2.5,
                border: '1px solid',
                borderColor: border,
                bgcolor: isDark ? '#121212' : '#ffffff',
                boxShadow: 'none',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Overall Attendance
                </Typography>
                <Box sx={{ p: 0.6, borderRadius: 1.5, bgcolor: alpha(getPercentageColor(stats.overallPercentage), 0.12), color: getPercentageColor(stats.overallPercentage) }}>
                  <TrendingUp size={16} />
                </Box>
              </Box>
              <Typography variant="h4" sx={{ fontWeight: 700, color: getPercentageColor(stats.overallPercentage) }}>
                {stats.overallPercentage.toFixed(1)}%
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem' }}>
                {getPercentageLabel(stats.overallPercentage)} standing
              </Typography>
            </Card>
          </Box>

          {/* Overall Progress Bar */}
          <Card
            sx={{
              p: 2.5,
              borderRadius: 2.5,
              border: '1px solid',
              borderColor: border,
              bgcolor: isDark ? '#121212' : '#ffffff',
              boxShadow: 'none',
            }}
          >
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                Overall Attendance
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 700, color: getPercentageColor(stats.overallPercentage) }}>
                {stats.overallPercentage.toFixed(1)}%
              </Typography>
            </Box>
            <LinearProgress
              variant="determinate"
              value={stats.overallPercentage}
              sx={{
                height: 10,
                borderRadius: 5,
                bgcolor: isDark ? alpha('#fff', 0.06) : alpha('#000', 0.06),
                '& .MuiLinearProgress-bar': {
                  borderRadius: 5,
                  bgcolor: getPercentageColor(stats.overallPercentage),
                },
              }}
            />
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1 }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                {stats.attendedSessions} attended
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                {stats.totalSessions - stats.attendedSessions} missed
              </Typography>
            </Box>
          </Card>

          {/* Subject-wise Breakdown Table */}
          <Card
            sx={{
              borderRadius: 2.5,
              border: '1px solid',
              borderColor: border,
              bgcolor: isDark ? '#121212' : '#ffffff',
              boxShadow: 'none',
              overflow: 'hidden',
            }}
          >
            <Box sx={{ p: 2.5, borderBottom: '1px solid', borderColor: border }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, fontSize: '0.96rem' }}>
                Subject-wise Attendance
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem' }}>
                Detailed breakdown by course and section
              </Typography>
            </Box>
            <TableContainer>
              <Table size="medium">
                <TableHead sx={{ bgcolor: isDark ? alpha('#fff', 0.02) : '#f8fafc' }}>
                  <TableRow>
                    <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem', py: 1.5, color: 'text.secondary' }}>
                      SUBJECT
                    </TableCell>
                    <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem', py: 1.5, color: 'text.secondary' }}>
                      SECTION
                    </TableCell>
                    <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem', py: 1.5, color: 'text.secondary' }}>
                      ATTENDED
                    </TableCell>
                    <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem', py: 1.5, color: 'text.secondary' }}>
                      TOTAL
                    </TableCell>
                    <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem', py: 1.5, color: 'text.secondary' }}>
                      PERCENTAGE
                    </TableCell>
                    <TableCell sx={{ fontWeight: 600, fontSize: '0.78rem', py: 1.5, color: 'text.secondary' }}>
                      PROGRESS
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {summaries?.map((s) => {
                    const pctColor = getPercentageColor(s.attendance_percentage)
                    return (
                      <TableRow
                        key={`${s.course_code}-${s.section_id}`}
                        hover
                        sx={{
                          '&:hover': { bgcolor: isDark ? alpha('#fff', 0.02) : alpha('#000', 0.015) },
                          '& td': { borderColor: border, py: 1.75 },
                        }}
                      >
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.84rem' }}>
                            {s.course_code}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontSize: '0.82rem', color: 'text.secondary' }}>
                            {s.section_id}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontSize: '0.82rem' }}>
                            {s.attended_sessions}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontSize: '0.82rem' }}>
                            {s.total_sessions}
                          </Typography>
                        </TableCell>
                        <TableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.84rem', color: pctColor }}>
                              {s.attendance_percentage.toFixed(1)}%
                            </Typography>
                            <Typography
                              variant="caption"
                              sx={{
                                fontSize: '0.66rem',
                                fontWeight: 600,
                                px: 0.75,
                                py: 0.25,
                                borderRadius: 1,
                                bgcolor: alpha(pctColor, 0.1),
                                color: pctColor,
                              }}
                            >
                              {getPercentageLabel(s.attendance_percentage)}
                            </Typography>
                          </Box>
                        </TableCell>
                        <TableCell sx={{ minWidth: 140 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <LinearProgress
                              variant="determinate"
                              value={s.attendance_percentage}
                              sx={{
                                flex: 1,
                                height: 6,
                                borderRadius: 3,
                                bgcolor: isDark ? alpha('#fff', 0.06) : alpha('#000', 0.06),
                                '& .MuiLinearProgress-bar': {
                                  borderRadius: 3,
                                  bgcolor: pctColor,
                                },
                              }}
                            />
                          </Box>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                  {(!summaries || summaries.length === 0) && (
                    <TableRow>
                      <TableCell colSpan={6} align="center" sx={{ py: 8 }}>
                        <Box sx={{ p: 2, borderRadius: 3, bgcolor: isDark ? alpha('#fff', 0.04) : '#f8fafc', display: 'inline-flex', mb: 1.5 }}>
                          <BarChart3 size={32} color="#94a3b8" />
                        </Box>
                        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                          No attendance data available
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          Your attendance records will appear here once sessions are conducted.
                        </Typography>
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          </Card>
        </>
      )}
    </Box>
  )
}

export default StudentProgress
