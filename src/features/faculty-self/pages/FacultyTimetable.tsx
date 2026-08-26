import { useState, useMemo } from 'react'
import {
  Box, Typography, Card, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, alpha, useTheme, Button, Dialog, DialogTitle, DialogContent, DialogActions, CircularProgress
} from '@mui/material'
import { BookOpen } from 'lucide-react'
import { motion } from 'framer-motion'
import { useFacultyTimetable } from '../hooks/useFaculty'

interface SlotData {
  subject: string
  subText?: string
  facultyRoom: string
  isLab?: boolean
  isSpecial?: boolean
  colSpan?: number
}

interface TimetableRow {
  day: string
  slots: Record<string, SlotData>
}

const PERIOD_HEADERS = [
  { name: 'Period 1', time: '09:30  -  10:20', isPeriod: true },
  { name: 'Period 2', time: '10:20  -  11:10', isPeriod: true },
  { name: 'BREAK', time: '11:10  -  11:20', isBreak: true },
  { name: 'Period 3', time: '11:20  -  12:10', isPeriod: true },
  { name: 'BREAK', time: '12:10  -  12:50', isBreak: true },
  { name: 'Period 4', time: '12:50  -  13:50', isPeriod: true },
  { name: 'Period 5', time: '13:50  -  14:50', isPeriod: true },
  { name: 'Period 6', time: '14:50  -  15:50', isPeriod: true }
]

