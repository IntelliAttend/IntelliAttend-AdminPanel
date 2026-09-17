import { useState, useMemo } from 'react'
import { useQueries } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import {
  Box, Typography, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, alpha, useTheme, Button, Dialog, DialogTitle, DialogContent,
  DialogActions, CircularProgress, Stack, IconButton, Paper, Chip,
} from '@mui/material'
import { Calendar, Clock, MapPin, BookOpen, Maximize2, X, ChevronLeft, ChevronRight } from 'lucide-react'
import { motion } from 'framer-motion'
import { useFacultyTimetable, useFacultyAllSessionHistory } from '../hooks/useFaculty'
import type { TimetableSlot, SessionRecord } from '../types'
import { getSubjectShortName } from '@shared/lib/subjectUtils'
import { formatSectionLabel } from '@shared/utils/sectionLabel'
import { useSlotDefinitions } from '@features/classes/hooks/useSlotDefinitions'
import { getSessionId } from '@features/sessions/lib/sessionIdentity'
import { sessionISTDate } from '../../../shared/utils/date'
import apiClient from '@config/apiClient'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const DAYS_SHORT: Record<string, string> = { Monday: 'MON', Tuesday: 'TUE', Wednesday: 'WED', Thursday: 'THU', Friday: 'FRI', Saturday: 'SAT' }

const getWeekStart = (date: Date) => {
  const d = new Date(date)
  const day = d.getDay()
  const diff = d.getDate() - (day === 0 ? 6 : day - 1)
  d.setDate(diff)
  return d.toISOString().split('T')[0]
}

const formatTime = (t: string) => t?.slice(0, 5) || '--:--'

// Same status styling as the Faculty Sessions page
const SLOT_STATUS: Record<string, { label: string; color: string; bg: string }> = {
  ACTIVE:    { label: 'Live',       color: '#10B981', bg: 'rgba(16,185,129,0.12)' },
  IGNITING:  { label: 'Starting',   color: '#F59E0B', bg: 'rgba(245,158,11,0.12)' },
  CLOSED:    { label: 'Completed',  color: '#10B981', bg: 'rgba(16,185,129,0.12)' },
  EXPIRED:   { label: 'Expired',    color: '#EF4444', bg: 'rgba(239,68,68,0.12)' },
  SCHEDULED: { label: 'Scheduled',  color: '#0ea5e9', bg: 'rgba(14,165,233,0.12)' },
}

const formatFullDate = (iso: string | null | undefined): string => {
  if (!iso) return '—'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', weekday: 'long' })
}

// Same local-date convention used across faculty pages (FacultyAbsentees, FacultyDashboard)
// (kept for weekday checks only — no invented date-range filtering)
const sessionTime = (s: SessionRecord): string | null => s.started_at || s.created_at || null

// Weekday of a session based on its IST wall-clock date (same convention as the
// Faculty Sessions list). Never shifts the day due to browser timezone.
const sessionWeekday = (ts: string): string => {
  const istDate = sessionISTDate(ts)
  if (!istDate) return ''
  const d = new Date(`${istDate}T00:00:00`)
  if (isNaN(d.getTime())) return ''
  const weekday = DAYS[d.getDay() === 0 ? 6 : d.getDay() - 1] || ''
  return weekday.toLowerCase()
}

// Minutes-of-day of a session in IST wall-clock. Naive datetimes (no zone) are
// taken as written (the backend writes IST wall-clock dates); timezone-qualified
// ISO timestamps (e.g. "…T04:20:00Z") are converted to IST so UTC-based records
// compare correctly against the timetable's IST slot window. Returns null when
// unparseable.
const sessionISTMinutes = (ts: string): number | null => {
  const asWritten = (() => {
    const m = /^(\d{1,2}):(\d{2})/.exec(ts.slice(11, 16))
    return m ? Number(m[1]) * 60 + Number(m[2]) : null
  })()
  if (asWritten === null) return null
  if (!/(?:Z|[+-]\d{2}:?\d{2})$/.test(ts)) return asWritten
  const d = new Date(ts)
  if (isNaN(d.getTime())) return asWritten
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(d)
  const hour = Number(parts.find((p) => p.type === 'hour')?.value)
  const minute = Number(parts.find((p) => p.type === 'minute')?.value)
  return Number.isFinite(hour) ? hour * 60 + (Number.isFinite(minute) ? minute : 0) : asWritten
}

interface PeriodHeader {
  name: string
  time: string
  isPeriod?: boolean
  isBreak?: boolean
}

