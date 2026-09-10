import { useState, useMemo } from 'react'
import {
  Box, Typography, Dialog, DialogContent, IconButton, Tab, Tabs,
  LinearProgress, CircularProgress, alpha, useTheme,
} from '@mui/material'
import { Clock, MapPin, Zap, X } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { useFacultySessionHistory, useFacultyAttendanceSummary, useFacultyTimetable } from '../hooks/useFaculty'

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

const fmtTime = (iso?: string) => iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--'
const fmtDate = (iso?: string) => iso ? new Date(iso).toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }) : '--'

const normalizeRoom = (room: string | null | undefined): string => {
  if (!room) return ''
  const cleaned = String(room).replace(/^(room|ROOM)[_\-]*/i, '').trim()
  return cleaned ? `Room ${cleaned}` : ''
}

interface FacultySessionDetailModalProps {
  open: boolean
  sessionId: string | null
  onClose: () => void
}

const FacultySessionDetailModal = ({ open, sessionId, onClose }: FacultySessionDetailModalProps) => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const headerBg = isDark ? alpha('#fff', 0.02) : '#fafbfc'

  const [rosterTab, setRosterTab] = useState<'present' | 'absent'>('present')

  const { data: timetable = [] } = useFacultyTimetable()
  const { data: sessionHistory, isLoading: historyLoading } = useFacultySessionHistory(200, 0)
  const { data: sessionDetail, isLoading: detailLoading } = useFacultyAttendanceSummary(sessionId || '')

  const timetableLookup = useMemo(() => {
    const map = new Map<string, { subject_name: string; room_id: string | null }>()
    for (const slot of timetable as any[]) {
      map.set(`${slot.course_code}__${slot.section_id}`, {
        subject_name: slot.subject_name,
        room_id: slot.room_id,
      })
    }
    return map
  }, [timetable])

  const session = useMemo(() => {
    if (!sessionId) return null
    const rawSessions: any[] = (sessionHistory as any)?.sessions || []
    const found = rawSessions.find((s: any) => s.id === sessionId)
    if (!found) return null
    const key = `${found.course_code}__${found.section_id}`
    const tt = timetableLookup.get(key)
    return {
      ...found,
      subject_name: tt?.subject_name || found.course_code,
      room_id: found.room_id ?? tt?.room_id ?? null,
    }
  }, [sessionId, sessionHistory, timetableLookup])

  const handleClose = () => {
    setRosterTab('present')
    onClose()
  }

  if (!open || !sessionId) return null

  const students = ((sessionDetail as any)?.records || []).map((r: any) => {
    const rawId = r.student_id || ''
    const emailPrefix = rawId.includes('@') ? rawId.split('@')[0] : rawId
    const rollDisplay = (r.roll_number || r.roll || emailPrefix || '').toUpperCase()
    return {
      id: rawId,
      name: r.student_name || r.name || rollDisplay || rawId,
      roll: rollDisplay,
      status: r.status === 'present' ? 'present' : 'absent',
    }
  })
  const presented = students.filter((s: any) => s.status === 'present')
  const absented = students.filter((s: any) => s.status === 'absent')
  const list = rosterTab === 'present' ? presented : absented
  const presentCount = (sessionDetail as any)?.present ?? 0
  const absentCount = (sessionDetail as any)?.absent ?? 0
  const total = (sessionDetail as any)?.total_students ?? (presentCount + absentCount)
  const pct = total ? (presentCount / total) * 100 : 0
  const barColor = pct >= 80 ? '#10B981' : pct >= 60 ? '#F59E0B' : '#EF4444'

  return (
    <AnimatePresence>
      <Dialog
        open
        onClose={handleClose}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 2.5, boxShadow: isDark ? '0 20px 60px rgba(0,0,0,0.65)' : '0 8px 40px rgba(0,0,0,0.1)', overflow: 'hidden', maxHeight: '88vh' } }}
      >
        {/* ── Header ── */}
        <Box sx={{
          px: 2.5, py: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          borderBottom: '1px solid', borderColor: border,
        }}>
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 800, letterSpacing: '-0.01em' }}>
              {historyLoading ? 'Loading…' : (session?.subject_name || session?.course_code || 'Session')}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
              {session ? formatSectionLabel(session.section_id) : ''}
            </Typography>
            <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mt: 0.25 }}>
              {session ? fmtDate(session.started_at) : ''}
            </Typography>
            {sessionId && (
              <Typography variant="caption" sx={{ display: 'block', mt: 0.25, fontFamily: 'monospace', fontSize: '0.68rem', color: 'text.disabled' }}>
                Session ID: {sessionId}
              </Typography>
            )}
          </Box>
          <IconButton size="small" onClick={handleClose} sx={{ color: 'text.secondary' }}>
            <X size={16} />
          </IconButton>
        </Box>

        <DialogContent sx={{ p: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          {/* ── Meta row ── */}
          <Box sx={{ display: 'flex', gap: 0, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg }}>
            {[
              { icon: Clock,  text: session ? `${fmtTime(session.started_at)} – ${fmtTime(session.ended_at)}` : '–' },
              { icon: MapPin, text: normalizeRoom(session?.room_id) || '—' },
              { icon: Zap,    text: session?.session_type ?? 'Lecture' },
            ].map(({ icon: Icon, text }, i) => (
              <Box key={i} sx={{
                display: 'flex', alignItems: 'center', gap: 0.75,
                px: 2, py: 1,
                ...(i > 0 && { borderLeft: '1px solid', borderColor: border }),
              }}>
                <Icon size={11} color={theme.palette.text.disabled} strokeWidth={2} />
                <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', whiteSpace: 'nowrap' }}>{text}</Typography>
              </Box>
            ))}
          </Box>

          {/* ── Stat strip ── */}
          <Box sx={{ display: 'flex', borderBottom: '1px solid', borderColor: border }}>
            {[
              { label: 'Present',  value: presentCount, color: '#10B981' },
              { label: 'Absent',   value: absentCount,  color: '#EF4444' },
              { label: 'Total',    value: total,   color: 'text.primary' },
              { label: 'Rate',     value: `${pct.toFixed(1)}%`, color: barColor },
            ].map(({ label, value, color }, i) => (
              <Box key={label} sx={{
                flex: 1, py: 1.5, textAlign: 'center',
                ...(i > 0 && { borderLeft: '1px solid', borderColor: border }),
              }}>
                <Typography sx={{ fontWeight: 800, color, fontSize: '1.05rem', lineHeight: 1.1 }}>{value}</Typography>
                <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: '0.67rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</Typography>
              </Box>
            ))}
          </Box>

          {/* ── Progress bar ── */}
          <LinearProgress
            variant="determinate"
            value={pct}
            sx={{
              height: 2, borderRadius: 0,
              bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9',
              '& .MuiLinearProgress-bar': { bgcolor: barColor },
            }}
          />

          {/* ── Student list ── */}
          <Box sx={{ px: 2.5, borderBottom: '1px solid', borderColor: border }}>
            <Tabs
              value={rosterTab}
              onChange={(_, v) => setRosterTab(v)}
              TabIndicatorProps={{ style: { backgroundColor: rosterTab === 'present' ? '#10B981' : '#EF4444', height: 2 } }}
              sx={{ minHeight: 36 }}
            >
              <Tab
                value="present"
                label={`Present (${presented.length})`}
                sx={{ minHeight: 36, fontWeight: 700, fontSize: '0.75rem', color: rosterTab === 'present' ? '#10B981 !important' : 'text.disabled', textTransform: 'none', px: 0, mr: 3 }}
              />
              <Tab
                value="absent"
                label={`Absent (${absented.length})`}
                sx={{ minHeight: 36, fontWeight: 700, fontSize: '0.75rem', color: rosterTab === 'absent' ? '#EF4444 !important' : 'text.disabled', textTransform: 'none', px: 0 }}
              />
            </Tabs>
          </Box>

          {detailLoading ? (
            <Box sx={{ height: 360, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
              <CircularProgress size={24} />
            </Box>
          ) : (
            <Box sx={{ overflowY: 'auto', height: 360 }}>
              {list.map((student: any, idx: number) => {
                const isPresent = student.status === 'present'
                const dot = isPresent ? '#10B981' : '#EF4444'
                return (
                  <Box
                    key={student.id}
                    component={motion.div}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.12, delay: Math.min(idx * 0.015, 0.3) }}
                    sx={{
                      display: 'flex', alignItems: 'center',
                      px: 2.5, py: 0.9,
                      borderBottom: '1px solid', borderColor: border,
                      transition: 'background 0.12s',
                      '&:last-child': { borderBottom: 'none' },
                      '&:hover': { bgcolor: isDark ? alpha('#fff', 0.02) : '#fafcff' },
                    }}
                  >
                    <Typography variant="caption" sx={{ color: 'text.disabled', fontFamily: 'monospace', minWidth: 24, textAlign: 'right', flexShrink: 0 }}>
                      {idx + 1}
                    </Typography>
                    <Box sx={{ flex: 1, minWidth: 0, ml: 1.5 }}>
                      <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem', fontFamily: 'monospace' }} noWrap>{student.roll || student.name}</Typography>
                      {student.name !== student.roll && (
                        <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: '0.68rem' }}>{student.name}</Typography>
                      )}
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexShrink: 0 }}>
                      <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: dot }} />
                      <Typography variant="caption" sx={{ fontWeight: 700, color: dot, fontSize: '0.72rem' }}>
                        {isPresent ? 'Present' : 'Absent'}
                      </Typography>
                    </Box>
                  </Box>
                )
              })}
            </Box>
          )}
        </DialogContent>
      </Dialog>
    </AnimatePresence>
  )
}

export default FacultySessionDetailModal
