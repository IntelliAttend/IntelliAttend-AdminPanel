import { useMemo } from 'react'
import {
  Box, Typography, Card, Grid, CircularProgress, Chip,
  alpha, useTheme, Table, TableHead, TableBody, TableRow, TableCell, TableContainer,
} from '@mui/material'
import { CheckCircle2, Users, BarChart3, BookOpen } from 'lucide-react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useQueries } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import {
  useFacultySessionHistory, useFacultyCohorts, useFacultyTimetable,
  useFacultyStudents,
} from '../hooks/useFaculty'

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.07 } },
}
const item = { hidden: { opacity: 0, y: 14 }, visible: { opacity: 1, y: 0, transition: { duration: 0.3 } } }

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V']
const CURRENT_YEAR = new Date().getFullYear()

const formatSectionLabel = (sectionId: string | null | undefined): string => {
  if (!sectionId) return '—'
  const m = String(sectionId).match(/^(.+?)_(\d{4})$/)
  if (!m) return sectionId
  const [, name, yearStr] = m
  const gradYear = Number(yearStr)
  const studyYear = CURRENT_YEAR - gradYear + 4
  if (studyYear >= 1 && studyYear <= 4) return `${ROMAN[studyYear]} ${name}`
  return sectionId
}

const FacultyAttendance = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const brandTeal = '#0d9488'
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const navigate = useNavigate()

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
      queryKey: ['faculty-attendance-summary', id],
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

  const allAttendanceLoaded = attendanceResults.length === 0 || attendanceResults.every((r) => r.status === 'success' || r.status === 'error')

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

  if (sessionsLoading || !allAttendanceLoaded) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '40vh' }}>
        <CircularProgress size={32} thickness={2} />
      </Box>
    )
  }

  const kpis = [
    { label: 'Sessions Completed', value: totalCompleted, icon: CheckCircle2, accent: brandTeal },
    { label: 'Avg Attendance',     value: `${overallAvg.toFixed(1)}%`, icon: BarChart3, accent: '#F59E0B' },
    { label: 'Students Managed',   value: uniqueStudents, icon: Users, accent: '#6366f1' },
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

      {/* KPI cards */}
      <Grid container spacing={2} component={motion.div} variants={item}>
        {kpis.map(({ label, value, icon: Icon, accent }) => (
          <Grid key={label} size={{ xs: 12, sm: 4 }}>
            <Card sx={{
              p: 2.5, borderRadius: 3, boxShadow: 'none', border: '1px solid', borderColor: border,
              display: 'flex', alignItems: 'center', gap: 2,
              bgcolor: isDark ? alpha('#fff', 0.02) : '#fff',
              transition: 'all 0.2s ease',
              '&:hover': {
                borderColor: alpha(accent, 0.35),
                boxShadow: `0 4px 20px ${alpha(accent, 0.08)}`,
                transform: 'translateY(-1px)',
              },
            }}>
              <Box sx={{ width: 44, height: 44, borderRadius: 2, bgcolor: alpha(accent, isDark ? 0.12 : 0.08), display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Icon size={20} color={accent} strokeWidth={1.8} />
              </Box>
              <Box>
                <Typography variant="h4" sx={{ fontWeight: 800, lineHeight: 1, letterSpacing: '-0.02em' }}>{value}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500, mt: 0.25, display: 'block', fontSize: '0.7rem' }}>{label}</Typography>
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Course Breakdown */}
      <Box component={motion.div} variants={item}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.8, fontSize: '0.7rem' }}>
          Course Breakdown
        </Typography>
        <TableContainer component={Card} sx={{ borderRadius: 3, boxShadow: 'none', border: '1px solid', borderColor: border }}>
          <Table sx={{ tableLayout: 'fixed' }}>
            <TableHead>
              <TableRow sx={{ bgcolor: isDark ? alpha('#fff', 0.03) : '#f8fafc' }}>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem', width: '30%' }}>Subject</TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem', width: '18%' }}>Section</TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem', width: '17%', textAlign: 'center' }}>Total</TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem', width: '17%', textAlign: 'center' }}>Completed</TableCell>
                <TableCell sx={{ fontWeight: 600, fontSize: '0.75rem', width: '18%', textAlign: 'center' }}>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {courseStats.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} sx={{ textAlign: 'center', py: 6, borderBottom: 'none' }}>
                    <BookOpen size={30} color={isDark ? alpha('#fff', 0.12) : '#cbd5e1'} strokeWidth={1.4} />
                    <Typography variant="body2" color="text.secondary" sx={{ mt: 1.5, fontWeight: 500 }}>No courses assigned</Typography>
                  </TableCell>
                </TableRow>
              ) : (
                courseStats.map((stat) => {
                  const sectionLabel = formatSectionLabel(stat.sectionId)
                  return (
                    <TableRow
                      key={`${stat.courseCode}_${stat.sectionId}`}
                      hover
                      onClick={() => navigate(`/dashboard/faculty/attendance/${stat.courseCode}/${stat.sectionId}`)}
                      sx={{ cursor: 'pointer', transition: 'background 0.15s', '&:hover': { bgcolor: isDark ? alpha('#fff', 0.03) : '#f8fafc' }, '&:last-child td': { borderBottom: 'none' } }}
                    >
                      <TableCell sx={{ py: 2 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem' }}>{stat.subjectName}</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>{stat.courseCode}</Typography>
                      </TableCell>
                      <TableCell sx={{ py: 2 }}>
                        <Typography variant="body2" sx={{ fontSize: '0.82rem' }}>{sectionLabel}</Typography>
                      </TableCell>
                      <TableCell sx={{ py: 2, textAlign: 'center' }}>
                        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem' }}>{stat.total}</Typography>
                      </TableCell>
                      <TableCell sx={{ py: 2, textAlign: 'center' }}>
                        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem' }}>{stat.completed}</Typography>
                      </TableCell>
                      <TableCell sx={{ py: 2, textAlign: 'center' }}>
                        <Chip
                          label={stat.completed === stat.total && stat.total > 0 ? 'Complete' : stat.total === 0 ? 'No Sessions' : 'In Progress'}
                          size="small"
                          sx={{
                            height: 22, fontSize: '0.68rem', fontWeight: 700,
                            color: stat.completed === stat.total && stat.total > 0 ? '#10B981' : stat.total === 0 ? 'text.disabled' : '#F59E0B',
                            bgcolor: stat.completed === stat.total && stat.total > 0 ? 'rgba(16,185,129,0.1)' : stat.total === 0 ? 'transparent' : 'rgba(245,158,11,0.1)',
                            border: '1px solid', borderColor: stat.completed === stat.total && stat.total > 0 ? 'rgba(16,185,129,0.2)' : stat.total === 0 ? 'divider' : 'rgba(245,158,11,0.2)',
                          }}
                        />
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>

    </Box>
  )
}

export default FacultyAttendance
