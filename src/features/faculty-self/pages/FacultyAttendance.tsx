import { useMemo } from 'react'
import {
  Box, Typography, Card, Grid, Chip, alpha, useTheme,
  Table, TableHead, TableBody, TableRow, TableCell, TableContainer,
  Skeleton
} from '@mui/material'
import {
  CheckCircle2, Users, BarChart3, BookOpen,
  TrendingUp
} from 'lucide-react'
import { motion, type Variants } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useQueries } from '@tanstack/react-query'
import { useAuthStore } from '@store/authStore'
import apiClient from '@config/apiClient'
import {
  useFacultySessionHistory, useFacultyCohorts, useFacultyTimetable,
  useFacultyStudents,
} from '../hooks/useFaculty'
import { CircleProgress } from '@/components/ui/circle-progress'

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.08 } },
}
const item: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' } }
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V']
const CURRENT_YEAR = new Date().getFullYear()

const formatSectionLabel = (sectionId: string | null | undefined): string => {
  if (!sectionId) return '—'
  const m = String(sectionId).match(/^(.+?)_(\d{4})$/)
  if (!m) return sectionId
  const [, name, yearStr] = m
  const gradYear = Number(yearStr)
  const studyYear = CURRENT_YEAR - gradYear + 5
  if (studyYear >= 1 && studyYear <= 4) return `${ROMAN[studyYear]} ${name}`
  return sectionId
}