const FALLBACK_PERIOD_HEADERS: PeriodHeader[] = [
  { name: 'Period 1', time: '09:30  -  10:20', isPeriod: true },
  { name: 'Period 2', time: '10:20  -  11:10', isPeriod: true },
  { name: 'BIO BREAK', time: '11:10  -  11:20', isBreak: true },
  { name: 'Period 3', time: '11:20  -  12:10', isPeriod: true },
  { name: 'LUNCH BREAK', time: '12:10  -  12:50', isBreak: true },
  { name: 'Period 4', time: '12:50  -  13:50', isPeriod: true },
  { name: 'Period 5', time: '13:50  -  14:50', isPeriod: true },
  { name: 'Period 6', time: '14:50  -  15:50', isPeriod: true }
]

const toMinutes = (hhmm?: string | null) => {
  if (!hhmm) return null
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm)
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

const dayIdx = (dayOfWeek: string | number): number => {
  if (typeof dayOfWeek === 'number') return dayOfWeek >= 1 && dayOfWeek <= 6 ? dayOfWeek - 1 : 0
  const normalized = String(dayOfWeek).toLowerCase()
  const idx = DAYS.findIndex(d => d.toLowerCase() === normalized)
  return idx >= 0 ? idx : 0
}

// Statuses from the Faculty Sessions history that represent a conducted session
// (Live / Starting / Completed / Expired). SCHEDULED means it has not started yet.
const CONDUCTED_STATUSES = new Set(['ACTIVE', 'IGNITING', 'CLOSED', 'EXPIRED'])

const FacultyTimetable = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const [weekStart] = useState(getWeekStart(new Date()))
  const [fullMatrixOpen, setFullMatrixOpen] = useState(false)
  const [detailSlot, setDetailSlot] = useState<TimetableSlot | null>(null)
  const navigate = useNavigate()
  // Same data/query as the Faculty Sessions page (useFacultySessionHistory + attendance-summary).
  // All pages of the history are fetched so EVERY matching conducted session is
  // available (the endpoint caps `limit` per request, so a single page would drop
  // the most recent sessions).
  const { data: sessionHistoryData } = useFacultyAllSessionHistory()
