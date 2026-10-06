import { useState, useMemo } from 'react'
import {
  Box, Typography, Card,
  IconButton, Tooltip, CircularProgress, alpha, useTheme,
} from '@mui/material'
import { BarChart3, ChevronLeft, ChevronRight } from 'lucide-react'
import { useQueries } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { useFacultyAllSessionHistory, useFacultyStudents, useFacultyTimetable } from '../hooks/useFaculty'
import type { AttendanceRecord } from '../types'
import { getSessionId } from '@features/sessions/lib/sessionIdentity'
import { sessionISTDate, formatTimeUS } from '@shared/utils/date'

const brandTeal = '#0d9488'

interface StudentAttendanceCalendarProps {
  studentId: string
  studentName?: string
}

// Per-student attendance calendar for the Faculty Student Detail page.
//
// Data flow: faculty session history (useFacultyAllSessionHistory) supplies every
// conducted session; per-session attendance summaries reuse the SAME endpoint and
// query key as the Faculty Attendance page (/api/v1/faculty/attendance-summary/:id,
// key ['faculty-attendance-summary', id]) so React Query's cache is shared between
// pages — nothing here fetches data for any student other than the one viewed.
const StudentAttendanceCalendar = ({ studentId, studentName }: StudentAttendanceCalendarProps) => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'

  const { data: allStudents = [], isLoading: rosterLoading } = useFacultyStudents()
  const { data: history, isLoading: historyLoading } = useFacultyAllSessionHistory()

  // Canonical student lookups — the SAME mapping the Faculty Attendance page uses
  // to turn raw attendance records into real identifiers for the viewed student.
  const { studentRoll, rosterSection, idToRoll, rosterSections } = useMemo(() => {
    const idToR = new Map<string, string>()
    let roll = ''
    let sectionId = ''
    const sections = new Set<string>()
    for (const st of allStudents as any[]) {
      const id = String(st.student_id || st.id || '').trim()
      const r = String(st.roll_number || st.roll || st.roll_no || '').trim().toUpperCase()
      if (id && r && !idToR.has(id)) idToR.set(id, r)
      if (id === studentId) {
        if (r) roll = r
        if (st.section_id) {
          const s = String(st.section_id).trim()
          if (s) sections.add(s)
        }
        if (st.section_id) sectionId = String(st.section_id).trim()
      }
    }
    return { studentRoll: roll, rosterSection: sectionId, idToRoll: idToR, rosterSections: [...sections] }
  }, [allStudents, studentId])

  // The student's actual class schedule (faculty timetable) provides the weekdays
  // their own section(s) hold classes. This is what decides "No Session" — a date
  // is only marked yellow when the student's own section is scheduled that weekday
  // but no conducted session exists for the student on that date. Weekends and
  // non-class days are never inferred as "No Session" from the weekday alone.
  const { data: timetable = [] } = useFacultyTimetable()
  const classWeekdays = useMemo(() => {
    const set = new Set<string>()
    for (const slot of timetable as any[]) {
      const sid = String(slot?.section_id ?? '').trim()
      const day = String(slot?.day_of_week ?? '').trim().toLowerCase()
      if (sid && day && rosterSections.includes(sid)) set.add(day)
    }
    return set
  }, [timetable, rosterSections])

  const rawSessions: any[] = useMemo(() => history?.sessions || [], [history])

  const sessionIds = useMemo(() => rawSessions.map((s) => getSessionId(s)).filter(Boolean), [rawSessions])

  // Batch-fetch attendance summaries (same pattern as the Faculty Attendance page)
  // keyed identically so the query cache is reused across pages.
  const attendanceResults = useQueries({
    queries: sessionIds.map((id: string) => ({
      queryKey: ['faculty-attendance-summary', id],
      queryFn: async () => {
        const { data } = await apiClient.get(`/api/v1/faculty/attendance-summary/${id}`)
        return data as { present?: number; absent?: number; total_students?: number; records?: AttendanceRecord[] } | null
      },
      enabled: !!id,
      staleTime: 60_000,
    })),
  })

  const summaryBySession = useMemo(() => {
    const map = new Map<string, { records: AttendanceRecord[]; present: number; absent: number }>()
    attendanceResults.forEach((r, i) => {
      const id = sessionIds[i]
      if (!id || !r.data) return
      map.set(id, { records: r.data.records || [], present: r.data.present ?? 0, absent: r.data.absent ?? 0 })
    })
    return map
  }, [attendanceResults, sessionIds])

  const summariesPending = attendanceResults.some((r) => r.isLoading)

  // Resolve the VIEWED student's attendance for every conducted session. A session
  // counts only when the student is matched inside its records (by student_id,
  // then roll_number — the existing matching logic), or — when no record exists —
  // the session was conducted in a section the student belongs to (roster-derived,
  // "absent" roster-remainder semantics, exactly like Faculty Attendance). Any
  // session that isn't this student's is never surfaced, so other students'
  // attendance can never be shown.
  const studentSessions = useMemo(() => {
    const ownedSections = new Set<string>()
    if (rosterSection) ownedSections.add(rosterSection)

    const list: { session: any; date: string; status: string; scanned_at: string | null }[] = []
    const resolveDate = (raw: any) =>
      sessionISTDate(raw?.started_at) ||
      sessionISTDate(raw?.ended_at) ||
      sessionISTDate(raw?.slot_start_time) ||
      sessionISTDate(raw?.created_at)

    for (const raw of rawSessions) {
      const id = getSessionId(raw)
      const summary = summaryBySession.get(id)
      const sectionId = String(raw?.section_id ?? '').trim()
      const date = resolveDate(raw)
      if (!id || !summary || !date) continue
      const hasAttendance = summary.records.length > 0 || summary.present + summary.absent > 0

      const matched = summary.records.find((rec: AttendanceRecord) => {
        if (String(rec.student_id ?? '').trim() === studentId) return true
        if (studentRoll) {
          const recRoll = String(rec.roll_number || rec.roll || idToRoll.get(rec.student_id || '') || '').trim().toUpperCase()
          if (recRoll && recRoll === studentRoll) return true
        }
        return false
      })

      if (matched) {
        if (sectionId) ownedSections.add(sectionId)
        list.push({ session: raw, date, status: matched.status || 'present', scanned_at: matched.scanned_at })
      } else if (hasAttendance && sectionId && ownedSections.has(sectionId)) {
        // No record for the student in a conducted session of their own section →
        // absent roster-remainder (the existing Faculty Attendance semantics).
        list.push({ session: raw, date, status: 'absent', scanned_at: null })
      }
    }
    return list
  }, [rawSessions, summaryBySession, studentId, studentRoll, idToRoll, rosterSection])

  const byDate = useMemo(() => {
    const map: Record<string, typeof studentSessions> = {}
    for (const es of studentSessions) {
      if (!map[es.date]) map[es.date] = []
      map[es.date].push(es)
    }
    return map
  }, [studentSessions])

  // Default the calendar to the current month/year (same as Student Attendance)
  const [calendarMonth, setCalendarMonth] = useState(() => {
    const d = new Date()
    return { year: d.getFullYear(), month: d.getMonth() }
  })

  // Build calendar grid for the current month (same weekday layout as Student Attendance)
  const calendarGrid = useMemo(() => {
    const { year, month } = calendarMonth
    const firstDay = new Date(year, month, 1)
    const lastDay = new Date(year, month + 1, 0)
    const daysInMonth = lastDay.getDate()
    const startOffset = (firstDay.getDay() + 6) % 7

    const cells: { day: number | null; key: string }[] = []
    for (let i = 0; i < startOffset; i++) cells.push({ day: null, key: `empty-${i}` })
    for (let d = 1; d <= daysInMonth; d++) {
      const dateKey = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      cells.push({ day: d, key: dateKey })
    }
    return cells
  }, [calendarMonth])

  const isLoading = historyLoading || rosterLoading

  return (
    <Card sx={{ p: { xs: 1.5, sm: 2 }, borderRadius: 2.5, border: '1px solid', borderColor: border, boxShadow: 'none' }}>
      {/* ── Card header ── */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 1 }}>
        <Box sx={{ p: 0.55, borderRadius: 1.5, bgcolor: alpha(brandTeal, 0.1), color: brandTeal, display: 'flex' }}>
          <BarChart3 size={16} />
        </Box>
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2, fontSize: '0.98rem' }}>
            Attendance
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.67rem' }}>
            {studentName ? `${studentName}'s attendance for conducted sessions.` : 'Attendance for conducted sessions.'}
          </Typography>
        </Box>
      </Box>

      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', py: 3 }}>
          <CircularProgress size={22} />
        </Box>
      ) : studentSessions.length === 0 ? (
        /* ── Empty state (same as Student Attendance) ── */
        <Box sx={{ textAlign: 'center', py: 2.5 }}>
          <Box sx={{ p: 1.25, borderRadius: 2.5, bgcolor: isDark ? alpha('#fff', 0.04) : '#f8fafc', display: 'inline-flex', mb: 1 }}>
            <BarChart3 size={24} color="#94a3b8" />
          </Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
            No attendance data available
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Attendance records will appear here once sessions are conducted for this student.
          </Typography>
        </Box>
      ) : (
        <Box>
          {/* ── Month Navigation ── */}
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
            <IconButton
              size="small"
              onClick={() => setCalendarMonth((prev) => {
                const m = prev.month - 1
                return m < 0 ? { year: prev.year - 1, month: 11 } : { year: prev.year, month: m }
              })}
              sx={{ color: 'text.secondary' }}
              aria-label="Previous month"
            >
              <ChevronLeft size={16} />
            </IconButton>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.85rem', flex: 1, textAlign: 'center' }}>
              {new Date(calendarMonth.year, calendarMonth.month).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </Typography>
            {(() => {
              const now = new Date()
              const isCurrentMonth = calendarMonth.year === now.getFullYear() && calendarMonth.month === now.getMonth()
              return isCurrentMonth ? (
                <Box sx={{ width: 32, flexShrink: 0 }} />
              ) : (
                <IconButton
                  size="small"
                  onClick={() => setCalendarMonth((prev) => {
                    const m = prev.month + 1
                    return m > 11 ? { year: prev.year + 1, month: 0 } : { year: prev.year, month: m }
                  })}
                  sx={{ color: 'text.secondary' }}
                  aria-label="Next month"
                >
                  <ChevronRight size={16} />
                </IconButton>
              )
            })()}
          </Box>

          {/* ── Weekday Headers ── */}
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 0.25, mb: 0.15 }}>
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => (
              <Box key={d} sx={{ textAlign: 'center' }}>
                <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.65rem', color: 'text.secondary' }}>
                  {d}
                </Typography>
              </Box>
            ))}
          </Box>

          {/* ── Calendar Grid ── */}
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', columnGap: 0.2, rowGap: 0.45 }}>
            {calendarGrid.map((cell) => {
              if (cell.day === null) return <Box key={cell.key} />
              const entries = byDate[cell.key]
              const hasSession = Boolean(entries)
              const isPresent = hasSession && entries!.some((e) => e.status.toLowerCase() === 'present')
              const isAbsent = hasSession && !isPresent
              const weekdayName = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][new Date(`${cell.key}T00:00:00`).getDay()]
              const isNoSession = !hasSession && classWeekdays.has(weekdayName)
              const timeStr = entries?.[0]?.scanned_at ? formatTimeUS(entries[0].scanned_at) : null

              return (
                <Tooltip
                  key={cell.key}
                  title={hasSession ? `${isPresent ? 'Present' : 'Absent'}${timeStr ? ` at ${timeStr}` : ''}` : ''}
                  arrow
                  placement="top"
                >
                  <Box
                    sx={{
                      width: 34,
                      height: 34,
                      mx: 'auto',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      borderRadius: '50%',
                      bgcolor: isPresent
                        ? alpha('#10b981', 0.12)
                        : isAbsent
                          ? alpha('#ef4444', 0.12)
                          : isNoSession
                            ? alpha('#f59e0b', 0.12)
                            : 'transparent',
                      border: hasSession
                        ? `2px solid ${isPresent ? '#10b981' : '#ef4444'}`
                        : isNoSession
                          ? `2px solid ${alpha('#f59e0b', 0.4)}`
                          : '2px solid transparent',
                      color: isPresent
                        ? '#10b981'
                        : isAbsent
                          ? '#ef4444'
                          : isNoSession
                            ? '#b45309'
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

          {/* ── Legend ── */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mt: 0.75, justifyContent: 'center', flexWrap: 'wrap' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: alpha('#10b981', 0.2), border: '2px solid #10b981' }} />
              <Typography variant="caption" sx={{ fontSize: '0.62rem', color: 'text.secondary' }}>Present</Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: alpha('#ef4444', 0.2), border: '2px solid #ef4444' }} />
              <Typography variant="caption" sx={{ fontSize: '0.62rem', color: 'text.secondary' }}>Absent</Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: alpha('#f59e0b', 0.2), border: '2px solid #f59e0b' }} />
              <Typography variant="caption" sx={{ fontSize: '0.62rem', color: 'text.secondary' }}>No Session</Typography>
            </Box>
          </Box>

          {summariesPending && (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1, mt: 0.75 }}>
              <CircularProgress size={10} />
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.66rem' }}>
                Syncing attendance…
              </Typography>
            </Box>
          )}
        </Box>
      )}
    </Card>
  )
}

export default StudentAttendanceCalendar