/* ── Zero Layout Shift Skeleton ── */
const FacultyAttendanceSkeleton = ({ isDark }: { isDark: boolean }) => {
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const headerBg = isDark ? alpha('#fff', 0.025) : '#f8fafc'

  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* Header */}
      <Box>
        <Skeleton variant="text" width={240} height={34} sx={{ borderRadius: 1 }} />
        <Skeleton variant="text" width={340} height={20} sx={{ mt: 0.5, borderRadius: 1 }} />
      </Box>

      {/* 3 KPI Cards */}
      <Grid container spacing={2}>
        {[...Array(3)].map((_, i) => (
          <Grid key={i} size={{ xs: 12, sm: 4 }}>
            <Card sx={{ p: 2.5, borderRadius: 3, border: '1px solid', borderColor: border, boxShadow: 'none' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Skeleton variant="rounded" width={46} height={46} sx={{ borderRadius: 2 }} />
                <Box sx={{ flexGrow: 1 }}>
                  <Skeleton variant="text" width="55%" height={28} />
                  <Skeleton variant="text" width="80%" height={16} />
                </Box>
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Table Skeleton */}
      <Card sx={{ borderRadius: 3, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden' }}>
        <Box sx={{ p: 2, bgcolor: headerBg, borderBottom: '1px solid', borderColor: border }}>
          <Skeleton variant="text" width={180} height={24} />
        </Box>
        <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {[...Array(4)].map((_, i) => (
            <Box key={i} sx={{ display: 'flex', alignItems: 'center', gap: 2, py: 1.25 }}>
              <Skeleton variant="rounded" width={36} height={36} sx={{ borderRadius: 1.75 }} />
              <Box sx={{ flexGrow: 1 }}>
                <Skeleton variant="text" width="35%" height={20} />
                <Skeleton variant="text" width="20%" height={16} />
              </Box>
              <Skeleton variant="rounded" width={100} height={26} sx={{ borderRadius: 1.5 }} />
              <Skeleton variant="rounded" width={60} height={24} sx={{ borderRadius: 1 }} />
              <Skeleton variant="rounded" width={90} height={28} sx={{ borderRadius: 1.5 }} />
            </Box>
          ))}
        </Box>
      </Card>
    </Box>
  )
}

const FacultyAttendance = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const brandTeal = '#0d9488'
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const navigate = useNavigate()

  const authUser = useAuthStore((s) => s.user)
  const facultyKey = authUser?.uid || authUser?.email || ''

  const { data: sessionHistory, isLoading: sessionsLoading } = useFacultySessionHistory(200, 0)
  const { data: cohorts = [] } = useFacultyCohorts()
  const { data: timetable = [] } = useFacultyTimetable()
  const { data: allStudents = [] } = useFacultyStudents()

  const rawSessions: any[] = sessionHistory?.sessions || []

  const timetableLookup = useMemo(() => {
    const map = new Map<string, string>()
    for (const slot of timetable as any[]) {
      map.set(`${slot.course_code}__${slot.section_id}`, slot.subject_name || '')
    }
    return map
  }, [timetable])

  // Batch-fetch attendance summaries for all sessions (same pattern as FacultyCourseReport)
  const sessionIds = useMemo(() => rawSessions.map((s: any) => s.id).filter(Boolean), [rawSessions])

  const attendanceResults = useQueries({
    queries: sessionIds.map((id: string) => ({
      queryKey: ['faculty-attendance-summary', facultyKey, id],
      queryFn: async () => {
        const { data } = await apiClient.get(`/api/v1/faculty/attendance-summary/${id}`)
        return data as { present?: number; absent?: number; total_students?: number; records?: any[] } | null
      },
      enabled: !!id,
      staleTime: 60_000,
    })),
  })

  const sessionAttendanceMap = useMemo(() => {
    const map = new Map<string, { present: number; absent: number; total: number; records: any[] }>()
    attendanceResults.forEach((r, i) => {
      const id = sessionIds[i]
      if (!id || !r.data) return
      map.set(id, {
        present: r.data.present ?? 0,
        absent: r.data.absent ?? 0,
        total: r.data.total_students ?? 0,
        records: r.data.records || [],
      })
    })
    return map
  }, [attendanceResults, sessionIds])

  const courseStats = useMemo(() => {
    const statsMap = new Map<string, {
      courseCode: string
      subjectName: string
      sectionId: string
      total: number
      completed: number
      presentSum: number
      totalStudentsSum: number
    }>()

    for (const s of rawSessions) {
      const lastUnderscore = String(s.course_code || '').lastIndexOf('_')
      const courseCode = lastUnderscore > 0
        ? String(s.course_code).slice(0, lastUnderscore)
        : s.course_code || ''
      const sectionId = lastUnderscore > 0
        ? String(s.course_code).slice(lastUnderscore + 1)
        : s.section_id || ''

      const key = `${courseCode}__${sectionId}`
      if (!statsMap.has(key)) {
        statsMap.set(key, {
          courseCode,
          subjectName: timetableLookup.get(`${courseCode}__${sectionId}`) || courseCode,
          sectionId,
          total: 0,
          completed: 0,
          presentSum: 0,
          totalStudentsSum: 0,
        })
      }
      const entry = statsMap.get(key)!

      // Only count sessions that have valid attendance summary data
      const att = sessionAttendanceMap.get(s.id)
      if (att && att.total > 0) {
        entry.total++
        entry.completed++
        entry.presentSum += att.present
        entry.totalStudentsSum += att.total
      }
    }

    const stats = Array.from(statsMap.values()).sort((a, b) => a.sectionId.localeCompare(b.sectionId, undefined, { numeric: true, sensitivity: 'base' }))
    if (stats.length > 0) return stats

    // Fallback: show assigned courses even if no sessions exist yet
    return cohorts.map((c: any) => ({
      courseCode: c.course_code || '',
      subjectName: c.subject_name || c.course_code || '',
      sectionId: c.section_id || '',
      total: 0,
      completed: 0,
      presentSum: 0,
      totalStudentsSum: 0,
    }))
  }, [rawSessions, timetableLookup, sessionAttendanceMap, cohorts])

  const totalCompleted = useMemo(
    () => courseStats.reduce((a, c) => a + c.completed, 0),
    [courseStats],
  )

  const overallAvg = useMemo(() => {
    const totals = courseStats.filter(c => c.totalStudentsSum > 0)
    if (totals.length === 0) return 0
    const totalPresent = totals.reduce((a, c) => a + c.presentSum, 0)
    const totalStudents = totals.reduce((a, c) => a + c.totalStudentsSum, 0)
    return totalStudents ? (totalPresent / totalStudents) * 100 : 0
  }, [courseStats])

  const uniqueStudents = useMemo(() => {
    const seen = new Set<string>()
    for (const s of allStudents as any[]) {
      const id = s.student_id || s.id || ''
      if (id) seen.add(id)
    }
    return seen.size
  }, [allStudents])

  if (sessionsLoading) {
    return <FacultyAttendanceSkeleton isDark={isDark} />
  }

  const kpis = [
    {
      label: 'Sessions Conducted',
      value: totalCompleted,
      icon: CheckCircle2,
      accent: brandTeal
    },
    {
      label: 'Attendance',
      value: `${overallAvg.toFixed(1)}%`,
      icon: overallAvg >= 75 ? TrendingUp : BarChart3,
      accent: overallAvg >= 75 ? '#10B981' : '#F59E0B'
    },
    {
      label: 'Students Managed',
      value: uniqueStudents,
      icon: Users,
      accent: '#6366f1'
    },
  ]

  return (
    <Box
      component={motion.div}
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      {/* ── Page Header ──────────────────────────────────────────────── */}
      <Box component={motion.div} variants={item}>
        <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
          Attendance Overview
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontWeight: 400 }}>
          Track attendance compliance, session completion, and deep-dive analytics across assigned courses.
        </Typography>
      </Box>

      {/* ── KPI Stat Cards ───────────────────────────────────────────── */}
      <Grid container spacing={2} component={motion.div} variants={item}>
        {kpis.map(({ label, value, icon: Icon, accent }) => (
          <Grid key={label} size={{ xs: 12, sm: 4 }}>
            <Card
              sx={{
                p: 2.25,
                borderRadius: 2.5,
                boxShadow: 'none',
                border: '1px solid',
                borderColor: border,
                bgcolor: isDark ? alpha('#fff', 0.02) : '#fff',
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                '&:hover': {
                  borderColor: alpha(accent, 0.35),
                  boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.4)' : `0 4px 18px ${alpha(accent, 0.1)}`,
                  transform: 'translateY(-2px)',
                },
              }}
            >
              <Box
                sx={{
                  width: 48,
                  height: 48,
                  borderRadius: 2,
                  bgcolor: alpha(accent, isDark ? 0.14 : 0.1),
                  color: accent,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0
                }}
              >
                <Icon size={22} strokeWidth={2} />
              </Box>
              <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                <Typography variant="h4" sx={{ fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.02em' }}>
                  {value}
                </Typography>
                <Typography variant="caption" sx={{ fontWeight: 600, mt: 0.25, display: 'block', fontSize: '0.72rem', color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  {label}
                </Typography>
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* ── Course Breakdown Section ─────────────────────────────────── */}
      <Box component={motion.div} variants={item} sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.8, fontSize: '0.7rem' }}>
          Course Breakdown & Performance
        </Typography>

        <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden' }}>
          {/* Table */}
          <TableContainer sx={{ overflowX: 'auto' }}>
            <Table sx={{ minWidth: 600, tableLayout: 'fixed' }}>
              <TableHead>
                <TableRow sx={{ bgcolor: isDark ? alpha('#fff', 0.025) : '#f8fafc' }}>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.75, width: '38%' }}>
                    Subject & Course
                  </TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.75, width: '22%' }}>
                    Enrolled Section
                  </TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.75, width: '20%', textAlign: 'center' }}>
                    Sessions
                  </TableCell>
                  <TableCell sx={{ fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.75, width: '20%', textAlign: 'center' }}>
                    Attendance
                  </TableCell>
                </TableRow>
              </TableHead>

              <TableBody>
                {courseStats.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={4} sx={{ textAlign: 'center', py: 8, borderBottom: 'none' }}>
                      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5, maxWidth: 300, mx: 'auto' }}>
                        <Box
                          sx={{
                            width: 48,
                            height: 48,
                            borderRadius: 3,
                            bgcolor: alpha(theme.palette.text.disabled, 0.1),
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'text.disabled'
                          }}
                        >
                          <BookOpen size={22} strokeWidth={1.6} />
                        </Box>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: 'text.primary' }}>
                          No courses assigned
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.8rem' }}>
                          You do not have any course cohorts assigned for attendance tracking.
                        </Typography>
                      </Box>
                    </TableCell>
                  </TableRow>
                ) : (
                  courseStats.map((stat) => {
                    const sectionLabel = formatSectionLabel(stat.sectionId)
                    const courseAvg = stat.totalStudentsSum > 0
                      ? (stat.presentSum / stat.totalStudentsSum) * 100
                      : undefined

                    return (
                      <TableRow
                        key={`${stat.courseCode}_${stat.sectionId}`}
                        hover
                        onClick={() => navigate(`/dashboard/faculty/attendance/${stat.courseCode}/${stat.sectionId}`)}
                        sx={{
                          cursor: 'pointer',
                          transition: 'all 0.15s ease',
                          '&:hover': {
                            bgcolor: isDark ? alpha('#0d9488', 0.06) : alpha('#0d9488', 0.03)
                          },
                          '&:last-child td': { borderBottom: 'none' }
                        }}
                      >
                        {/* Subject & Code */}
                        <TableCell sx={{ py: 1.75 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                            <Box
                              sx={{
                                width: 36,
                                height: 36,
                                borderRadius: 2,
                                bgcolor: isDark ? alpha('#0d9488', 0.12) : alpha('#0d9488', 0.08),
                                color: '#0d9488',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                                border: `1px solid ${alpha('#0d9488', 0.2)}`
                              }}
                            >
                              <BookOpen size={16} />
                            </Box>
                            <Box sx={{ minWidth: 0 }}>
                              <Typography
                                variant="body2"
                                sx={{
                                  fontWeight: 600,
                                  fontSize: '0.86rem',
                                  color: 'text.primary',
                                  whiteSpace: 'nowrap',
                                  overflow: 'hidden',
                                  textOverflow: 'ellipsis'
                                }}
                              >
                                {stat.subjectName}
                              </Typography>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mt: 0.25 }}>
                                <Typography
                                  variant="caption"
                                  sx={{
                                    fontFamily: 'monospace',
                                    fontWeight: 600,
                                    fontSize: '0.7rem',
                                    color: 'text.secondary',
                                    bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9',
                                    px: 0.75,
                                    py: 0.2,
                                    borderRadius: 1,
                                    border: `1px solid ${border}`
                                  }}
                                >
                                  {stat.courseCode}
                                </Typography>
                              </Box>
                            </Box>
                          </Box>
                        </TableCell>

                        {/* Section */}
                        <TableCell sx={{ py: 1.75 }}>
                          <Chip
                            label={sectionLabel}
                            size="small"
                            sx={{
                              height: 24,
                              fontSize: '0.72rem',
                              fontWeight: 600,
                              borderRadius: 1.5,
                              bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9',
                              color: 'text.secondary',
                              border: `1px solid ${border}`
                            }}
                          />
                        </TableCell>

                        {/* Sessions Count */}
                        <TableCell sx={{ py: 1.75, textAlign: 'center' }}>
                          <Box sx={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center' }}>
                            <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.88rem', lineHeight: 1.1 }}>
                              {stat.completed}
                            </Typography>
                            <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: '0.68rem' }}>
                              conducted
                            </Typography>
                          </Box>
                        </TableCell>

                        {/* Average Compliance with Mini Progress */}
                        <TableCell sx={{ py: 1.75, textAlign: 'center' }}>
                          {courseAvg !== undefined ? (
                            <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.25 }}>
                              <CircleProgress
                                value={Math.round(courseAvg)}
                                maxValue={100}
                                size={28}
                                strokeWidth={3}
                                trackColor={isDark ? "rgba(255, 255, 255, 0.2)" : "#e2e8f0"}
                                useGradient={true}
                                gradientColors={
                                  courseAvg >= 75
                                    ? ['#10b981', '#059669']
                                    : courseAvg >= 60
                                    ? ['#f59e0b', '#d97706']
                                    : ['#ef4444', '#dc2626']
                                }
                              />
                              <Box sx={{ textAlign: 'left' }}>
                                <Typography
                                  variant="body2"
                                  sx={{
                                    fontWeight: 700,
                                    fontSize: '0.82rem',
                                    lineHeight: 1.1,
                                    color: courseAvg >= 75 ? '#10b981' : courseAvg >= 60 ? '#f59e0b' : '#ef4444'
                                  }}
                                >
                                  {courseAvg.toFixed(1)}%
                                </Typography>
                                <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: '0.65rem', display: 'block' }}>
                                  {courseAvg >= 75 ? 'Optimal' : 'Low Avg'}
                                </Typography>
                              </Box>
                            </Box>
                          ) : (
                            <Typography variant="caption" sx={{ color: 'text.disabled' }}>
                              No Records
                            </Typography>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Box>
    </Box>
  )
}

export default FacultyAttendance