const FacultyTimetable = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const [selectedSlot, setSelectedSlot] = useState<SlotData | null>(null)

  const { data: rawSlots = [], isLoading } = useFacultyTimetable()

  // Teaching periods only, with parsed minutes for time-range matching
  const TEACHING_PERIODS = useMemo(
    () =>
      PERIOD_HEADERS.filter((p) => p.isPeriod).map((p, i) => {
        const [start, end] = p.time.split('-').map((t) => t.trim())
        return { key: `p${i + 1}`, label: p.name, start, end }
      }),
    []
  )

  const toMinutes = (hhmm?: string | null) => {
    if (!hhmm) return null
    const m = /^(\d{1,2}):(\d{2})/.exec(hhmm)
    return m ? Number(m[1]) * 60 + Number(m[2]) : null
  }

  // eslint-disable-next-line react-hooks/preserve-manual-memoization
  const TIMETABLE_DATA = useMemo(() => {
    const dayMap: Record<string, TimetableRow> = {}

    const dayOrder = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']
    const shortDay: Record<string, string> = {
      monday: 'MON', tuesday: 'TUE', wednesday: 'WED',
      thursday: 'THU', friday: 'FRI', saturday: 'SAT',
    }

    for (const slot of rawSlots as any[]) {
      const day = slot.day_of_week?.toLowerCase()
      if (!day || !dayOrder.includes(day)) continue
      if (!dayMap[day]) {
        dayMap[day] = { day: shortDay[day], slots: {} }
      }

      // Place by matching the slot's start time against period windows,
      // falling back to the API-provided period number.
      const startMin = toMinutes(slot.start_time)
      let target = TEACHING_PERIODS.find((p) => {
        const ps = toMinutes(p.start)
        const pe = toMinutes(p.end)
        return startMin != null && ps != null && pe != null && startMin >= ps && startMin < pe
      })
      if (!target && slot.period_number >= 1 && slot.period_number <= TEACHING_PERIODS.length) {
        target = TEACHING_PERIODS[slot.period_number - 1]
      }
      if (!target) continue

      const subText = slot.slot_type === 'lab' ? 'Lab' : undefined
      const facultyRoom = `R: ${slot.room_id || 'N/A'}`

      const slotData: SlotData = {
        subject: slot.subject_code || slot.course_code || 'N/A',
        subText,
        facultyRoom,
        isLab: slot.slot_type === 'lab',
        colSpan: slot.slot_type === 'lab' ? 2 : 1,
      }
      dayMap[day].slots[target.key] = slotData
    }

    return dayOrder.filter(d => dayMap[d]).map(d => dayMap[d])
  }, [rawSlots, TEACHING_PERIODS])

  const borderClr = isDark ? alpha('#fff', 0.1) : '#e6edf5'
  const breakBg = isDark ? alpha('#fff', 0.02) : '#ffffff'
  const breakTextColor = isDark ? '#94a3b8' : '#64748b'
  const tealPrimary = '#0d9488'

  const renderSlotCell = (slot?: SlotData, key?: string) => {
    if (!slot) return null

    if (slot.isLab) {
      return (
        <TableCell
          key={key}
          colSpan={slot.colSpan || 1}
          align="center"
          onClick={() => setSelectedSlot(slot)}
          sx={{
            p: 1.5,
            borderRight: `1px solid ${borderClr}`,
            borderBottom: `1px solid ${borderClr}`,
            bgcolor: isDark ? 'rgba(163, 230, 53, 0.06)' : 'rgba(236, 252, 203, 0.45)',
            border: `1.5px solid ${isDark ? 'rgba(163, 230, 53, 0.3)' : '#d9f99d'}`,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
            '&:hover': {
              bgcolor: isDark ? 'rgba(163, 230, 53, 0.12)' : 'rgba(236, 252, 203, 0.85)',
              transform: 'scale(0.995)'
            }
          }}
        >
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 0.5 }}>
            <Typography sx={{ fontWeight: 800, color: isDark ? '#bef264' : '#65a30d', fontSize: '1rem', letterSpacing: '-0.01em' }}>
              {slot.subject}
            </Typography>
            {slot.subText && (
              <Typography sx={{ fontSize: '0.72rem', color: isDark ? '#a3e635' : '#84cc16', fontWeight: 600 }}>
                {slot.subText}
              </Typography>
            )}
            <Box
              sx={{
                px: 1.25,
                py: 0.25,
                borderRadius: 99,
                bgcolor: isDark ? 'rgba(255,255,255,0.06)' : '#fff',
                border: `1px solid ${isDark ? 'rgba(163, 230, 53, 0.3)' : '#d9f99d'}`,
                display: 'inline-flex',
                alignItems: 'center'
              }}
            >
              <Typography sx={{ fontSize: '0.68rem', color: isDark ? '#bef264' : '#65a30d', fontWeight: 600 }}>
                {slot.facultyRoom}
              </Typography>
            </Box>
          </Box>
        </TableCell>
      )
    }

    if (slot.isSpecial) {
      return (
        <TableCell
          key={key}
          colSpan={slot.colSpan || 1}
          align="center"
          onClick={() => setSelectedSlot(slot)}
          sx={{
            p: 1.5,
            borderRight: `1px solid ${borderClr}`,
            borderBottom: `1px solid ${borderClr}`,
            bgcolor: isDark ? 'rgba(20, 184, 166, 0.08)' : 'rgba(204, 251, 241, 0.3)',
            cursor: 'pointer',
            transition: 'all 0.15s ease',
            '&:hover': {
              bgcolor: isDark ? 'rgba(20, 184, 166, 0.15)' : 'rgba(204, 251, 241, 0.6)'
            }
          }}
        >
          <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 0.5 }}>
            <Typography sx={{ fontWeight: 800, color: tealPrimary, fontSize: '0.95rem' }}>
              {slot.subject}
            </Typography>
            <Box
              sx={{
                px: 1.2,
                py: 0.25,
                borderRadius: 99,
                bgcolor: isDark ? 'rgba(255,255,255,0.04)' : '#f8fafc',
                border: `1px solid ${borderClr}`,
                display: 'inline-flex',
                alignItems: 'center'
              }}
            >
              <Typography sx={{ fontSize: '0.68rem', color: 'text.secondary', fontWeight: 600 }}>
                {slot.facultyRoom}
              </Typography>
            </Box>
          </Box>
        </TableCell>
      )
    }

    return (
      <TableCell
        key={key}
        colSpan={slot.colSpan || 1}
        align="center"
        onClick={() => setSelectedSlot(slot)}
        sx={{
          p: 1.5,
          borderRight: `1px solid ${borderClr}`,
          borderBottom: `1px solid ${borderClr}`,
          cursor: 'pointer',
          transition: 'all 0.15s ease',
          '&:hover': {
            bgcolor: isDark ? 'rgba(255,255,255,0.03)' : '#f8fafc'
          }
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 0.5 }}>
          <Typography sx={{ fontWeight: 800, color: tealPrimary, fontSize: '0.95rem' }}>
            {slot.subject}
          </Typography>
          <Box
            sx={{
              px: 1.2,
              py: 0.25,
              borderRadius: 99,
              bgcolor: isDark ? 'rgba(255,255,255,0.04)' : '#f8fafc',
              border: `1px solid ${borderClr}`,
              display: 'inline-flex',
              alignItems: 'center'
            }}
          >
            <Typography sx={{ fontSize: '0.68rem', color: 'text.secondary', fontWeight: 600 }}>
              {slot.facultyRoom}
            </Typography>
          </Box>
        </Box>
      </TableCell>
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
      {/* ── Page Header ─────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
            Class Timetable
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Master schedule for all academic lectures, laboratories, and breaks.
          </Typography>
        </Box>
      </Box>

      {/* ── Exact Screenshot Timetable Table ─────────────────────────── */}
      <TableContainer
        component={Card}
        sx={{
          borderRadius: 4,
          boxShadow: isDark ? '0 10px 30px rgba(0,0,0,0.5)' : '0 4px 20px rgba(0,0,0,0.03)',
          border: `1px solid ${borderClr}`,
          overflowX: 'auto',
          bgcolor: isDark ? '#121212' : '#ffffff'
        }}
      >
        <Table sx={{ minWidth: 950, borderCollapse: 'separate', borderSpacing: 0 }}>
          {/* Header */}
          <TableHead>
            <TableRow>
              <TableCell
                align="center"
                sx={{
                  fontWeight: 800,
                  fontSize: '0.8rem',
                  color: 'text.secondary',
                  borderRight: `1px solid ${borderClr}`,
                  borderBottom: `2px solid ${borderClr}`,
                  py: 2,
                  px: 2,
                  width: 90,
                  bgcolor: isDark ? alpha('#fff', 0.02) : '#ffffff'
                }}
              >
                DAY / HR
              </TableCell>

              {PERIOD_HEADERS.map((h, i) => (
                <TableCell
                  key={i}
                  align="center"
                  sx={{
                    borderRight: `1px solid ${borderClr}`,
                    borderBottom: `2px solid ${borderClr}`,
                    py: 1.75,
                    px: 1.5,
                    bgcolor: isDark ? alpha('#fff', 0.02) : '#ffffff',
                    minWidth: h.isBreak ? 90 : 120
                  }}
                >
                  <Typography
                    sx={{
                      fontWeight: 700,
                      fontSize: '0.75rem',
                      color: h.isPeriod ? tealPrimary : 'text.secondary',
                      textTransform: h.isBreak ? 'uppercase' : 'none',
                      letterSpacing: h.isBreak ? 0.8 : 0,
                      mb: 0.25
                    }}
                  >
                    {h.name}
                  </Typography>
                  <Typography
                    sx={{
                      fontWeight: 800,
                      fontSize: '0.75rem',
                      color: 'text.primary',
                      letterSpacing: '-0.01em'
                    }}
                  >
                    {h.time}
                  </Typography>
                </TableCell>
              ))}
            </TableRow>
          </TableHead>

          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={9} align="center" sx={{ py: 8 }}>
                  <CircularProgress size={28} />
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>Loading timetable...</Typography>
                </TableCell>
              </TableRow>
            ) : TIMETABLE_DATA.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} align="center" sx={{ py: 8 }}>
                  <Typography variant="body2" color="text.secondary">No timetable data available</Typography>
                </TableCell>
              </TableRow>
            ) : (
            TIMETABLE_DATA.map((row: TimetableRow, rIdx: number) => (
              <TableRow key={row.day}>
                {/* Day Label */}
                <TableCell
                  align="center"
                  sx={{
                    fontWeight: 800,
                    fontSize: '0.82rem',
                    color: 'text.primary',
                    borderRight: `1px solid ${borderClr}`,
                    borderBottom: `1px solid ${borderClr}`,
                    bgcolor: isDark ? alpha('#fff', 0.015) : '#ffffff',
                    width: 90
                  }}
                >
                  {row.day}
                </TableCell>

                {/* Periods 1 & 2 */}
                {row.slots.p1p2 ? (
                  renderSlotCell(row.slots.p1p2, 'p1p2')
                ) : (
                  <>
                    {renderSlotCell(row.slots.p1, 'p1')}
                    {renderSlotCell(row.slots.p2, 'p2')}
                  </>
                )}

                {/* BIO BREAK Spanning 6 Rows */}
                {rIdx === 0 && (
                  <TableCell
                    rowSpan={6}
                    align="center"
                    sx={{
                      bgcolor: breakBg,
                      borderRight: `1px solid ${borderClr}`,
                      borderBottom: `1px solid ${borderClr}`,
                      p: 0,
                      width: 90,
                      verticalAlign: 'middle',
                      textAlign: 'center'
                    }}
                  >
                    <Typography
                      sx={{
                        writingMode: 'vertical-rl',
                        transform: 'rotate(180deg)',
                        letterSpacing: 6,
                        fontWeight: 800,
                        fontSize: '0.8rem',
                        color: breakTextColor,
                        textTransform: 'uppercase',
                        mx: 'auto'
                      }}
                    >
                      BIO BREAK
                    </Typography>
                  </TableCell>
                )}

                {/* Period 3 */}
                {renderSlotCell(row.slots.p3, 'p3')}

                {/* LUNCH BREAK Spanning 6 Rows */}
                {rIdx === 0 && (
                  <TableCell
                    rowSpan={6}
                    align="center"
                    sx={{
                      bgcolor: breakBg,
                      borderRight: `1px solid ${borderClr}`,
                      borderBottom: `1px solid ${borderClr}`,
                      p: 0,
                      width: 100,
                      verticalAlign: 'middle',
                      textAlign: 'center'
                    }}
                  >
                    <Typography
                      sx={{
                        writingMode: 'vertical-rl',
                        transform: 'rotate(180deg)',
                        letterSpacing: 6,
                        fontWeight: 800,
                        fontSize: '0.8rem',
                        color: breakTextColor,
                        textTransform: 'uppercase',
                        mx: 'auto'
                      }}
                    >
                      LUNCH BREAK
                    </Typography>
                  </TableCell>
                )}

                {/* Periods 4, 5, 6 */}
                {row.slots.p4p5p6 ? (
                  renderSlotCell(row.slots.p4p5p6, 'p4p5p6')
                ) : (
                  <>
                    {renderSlotCell(row.slots.p4, 'p4')}
                    {renderSlotCell(row.slots.p5, 'p5')}
                    {renderSlotCell(row.slots.p6, 'p6')}
                  </>
                )}
              </TableRow>
            ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {/* ── Slot Detail Dialog ───────────────────────────────────────── */}
      <Dialog
        open={Boolean(selectedSlot)}
        onClose={() => setSelectedSlot(null)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3, p: 1 } }}
      >
        {selectedSlot && (
          <>
            <DialogTitle sx={{ pb: 1, display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Box sx={{ p: 1, borderRadius: 2, bgcolor: alpha(tealPrimary, 0.1), color: tealPrimary, display: 'flex' }}>
                <BookOpen size={20} />
              </Box>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 800 }}>
                  {selectedSlot.subject}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {selectedSlot.subText || 'Theory Lecture'}
                </Typography>
              </Box>
            </DialogTitle>
            <DialogContent sx={{ py: 2 }}>
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ p: 2, borderRadius: 2, bgcolor: alpha(theme.palette.text.primary, 0.03), border: `1px solid ${borderClr}` }}>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5, fontWeight: 700 }}>
                    FACULTY & ROOM ASSIGNMENT
                  </Typography>
                  <Typography variant="body1" sx={{ fontWeight: 700 }}>
                    {selectedSlot.facultyRoom}
                  </Typography>
                </Box>
              </Box>
            </DialogContent>
            <DialogActions sx={{ p: 2 }}>
              <Button onClick={() => setSelectedSlot(null)} variant="contained" sx={{ borderRadius: 2, px: 3, bgcolor: tealPrimary }}>
                Close
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </Box>
  )
}

export default FacultyTimetable
