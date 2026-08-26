import { useState, useMemo } from 'react'
import {
  Box, Typography, Chip, Stack, CircularProgress, Table, TableHead, TableBody,
  TableRow, TableCell, TableContainer, Paper, Dialog, DialogTitle, DialogContent,
  DialogActions, Button, alpha, useTheme, IconButton, Tooltip,
} from '@mui/material'
import { ChevronLeft, ChevronRight, Calendar, Clock, MapPin, BookOpen, User } from 'lucide-react'
import { useStudentTimetable } from '../hooks/useStudent'
import { getSubjectShortName } from '@shared/lib/subjectUtils'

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

interface SlotDetail {
  id: number
  course_code: string
  subject_name: string
  faculty_id: string
  section_id: string
  room_id: string | null
  day_of_week: number
  start_time: string
  end_time: string
  slot_type: string
}

const StudentTimetable = () => {
  const theme = useTheme()
  const [weekStart, setWeekStart] = useState(getWeekStart(new Date()))
  const { data: slots, isLoading } = useStudentTimetable(weekStart)
  const [detailSlot, setDetailSlot] = useState<SlotDetail | null>(null)

  const timeSlots = useMemo(() => {
    if (!slots) return []
    const map = new Map<string, { start: string; end: string }>()
    slots.forEach((s) => {
      const key = `${s.start_time}-${s.end_time}`
      if (!map.has(key)) map.set(key, { start: s.start_time, end: s.end_time })
    })
    return Array.from(map.values()).sort((a, b) => a.start.localeCompare(b.start))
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
        <TableContainer
          component={Paper}
          sx={{ borderRadius: 4, overflow: 'hidden', border: `1px solid ${theme.palette.divider}`, boxShadow: '0 4px 24px rgba(0,0,0,0.03)' }}
        >
          <Table sx={{ borderCollapse: 'collapse', minWidth: 700 }}>
            <TableHead>
              <TableRow>
                <TableCell
                  align="center"
                  sx={{ fontWeight: 800, bgcolor: alpha(theme.palette.divider, 0.05), borderBottom: `2px solid ${theme.palette.divider}`, borderRight: `1px solid ${theme.palette.divider}`, color: 'text.secondary', fontSize: '0.75rem' }}
                >
                  DAY
                </TableCell>
                {timeSlots.map((ts, idx) => (
                  <TableCell
                    key={idx}
                    align="center"
                    sx={{ fontWeight: 800, bgcolor: alpha(theme.palette.divider, 0.05), borderBottom: `2px solid ${theme.palette.divider}`, borderRight: `1px solid ${theme.palette.divider}` }}
                  >
                    <Typography variant="body2" sx={{ fontWeight: 700, fontFamily: 'monospace', color: 'primary.main' }}>
                      {formatTime(ts.start)} - {formatTime(ts.end)}
                    </Typography>
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {DAYS.map((day) => {
                const dayNum = DAY_MAP[day]
                const daySlots = slots?.filter((s) => s.day_of_week === dayNum) || []

                return (
                  <TableRow key={day}>
                    <TableCell
                      align="center"
                      sx={{ fontWeight: 800, bgcolor: alpha(theme.palette.divider, 0.03), borderRight: `2px solid ${theme.palette.divider}`, borderBottom: `1px solid ${theme.palette.divider}`, width: 70, fontSize: '0.85rem', color: 'text.primary' }}
                    >
                      {DAYS_SHORT[day] || day.substring(0, 3).toUpperCase()}
                    </TableCell>
                    {timeSlots.map((ts, idx) => {
                      const slot = daySlots.find((s) => s.start_time === ts.start && s.end_time === ts.end)
                      const isLab = slot?.course_code?.toLowerCase().includes('lab') || slot?.slot_type === 'lab'

                      return (
                        <TableCell
                          key={idx}
                          align="center"
                          onClick={() => slot && setDetailSlot(slot)}
                          sx={{
                            cursor: slot ? 'pointer' : 'default',
                            borderRight: `1px solid ${theme.palette.divider}`,
                            borderBottom: `1px solid ${theme.palette.divider}`,
                            p: 1.5,
                            height: 80,
                            transition: 'all 0.2s',
                            bgcolor: slot ? alpha(isLab ? theme.palette.secondary.main : theme.palette.primary.main, 0.02) : 'transparent',
                            '&:hover': slot ? { bgcolor: alpha(isLab ? theme.palette.secondary.main : theme.palette.primary.main, 0.08) } : {},
                          }}
                        >
                          {slot ? (
                            <Box>
                              <Typography
                                variant="subtitle2"
                                sx={{ fontWeight: 800, fontSize: '0.9rem', color: isLab ? 'secondary.main' : 'primary.main', letterSpacing: '0.02em', lineHeight: 1.2 }}
                              >
                                {getSubjectShortName(slot.subject_name, slot.course_code)}
                              </Typography>
                              <Stack direction="row" spacing={0.5} justifyContent="center" sx={{ mt: 0.5, flexWrap: 'wrap' }}>
                                {slot.room_id && (
                                  <Chip
                                    size="small"
                                    label={slot.room_id}
                                    variant="filled"
                                    sx={{ height: 16, fontSize: '0.6rem', fontWeight: 600, bgcolor: alpha(theme.palette.text.secondary, 0.05), color: 'text.secondary' }}
                                  />
                                )}
                              </Stack>
                            </Box>
                          ) : (
                            <Typography variant="caption" sx={{ color: 'text.disabled', fontWeight: 500, opacity: 0.4 }}>—</Typography>
                          )}
                        </TableCell>
                      )
                    })}
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Dialog open={Boolean(detailSlot)} onClose={() => setDetailSlot(null)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 4, p: 1 } }}>
        {detailSlot && (
          <>
            <DialogTitle sx={{ pb: 1, display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Box sx={{ p: 1, borderRadius: 2.5, bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main', display: 'flex' }}>
                <BookOpen size={20} />
              </Box>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 800 }}>{detailSlot.subject_name}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>{detailSlot.course_code}</Typography>
              </Box>
            </DialogTitle>
            <DialogContent sx={{ py: 2 }}>
              <Stack spacing={2.5}>
                <Box>
                  <Typography variant="caption" color="text.disabled" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>COURSE</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 800 }}>{detailSlot.subject_name}</Typography>
                  <Typography variant="body2" color="primary.main" sx={{ fontWeight: 700 }}>{detailSlot.course_code}</Typography>
                  <Chip
                    size="small"
                    label={detailSlot.slot_type === 'lab' ? 'Lab' : detailSlot.slot_type === 'regular' ? 'Lecture' : detailSlot.slot_type || 'Regular'}
                    color={detailSlot.slot_type === 'lab' ? 'secondary' : 'primary'}
                    variant="outlined"
                    sx={{ fontWeight: 700, fontSize: '0.7rem', height: 20, mt: 0.5 }}
                  />
                </Box>
                <Box>
                  <Typography variant="caption" color="text.disabled" sx={{ fontWeight: 700, display: 'block', mb: 1 }}>SCHEDULE</Typography>
                  <Stack spacing={1.5}>
                    <Stack direction="row" spacing={1.5} alignItems="center">
                      <Calendar size={16} color={theme.palette.text.secondary} />
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{DAYS[detailSlot.day_of_week - 1]}</Typography>
                    </Stack>
                    <Stack direction="row" spacing={1.5} alignItems="center">
                      <Clock size={16} color={theme.palette.text.secondary} />
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{formatTime(detailSlot.start_time)} - {formatTime(detailSlot.end_time)}</Typography>
                    </Stack>
                    <Stack direction="row" spacing={1.5} alignItems="center">
                      <MapPin size={16} color={theme.palette.text.secondary} />
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{detailSlot.room_id || 'N/A'}</Typography>
                    </Stack>
                  </Stack>
                </Box>
                {detailSlot.faculty_id && (
                  <Box>
                    <Typography variant="caption" color="text.disabled" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>FACULTY</Typography>
                    <Stack direction="row" spacing={1.5} alignItems="center">
                      <User size={16} color={theme.palette.text.secondary} />
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{detailSlot.faculty_id}</Typography>
                    </Stack>
                  </Box>
                )}
                <Box>
                  <Typography variant="caption" color="text.disabled" sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}>SECTION</Typography>
                  <Typography variant="body1" sx={{ fontWeight: 700 }}>{detailSlot.section_id}</Typography>
                </Box>
              </Stack>
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
              <Button onClick={() => setDetailSlot(null)} variant="contained" sx={{ borderRadius: 2.5, px: 3 }}>Close</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  )
}

export default StudentTimetable