const { slots: slotDefinitions } = useSlotDefinitions()

  const [selectedSection, setSelectedSection] = useState<string>('')

  const { data: rawSlots = [], isLoading } = useFacultyTimetable(weekStart)

  const availableSections = useMemo(() => {
    const seen = new Set<string>()
    const result: string[] = []
    for (const s of rawSlots as TimetableSlot[]) {
      if (s.section_id && !s.is_break && !seen.has(s.section_id)) {
        seen.add(s.section_id)
        result.push(s.section_id)
      }
    }
    return result.sort()
  }, [rawSlots])

  const handleNextSection = () => {
    const idx = availableSections.indexOf(selectedSection)
    if (idx < availableSections.length - 1) {
      setSelectedSection(availableSections[idx + 1])
    }
  }

  const handlePrevSection = () => {
    const idx = availableSections.indexOf(selectedSection)
    if (idx > 0) {
      setSelectedSection(availableSections[idx - 1])
    }
  }
  const PERIOD_HEADERS = useMemo(() => {
    if (slotDefinitions.length === 0) return FALLBACK_PERIOD_HEADERS
    const headers: PeriodHeader[] = []
    const sorted = [...slotDefinitions].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
    for (const def of sorted) {
      if (def.is_break) {
        headers.push({ name: def.period_name || 'BREAK', time: `${def.start}  -  ${def.end}`, isBreak: true })
      } else {
        headers.push({ name: def.period_name || `Period ${def.period_number}`, time: `${def.start}  -  ${def.end}`, isPeriod: true })
      }
    }
    return headers.length > 0 ? headers : FALLBACK_PERIOD_HEADERS
  }, [slotDefinitions])

  // Grid columns built from slot definitions (same pattern as Admin Timetable)
  // Includes breaks and slotDefId for matching
  type GridCol = {
    type: 'slot' | 'break'
    label: string
    timeRange: string
    slotDefId?: number
    startTime: string
    endTime: string
  }
  const gridColumns: GridCol[] = useMemo(() => {
    if (slotDefinitions.length > 0) {
      return slotDefinitions
        .filter((s) => !s.slot_type?.startsWith('lab:'))
        .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
        .map((s) => ({
          type: s.is_break ? ('break' as const) : ('slot' as const),
          label: s.period_name,
          timeRange: `${s.start} - ${s.end}`,
          slotDefId: s.id,
          startTime: s.start,
          endTime: s.end,
        }))
    }
    return PERIOD_HEADERS.map((h) => ({
      type: (h.isBreak ? 'break' : 'slot') as 'break' | 'slot',
      label: h.name,
      timeRange: h.time,
      startTime: h.time.split('-')[0]?.trim() || '',
      endTime: h.time.split('-')[1]?.trim() || '',
    }))
  }, [slotDefinitions, PERIOD_HEADERS])

  // Build render plan per day (same pattern as Admin Timetable)
  type PlanEntry = {
    type: 'break' | 'single' | 'lab-start' | 'lab-skip'
    colIdx: number
    slot?: TimetableSlot
    col?: GridCol
    span?: number
  }
  const renderPlan = useMemo(() => {
    const plan: Record<string, PlanEntry[]> = {}
    for (const day of DAYS) {
      const dayPlan: PlanEntry[] = []
      const labCovered = new Set<number>()
      const daySlots = (rawSlots as any[]).filter((s: any) => s.day_of_week?.toLowerCase() === day.toLowerCase())

      for (let colIdx = 0; colIdx < gridColumns.length; colIdx++) {
        const col = gridColumns[colIdx]
        if (labCovered.has(colIdx)) { dayPlan.push({ type: 'lab-skip', colIdx }); continue }
        if (col.type === 'break') { dayPlan.push({ type: 'break', colIdx, col }); continue }

        const matching = daySlots.filter((s: any) => {
          const slotStart = toMinutes(s.start_time)
          const slotEnd = toMinutes(s.end_time)
          const colStart = toMinutes(col.startTime)
          const colEnd = toMinutes(col.endTime)
          return slotStart != null && slotEnd != null && colStart != null && colEnd != null &&
            slotStart <= colStart && slotEnd >= colEnd
        })

        if (matching.length === 0) { dayPlan.push({ type: 'single', colIdx, col }); continue }

        // Detect multi-period lab group (same subject, consecutive columns)
        let labSpan = 1
        const firstSubj = matching[0].course_code || matching[0].subject_name
        if (matching[0].slot_type === 'lab') {
          for (let next = colIdx + 1; next < gridColumns.length; next++) {
            const nextCol = gridColumns[next]
            if (nextCol.type === 'break') break
            const nextMatch = daySlots.find((s: any) => {
              const slotStart = toMinutes(s.start_time)
              const slotEnd = toMinutes(s.end_time)
              const colStart = toMinutes(nextCol.startTime)
              const colEnd = toMinutes(nextCol.endTime)
              return slotStart != null && slotEnd != null && colStart != null && colEnd != null &&
                slotStart <= colStart && slotEnd >= colEnd
            })
            if (nextMatch && nextMatch.slot_type === 'lab' &&
                (nextMatch.course_code || nextMatch.subject_name) === firstSubj) {
              labSpan++
            } else {
              break
            }
          }
        }

        if (labSpan > 1) {
          dayPlan.push({ type: 'lab-start', colIdx, slot: matching[0], col, span: labSpan })
          for (let s = 1; s < labSpan; s++) labCovered.add(colIdx + s)
        } else {
          dayPlan.push({ type: 'single', colIdx, slot: matching[0], col })
        }
      }
      plan[day] = dayPlan
    }
    return plan
  }, [gridColumns, rawSlots])

  const border = isDark ? alpha('#fff', 0.1) : '#e2e8f0'

  // ── Conducted sessions for the opened slot ────────────────────────────────
  // Reuses the exact Faculty Sessions history list (same hook / same fields).
  // Filters ONLY to the clicked timetable slot by the session's REAL attributes:
  //   - exact course (course_code) + exact section (section_id)
  //   - the timetable day/slot: weekday derived from the session's IST date, so
  //     today's session matches its Thursday/Friday/… slot no matter the browser
  //     timezone, and its wall-clock time falls within the slot's window.
  // Status filtering: ACTIVE/IGNITING are still running (today's sessions), so
  // they are NOT excluded.
  const matchingSlotSessions = useMemo(() => {
    if (!detailSlot || !sessionHistoryData?.sessions) return []
    const slotStart = toMinutes(detailSlot.start_time)
    const slotEnd = toMinutes(detailSlot.end_time)
    return (sessionHistoryData.sessions as SessionRecord[])
      .filter((s) => {
        if (!s.status || !CONDUCTED_STATUSES.has(String(s.status).toUpperCase())) return false
        if (!s.section_id || s.section_id !== detailSlot.section_id) return false
        if (!s.course_code || s.course_code !== detailSlot.course_code) return false
        const ts = sessionTime(s)
        if (!ts) return false
        if (sessionWeekday(ts) !== DAYS[dayIdx(detailSlot.day_of_week)].toLowerCase()) return false
        const sMin = sessionISTMinutes(ts)
        if (sMin != null && slotStart != null && slotEnd != null) {
          // A 00:00 started_at is a placeholder with no reliable time; the
          // weekday/course/section match above is enough to include it.
          if (sMin === 0) return true
          if (sMin < slotStart || sMin >= slotEnd) return false
        }
        return true
      })
      .sort((a, b) => (b.started_at || b.created_at || '').localeCompare(a.started_at || a.created_at || ''))
  }, [detailSlot, sessionHistoryData])

  // Same attendance-summary query used by the Faculty Sessions page (shared cache),
  // keyed by the real session ID so it resolves to the exact Admin Sessions record.
  const slotAttendanceResults = useQueries({
    queries: matchingSlotSessions.map((s) => ({
      queryKey: ['faculty-attendance-summary', getSessionId(s)],
      queryFn: async () => {
        const { data } = await apiClient.get(`/api/v1/faculty/attendance-summary/${getSessionId(s)}`)
        return data as { present?: number; absent?: number; total_students?: number } | null
      },
      enabled: !!getSessionId(s),
      staleTime: 60_000,
    })),
  })

  const conductedSessions = useMemo(() => {
    const loading = slotAttendanceResults.some((r) => r.isPending)
    const items = matchingSlotSessions.map((s, idx) => {
      const att = slotAttendanceResults[idx]?.data
      return {
        id: getSessionId(s) || s.id,
        status: s.status,
        started_at: sessionTime(s),
        present: att?.present ?? null,
        total: att?.total_students ?? null,
      }
    })
    return { loading, items }
  }, [matchingSlotSessions, slotAttendanceResults])

  // ── Cell renderer (same style as Admin) ──
  const renderCell = (slot: TimetableSlot | undefined, entry: PlanEntry, highlighted = false) => {
    if (!slot) {
      return (
        <TableCell key={`cell-${entry.colIdx}`} align="center"
          sx={{ borderRight: `1px solid ${border}`, borderBottom: `1px solid ${border}`, height: 75 }}>
          <Typography variant="caption" sx={{ color: 'text.disabled', fontWeight: 600, opacity: 0.5 }}>—</Typography>
        </TableCell>
      )
    }
    const isLab = slot.slot_type === 'lab'
    const isLabGroup = entry.type === 'lab-start' && (entry.span || 1) > 1
    return (
      <TableCell key={`cell-${entry.colIdx}`} align="center"
        colSpan={isLabGroup ? entry.span : 1}
        onClick={() => setDetailSlot(slot)}
        sx={{
          cursor: 'pointer', borderRight: `1px solid ${border}`, borderBottom: `1px solid ${border}`,
          p: 1.5, height: 75, transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
          bgcolor: isLabGroup
            ? (highlighted ? alpha('#84cc16', 0.18) : '#f7fee7')
            : (highlighted ? alpha(theme.palette.primary.main, 0.07) : alpha(theme.palette.primary.main, 0.01)),
          ...(isLabGroup && { border: `1px solid #84cc16` }),
          ...(highlighted && !isLabGroup && { borderLeft: `3px solid ${theme.palette.primary.main}` }),
          '&:hover': {
            bgcolor: isLabGroup ? alpha('#84cc16', 0.22) : alpha(theme.palette.primary.main, 0.1),
            '& .cell-subject': { transform: 'scale(1.05)' },
          },
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 0.3 }}>
          <Typography className="cell-subject" variant="subtitle2" sx={{
            fontWeight: 800, color: isLab ? '#84cc16' : '#0d9488',
            fontSize: isLabGroup ? '1.1rem' : '1rem', letterSpacing: '0.03em',
            transition: 'transform 0.2s ease-in-out',
          }}>
            {getSubjectShortName(slot.subject_name, slot.course_code)}
          </Typography>
          {isLabGroup && (
            <Typography variant="caption" sx={{ display: 'block', color: '#84cc16', fontWeight: 700, fontSize: '0.7rem' }}>
              {entry.span}h Lab
            </Typography>
          )}
          <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.65rem', color: 'text.secondary', lineHeight: 1.2 }}>
            {formatSectionLabel(slot.section_id)}
          </Typography>
          <Box sx={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            bgcolor: isLab ? '#ecfccb' : '#F3F4F6', color: isLab ? '#65a30d' : '#6B7280',
            borderRadius: '12px', px: 1, py: 0.25,
          }}>
            <Typography variant="caption" sx={{ fontWeight: 800, fontSize: '0.6rem', textTransform: 'uppercase', letterSpacing: 0.2 }}>
              {slot.room_id || 'N/A'}
            </Typography>
          </Box>
        </Box>
      </TableCell>
    )
  }


  return (
    <Box component={motion.div} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }} sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>

      {/* ── Page Header ─────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>Class Timetable</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Your weekly class schedule.
          </Typography>
        </Box>
      </Box>

      {/* ── Timetable Grid ──────────────────────────────────────────── */}
      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '40vh' }}>
          <CircularProgress />
        </Box>
      ) : rawSlots.length === 0 ? (
        <Box sx={{ border: '2px dashed', borderColor: 'divider', borderRadius: 4, p: 8, textAlign: 'center', bgcolor: alpha(theme.palette.text.disabled, 0.01) }}>
          <Calendar size={48} style={{ color: theme.palette.text.disabled, marginBottom: 16 }} />
          <Typography variant="h6" color="text.secondary" sx={{ fontWeight: 700, mb: 1 }}>No classes this week</Typography>
          <Typography variant="body2" color="text.disabled">No classes are scheduled for the week of {weekStart}.</Typography>
        </Box>
      ) : (
        <Box>
          {/* ── Section Selector — all sections inline, each clickable ─── */}
          {availableSections.length >= 1 && (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 2.5 }}>
              <Box sx={{
                display: 'inline-flex', alignItems: 'center',
                bgcolor: 'background.paper',
                border: `1px solid ${theme.palette.divider}`,
                borderRadius: 10, p: 0.75,
                boxShadow: '0 2px 16px rgba(0,0,0,0.05)',
                maxWidth: '100%',
                overflow: 'hidden',
              }}>
                {/* Left arrow */}
                <IconButton
                  onClick={handlePrevSection}
                  disabled={availableSections.indexOf(selectedSection) <= 0}
                  size="small"
                  sx={{
                    flexShrink: 0,
                    bgcolor: 'transparent',
                    '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main' },
                    '&.Mui-disabled': { opacity: 0.3 },
                  }}
                >
                  <ChevronLeft size={20} />
                </IconButton>

                {/* Scrollable section labels */}
                <Box sx={{
                  display: 'flex', alignItems: 'center', gap: 1,
                  overflowX: 'auto', flexShrink: 1, minWidth: 0,
                  px: 1,
                  scrollbarWidth: 'none',
                  '&::-webkit-scrollbar': { display: 'none' },
                }}>
                  {availableSections.map((sec) => {
                    const isActive = sec === selectedSection
                    return (
                      <Box
                        key={sec}
                        component="button"
                        onClick={() => setSelectedSection(isActive ? '' : sec)}
                        sx={{
                          flexShrink: 0,
                          display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                          border: 'none', cursor: 'pointer',
                          borderRadius: 8, px: 2, py: 0.85,
                          fontFamily: 'inherit',
                          fontSize: '0.82rem', fontWeight: isActive ? 800 : 600,
                          letterSpacing: isActive ? '0.04em' : '0.02em',
                          whiteSpace: 'nowrap',
                          transition: 'all 0.15s ease',
                          bgcolor: isActive ? theme.palette.primary.main : 'transparent',
                          color: isActive ? '#fff' : 'text.secondary',
                          '&:hover': {
                            bgcolor: isActive
                              ? alpha(theme.palette.primary.main, 0.85)
                              : alpha(theme.palette.primary.main, 0.1),
                            color: isActive ? '#fff' : 'primary.main',
                          },
                        }}
                      >
                        {formatSectionLabel(sec) || sec}
                      </Box>
                    )
                  })}
                </Box>

                {/* Right arrow */}
                <IconButton
                  onClick={handleNextSection}
                  disabled={availableSections.indexOf(selectedSection) >= availableSections.length - 1}
                  size="small"
                  sx={{
                    flexShrink: 0,
                    bgcolor: 'transparent',
                    '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main' },
                    '&.Mui-disabled': { opacity: 0.3 },
                  }}
                >
                  <ChevronRight size={20} />
                </IconButton>
              </Box>
            </Box>
          )}



          {/* Full Screen View button */}
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1.5, px: 0.5 }}>
            <Button size="small" variant="contained" color="primary" onClick={() => setFullMatrixOpen(true)}
              startIcon={<Maximize2 size={14} />}
              sx={{ borderRadius: 2, fontSize: '0.75rem', py: 0.4, px: 1.5, textTransform: 'none', fontWeight: 700, boxShadow: '0 4px 12px rgba(20, 184, 166, 0.25)' }}>
              Full Screen View
            </Button>
          </Box>

          <TableContainer component={Paper} sx={{
            borderRadius: 4, overflowX: 'auto', border: `1px solid ${border}`,
            boxShadow: '0 4px 24px rgba(0,0,0,0.03)', WebkitOverflowScrolling: 'touch',
          }}>
            <Table sx={{ borderCollapse: 'collapse', minWidth: { xs: 650, sm: 800 } }}>
              <TableHead>
                <TableRow>
                  <TableCell align="center" sx={{
                    fontWeight: 800, bgcolor: alpha(theme.palette.divider, 0.05),
                    borderBottom: `2px solid ${border}`, borderRight: `1px solid ${border}`, color: 'text.secondary',
                  }}>
                    DAY / HR
                  </TableCell>
                  {PERIOD_HEADERS.map((h, i) => (
                    <TableCell key={i} align="center" sx={{
                      fontWeight: 800, bgcolor: alpha(theme.palette.divider, 0.05),
                      borderBottom: `2px solid ${border}`, borderRight: `1px solid ${border}`, whiteSpace: 'pre-line',
                    }}>
                      {h.isPeriod ? (
                        <Box sx={{ py: 0.5 }}>
                          <Typography variant="caption" sx={{ fontWeight: 800, display: 'block', color: '#0d9488', mb: 0.5 }}>
                            {h.name}
                          </Typography>
                          <Typography variant="body2" sx={{ fontWeight: 800, fontSize: '0.75rem', color: 'text.secondary' }}>
                            {h.time}
                          </Typography>
                        </Box>
                      ) : (
                        <Box sx={{ py: 0.5 }}>
                          <Typography variant="caption" sx={{ fontWeight: 800, display: 'block', color: 'text.secondary', mb: 0.5 }}>
                            {h.name}
                          </Typography>
                          <Typography variant="body2" sx={{ fontWeight: 800, fontSize: '0.75rem', color: 'text.secondary' }}>
                            {h.time}
                          </Typography>
                        </Box>
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {DAYS.map((day, dayIdx) => (
                  <TableRow key={day}>
                    <TableCell align="center" sx={{
                      fontWeight: 800, bgcolor: alpha(theme.palette.divider, 0.03),
                      borderRight: `2px solid ${border}`, borderBottom: `1px solid ${border}`, width: 100,
                      fontSize: '0.85rem', color: 'text.primary',
                    }}>
                      {DAYS_SHORT[day] || day.substring(0, 3).toUpperCase()}
                    </TableCell>
                    {(renderPlan[day] || []).map((entry) => {
                      // Break cells — render as rowSpan on first day only (same as Admin)
                      if (entry.type === 'break') {
                        if (dayIdx === 0) {
                          const breakHeader = PERIOD_HEADERS.find((h) => h.isBreak && h.time === entry.col?.timeRange)
                          return (
                            <TableCell key={`break-${entry.colIdx}`} rowSpan={DAYS.length} align="center"
                              sx={{
                                fontWeight: 800, bgcolor: alpha(theme.palette.divider, 0.04),
                                border: `1px solid ${border}`, borderTop: 'none', borderBottom: 'none',
                                writingMode: 'vertical-rl', textTransform: 'uppercase', letterSpacing: '0.3em',
                                fontSize: '0.9rem', color: 'text.secondary', verticalAlign: 'middle', py: 2, userSelect: 'none',
                              }}>
                              {breakHeader?.name?.toUpperCase() || entry.col?.label?.toUpperCase() || 'BREAK'}
                            </TableCell>
                          )
                        }
                        return null
                      }
                      if (entry.type === 'lab-skip') return null
                      const highlighted = !!selectedSection && entry.slot?.section_id === selectedSection
                      return renderCell(entry.slot, entry, highlighted)
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>

      )}

      {/* ── Slot Detail Dialog ───────────────────────────────────────── */}
      <Dialog open={Boolean(detailSlot)} onClose={() => setDetailSlot(null)} maxWidth="xs" fullWidth
        PaperProps={{ sx: { borderRadius: 4, p: 1 } }}>
        {detailSlot && (
          <>
            <DialogTitle sx={{ pb: 1, display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Box sx={{ p: 1, borderRadius: 2.5, bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main', display: 'flex' }}>
                <BookOpen size={20} />
              </Box>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 800 }}>Slot Details</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                  {formatSectionLabel(detailSlot.section_id)}
                </Typography>
              </Box>
            </DialogTitle>
            <DialogContent sx={{ py: 2 }}>
              <Stack spacing={2.5}>
                <Box>
                  <Typography variant="caption" color="text.disabled" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>SUBJECT</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 800 }}>{detailSlot.subject_name}</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, mb: 1, color: 'primary.main' }}>{detailSlot.course_code}</Typography>
                  {detailSlot.slot_type === 'lab' ? (
                    <Chip size="small" label="Practical / Lab Class" color="secondary" variant="outlined"
                      sx={{ fontWeight: 700, fontSize: '0.7rem', height: 20 }} />
                  ) : (
                    <Chip size="small" label="Theory / Lecture Class" color="primary" variant="outlined"
                      sx={{ fontWeight: 700, fontSize: '0.7rem', height: 20 }} />
                  )}
                </Box>
                <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
                  <Box>
                    <Typography variant="caption" color="text.disabled" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>SCHEDULE</Typography>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Clock size={16} color={theme.palette.text.secondary} />
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {formatTime(detailSlot.start_time)} - {formatTime(detailSlot.end_time)}
                      </Typography>
                    </Stack>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mt: 0.5 }}>
                      {DAYS[dayIdx(detailSlot.day_of_week)]}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant="caption" color="text.disabled" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>ROOM</Typography>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <MapPin size={16} color={theme.palette.text.secondary} />
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>{detailSlot.room_id || 'N/A'}</Typography>
                    </Stack>
                  </Box>
                </Box>

                {/* ── Conducted Sessions ───────────────────────────────── */}
                <Box>
                  <Typography variant="caption" color="text.disabled" sx={{ fontWeight: 700, display: 'block', mb: 0.75 }}>
                    CONDUCTED SESSIONS
                  </Typography>
                  {conductedSessions.loading ? (
                    <Box sx={{ py: 3, textAlign: 'center' }}>
                      <CircularProgress size={22} />
                    </Box>
                  ) : conductedSessions.items.length === 0 ? (
                    <Box sx={{
                      py: 2.25, px: 1.5, textAlign: 'center', borderRadius: 2,
                      border: '1px dashed',
                      borderColor: isDark ? alpha('#fff', 0.14) : alpha('#000', 0.14),
                      bgcolor: isDark ? alpha('#fff', 0.02) : alpha('#000', 0.02),
                    }}>
                      <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 700 }}>
                        No conducted sessions
                      </Typography>
                      <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mt: 0.25 }}>
                        No sessions recorded for this class slot yet.
                      </Typography>
                    </Box>
                  ) : (
                    <Stack spacing={1}>
                      {conductedSessions.items.map((s) => {
                        const cfg = SLOT_STATUS[s.status?.toUpperCase()] || { label: s.status || '—', color: 'text.secondary', bg: isDark ? alpha('#fff', 0.06) : alpha('#000', 0.04) }
                        return (
                          <Box
                            key={s.id}
                            onClick={() => navigate(`/dashboard/faculty/sessions/${s.id}`)}
                            sx={{
                              display: 'flex', alignItems: 'center', gap: 1.5,
                              px: 1.5, py: 1.25, borderRadius: 2,
                              border: `1px solid ${border}`,
                              bgcolor: isDark ? alpha('#fff', 0.02) : '#ffffff',
                              cursor: 'pointer',
                              transition: 'all 0.15s ease',
                              '&:hover': {
                                borderColor: theme.palette.primary.main,
                                bgcolor: alpha(theme.palette.primary.main, 0.05),
                              },
                            }}
                          >
                            <Box sx={{ flex: 1, minWidth: 0 }}>
                              <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.82rem' }}>
                                {formatFullDate(s.started_at)}
                              </Typography>
                              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.72rem', display: 'block', mt: 0.2 }}>
                                {s.total != null
                                  ? `${s.present ?? '—'}/${s.total}`
                                  : 'Attendance not available'}
                              </Typography>
                            </Box>
                            <Chip
                              size="small"
                              label={cfg.label}
                              sx={{ fontWeight: 700, fontSize: '0.66rem', height: 20, color: cfg.color, bgcolor: cfg.bg, border: 'none' }}
                            />
                            <IconButton size="small" aria-label="View session" sx={{ color: 'text.secondary', '&:hover': { color: theme.palette.primary.main } }}>
                              <ChevronRight size={18} />
                            </IconButton>
                          </Box>
                        )
                      })}
                    </Stack>
                  )}
                </Box>
              </Stack>
            </DialogContent>
            <DialogActions sx={{ p: 2, display: 'flex', justifyContent: 'flex-end' }}>
              <Button onClick={() => setDetailSlot(null)} variant="contained" sx={{ borderRadius: 2.5, px: 3 }}>Close</Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* ── Full Screen Matrix Dialog ────────────────────────────────── */}
      <Dialog fullScreen open={fullMatrixOpen} onClose={() => setFullMatrixOpen(false)}
        PaperProps={{ sx: { bgcolor: 'background.default', m: 0, width: '100vw', height: '100vh', maxWidth: 'none', maxHeight: 'none', borderRadius: 0 } }}>
        <Box sx={{ px: 2.5, py: 1.25, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', flexShrink: 0 }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Typography variant="h6" sx={{ fontWeight: 800 }}>My Timetable</Typography>
          </Stack>
          <IconButton onClick={() => setFullMatrixOpen(false)} aria-label="Close full screen view">
            <X size={24} />
          </IconButton>
        </Box>
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', width: '100%', height: 'calc(100vh - 54px)', overflow: 'hidden', p: 0 }}>
          <TableContainer component={Paper} sx={{ borderRadius: 0, border: 'none', flex: 1, width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
            <Table sx={{ borderCollapse: 'collapse', width: '100%', height: '100%', tableLayout: 'fixed' }}>
              <TableHead>
                <TableRow sx={{ height: '40px' }}>
                  <TableCell align="center" sx={{ fontWeight: 800, bgcolor: alpha(theme.palette.divider, 0.05),
                    borderRight: `2px solid ${border}`, width: '80px', p: 0.5 }}>
                    DAY / HR
                  </TableCell>
                  {PERIOD_HEADERS.map((h, i) => (
                    <TableCell key={i} align="center" sx={{ fontWeight: 800, bgcolor: alpha(theme.palette.divider, 0.05),
                      borderRight: `1px solid ${border}`, p: 0.5 }}>
                      <Typography variant="caption" sx={{ fontWeight: 800, display: 'block', color: h.isPeriod ? '#0d9488' : 'text.secondary', fontSize: '0.75rem' }}>
                        {h.name}
                      </Typography>
                      <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.68rem', color: 'text.secondary', display: 'block' }}>
                        {h.time}
                      </Typography>
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody sx={{ flex: 1 }}>
                {DAYS.map((day, dayIdx) => (
                  <TableRow key={day} sx={{ height: 'calc((100vh - 95px) / 6)' }}>
                    <TableCell align="center" sx={{ fontWeight: 800, bgcolor: alpha(theme.palette.divider, 0.03),
                      borderRight: `2px solid ${border}`, width: '80px', p: 0.5, fontSize: '0.8rem' }}>
                      {DAYS_SHORT[day] || day.substring(0, 3).toUpperCase()}
                    </TableCell>
                    {(renderPlan[day] || []).map((entry) => {
                      if (entry.type === 'break') {
                        if (dayIdx === 0) {
                          const breakHeader = PERIOD_HEADERS.find((h) => h.isBreak && h.time === entry.col?.timeRange)
                          return (
                            <TableCell key={`fs-break-${entry.colIdx}`} rowSpan={DAYS.length} align="center"
                              sx={{ fontWeight: 800, bgcolor: alpha(theme.palette.divider, 0.04),
                                border: `1px solid ${border}`, writingMode: 'vertical-rl', letterSpacing: '0.3em',
                                color: 'text.secondary', p: 0.5, fontSize: '0.8rem' }}>
                              {breakHeader?.name?.toUpperCase() || entry.col?.label?.toUpperCase() || 'BREAK'}
                            </TableCell>
                          )
                        }
                        return null
                      }
                      if (entry.type === 'lab-skip') return null
                      const slot = entry.slot
                      const isLabGroup = entry.type === 'lab-start' && (entry.span || 1) > 1
                      return (
                        <TableCell key={`fs-cell-${entry.colIdx}`} align="center"
                          colSpan={isLabGroup ? entry.span : 1}
                          onClick={() => slot && setDetailSlot(slot)}
                          sx={{ p: 0.75, borderRight: `1px solid ${border}`, borderBottom: `1px solid ${border}`,
                            verticalAlign: 'middle', cursor: slot ? 'pointer' : 'default' }}>
                          {slot ? (
                            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                              <Typography variant="subtitle2" sx={{
                                fontWeight: 800, color: slot.slot_type === 'lab' ? '#84cc16' : '#0d9488',
                                fontSize: '0.85rem', lineHeight: 1.2,
                              }}>
                                {getSubjectShortName(slot.subject_name, slot.course_code)}
                              </Typography>
                              <Typography variant="caption" sx={{ fontSize: '0.65rem', color: 'text.secondary', fontWeight: 600, mt: 0.2 }}>
                                {formatSectionLabel(slot.section_id)}
                              </Typography>
                              <Typography variant="caption" sx={{ fontSize: '0.65rem', color: 'text.secondary', fontWeight: 600, mt: 0.1 }}>
                                {slot.room_id || 'N/A'}
                              </Typography>
                            </Box>
                          ) : (
                            <Typography variant="caption" color="text.disabled" sx={{ opacity: 0.4 }}>—</Typography>
                          )}
                        </TableCell>
                      )
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      </Dialog>
    </Box>
  )
}

export default FacultyTimetable
