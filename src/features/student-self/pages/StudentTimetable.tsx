import { useState, useMemo, useEffect, useCallback } from 'react'
import {
  Box, Typography, Chip, Stack, CircularProgress, Table, TableHead, TableBody,
  TableRow, TableCell, TableContainer, Paper, Dialog, DialogTitle, DialogContent,
  DialogActions, Button, alpha, useTheme, IconButton, Tooltip, Grid, Avatar,
} from '@mui/material'
import { ChevronLeft, ChevronRight, Calendar, Clock, MapPin, BookOpen, Maximize2, X, Info } from 'lucide-react'
import { useStudentTimetable } from '../hooks/useStudent'
import { getSubjectShortName } from '@shared/lib/subjectUtils'
import apiClient from '@config/apiClient'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const DAYS_SHORT: Record<string, string> = { Monday: 'MON', Tuesday: 'TUE', Wednesday: 'WED', Thursday: 'THU', Friday: 'FRI', Saturday: 'SAT' }
const DAY_MAP: Record<string, number> = { Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6 }

const getWeekStart = (date: Date) => {
  const d = new Date(date)
  const day = d.getDay()
  const diff = d.getDate() - (day === 0 ? 6 : day - 1)
  d.setDate(diff)
  return d.toISOString().split('T')[0]
}

const formatTime = (t: string) => t?.slice(0, 5) || '--:--'

