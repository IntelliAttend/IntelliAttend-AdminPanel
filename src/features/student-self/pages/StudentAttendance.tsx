import { useState, useMemo } from 'react'
import {
  Box, Typography, Card, Chip, Grid, LinearProgress, Skeleton,
  alpha, useTheme, Tooltip, IconButton,
  Dialog, DialogTitle, DialogContent, DialogActions, Button,
} from '@mui/material'
import { BarChart3, TrendingUp, ChevronLeft, ChevronRight } from 'lucide-react'
import { motion } from 'framer-motion'
import { useStudentAttendance, useStudentAttendanceDetail, useStudentTimetable } from '../hooks/useStudent'

const brandTeal = '#0d9488'

const getWeekStart = (d: Date) => {
  const date = new Date(d)
  const day = date.getDay()
  const diff = date.getDate() - day + (day === 0 ? -6 : 1)
  date.setDate(diff)
  return date.toISOString().split('T')[0]
}

const StudentAttendance = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { data: summaries, isLoading } = useStudentAttendance()
  const { data: timetable } = useStudentTimetable(getWeekStart(new Date()))
  const [selectedCourse, setSelectedCourse] = useState<string | undefined>(undefined)
  const { data: allDetails } = useStudentAttendanceDetail()

  const courseDetailsMap = useMemo(() => {
    const map: Record<string, Map<string, { session_id: string; status: string; scanned_at: string | null }>> = {}
    if (allDetails) {
      for (const d of allDetails) {
        if (!map[d.course_code]) map[d.course_code] = new Map()
        map[d.course_code].set(d.session_id, { session_id: d.session_id, status: d.status, scanned_at: d.scanned_at })
      }
    }
    const result: Record<string, { session_id: string; status: string; scanned_at: string | null }[]> = {}
    for (const [code, sessionMap] of Object.entries(map)) {
      result[code] = Array.from(sessionMap.values())
    }
    return result
  }, [allDetails])

  const details = useMemo(
    () => (selectedCourse ? courseDetailsMap[selectedCourse] ?? [] : []),
    [courseDetailsMap, selectedCourse],
  )

  // Group attendance records by date string (YYYY-MM-DD) using local timezone
  const attendanceByDate = useMemo(() => {
    const map: Record<string, { status: string; scanned_at: string | null }[]> = {}
    for (const d of details) {
      if (!d.scanned_at) continue
      const dt = new Date(d.scanned_at)
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
      if (!map[key]) map[key] = []
      map[key].push({ status: d.status, scanned_at: d.scanned_at })
    }
    return map
  }, [details])

  // Find the earliest attendance month to default the calendar view
  const earliestAttendanceDate = useMemo(() => {
    const dates = details.filter((d) => d.scanned_at).map((d) => new Date(d.scanned_at!))
    if (dates.length === 0) return new Date()
    dates.sort((a, b) => a.getTime() - b.getTime())
    return dates[0]
  }, [details])

  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = earliestAttendanceDate
    return { year: d.getFullYear(), month: d.getMonth() }
  })

  // Reset calendar month when a new course is selected (adjust state during render)
  const calendarResetKey = `${selectedCourse || 'none'}|${earliestAttendanceDate.getTime()}`
  const [prevCalendarResetKey, setPrevCalendarResetKey] = useState(calendarResetKey)
  if (prevCalendarResetKey !== calendarResetKey) {
    setPrevCalendarResetKey(calendarResetKey)
    if (selectedCourse) {
      const d = earliestAttendanceDate
      setCalendarMonth({ year: d.getFullYear(), month: d.getMonth() })
    }
  }

  // Build calendar grid for the current month
  const calendarGrid = useMemo(() => {
    const { year, month } = calendarMonth
    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)
    const daysInMonth = lastDay.getDate()
    // getDay(): 0=Sun ... 6=Sat; convert to Mon-start (0=Mon ... 6=Sun)
    const startOffset = (firstDay.getDay() + 6) % 7

    const cells: { day: number | null; key: string }[] = []
    for (let i = 0; i < startOffset; i++) {
      cells.push({ day: null, key: `empty-${i}` })
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      cells.push({ day: d, key: dateKey })
    }
    return cells
  }, [calendarMonth])

  const courseNameMap = useMemo(() => {
    const map: Record<string, string> = {}
    if (timetable) {
      for (const slot of timetable) {
        if (slot.course_code && slot.subject_name) {
          map[slot.course_code] = slot.subject_name
        }
      }
    }
    return map
  }, [timetable])

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'

  const stats = useMemo(() => {
    const subjectSummaries = summaries?.filter((s) => s.course_code !== 'OVERALL') ?? []
    if (subjectSummaries.length === 0) {
      return { totalSessions: 0, attendedSessions: 0, overallPercentage: 0 }
    }
    let totalSessions = 0
    let attendedSessions = 0
    for (const s of subjectSummaries) {
      const records = courseDetailsMap[s.course_code] ?? []
      totalSessions += records.length
      attendedSessions += records.filter((r) => r.status.toLowerCase() === 'present').length
    }
    const overallPercentage = totalSessions > 0 ? (attendedSessions / totalSessions) * 100 : 0
    return { totalSessions, attendedSessions, overallPercentage }
  }, [summaries, courseDetailsMap])

  const getColor = (pct: number) => {
    if (pct >= 75) return '#10b981'
    if (pct >= 50) return '#f59e0b'
    return '#ef4444'
  }

  const getLabel = (pct: number) => {
    if (pct >= 75) return 'Good'
    if (pct >= 50) return 'Warning'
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
            My Attendance
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.84rem' }}>
            Track your attendance across subjects.
          </Typography>
        </Box>
      </Box>

      {isLoading ? (
        /* ── Skeleton Shimmer Loading ────────────────────────────── */
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {/* Overall attendance skeleton */}
          <Card sx={{ p: 2.5, borderRadius: 2.5, border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', boxShadow: 'none' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Skeleton variant="circular" width={28} height={28} />
                <Skeleton variant="text" width={140} height={20} />
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Skeleton variant="text" width={60} height={32} />
                <Skeleton variant="rectangular" width={52} height={20} sx={{ borderRadius: 1 }} />
              </Box>
            </Box>
            <Skeleton variant="rectangular" height={10} sx={{ borderRadius: 5 }} />
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1 }}>
              <Skeleton variant="text" width={120} height={14} />
              <Skeleton variant="text" width={60} height={14} />
            </Box>
          </Card>

          {/* Subject cards skeleton */}
          <Box>
            <Skeleton variant="text" width={160} height={20} sx={{ mb: 1.5 }} />
            <Grid container spacing={2}>
              {[1, 2, 3].map((i) => (
                <Grid key={i} size={{ xs: 12, sm: 6, md: 4 }}>
                  <Card sx={{ p: 2.2, borderRadius: 2.5, border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', boxShadow: 'none' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
                      <Skeleton variant="text" width="60%" height={20} />
                      <Skeleton variant="text" width={48} height={20} />
                    </Box>
                    <Skeleton variant="text" width="80%" height={14} sx={{ mb: 1.25 }} />
                    <Skeleton variant="rectangular" height={6} sx={{ borderRadius: 3 }} />
                  </Card>
                </Grid>
              ))}
            </Grid>
          </Box>
        </Box>
      ) : (
        /* ── Loaded Content ──────────────────────────────────────── */
        <Box
          component={motion.div}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}
        >
          {/* Overall Attendance — Primary Card */}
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
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box sx={{ p: 0.6, borderRadius: 1.5, bgcolor: alpha(getColor(stats.overallPercentage), 0.12), color: getColor(stats.overallPercentage) }}>
                  <TrendingUp size={16} />
                </Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.88rem' }}>
                  Overall Attendance
                </Typography>
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Typography variant="h5" sx={{ fontWeight: 700, color: getColor(stats.overallPercentage) }}>
                  {stats.overallPercentage.toFixed(1)}%
                </Typography>
                <Chip
                  label={getLabel(stats.overallPercentage)}
                  size="small"
                  sx={{
                    height: 20,
                    fontSize: '0.68rem',
                    fontWeight: 600,
                    bgcolor: alpha(getColor(stats.overallPercentage), 0.1),
                    color: getColor(stats.overallPercentage),
                    border: 'none',
                  }}
                />
              </Box>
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
                  bgcolor: getColor(stats.overallPercentage),
                },
              }}
            />
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 1 }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                {stats.attendedSessions} / {stats.totalSessions} sessions attended
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                {stats.totalSessions - stats.attendedSessions} missed
              </Typography>
            </Box>
          </Card>

          {/* Subject Cards */}
          {summaries && summaries.length > 0 && (
            <Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.88rem', mb: 1.5 }}>
                Subject-wise Attendance
              </Typography>
              <Grid container spacing={2}>
                {summaries.filter((s) => s.course_code !== 'OVERALL').map((s, idx) => {
                  const records = courseDetailsMap[s.course_code] ?? []
                  const totalFromRecords = records.length
                  const attendedFromRecords = records.filter((r) => r.status.toLowerCase() === 'present').length
                  const computedPct = totalFromRecords > 0 ? (attendedFromRecords / totalFromRecords) * 100 : 0
                  const pctColor = getColor(computedPct)
                  return (
                    <Grid key={`${s.course_code}-${s.section_id}`} size={{ xs: 12, sm: 6, md: 4 }}>
                      <Card
                        component={motion.div}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3, delay: idx * 0.05, ease: 'easeOut' }}
                        sx={{
                          p: 2.2,
                          borderRadius: 2.5,
                          border: '1px solid',
                          borderColor: border,
                          bgcolor: isDark ? '#121212' : '#ffffff',
                          boxShadow: 'none',
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          '&:hover': {
                            bgcolor: isDark ? alpha('#fff', 0.04) : '#f8fafc',
                          },
                        }}
                        onClick={() => setSelectedCourse(s.course_code)}
                      >
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
                          <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.88rem' }}>
                            {courseNameMap[s.course_code] || s.course_code}
                          </Typography>
                          <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.88rem', color: pctColor }}>
                            {computedPct.toFixed(1)}%
                          </Typography>
                        </Box>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', display: 'block', mb: 1.25 }}>
                          {s.course_code} &middot; {s.section_id} &middot; {attendedFromRecords} / {totalFromRecords} sessions
                        </Typography>
                        <LinearProgress
                          variant="determinate"
                          value={computedPct}
                          sx={{
                            height: 6,
                            borderRadius: 3,
                            bgcolor: isDark ? alpha('#fff', 0.06) : alpha('#000', 0.06),
                            '& .MuiLinearProgress-bar': {
                              borderRadius: 3,
                              bgcolor: pctColor,
                            },
                          }}
                        />
                      </Card>
                    </Grid>
                  )
                })}
              </Grid>
            </Box>
          )}

          {summaries?.length === 0 && (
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
              <Box sx={{ textAlign: 'center', py: 4 }}>
                <Box sx={{ p: 2, borderRadius: 3, bgcolor: isDark ? alpha('#fff', 0.04) : '#f8fafc', display: 'inline-flex', mb: 1.5 }}>
                  <BarChart3 size={32} color="#94a3b8" />
                </Box>
                <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                  No attendance data available
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Your attendance records will appear here once sessions are conducted.
                </Typography>
              </Box>
            </Card>
          )}

          {/* Session Details Modal */}
          <Dialog
            open={Boolean(selectedCourse)}
            onClose={() => setSelectedCourse(undefined)}
            maxWidth="sm"
            fullWidth
            PaperProps={{ sx: { borderRadius: 4 } }}
          >
            {selectedCourse && (
              <>
                <DialogTitle sx={{ pb: 1, display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Box
                    sx={{
                      p: 1,
                      borderRadius: 2.5,
                      bgcolor: alpha(theme.palette.primary.main, 0.1),
                      color: 'primary.main',
                      display: 'flex',
                    }}
                  >
                    <BarChart3 size={20} />
                  </Box>
                  <Box>
                    <Typography variant="h6" sx={{ fontWeight: 800 }}>
                      Session Details
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                      {courseNameMap[selectedCourse] || selectedCourse}
                    </Typography>
                  </Box>
                </DialogTitle>

                <DialogContent sx={{ py: 1.5 }}>
                  {/* Month Navigation */}
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                    <IconButton
                      size="small"
                      onClick={() => setCalendarMonth((prev) => {
                        const m = prev.month - 1
                        return m < 0 ? { year: prev.year - 1, month: 11 } : { year: prev.year, month: m }
                      })}
                      sx={{ color: 'text.secondary' }}
                    >
                      <ChevronLeft size={16} />
                    </IconButton>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.85rem' }}>
                      {new Date(calendarMonth.year, calendarMonth.month).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                    </Typography>
                    <IconButton
                      size="small"
                      onClick={() => setCalendarMonth((prev) => {
                        const m = prev.month + 1
                        return m > 11 ? { year: prev.year + 1, month: 0 } : { year: prev.year, month: m }
                      })}
                      sx={{ color: 'text.secondary' }}
                    >
                      <ChevronRight size={16} />
                    </IconButton>
                  </Box>

                  {/* Weekday Headers */}
                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.25, mb: 0.25 }}>
                    {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                      <Box key={d} sx={{ textAlign: 'center', py: 0.25 }}>
                        <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.65rem', color: 'text.secondary' }}>
                          {d}
                        </Typography>
                      </Box>
                    ))}
                  </Box>

                  {/* Calendar Grid */}
                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.25 }}>
                    {calendarGrid.map((cell) => {
                      if (cell.day === null) return <Box key={cell.key} />
                      const records = attendanceByDate[cell.key]
                      const hasSession = Boolean(records)
                      const isPresent = hasSession && records!.some((r) => r.status.toLowerCase() === 'present')
                      const isAbsent = hasSession && !isPresent
                      const timeStr = records?.[0]?.scanned_at
                        ? new Date(records[0].scanned_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
                        : null

                      return (
                        <Tooltip
                          key={cell.key}
                          title={hasSession ? `${isPresent ? 'Present' : 'Absent'}${timeStr ? ` at ${timeStr}` : ''}` : ''}
                          arrow
                          placement="top"
                        >
                          <Box
                            sx={{
                              width: 32,
                              height: 32,
                              mx: 'auto',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              borderRadius: '50%',
                              bgcolor: isPresent
                                ? alpha('#10b981', 0.12)
                                : isAbsent
                                  ? alpha('#ef4444', 0.12)
                                  : 'transparent',
                              border: hasSession
                                ? `2.5px solid ${isPresent ? '#10b981' : '#ef4444'}`
                                : '2.5px solid transparent',
                              color: isPresent
                                ? '#10b981'
                                : isAbsent
                                  ? '#ef4444'
                                  : 'text.primary',
                              fontWeight: hasSession ? 800 : 400,
                              fontSize: '0.72rem',
                              transition: 'all 0.15s ease',
                              '&:hover': hasSession ? {
                                bgcolor: isPresent ? alpha('#10b981', 0.22) : alpha('#ef4444', 0.22),
                              } : {},
                            }}
                          >
                            {cell.day}
                          </Box>
                        </Tooltip>
                      )
                    })}
                  </Box>

                  {/* Legend */}
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mt: 1.5, justifyContent: 'center' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: alpha('#10b981', 0.2), border: '2px solid #10b981' }} />
                      <Typography variant="caption" sx={{ fontSize: '0.65rem', color: 'text.secondary' }}>Present</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: alpha('#ef4444', 0.2), border: '2px solid #ef4444' }} />
                      <Typography variant="caption" sx={{ fontSize: '0.65rem', color: 'text.secondary' }}>Absent</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: 'transparent', border: '2px solid', borderColor: border }} />
                      <Typography variant="caption" sx={{ fontSize: '0.65rem', color: 'text.secondary' }}>No Session</Typography>
                    </Box>
                  </Box>

                  {details.length === 0 && (
                    <Box sx={{ textAlign: 'center', py: 2 }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.82rem' }}>
                        No attendance records for this subject.
                      </Typography>
                    </Box>
                  )}
                </DialogContent>

                <DialogActions sx={{ p: 2, display: 'flex', justifyContent: 'flex-end' }}>
                  <Button
                    onClick={() => setSelectedCourse(undefined)}
                    variant="contained"
                    sx={{ borderRadius: 2.5, px: 3 }}
                  >
                    Close
                  </Button>
                </DialogActions>
              </>
            )}
          </Dialog>
        </Box>
      )}
    </Box>
  )
}

export default StudentAttendance
