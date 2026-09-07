import { useState, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import {
  Box, Typography, Card, Chip, Grid, LinearProgress, Skeleton, CircularProgress,
  alpha, useTheme, IconButton,
  Dialog, DialogTitle, DialogContent, DialogActions, Button,
} from '@mui/material'
import { ArrowLeft, BarChart3, TrendingUp, ChevronLeft, ChevronRight, Clock, Users, Zap, X, AlertTriangle, Calendar } from 'lucide-react'
import { motion } from 'framer-motion'
import { useQueries } from '@tanstack/react-query'
import { useFacultyCourseReport, useFacultyTimetable, useFacultySessionHistory, useFacultyStudents, useFacultyCohorts } from '../hooks/useFaculty'
import apiClient from '@config/apiClient'

const brandTeal = '#0d9488'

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

const cleanRoll = (val?: string | null, fallbackId?: string): string => {
  const str = String(val || '').trim().toUpperCase()
  if (str && str !== 'UNKNOWN' && str !== '-' && str !== 'UNDEFINED' && str !== 'NULL') {
    return str
  }
  if (fallbackId) {
    const cleanFallback = fallbackId.includes('@') ? fallbackId.split('@')[0].toUpperCase() : fallbackId.toUpperCase()
    if (cleanFallback && cleanFallback !== 'UNKNOWN' && cleanFallback !== '-') {
      return cleanFallback
    }
  }
  return 'STUDENT'
}

const FacultyCourseReport = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const navigate = useNavigate()
  const { courseId, sectionId } = useParams<{ courseId: string; sectionId: string }>()

  const { data: reportData, isLoading: reportLoading } = useFacultyCourseReport(courseId || '', sectionId)
  const { data: timetable } = useFacultyTimetable()
  const { data: sessionHistory, isLoading: sessionsLoading } = useFacultySessionHistory(200, 0)
  const { data: rosterStudents } = useFacultyStudents()
  const { data: cohorts = [] } = useFacultyCohorts()
  const [selectedDate, setSelectedDate] = useState<string | null>(null)
  const [showAtRiskModal, setShowAtRiskModal] = useState(false)

  const rawSessions: any[] = (sessionHistory as any)?.sessions || []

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

  const subjectName = courseNameMap[courseId || ''] || courseId || 'Course'
  const sectionLabel = formatSectionLabel(sectionId)

  // Find cohort details if present
  const matchingCohort = useMemo(() => {
    if (!cohorts || !courseId) return null
    return (cohorts as any[]).find((c: any) => {
      const cCode = String(c.course_code || '').trim()
      const cSec = String(c.section_id || '').trim()
      if (cCode === courseId) {
        if (!sectionId) return true
        if (cSec === sectionId) return true
        if (formatSectionLabel(cSec) === formatSectionLabel(sectionId)) return true
        if (cSec.toLowerCase() === sectionId.toLowerCase()) return true
      }
      return false
    }) || null
  }, [cohorts, courseId, sectionId])

  const rosterRollMap = useMemo(() => {
    const map = new Map<string, string>()
    if (rosterStudents && courseId) {
      for (const s of rosterStudents) {
        const sid = String(s.student_id || '')
        const roll = String(s.roll_number || s.roll || '').toUpperCase()
        if (!sid || !roll || roll === 'UNKNOWN' || roll === '-') continue

        const sCourse = String(s.course_code || '').trim()
        const sSec = String(s.section_id || '').trim()
        const isMatch = (sCourse === courseId || !sCourse) &&
          (!sectionId || sSec === sectionId || formatSectionLabel(sSec) === formatSectionLabel(sectionId))

        if (isMatch) {
          map.set(sid, roll)
        }
      }
    }
    return map
  }, [rosterStudents, courseId, sectionId])

  const matchingSessions = useMemo(() => {
    if (!rawSessions.length || !courseId) return []
    return rawSessions.filter((s: any) => {
      const rawCourseCode = String(s.course_code || '').trim()
      const rawSectionId = String(s.section_id || '').trim()
      const targetCourse = courseId.trim()
      const targetSection = (sectionId || '').trim()

      // 1. Direct match
      if (rawCourseCode === targetCourse && (!targetSection || rawSectionId === targetSection)) {
        return true
      }
      // 2. Case insensitive match
      if (rawCourseCode.toLowerCase() === targetCourse.toLowerCase() &&
          (!targetSection || rawSectionId.toLowerCase() === targetSection.toLowerCase())) {
        return true
      }
      // 3. Formatted label match
      if (rawCourseCode.toLowerCase() === targetCourse.toLowerCase() && targetSection && rawSectionId) {
        if (formatSectionLabel(rawSectionId) === formatSectionLabel(targetSection)) {
          return true
        }
      }
      // 4. Combined course code (e.g. "R22A6606_AIML_2026")
      if (rawCourseCode.includes(targetCourse) && targetSection && rawCourseCode.includes(targetSection)) {
        return true
      }
      // 5. Fallback split on last underscore if section_id is empty on session
      if (!rawSectionId && rawCourseCode.includes('_')) {
        const lastUnderscore = rawCourseCode.lastIndexOf('_')
        const pCourse = rawCourseCode.slice(0, lastUnderscore)
        const pSec = rawCourseCode.slice(lastUnderscore + 1)
        if (pCourse === targetCourse && (!targetSection || pSec === targetSection)) {
          return true
        }
      }
      return false
    }).map((s: any) => {
      const rawCourseCode = String(s.course_code || '')
      const lastUnderscore = rawCourseCode.lastIndexOf('_')
      const parsedSectionId = s.section_id || (lastUnderscore > 0 ? rawCourseCode.slice(lastUnderscore + 1) : sectionId)
      return { ...s, subject_name: courseNameMap[courseId] || courseId, section_id: parsedSectionId }
    })
  }, [rawSessions, courseId, sectionId, courseNameMap])

  const matchingSessionIds = useMemo(() => matchingSessions.map((s: any) => s.id).filter(Boolean), [matchingSessions])

  const attendanceResults = useQueries({
    queries: matchingSessionIds.map((id: string) => ({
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
      const id = matchingSessionIds[i]
      if (!id || !r.data) return
      map.set(id, {
        present: r.data.present ?? 0,
        absent: r.data.absent ?? 0,
        total: r.data.total_students ?? 0,
        records: r.data.records || [],
      })
    })
    return map
  }, [attendanceResults, matchingSessionIds])

  const allAttendanceLoaded = attendanceResults.length === 0 || attendanceResults.every((r) => r.status === 'success' || r.status === 'error')

  const totalSessionsForSection = matchingSessions.length

  const STUDENTS = useMemo(() => {
    const studentMap = new Map<string, {
      id: string
      name: string
      roll: string
      classesAttended: number
      totalClasses: number
      attendancePct: number
    }>()

    // 1. Seed from reportData.students (if returned by backend course report)
    const apiStudents: any[] = (reportData as any)?.students || []
    for (const s of apiStudents) {
      const sid = String(s.student_id || s.id || '')
      if (!sid) continue
      const roll = cleanRoll(s.roll_number || s.roll || s.roll_no || rosterRollMap.get(sid), sid)
      const attended = Number(s.classes_attended ?? s.attended ?? 0)
      const total = Number(s.total_classes ?? s.total ?? totalSessionsForSection)
      const pct = typeof s.attendance_pct === 'number'
        ? s.attendance_pct
        : typeof s.percentage === 'number'
          ? s.percentage
          : typeof s.pct === 'number'
            ? s.pct
            : total > 0 ? (attended / total) * 100 : 0

      studentMap.set(sid, {
        id: sid,
        name: String(s.name || s.student_name || s.full_name || roll),
        roll,
        classesAttended: attended,
        totalClasses: total,
        attendancePct: pct,
      })
    }

    // 2. Seed / enrich from rosterStudents (from sync) matching course/section
    if (rosterStudents && courseId) {
      for (const s of rosterStudents) {
        const sid = String(s.student_id || '')
        if (!sid) continue
        const sCourse = String(s.course_code || '').trim()
        const sSec = String(s.section_id || '').trim()
        const isMatch = (sCourse === courseId || !sCourse) &&
          (!sectionId || sSec === sectionId || formatSectionLabel(sSec) === formatSectionLabel(sectionId))

        if (isMatch) {
          const roll = cleanRoll(s.roll_number || rosterRollMap.get(sid), sid)
          const pct = typeof s.attendance_pct === 'number' ? s.attendance_pct : undefined

          if (!studentMap.has(sid)) {
            studentMap.set(sid, {
              id: sid,
              name: String(s.name || roll),
              roll,
              classesAttended: 0,
              totalClasses: totalSessionsForSection,
              attendancePct: pct ?? 0,
            })
          } else {
            const existing = studentMap.get(sid)!
            if (pct !== undefined && existing.classesAttended === 0 && existing.totalClasses === 0) {
              existing.attendancePct = pct
            }
            if (existing.roll === 'STUDENT' && roll !== 'STUDENT') {
              existing.roll = roll
            }
          }
        }
      }
    }

    // 3. Integrate sessionAttendanceMap (real recorded session logs)
    if (sessionAttendanceMap.size > 0 && totalSessionsForSection > 0) {
      for (const att of sessionAttendanceMap.values()) {
        for (const rec of att.records || []) {
          const sid = String(rec.student_id || '')
          if (!sid) continue
          const roll = cleanRoll(rec.roll_number || rec.roll || rosterRollMap.get(sid), sid)

          if (!studentMap.has(sid)) {
            studentMap.set(sid, {
              id: sid,
              name: String(rec.student_name || rec.name || roll),
              roll,
              classesAttended: 0,
              totalClasses: totalSessionsForSection,
              attendancePct: 0,
            })
          }
          if (rec.status === 'present') {
            const s = studentMap.get(sid)!
            s.classesAttended++
          }
        }
      }

      // Recompute percentage based on actual attended sessions
      for (const s of studentMap.values()) {
        s.totalClasses = totalSessionsForSection
        s.attendancePct = (s.classesAttended / totalSessionsForSection) * 100
      }
    }

    const list = Array.from(studentMap.values())
    list.sort((a, b) => a.attendancePct - b.attendancePct)
    return list
  }, [reportData, rosterStudents, courseId, sectionId, rosterRollMap, sessionAttendanceMap, totalSessionsForSection])

  const enrolledCount = useMemo(() => {
    if (STUDENTS.length > 0) return STUDENTS.length
    const apiTotal = Number((reportData as any)?.total_students ?? (reportData as any)?.student_count)
    if (apiTotal > 0) return apiTotal
    const cohortTotal = Number(matchingCohort?.student_count)
    if (cohortTotal > 0) return cohortTotal
    return 0
  }, [STUDENTS.length, reportData, matchingCohort])

  const avgAttendance = useMemo(() => {
    if (STUDENTS.length > 0) {
      const sum = STUDENTS.reduce((acc, s) => acc + s.attendancePct, 0)
      return (sum / STUDENTS.length).toFixed(1)
    }
    const apiAvg = (reportData as any)?.avg_attendance_pct ?? (reportData as any)?.average_attendance ?? (reportData as any)?.class_average
    if (typeof apiAvg === 'number') {
      return apiAvg.toFixed(1)
    }
    return '0.0'
  }, [STUDENTS, reportData])

  const atRiskStudents = useMemo(() => {
    return STUDENTS.filter((s) => s.attendancePct < 75).sort((a, b) => a.attendancePct - b.attendancePct)
  }, [STUDENTS])

  const atRiskCount = atRiskStudents.length

  const details = useMemo(() => {
    return matchingSessions.map((s: any) => {
      const sid = s.id
      const att = sessionAttendanceMap.get(sid)
      const hasActualRecords = Boolean(att && att.records && att.records.length > 0)
      return {
        session_id: sid,
        hasAttended: hasActualRecords,
        started_at: s.started_at || s.created_at || null,
        ended_at: s.ended_at || null,
        subject_name: s.subject_name || subjectName,
        section_id: s.section_id || sectionId,
        present: att?.present ?? 0,
        absent: att?.absent ?? 0,
        total: att?.total ?? 0,
        records: att?.records || [],
      }
    })
  }, [matchingSessions, sessionAttendanceMap, subjectName, sectionId])

  const attendanceByDate = useMemo(() => {
    const map: Record<string, typeof details> = {}
    for (const d of details) {
      if (!d.started_at) continue
      const dt = new Date(d.started_at)
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
      if (!map[key]) map[key] = []
      map[key].push(d)
    }
    return map
  }, [details])

  const getCurrentMonth = () => {
    const now = new Date()
    return {
      year: now.getFullYear(),
      month: now.getMonth(),
    }
  }

  const [calendarMonth, setCalendarMonth] = useState(getCurrentMonth)

  const courseKey = `${courseId}-${sectionId}`
  const [prevCourseKey, setPrevCourseKey] = useState(courseKey)
  if (prevCourseKey !== courseKey) {
    setPrevCourseKey(courseKey)
    setCalendarMonth(getCurrentMonth())
  }

  const calendarGrid = useMemo(() => {
    const { year, month } = calendarMonth
    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)
    const daysInMonth = lastDay.getDate()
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

  const stats = useMemo(() => {
    if (details.length === 0) {
      const fallbackPct = Number(avgAttendance) || 0
      return { totalSessions: 0, attendedSessions: 0, overallPercentage: fallbackPct }
    }
    const totalSessions = details.length
    const attendedSessions = details.filter((d) => d.hasAttended).length
    const overallPercentage = totalSessions > 0 ? (attendedSessions / totalSessions) * 100 : 0
    return { totalSessions, attendedSessions, overallPercentage }
  }, [details, avgAttendance])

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

  const selectedDateSessions = useMemo(() => {
    if (!selectedDate) return []
    return attendanceByDate[selectedDate] || []
  }, [selectedDate, attendanceByDate])

  const selectedDateTotalPresent = useMemo(() => selectedDateSessions.reduce((a, s) => a + s.present, 0), [selectedDateSessions])
  const selectedDateTotalAbsent = useMemo(() => selectedDateSessions.reduce((a, s) => a + s.absent, 0), [selectedDateSessions])
  const selectedDateTotalStudents = useMemo(() => selectedDateSessions.reduce((a, s) => a + s.total, 0), [selectedDateSessions])
  const selectedDatePct = selectedDateTotalStudents > 0 ? (selectedDateTotalPresent / selectedDateTotalStudents) * 100 : 0

  const today = useMemo(() => new Date(), [])
  const todayKey = useMemo(() => `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`, [today])
  const isCurrentMonthView = calendarMonth.year === today.getFullYear() && calendarMonth.month === today.getMonth()

  const monthSessionCount = useMemo(() => {
    const { year, month } = calendarMonth
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}`
    return Object.keys(attendanceByDate).filter((k) => k.startsWith(prefix) && (attendanceByDate[k]?.length || 0) > 0).length
  }, [calendarMonth, attendanceByDate])

  if (reportLoading || sessionsLoading || (matchingSessionIds.length > 0 && !allAttendanceLoaded)) {
    return (
      <Box sx={{ py: 6, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress size={28} />
      </Box>
    )
  }

  return (
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      {/* Back button and Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
        <IconButton
          onClick={() => navigate('/dashboard/faculty/attendance')}
          sx={{ color: 'text.secondary', '&:hover': { bgcolor: alpha(brandTeal, 0.1), color: brandTeal } }}
        >
          <ArrowLeft size={20} />
        </IconButton>
        <Box sx={{ p: 0.85, borderRadius: 1.5, bgcolor: alpha(brandTeal, 0.1), color: brandTeal, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <BarChart3 size={22} />
        </Box>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, fontSize: { xs: '1.25rem', sm: '1.45rem' }, letterSpacing: '-0.02em' }}>
            {subjectName}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.84rem' }}>
            Attendance for Section {sectionLabel} &middot; {courseId}
          </Typography>
        </Box>
      </Box>

      {reportLoading ? (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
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
          <Grid container spacing={2}>
            {[1, 2, 3].map((i) => (
              <Grid key={i} size={{ xs: 12, sm: 4 }}>
                <Card sx={{ p: 2.2, borderRadius: 2.5, border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', boxShadow: 'none' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
                    <Skeleton variant="text" width="60%" height={20} />
                    <Skeleton variant="text" width={48} height={20} />
                  </Box>
                  <Skeleton variant="rectangular" height={6} sx={{ borderRadius: 3 }} />
                </Card>
              </Grid>
            ))}
          </Grid>
        </Box>
      ) : (
        <Box
          component={motion.div}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          sx={{ display: 'flex', flexDirection: 'column', gap: 3 }}
        >
          {/* Overall Attendance Card */}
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

          {/* KPI Cards */}
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Card sx={{ p: 2.2, borderRadius: 2.5, border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', boxShadow: 'none' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.88rem' }}>Students</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.88rem', color: '#6366f1' }}>{enrolledCount}</Typography>
                </Box>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', display: 'block', mb: 1.25 }}>
                  Enrolled in this section
                </Typography>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Card sx={{ p: 2.2, borderRadius: 2.5, border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', boxShadow: 'none' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.88rem' }}>Class Average</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.88rem', color: '#F59E0B' }}>{avgAttendance}%</Typography>
                </Box>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', display: 'block', mb: 1.25 }}>
                  Average across all students
                </Typography>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, sm: 4 }}>
              <Card
                onClick={() => atRiskCount > 0 && setShowAtRiskModal(true)}
                sx={{
                  p: 2.2, borderRadius: 2.5, border: '1px solid', borderColor: atRiskCount > 0 ? alpha('#EF4444', 0.3) : border,
                  bgcolor: isDark ? '#121212' : '#ffffff', boxShadow: 'none',
                  cursor: atRiskCount > 0 ? 'pointer' : 'default',
                  transition: 'all 0.15s ease',
                  '&:hover': atRiskCount > 0 ? { borderColor: '#EF4444', bgcolor: isDark ? 'rgba(239,68,68,0.06)' : 'rgba(239,68,68,0.04)' } : {},
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.88rem' }}>At Risk</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.88rem', color: atRiskCount > 0 ? '#EF4444' : 'text.secondary' }}>{atRiskCount}</Typography>
                </Box>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', display: 'block', mb: 1.25 }}>
                  Below 75% attendance
                </Typography>
              </Card>
            </Grid>
          </Grid>

          {/* Attendance Calendar Card */}
          <Card
            sx={{
              p: { xs: 2, sm: 2.75 },
              borderRadius: 3,
              border: '1px solid',
              borderColor: border,
              bgcolor: isDark ? '#121212' : '#ffffff',
              boxShadow: 'none',
            }}
          >
            {/* Header: Title + Navigation */}
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                <Box sx={{ p: 0.75, borderRadius: 2, bgcolor: alpha('#10b981', 0.1), color: '#10b981', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Calendar size={18} />
                </Box>
                <Box>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700, fontSize: '0.95rem', lineHeight: 1.2 }}>
                    Attendance Calendar
                  </Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                    Click on conducted session dates to view class details
                  </Typography>
                </Box>
                {monthSessionCount > 0 && (
                  <Chip
                    label={`${monthSessionCount} conducted`}
                    size="small"
                    sx={{
                      height: 20,
                      fontSize: '0.66rem',
                      fontWeight: 700,
                      bgcolor: alpha('#10b981', 0.1),
                      color: '#10b981',
                      border: 'none',
                      ml: 0.5,
                    }}
                  />
                )}
              </Box>

              {/* Controls: Prev / Today / Next */}
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, bgcolor: isDark ? alpha('#fff', 0.04) : '#f8fafc', p: 0.5, borderRadius: 2, border: '1px solid', borderColor: border }}>
                <IconButton
                  size="small"
                  onClick={() => setCalendarMonth((prev) => {
                    const m = prev.month - 1
                    return m < 0 ? { year: prev.year - 1, month: 11 } : { year: prev.year, month: m }
                  })}
                  sx={{ color: 'text.secondary', p: 0.6, '&:hover': { bgcolor: alpha(brandTeal, 0.1), color: brandTeal } }}
                >
                  <ChevronLeft size={16} />
                </IconButton>

                <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.84rem', minWidth: 120, textAlign: 'center', px: 0.5 }}>
                  {new Date(calendarMonth.year, calendarMonth.month).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                </Typography>

                <IconButton
                  size="small"
                  onClick={() => setCalendarMonth((prev) => {
                    const m = prev.month + 1
                    return m > 11 ? { year: prev.year + 1, month: 0 } : { year: prev.year, month: m }
                  })}
                  sx={{ color: 'text.secondary', p: 0.6, '&:hover': { bgcolor: alpha(brandTeal, 0.1), color: brandTeal } }}
                >
                  <ChevronRight size={16} />
                </IconButton>

                {!isCurrentMonthView && (
                  <Button
                    size="small"
                    onClick={() => setCalendarMonth({ year: today.getFullYear(), month: today.getMonth() })}
                    sx={{
                      ml: 0.5,
                      px: 1.25,
                      py: 0.2,
                      minWidth: 'auto',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      borderRadius: 1.5,
                      textTransform: 'none',
                      bgcolor: alpha(brandTeal, 0.1),
                      color: brandTeal,
                      '&:hover': { bgcolor: alpha(brandTeal, 0.2) },
                    }}
                  >
                    Today
                  </Button>
                )}
              </Box>
            </Box>

            {/* Weekday Headers */}
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: { xs: 0.5, sm: 1 }, mb: 1 }}>
              {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
                <Box
                  key={d}
                  sx={{
                    textAlign: 'center',
                    py: 0.85,
                    borderRadius: 1.5,
                    bgcolor: isDark ? alpha('#fff', 0.02) : '#f8fafc',
                  }}
                >
                  <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.7rem', color: 'text.secondary', letterSpacing: '0.04em' }}>
                    {d}
                  </Typography>
                </Box>
              ))}
            </Box>

            {/* Calendar Grid */}
            <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: { xs: 0.5, sm: 1 } }}>
              {calendarGrid.map((cell) => {
                if (cell.day === null) {
                  return (
                    <Box
                      key={cell.key}
                      sx={{
                        minHeight: { xs: 44, sm: 54 },
                        borderRadius: 2,
                        bgcolor: 'transparent',
                      }}
                    />
                  )
                }

                const daySessions = attendanceByDate[cell.key]
                const hasSessions = Boolean(daySessions && daySessions.length > 0)
                const hasAttendedSessions = hasSessions && daySessions!.some((s) => s.hasAttended)
                const isToday = cell.key === todayKey

                const dayPresent = daySessions?.reduce((acc, s) => acc + s.present, 0) ?? 0
                const dayTotal = daySessions?.reduce((acc, s) => acc + s.total, 0) ?? 0

                return (
                  <Box
                    key={cell.key}
                    onClick={() => { if (hasSessions) setSelectedDate(cell.key) }}
                    sx={{
                      minHeight: { xs: 44, sm: 54 },
                      p: { xs: 0.5, sm: 0.75 },
                      borderRadius: 2,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      position: 'relative',
                      border: '1.5px solid',
                      borderColor: hasAttendedSessions
                        ? '#10b981'
                        : isToday
                          ? alpha(brandTeal, 0.5)
                          : isDark ? alpha('#fff', 0.05) : '#f1f5f9',
                      bgcolor: hasAttendedSessions
                        ? isDark ? alpha('#10b981', 0.14) : alpha('#10b981', 0.08)
                        : isToday
                          ? isDark ? alpha(brandTeal, 0.08) : alpha(brandTeal, 0.04)
                          : isDark ? alpha('#fff', 0.015) : '#ffffff',
                      color: hasAttendedSessions ? (isDark ? '#34d399' : '#059669') : 'text.primary',
                      cursor: hasSessions ? 'pointer' : 'default',
                      transition: 'all 0.18s cubic-bezier(0.4, 0, 0.2, 1)',
                      '&:hover': hasSessions ? {
                        borderColor: '#10b981',
                        bgcolor: isDark ? alpha('#10b981', 0.22) : alpha('#10b981', 0.14),
                        transform: 'translateY(-2px)',
                        boxShadow: `0 6px 16px ${alpha('#10b981', 0.25)}`,
                      } : {
                        borderColor: isDark ? alpha('#fff', 0.12) : '#cbd5e1',
                        bgcolor: isDark ? alpha('#fff', 0.035) : '#f8fafc',
                      },
                    }}
                  >
                    {/* Top Row: Day number & Today dot */}
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', position: 'relative' }}>
                      <Typography
                        variant="caption"
                        sx={{
                          fontWeight: hasAttendedSessions ? 800 : isToday ? 700 : 500,
                          fontSize: { xs: '0.72rem', sm: '0.8rem' },
                          color: hasAttendedSessions
                            ? (isDark ? '#34d399' : '#059669')
                            : isToday
                              ? brandTeal
                              : 'text.primary',
                        }}
                      >
                        {cell.day}
                      </Typography>
                      {isToday && (
                        <Box
                          sx={{
                            width: 4,
                            height: 4,
                            borderRadius: '50%',
                            bgcolor: brandTeal,
                            position: 'absolute',
                            right: 2,
                            top: 3,
                          }}
                        />
                      )}
                    </Box>

                    {/* Bottom Indicator for Conducted Dates */}
                    {hasAttendedSessions ? (
                      <Box
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '100%',
                        }}
                      >
                        <Chip
                          label={`${dayPresent} / ${dayTotal}`}
                          size="small"
                          sx={{
                            height: { xs: 16, sm: 18 },
                            fontSize: { xs: '0.55rem', sm: '0.62rem' },
                            fontWeight: 700,
                            px: 0.25,
                            borderRadius: 1,
                            bgcolor: alpha('#10b981', 0.18),
                            color: isDark ? '#34d399' : '#047857',
                            border: 'none',
                            '& .MuiChip-label': { px: { xs: 0.25, sm: 0.5 } },
                          }}
                        />
                      </Box>
                    ) : (
                      <Box sx={{ height: 16 }} />
                    )}
                  </Box>
                )
              })}
            </Box>

            {/* Legend & Stats Footer */}
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 2,
                mt: 2.5,
                pt: 2,
                borderTop: '1px solid',
                borderColor: border,
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                  <Box sx={{ width: 10, height: 10, borderRadius: 0.75, bgcolor: alpha('#10b981', 0.2), border: '1.5px solid #10b981' }} />
                  <Typography variant="caption" sx={{ fontSize: '0.7rem', fontWeight: 600, color: 'text.secondary' }}>
                    Session Conducted
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                  <Box sx={{ width: 10, height: 10, borderRadius: 0.75, bgcolor: isDark ? alpha('#fff', 0.02) : '#ffffff', border: '1.5px solid', borderColor: isDark ? alpha('#fff', 0.08) : '#e2e8f0' }} />
                  <Typography variant="caption" sx={{ fontSize: '0.7rem', fontWeight: 500, color: 'text.secondary' }}>
                    No Session
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                  <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: brandTeal }} />
                  <Typography variant="caption" sx={{ fontSize: '0.7rem', fontWeight: 500, color: 'text.secondary' }}>
                    Today
                  </Typography>
                </Box>
              </Box>

              {details.length === 0 && (
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem' }}>
                  No session attendance records found for this section.
                </Typography>
              )}
            </Box>
          </Card>

          {/* Session Details Modal — click a green date */}
          <Dialog
            open={Boolean(selectedDate)}
            onClose={() => setSelectedDate(null)}
            maxWidth="sm"
            fullWidth
            PaperProps={{ sx: { borderRadius: 4 } }}
          >
            {selectedDate && (
              <>
                <DialogTitle sx={{ pb: 1, display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Box
                    sx={{
                      p: 1,
                      borderRadius: 2.5,
                      bgcolor: alpha('#10b981', 0.1),
                      color: '#10b981',
                      display: 'flex',
                    }}
                  >
                    <BarChart3 size={20} />
                  </Box>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="h6" sx={{ fontWeight: 800 }}>
                      Session Details
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                      {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-US', {
                        weekday: 'long',
                        month: 'long',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </Typography>
                  </Box>
                  <IconButton onClick={() => setSelectedDate(null)} size="small" sx={{ color: 'text.secondary' }}>
                    <X size={18} />
                  </IconButton>
                </DialogTitle>

                <DialogContent sx={{ pt: '8px !important' }}>
                  {/* Summary Row */}
                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1, mb: 2 }}>
                    {[
                      { label: 'Sessions', value: selectedDateSessions.length, icon: <Clock size={15} />, color: '#6366f1' },
                      { label: 'Present', value: selectedDateTotalPresent, icon: <Users size={15} />, color: '#10b981' },
                      { label: 'Absent', value: selectedDateTotalAbsent, icon: <Users size={15} />, color: '#ef4444' },
                      { label: 'Rate', value: `${selectedDatePct.toFixed(1)}%`, icon: <Zap size={15} />, color: selectedDatePct >= 75 ? '#10b981' : selectedDatePct >= 50 ? '#f59e0b' : '#ef4444' },
                    ].map((kpi) => (
                      <Card key={kpi.label} sx={{ p: 1.5, borderRadius: 2, border: '1px solid', borderColor: border, bgcolor: isDark ? '#1a1a1a' : '#ffffff', boxShadow: 'none', textAlign: 'center' }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 0.5, mb: 0.5, color: kpi.color }}>
                          {kpi.icon}
                          <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.68rem', color: 'text.secondary' }}>{kpi.label}</Typography>
                        </Box>
                        <Typography variant="body2" sx={{ fontWeight: 800, fontSize: '1.1rem', color: kpi.color }}>
                          {kpi.value}
                        </Typography>
                      </Card>
                    ))}
                  </Box>

                  {/* Session List */}
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.8rem', mb: 1 }}>
                    Sessions on this date
                  </Typography>
                  <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                    {selectedDateSessions.map((s: any) => {
                      const rate = s.total > 0 ? ((s.present / s.total) * 100).toFixed(1) : '0.0'
                      const started = s.started_at ? new Date(s.started_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false }) : '--:--'
                      const ended = s.ended_at ? new Date(s.ended_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false }) : '--:--'
                      return (
                        <Card
                          key={s.session_id}
                          sx={{
                            p: 1.5, borderRadius: 2, border: '1px solid', borderColor: border,
                            bgcolor: isDark ? '#1a1a1a' : '#ffffff', boxShadow: 'none',
                          }}
                        >
                          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Box sx={{ flex: 1 }}>
                              <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.82rem' }}>
                                {subjectName}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                                {formatSectionLabel(s.section_id)} &middot; {started} &ndash; {ended}
                              </Typography>
                            </Box>
                            <Chip
                              size="small"
                              label={`${rate}%`}
                              sx={{
                                height: 22, fontWeight: 700, fontSize: '0.7rem',
                                bgcolor: alpha(Number(rate) >= 75 ? '#10b981' : Number(rate) >= 50 ? '#f59e0b' : '#ef4444', 0.1),
                                color: Number(rate) >= 75 ? '#10b981' : Number(rate) >= 50 ? '#f59e0b' : '#ef4444',
                                border: 'none',
                              }}
                            />
                          </Box>
                        </Card>
                      )
                    })}
                  </Box>
                </DialogContent>

                <DialogActions sx={{ p: 2, pt: 0 }}>
                  <Button onClick={() => setSelectedDate(null)} variant="outlined" sx={{ borderRadius: 2.5, px: 3 }}>
                    Close
                  </Button>
                </DialogActions>
              </>
            )}
          </Dialog>

          {/* At Risk Students Modal */}
          <Dialog
            open={showAtRiskModal}
            onClose={() => setShowAtRiskModal(false)}
            maxWidth="sm"
            fullWidth
            PaperProps={{ sx: { borderRadius: 3.5 } }}
          >
            <DialogTitle sx={{ pb: 1, display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Box sx={{ p: 1, borderRadius: 2.5, bgcolor: alpha('#EF4444', 0.1), color: '#EF4444', display: 'flex' }}>
                <AlertTriangle size={20} />
              </Box>
              <Box sx={{ flex: 1 }}>
                <Typography variant="h6" sx={{ fontWeight: 800, letterSpacing: '-0.01em' }}>At Risk Students</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                  Below 75% attendance &middot; {subjectName} &middot; Section {sectionLabel}
                </Typography>
              </Box>
              <IconButton onClick={() => setShowAtRiskModal(false)} size="small" sx={{ color: 'text.secondary' }}>
                <X size={18} />
              </IconButton>
            </DialogTitle>
            <DialogContent sx={{ pt: '8px !important' }}>
              {atRiskStudents.length === 0 ? (
                <Box sx={{ textAlign: 'center', py: 4 }}>
                  <Typography variant="body2" color="text.secondary">No students at risk in this section.</Typography>
                </Box>
              ) : (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                  {atRiskStudents.map((s: any) => (
                    <Card
                      key={s.id}
                      sx={{
                        p: 1.5, borderRadius: 2, border: '1px solid', borderColor: border,
                        bgcolor: isDark ? '#1a1a1a' : '#ffffff', boxShadow: 'none',
                        transition: 'all 0.15s ease',
                        '&:hover': {
                          borderColor: alpha('#EF4444', 0.3),
                          bgcolor: isDark ? 'rgba(239,68,68,0.04)' : 'rgba(239,68,68,0.02)',
                        },
                      }}
                    >
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.85rem', color: 'text.primary', fontFamily: 'monospace' }}>
                          {s.roll}
                        </Typography>
                        <Chip
                          size="small"
                          label={`${s.attendancePct.toFixed(1)}%`}
                          sx={{
                            height: 22, fontWeight: 700, fontSize: '0.7rem', minWidth: 52,
                            bgcolor: alpha(s.attendancePct >= 75 ? '#10b981' : s.attendancePct >= 50 ? '#f59e0b' : '#ef4444', 0.1),
                            color: s.attendancePct >= 75 ? '#10b981' : s.attendancePct >= 50 ? '#f59e0b' : '#ef4444',
                            border: 'none',
                          }}
                        />
                      </Box>
                    </Card>
                  ))}
                </Box>
              )}
            </DialogContent>
            <DialogActions sx={{ p: 2.5, pt: 0.5 }}>
              <Button
                onClick={() => setShowAtRiskModal(false)}
                sx={{
                  borderRadius: 2.5,
                  px: 3.5,
                  py: 0.85,
                  fontWeight: 700,
                  fontSize: '0.82rem',
                  textTransform: 'none',
                  background: 'linear-gradient(135deg, #ef4444 0%, #dc2626 100%)',
                  color: '#ffffff',
                  border: 'none',
                  boxShadow: '0 2px 8px rgba(239, 68, 68, 0.25)',
                  transition: 'all 0.2s ease',
                  '&:hover': {
                    background: 'linear-gradient(135deg, #dc2626 0%, #b91c1c 100%)',
                    boxShadow: '0 4px 14px rgba(239, 68, 68, 0.35)',
                    transform: 'translateY(-1px)',
                  },
                }}
              >
                Close
              </Button>
            </DialogActions>
          </Dialog>
        </Box>
      )}
    </Box>
  )
}

export default FacultyCourseReport