interface SlotDef {
  id: number
  period_number: number
  period_name: string
  start: string
  end: string
  is_break: boolean
  slot_type: string
  sort_order: number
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

interface SlotDetail {
  id: number
  course_code: string
  subject_name: string
  faculty_id: string
  faculty_name?: string
  faculty_email?: string
  section_id: string
  room_id: string | null
  day_of_week: number
  start_time: string
  end_time: string
  slot_type: string
}

const toMinutes = (hhmm?: string | null) => {
  if (!hhmm) return null
  const m = /^(\d{1,2}):(\d{2})/.exec(hhmm)
  return m ? Number(m[1]) * 60 + Number(m[2]) : null
}

const StudentTimetable = () => {
  const theme = useTheme()
  const [weekStart, setWeekStart] = useState(getWeekStart(new Date()))
  const { data: slots, isLoading } = useStudentTimetable(weekStart)
  const [detailSlot, setDetailSlot] = useState<SlotDetail | null>(null)
  const [slotDefinitions, setSlotDefinitions] = useState<SlotDef[]>([])
  const [fullMatrixOpen, setFullMatrixOpen] = useState(false)

  const fetchSlotDefinitions = useCallback(async () => {
    try {
      const { data } = await apiClient.get('/api/v1/admin/slot-definitions')
      setSlotDefinitions(data?.slots || [])
    } catch (err) {
      console.error('Error fetching slot definitions:', err)
    }
  }, [])

  useEffect(() => {
    fetchSlotDefinitions()
  }, [fetchSlotDefinitions])

  // Build PERIOD_HEADERS from slot definitions, falling back to hardcoded values
  const PERIOD_HEADERS = useMemo(() => {
    if (slotDefinitions.length === 0) return FALLBACK_PERIOD_HEADERS

    const headers: PeriodHeader[] = []
    const sorted = [...slotDefinitions].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))

    for (const def of sorted) {
      if (def.is_break) {
        headers.push({
          name: def.period_name || 'BREAK',
          time: `${def.start}  -  ${def.end}`,
          isBreak: true,
        })
      } else {
        headers.push({
          name: def.period_name || `Period ${def.period_number}`,
          time: `${def.start}  -  ${def.end}`,
          isPeriod: true,
        })
      }
    }

    return headers.length > 0 ? headers : FALLBACK_PERIOD_HEADERS
  }, [slotDefinitions])

  // Build grid columns from PERIOD_HEADERS (same structure as Admin)
  const gridColumns = useMemo(() => {
    return PERIOD_HEADERS.map((h, i) => ({
      type: h.isBreak ? ('break' as const) : ('slot' as const),
      label: h.name,
      timeRange: h.time,
      startTime: h.time.split('-')[0]?.trim() || '',
      endTime: h.time.split('-')[1]?.trim() || '',
      periodIndex: i,
    }))
  }, [PERIOD_HEADERS])

  // Map student slots to grid columns using time matching (same logic as Admin)
  const renderPlan = useMemo(() => {
    type PlanEntry = {
      type: 'break' | 'single' | 'lab-start' | 'lab-skip'
      colIdx: number
      slot?: SlotDetail
      col?: typeof gridColumns[0]
      span?: number
    }
    const plan: Record<string, PlanEntry[]> = {}

    for (const day of DAYS) {
      const dayPlan: PlanEntry[] = []
      const labCovered = new Set<number>()
      const dayNum = DAY_MAP[day]
      const daySlots = slots?.filter((s) => s.day_of_week === dayNum) || []

      for (let colIdx = 0; colIdx < gridColumns.length; colIdx++) {
        const col = gridColumns[colIdx]

        if (labCovered.has(colIdx)) {
          dayPlan.push({ type: 'lab-skip', colIdx })
          continue
        }

        if (col.type === 'break') {
          dayPlan.push({ type: 'break', colIdx, col })
          continue
        }

        // Match student slot to column: slot time range must COVER this period
        // Use toMinutes for numeric comparison (handles "09:30:00" vs "09:30" format differences)
        const matching = daySlots.filter((s) => {
          const slotStart = toMinutes(s.start_time)
          const slotEnd = toMinutes(s.end_time)
          const colStart = toMinutes(col.startTime)
          const colEnd = toMinutes(col.endTime)
          return slotStart != null && slotEnd != null && colStart != null && colEnd != null &&
            slotStart <= colStart && slotEnd >= colEnd
        })

        if (matching.length === 0) {
          dayPlan.push({ type: 'single', colIdx, col })
          continue
        }

        // Detect multi-hour lab group
        let labSpan = 1
        const firstSubj = matching[0].course_code || matching[0].subject_name
        if (matching[0].slot_type === 'lab') {
          for (let next = colIdx + 1; next < gridColumns.length; next++) {
            const nextCol = gridColumns[next]
            if (nextCol.type === 'break') break
            const nextMatch = daySlots.find((s) => {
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
          for (let s = 1; s < labSpan; s++) {
            labCovered.add(colIdx + s)
          }
        } else {
          dayPlan.push({ type: 'single', colIdx, slot: matching[0], col })
        }
      }

      plan[day] = dayPlan
    }

    return plan
  }, [gridColumns, slots])

  // Extract unique courses/instructors for the student's schedule
  // Uses faculty_name/faculty_email directly from the timetable slot data (no admin API needed)
  const courseMapping = useMemo(() => {
    const mapping = new Map<string, { code: string; name: string; faculty: string; facultyName: string; facultyEmail: string; slotType: string }>()
    slots?.forEach((s) => {
      if (s.course_code && s.faculty_id) {
        if (!mapping.has(s.course_code)) {
          mapping.set(s.course_code, {
            code: s.course_code,
            name: s.subject_name,
            faculty: s.faculty_id,
            facultyName: s.faculty_name || s.faculty_id,
            facultyEmail: s.faculty_email || '',
            slotType: s.slot_type,
          })
        }
      }
    })
    return Array.from(mapping.values())
  }, [slots])

  const hasData = slots && slots.length > 0

  return (
    <Box sx={{ pb: 6 }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', mb: 4, gap: 2 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 800, mb: 1, letterSpacing: '-0.02em' }}>My Timetable</Typography>
          <Typography variant="body1" color="text.secondary">Your weekly class schedule.</Typography>
        </Box>
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Tooltip title="Previous week">
            <IconButton
              onClick={() => setWeekStart((prev) => { const d = new Date(prev); d.setDate(d.getDate() - 7); return getWeekStart(d) })}
              sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 1 }}
            >
              <ChevronLeft size={18} />
            </IconButton>
          </Tooltip>
          <Typography variant="body2" sx={{ fontWeight: 700, minWidth: 140, textAlign: 'center', fontFamily: 'monospace' }}>
            Week of {weekStart}
          </Typography>
          <Tooltip title="Next week">
            <IconButton
              onClick={() => setWeekStart((prev) => { const d = new Date(prev); d.setDate(d.getDate() + 7); return getWeekStart(d) })}
              sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2, p: 1 }}
            >
              <ChevronRight size={18} />
            </IconButton>
          </Tooltip>
        </Stack>
      </Box>

      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '40vh' }}>
          <CircularProgress />
        </Box>
      ) : !hasData ? (
        <Box sx={{ border: '2px dashed', borderColor: 'divider', borderRadius: 4, p: 8, textAlign: 'center', bgcolor: alpha(theme.palette.text.disabled, 0.01) }}>
          <Calendar size={48} style={{ color: theme.palette.text.disabled, marginBottom: 16 }} />
          <Typography variant="h6" color="text.secondary" sx={{ fontWeight: 700, mb: 1 }}>No classes this week</Typography>
          <Typography variant="body2" color="text.disabled">No classes are scheduled for the week of {weekStart}.</Typography>
        </Box>
      ) : (
        <Box>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, lg: 8.5, xl: 9 }}>
              {/* Full Screen View button */}
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1.5, px: 0.5 }}>
                <Button
                  size="small"
                  variant="contained"
                  color="primary"
                  onClick={() => setFullMatrixOpen(true)}
                  startIcon={<Maximize2 size={14} />}
                  sx={{ borderRadius: 2, fontSize: '0.75rem', py: 0.4, px: 1.5, textTransform: 'none', fontWeight: 700, boxShadow: '0 4px 12px rgba(20, 184, 166, 0.25)' }}
                >
                  Full Screen View
                </Button>
              </Box>

              <TableContainer
                component={Paper}
                sx={{
                  borderRadius: 4,
                  overflowX: 'auto',
                  border: `1px solid ${theme.palette.divider}`,
                  boxShadow: '0 4px 24px rgba(0,0,0,0.03)',
                  WebkitOverflowScrolling: 'touch',
                }}
              >
            <Table sx={{ borderCollapse: 'collapse', minWidth: { xs: 650, sm: 800 } }}>
              <TableHead>
                <TableRow>
                  <TableCell
                    align="center"
                    sx={{
                      fontWeight: 800,
                      bgcolor: alpha(theme.palette.divider, 0.05),
                      borderBottom: `2px solid ${theme.palette.divider}`,
                      borderRight: `1px solid ${theme.palette.divider}`,
                      color: 'text.secondary',
                    }}
                  >
                    DAY / HR
                  </TableCell>
                  {gridColumns.map((col, idx) => (
                    <TableCell
                      key={idx}
                      align="center"
                      sx={{
                        fontWeight: 800,
                        bgcolor: alpha(theme.palette.divider, 0.05),
                        borderBottom: `2px solid ${theme.palette.divider}`,
                        borderRight: `1px solid ${theme.palette.divider}`,
                        whiteSpace: 'pre-line',
                      }}
                    >
                      {col.type === 'slot' ? (
                        <Box sx={{ py: 0.5 }}>
                          <Typography
                            variant="caption"
                            sx={{
                              fontWeight: 800,
                              display: 'block',
                              color: '#14B8A6',
                              mb: 0.5,
                            }}
                          >
                            {col.label}
                          </Typography>
                          <Typography
                            variant="body2"
                            sx={{ fontWeight: 800, fontSize: '0.75rem', color: 'text.secondary' }}
                          >
                            {col.timeRange}
                          </Typography>
                        </Box>
                      ) : (
                        <Box sx={{ py: 0.5 }}>
                          <Typography
                            variant="caption"
                            sx={{
                              fontWeight: 800,
                              display: 'block',
                              color: 'text.secondary',
                              mb: 0.5,
                            }}
                          >
                            BREAK
                          </Typography>
                          <Typography
                            variant="body2"
                            sx={{
                              fontWeight: 800,
                              fontSize: '0.75rem',
                              color: 'text.secondary',
                            }}
                          >
                            {col.timeRange}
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
                    <TableCell
                      align="center"
                      sx={{
                        fontWeight: 800,
                        bgcolor: alpha(theme.palette.divider, 0.03),
                        borderRight: `2px solid ${theme.palette.divider}`,
                        borderBottom: `1px solid ${theme.palette.divider}`,
                        width: 100,
                        fontSize: '0.85rem',
                        color: 'text.primary',
                      }}
                    >
                      {DAYS_SHORT[day] || day.substring(0, 3).toUpperCase()}
                    </TableCell>

                    {(renderPlan[day] || []).map((entry) => {
                      if (entry.type === 'break') {
                        if (dayIdx === 0) {
                          return (
                            <TableCell
                              key={`break-${entry.colIdx}`}
                              rowSpan={6}
                              align="center"
                              sx={{
                                fontWeight: 800,
                                bgcolor: alpha(theme.palette.divider, 0.04),
                                border: `1px solid ${theme.palette.divider}`,
                                borderTop: 'none',
                                borderBottom: 'none',
                                writingMode: 'vertical-rl',
                                textTransform: 'uppercase',
                                letterSpacing: '0.3em',
                                fontSize: '0.9rem',
                                color: 'text.secondary',
                                verticalAlign: 'middle',
                                py: 2,
                                userSelect: 'none',
                              }}
                            >
                              {entry.col?.label?.toUpperCase() || 'BREAK'}
                            </TableCell>
                          )
                        }
                        return null
                      }

                      if (entry.type === 'lab-skip') {
                        return null
                      }

                      const slot = entry.slot || null
                      const isLabGroup = entry.type === 'lab-start' && (entry.span || 1) > 1

                      return (
                        <TableCell
                          key={`cell-${entry.colIdx}`}
                          align="center"
                          colSpan={isLabGroup ? entry.span : 1}
                          onClick={() => slot && setDetailSlot(slot)}
                          sx={{
                            cursor: slot ? 'pointer' : 'default',
                            borderRight: `1px solid ${theme.palette.divider}`,
                            borderBottom: `1px solid ${theme.palette.divider}`,
                            p: 1.5,
                            height: 75,
                            transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                            bgcolor: slot
                              ? alpha(theme.palette.primary.main, 0.01)
                              : 'transparent',
                            ...(isLabGroup && {
                              bgcolor: '#f7fee7',
                              border: `1px solid #84cc16`,
                              borderRadius: 0,
                            }),
                            '&:hover': {
                              bgcolor: slot
                                ? alpha(theme.palette.primary.main, 0.06)
                                : alpha(theme.palette.action.hover, 0.6),
                              '& .cell-subject': { transform: 'scale(1.05)' },
                            },
                          }}
                        >
                          {slot ? (() => {
                            const isLab = slot.slot_type === 'lab'
                            return (
                              <Box>
                                <Typography
                                  className="cell-subject"
                                  variant="subtitle2"
                                  sx={{
                                    fontWeight: 800,
                                    color: isLab ? '#84cc16' : '#14B8A6',
                                    fontSize: isLabGroup ? '1.1rem' : '1rem',
                                    letterSpacing: '0.03em',
                                    transition: 'transform 0.2s ease-in-out',
                                  }}
                                >
                                  {getSubjectShortName(slot.subject_name, slot.course_code)}
                                </Typography>
                                {isLabGroup && (
                                  <Typography
                                    variant="caption"
                                    sx={{ display: 'block', color: '#84cc16', fontWeight: 700, fontSize: '0.7rem', mt: 0.3 }}
                                  >
                                    {entry.span}h Lab
                                  </Typography>
                                )}
                              </Box>
                            )
                          })() : (
                            <Typography
                              variant="caption"
                              sx={{ color: 'text.disabled', fontWeight: 600, opacity: 0.5 }}
                            >
                              —
                            </Typography>
                          )}
                        </TableCell>
                      )
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
            </Grid>

            {/* Instructors Panel - RIGHT side */}
            {courseMapping.length > 0 && (
              <Grid size={{ xs: 12, lg: 3.5, xl: 3 }}>
                <Box sx={{
                  p: 2.5,
                  borderRadius: 4,
                  bgcolor: alpha(theme.palette.divider, 0.03),
                  border: `1px solid ${theme.palette.divider}`,
                  display: 'flex',
                  flexDirection: 'column',
                  position: { lg: 'sticky' },
                  top: { lg: 85 },
                  maxHeight: { xs: 450, lg: 'calc(100vh - 120px)' },
                  boxShadow: '0 4px 20px rgba(0,0,0,0.02)'
                }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, mb: 2 }}>
                    Instructors ({courseMapping.length})
                  </Typography>
                  <Stack spacing={1.2} sx={{
                    overflowY: 'auto',
                    flex: 1,
                    pr: 0.5,
                    '&::-webkit-scrollbar': { width: '4px' },
                    '&::-webkit-scrollbar-thumb': { background: alpha(theme.palette.text.primary, 0.1), borderRadius: '4px' },
                  }}>
                    {courseMapping.map((course) => (
                      <Box
                        key={course.code}
                        sx={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 1.5,
                          p: 1.25,
                          bgcolor: 'background.paper',
                          borderRadius: 3,
                          border: '1.5px solid',
                          borderColor: 'divider',
                          boxShadow: '0 2px 10px rgba(0,0,0,0.02)',
                        }}
                      >
                        <Box sx={{ p: 1, borderRadius: 2, bgcolor: course.slotType === 'lab' ? '#ecfccb' : alpha('#14B8A6', 0.1), color: course.slotType === 'lab' ? '#65a30d' : '#0f766e', fontWeight: 800, fontSize: '0.75rem', minWidth: 44, textAlign: 'center', flexShrink: 0 }}>
                          {course.code}
                        </Box>
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Typography variant="body2" noWrap sx={{ fontWeight: 700, lineHeight: 1.2, mb: 0.3 }}>
                            {course.name}
                          </Typography>
                          <Stack direction="row" spacing={0.5} alignItems="center">
                            <Typography variant="caption" noWrap sx={{ fontWeight: 600, color: 'text.secondary' }}>
                              Instructor: {course.facultyName}
                            </Typography>
                            {course.facultyEmail && (
                              <Tooltip title={course.facultyEmail} arrow placement="top">
                                <IconButton size="small" sx={{ p: 0, color: 'text.secondary' }}>
                                  <Info size={14} />
                                </IconButton>
                              </Tooltip>
                            )}
                          </Stack>
                        </Box>
                      </Box>
                    ))}
                  </Stack>
                </Box>
              </Grid>
            )}
          </Grid>
        </Box>
      )}

      <Dialog open={Boolean(detailSlot)} onClose={() => setDetailSlot(null)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 4, p: 1 } }}>
        {detailSlot && (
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
                <BookOpen size={20} />
              </Box>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 800 }}>
                  Slot details
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                  {detailSlot.section_id}
                </Typography>
              </Box>
            </DialogTitle>

            <DialogContent sx={{ py: 2 }}>
              <Stack spacing={2.5}>
                <Box>
                  <Typography
                    variant="caption"
                    color="text.disabled"
                    sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}
                  >
                    SUBJECT
                  </Typography>
                  <Typography variant="body1" sx={{ fontWeight: 800 }}>
                    {detailSlot.subject_name}
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, mb: 1, color: 'primary.main' }}>
                    {detailSlot.course_code}
                  </Typography>
                  {detailSlot.slot_type === 'lab' ? (
                    <Chip
                      size="small"
                      label="Practical / Lab Class"
                      color="secondary"
                      variant="outlined"
                      sx={{ fontWeight: 700, fontSize: '0.7rem', height: 20 }}
                    />
                  ) : (
                    <Chip
                      size="small"
                      label="Theory / Lecture Class"
                      color="primary"
                      variant="outlined"
                      sx={{ fontWeight: 700, fontSize: '0.7rem', height: 20 }}
                    />
                  )}
                </Box>

                <Grid container spacing={2}>
                  <Grid size={6}>
                    <Typography
                      variant="caption"
                      color="text.disabled"
                      sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}
                    >
                      SCHEDULE
                    </Typography>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Clock size={16} color={theme.palette.text.secondary} />
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {formatTime(detailSlot.start_time)} - {formatTime(detailSlot.end_time)}
                      </Typography>
                    </Stack>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ fontWeight: 600, display: 'block', mt: 0.5 }}
                    >
                      {DAYS[detailSlot.day_of_week - 1]}
                    </Typography>
                  </Grid>

                  <Grid size={6}>
                    <Typography
                      variant="caption"
                      color="text.disabled"
                      sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}
                    >
                      ROOM
                    </Typography>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <MapPin size={16} color={theme.palette.text.secondary} />
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {detailSlot.room_id || 'N/A'}
                      </Typography>
                    </Stack>
                  </Grid>
                </Grid>

                {detailSlot.faculty_id && (
                  <Box>
                    <Typography
                      variant="caption"
                      color="text.disabled"
                      sx={{ fontWeight: 700, display: 'block', mb: 1 }}
                    >
                      ASSIGNED FACULTY
                    </Typography>
                    <Stack direction="row" spacing={1.5} alignItems="center">
                      <Avatar
                        sx={{
                          width: 36,
                          height: 36,
                          fontSize: '0.95rem',
                          fontWeight: 700,
                          bgcolor: theme.palette.secondary?.main || theme.palette.primary.main,
                          color: theme.palette.primary.contrastText,
                        }}
                      >
                        {(detailSlot.faculty_name || detailSlot.faculty_id).charAt(0).toUpperCase()}
                      </Avatar>
                      <Box sx={{ minWidth: 0 }}>
                        <Stack direction="row" spacing={0.5} alignItems="center">
                          <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>
                            {detailSlot.faculty_name || detailSlot.faculty_id}
                          </Typography>
                          {detailSlot.faculty_email && (
                            <Tooltip title={detailSlot.faculty_email} arrow placement="top">
                              <IconButton size="small" sx={{ p: 0, color: 'text.secondary' }}>
                                <Info size={14} />
                              </IconButton>
                            </Tooltip>
                          )}
                        </Stack>
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ display: 'block', fontSize: '0.75rem' }}
                        >
                          Primary Instructor
                        </Typography>
                      </Box>
                    </Stack>
                  </Box>
                )}
              </Stack>
            </DialogContent>

            <DialogActions sx={{ p: 2, display: 'flex', justifyContent: 'flex-end' }}>
              <Button
                onClick={() => setDetailSlot(null)}
                variant="contained"
                sx={{ borderRadius: 2.5, px: 3 }}
              >
                Close
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* Full Screen Matrix Dialog */}
      <Dialog
        fullScreen
        open={fullMatrixOpen}
        onClose={() => setFullMatrixOpen(false)}
        PaperProps={{ sx: { bgcolor: 'background.default', m: 0, width: '100vw', height: '100vh', maxWidth: 'none', maxHeight: 'none', borderRadius: 0 } }}
      >
        <Box sx={{ px: 2.5, py: 1.25, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', flexShrink: 0 }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Typography variant="h6" sx={{ fontWeight: 800 }}>
              My Timetable — Week of {weekStart}
            </Typography>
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
                  <TableCell align="center" sx={{ fontWeight: 800, bgcolor: alpha(theme.palette.divider, 0.05), borderRight: `2px solid ${theme.palette.divider}`, width: '80px', p: 0.5 }}>
                    DAY / HR
                  </TableCell>
                  {gridColumns.map((col, idx) => (
                    <TableCell key={idx} align="center" sx={{ fontWeight: 800, bgcolor: alpha(theme.palette.divider, 0.05), borderRight: `1px solid ${theme.palette.divider}`, p: 0.5 }}>
                      <Typography variant="caption" sx={{ fontWeight: 800, display: 'block', color: '#14B8A6', fontSize: '0.75rem' }}>
                        {col.label}
                      </Typography>
                      <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.68rem', color: 'text.secondary', display: 'block' }}>
                        {col.timeRange}
                      </Typography>
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody sx={{ flex: 1 }}>
                {DAYS.map((day, dayIdx) => (
                  <TableRow key={day} sx={{ height: 'calc((100vh - 95px) / 6)' }}>
                    <TableCell align="center" sx={{ fontWeight: 800, bgcolor: alpha(theme.palette.divider, 0.03), borderRight: `2px solid ${theme.palette.divider}`, width: '80px', p: 0.5, fontSize: '0.8rem' }}>
                      {DAYS_SHORT[day] || day.substring(0, 3).toUpperCase()}
                    </TableCell>
                    {(renderPlan[day] || []).map((entry) => {
                      if (entry.type === 'break') {
                        if (dayIdx === 0) {
                          return (
                            <TableCell key={`fs-break-${entry.colIdx}`} rowSpan={6} align="center" sx={{ fontWeight: 800, bgcolor: alpha(theme.palette.divider, 0.04), border: `1px solid ${theme.palette.divider}`, writingMode: 'vertical-rl', letterSpacing: '0.3em', color: 'text.secondary', p: 0.5, fontSize: '0.8rem' }}>
                              {entry.col?.label?.toUpperCase() || 'BREAK'}
                            </TableCell>
                          )
                        }
                        return null
                      }
                      if (entry.type === 'lab-skip') return null
                      const slot = entry.slot || null
                      const isLabGroup = entry.type === 'lab-start' && (entry.span || 1) > 1
                      return (
                        <TableCell key={`fs-cell-${entry.colIdx}`} align="center" colSpan={isLabGroup ? entry.span : 1} onClick={() => slot && setDetailSlot(slot)} sx={{ p: 0.75, borderRight: `1px solid ${theme.palette.divider}`, borderBottom: `1px solid ${theme.palette.divider}`, verticalAlign: 'middle', cursor: slot ? 'pointer' : 'default' }}>
                          {slot ? (
                            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                              <Typography variant="subtitle2" sx={{ fontWeight: 800, color: isLabGroup ? '#84cc16' : '#14B8A6', fontSize: '0.85rem', lineHeight: 1.2 }}>
                                {getSubjectShortName(slot.subject_name, slot.course_code)}
                              </Typography>
                              <Typography variant="caption" sx={{ fontSize: '0.68rem', color: 'text.secondary', fontWeight: 600, mt: 0.3 }}>
                                R: {slot.room_id || 'N/A'}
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

export default StudentTimetable
