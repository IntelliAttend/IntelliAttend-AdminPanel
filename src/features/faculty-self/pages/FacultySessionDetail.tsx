import { useState, useMemo, useCallback } from 'react'
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, Stack, Button,
  Grid, IconButton, Tooltip, LinearProgress, Snackbar,
} from '@mui/material'
import {
  ArrowLeft, BookOpen, User, MapPin, Users, GraduationCap,
  Copy, Check, UserCheck, UserX, Pencil, X,
} from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { useFacultySessionHistory, useFacultyAttendanceSummary, useFacultyTimetable, useFacultyProfile, useFacultyStudents } from '../hooks/useFaculty'
import { useUpdateSessionAttendance } from '../../../hooks/useApi'
import type { AttendanceRecord, TimetableSlot } from '../types'
import { formatDateIN, formatDateTime } from '../../../shared/utils/date'
import { sessionISTDate } from '../../../shared/utils/date'
import { useSlotDefinitions } from '@features/classes/hooks/useSlotDefinitions'
import { TimetableSlotSection } from '@features/classes/components/TimetableSlotSection'

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V']
const CURRENT_YEAR = new Date().getFullYear()

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

// "HH:MM" wall-clock time -> minutes since midnight (null if unparseable).
const toTimeMin = (t?: string | null): number | null => {
  if (!t) return null
  const m = /^(\d{1,2}):(\d{2})/.exec(t.trim())
  if (!m) return null
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10)
}

// Weekday name for the IST wall-clock date of a timestamp (never shifts the day
// because of the browser's local timezone).
const weekdayFromISTDate = (iso?: string | null): string => {
  const istDate = sessionISTDate(iso ?? undefined)
  if (!istDate) return ''
  const d = new Date(`${istDate}T00:00:00`)
  if (isNaN(d.getTime())) return ''
  return WEEKDAYS[d.getUTCDay()]
}

// Section match — same normalized rule as the Admin Session Detail: same
// dept+section (ignoring separator and the batch-year suffix), plus an optional
// batch-year check when both sides carry one.
const sectionMatches = (slot: TimetableSlot, sectionId?: string | null): boolean => {
  const norm = (id?: string | null) => String(id || '').replace(/_\d{4}$/, '').replace(/[-_]/g, '').toUpperCase()
  const sessionKey = norm(sectionId)
  const slotKey = norm(slot.section_id)
  if (!sessionKey || !slotKey) return false
  if (sessionKey !== slotKey) return false
  const sessionYear = /_(\d{4})$/.exec(String(sectionId || ''))
  const slotYear = /_(\d{4})$/.exec(String(slot.section_id || ''))
  if (sessionYear && slotYear && Number(sessionYear[1]) !== Number(slotYear[1])) return false
  return true
}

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

const STATUS_COLORS: Record<string, { color: string; bg: string }> = {
  ACTIVE:   { color: '#10B981', bg: 'rgba(16,185,129,0.12)' },
  IGNITING: { color: '#F59E0B', bg: 'rgba(245,158,11,0.12)' },
  CLOSED:   { color: '#64748b', bg: 'rgba(100,116,139,0.10)' },
  EXPIRED:  { color: '#EF4444', bg: 'rgba(239,68,68,0.12)' },
}

const FacultySessionDetail = () => {
  const { sessionId } = useParams<{ sessionId: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const brandTeal = '#0d9488'
  const [copiedType, setCopiedType] = useState<string | null>(null)
  const [isEditing, setIsEditing] = useState(false)
  const [modifiedRecords, setModifiedRecords] = useState<Map<string, 'present' | 'absent'>>(new Map())
  const [editingSnapshot, setEditingSnapshot] = useState<Map<string, 'present' | 'absent'>>(new Map())
  const [snackbar, setSnackbar] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)
  const updateAttendance = useUpdateSessionAttendance()

  const { data: profile } = useFacultyProfile()
  const { data: rosterStudents = [] } = useFacultyStudents()
  const { data: timetable = [], isLoading: timetableLoading } = useFacultyTimetable()
  const { data: sessionHistory, isLoading: historyLoading } = useFacultySessionHistory(200, 0)
  const { data: attendanceSummary, isLoading: attLoading } = useFacultyAttendanceSummary(sessionId || '')

  const rawSessions: any[] = sessionHistory?.sessions || []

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
    const found = rawSessions.find((s: any) => s.id === sessionId)
    if (!found) return null
    const key = `${found.course_code}__${found.section_id}`
    const tt = timetableLookup.get(key)
    return {
      ...found,
      subject_name: tt?.subject_name || found.course_code,
      room_id: found.room_id ?? tt?.room_id ?? null,
    }
  }, [sessionId, rawSessions, timetableLookup])

  // FACULTY-004: only offer the correction pencil for statuses the server
  // treats as correctable. Unknown status stays editable to avoid regressions.
  const canCorrect = useMemo(() => {
    if (!session?.status) return true
    return ['active', 'closed'].includes(String(session.status).toLowerCase())
  }, [session])

  // ── Timetable Slot matching (same convention as the Admin Session Detail) ──
  // Resolve the exact timetable slot associated with this session from the
  // faculty's OWN timetable (/api/v1/faculty/timetable) using the session's real
  // section, course, day-of-week and scheduled start/end time. No separate API.
  const matchedSlot = useMemo<TimetableSlot | null>(() => {
    if (!session) return null
    const weekday = weekdayFromISTDate(session.started_at ?? session.created_at)
    const courseCode = (session.course_code || '').trim().toUpperCase()
    const slotStart = toTimeMin((session as any).slot_start_time)
    const slotEnd = toTimeMin((session as any).slot_end_time)
    const candidates = (timetable as TimetableSlot[]).filter((slot) => {
      if (slot.is_break) return false
      if (weekday && String(slot.day_of_week || '').toLowerCase() !== weekday.toLowerCase()) return false
      if (!sectionMatches(slot, session.section_id)) return false
      const code = (slot.course_code || '').trim().toUpperCase()
      if (courseCode && code && code !== courseCode) return false
      return true
    })
    if (candidates.length === 0) return null
    if (slotStart == null && slotEnd == null) return candidates[0]
    const scored = candidates
      .map((slot) => {
        const cs = toTimeMin(slot.start_time)
        const ce = toTimeMin(slot.end_time)
        if (cs == null || ce == null || slotStart == null) return { slot, score: -Infinity }
        const end = slotEnd != null ? slotEnd : slotStart
        const overlap = Math.max(0, Math.min(ce, end) - Math.max(cs, slotStart))
        const exact = cs === slotStart && ce === end ? 1_000_000 : 0
        return { slot, score: exact + overlap }
      })
      .sort((a, b) => b.score - a.score)
    return scored[0].score > 0 ? scored[0].slot : null
  }, [session, timetable])

  const slotForSection = useMemo(() => {
    if (!matchedSlot) return null
    const day = String(matchedSlot.day_of_week || '')
    // Normalize times to HH:MM — the faculty timetable API may return "HH:MM:SS"
    // but FALLBACK_PERIOD_COLUMNS and slotDefs use "HH:MM". The coversColumn
    // check in TimetableSlotSection uses string comparison, so "09:30:00" <= "09:30"
    // is false, meaning colIdx would be -1 and no period would be highlighted.
    const normalizeTime = (t: string | null | undefined): string | undefined => {
      if (!t) return undefined
      const m = /^(\d{1,2}:\d{2})/.exec(t.trim())
      return m ? m[1] : t
    }
    return {
      dayOfWeek: day.charAt(0).toUpperCase() + day.slice(1).toLowerCase(),
      slotType: matchedSlot.slot_type,
      startTime: normalizeTime(matchedSlot.start_time),
      endTime: normalizeTime(matchedSlot.end_time),
      slotDefId: matchedSlot.id,   // lets coversColumn match by ID when slotDefs available
      room: matchedSlot.room_id,
      subjectName: matchedSlot.subject_name,
      subjectCode: matchedSlot.course_code,
    }
  }, [matchedSlot])

  const isLoading = historyLoading || attLoading
  const summary = attendanceSummary as any

  const { slots: slotDefs } = useSlotDefinitions()

  // Resolve the real roster student id for each attendance record. The faculty
  // attendance-summary API's `student_id` is not guaranteed to be the canonical
  // id the Student Detail route needs (the same id used by Faculty My Students),
  // so match each record against the faculty roster by id -> roll -> name exactly
  // like every other faculty page. The record's own student_id is the fallback.
  const { rosterById, rosterByRoll, rosterByName } = useMemo(() => {
    const byId = new Map<string, string>()
    const byRoll = new Map<string, string>()
    const byName = new Map<string, string>()
    for (const st of rosterStudents) {
      const id = String(st.student_id || '').trim()
      if (id) byId.set(id.toLowerCase(), st.student_id)
      const roll = String(st.roll_number || st.roll || '').trim()
      if (roll) byRoll.set(roll.toLowerCase(), st.student_id)
      const name = String(st.name || '').trim().toLowerCase()
      if (name) byName.set(name, st.student_id)
    }
    return { rosterById: byId, rosterByRoll: byRoll, rosterByName: byName }
  }, [rosterStudents])

  const studentIdFor = (record: AttendanceRecord): string | undefined => {
    const sid = String(record.student_id || '').trim()
    if (sid) {
      const resolved = rosterById.get(sid.toLowerCase())
      if (resolved) return resolved
    }
    const roll = String(record.roll_number || record.roll || '').trim()
    if (roll) {
      const resolved = rosterByRoll.get(roll.toLowerCase())
      if (resolved) return resolved
    }
    const name = String(record.student_name || record.name || '').trim().toLowerCase()
    if (name) {
      const resolved = rosterByName.get(name)
      if (resolved) return resolved
    }
    return sid || undefined
  }

  const presentRecords = useMemo(() => {
    if (!summary?.records) return []
    return (summary.records as AttendanceRecord[])
      .filter((r) => {
        const over = modifiedRecords.get(r.student_id)
        if (over) return over === 'present'
        return r.status === 'present'
      })
      .sort((a, b) => (a.roll_number || a.student_id || '').localeCompare(b.roll_number || b.student_id || ''))
  }, [summary, modifiedRecords])

  const absentRecords = useMemo(() => {
    if (!summary?.records) return []
    return (summary.records as AttendanceRecord[])
      .filter((r) => {
        const over = modifiedRecords.get(r.student_id)
        if (over) return over === 'absent'
        return r.status === 'absent'
      })
      .sort((a, b) => (a.roll_number || a.student_id || '').localeCompare(b.roll_number || b.student_id || ''))
  }, [summary, modifiedRecords])

  // FACULTY-004: the header must reflect in-progress edits, not the stale
  // server snapshot, otherwise counts freeze while the lists change.
  const presentCount = presentRecords.length
  const absentCount = absentRecords.length
  const totalStudents = summary?.records?.length ?? (presentCount + absentCount)
  const presentPct = totalStudents > 0 ? Math.round((presentCount / totalStudents) * 100) : 0

  const getRollDisplay = (r: AttendanceRecord) => {
    const roll = r.roll_number || r.student_id || ''
    const isLateral = roll.toUpperCase().includes('N35')
    const digits = roll.slice(-2)
    return isLateral ? `Le-${digits}` : digits
  }

  const copyList = (type: 'present' | 'absent' | 'all') => {
    if (!session) return
    const sessionDate = formatDateIN(session.started_at)
    const section = formatSectionLabel(session.section_id)

    const lines = [`${session.subject_name} (${session.course_code})`, section, sessionDate, '']

    if (type === 'all' || type === 'absent') {
      const rolls = absentRecords.map(getRollDisplay)
      lines.push(`Absentees :  ${rolls.join(', ')}`)
      lines.push('')
    }
    if (type === 'all' || type === 'present') {
      const rolls = presentRecords.map(getRollDisplay)
      lines.push(`Present :  ${rolls.join(', ')}`)
      lines.push('')
    }

    lines.push(`Absent : ${absentRecords.length}`)
    lines.push(`Present : ${presentRecords.length}`)
    lines.push(`Total : ${presentRecords.length + absentRecords.length}`)

    navigator.clipboard.writeText(lines.join('\n')).then(() => {
      setCopiedType(type)
      setTimeout(() => setCopiedType(null), 2000)
    })
  }

  const buildAttendanceSnapshot = useCallback(() => {
    const snap = new Map<string, 'present' | 'absent'>()
    for (const r of summary?.records ?? []) {
      snap.set(r.student_id, r.status === 'present' ? 'present' : 'absent')
    }
    return snap
  }, [summary])

  const handleStartEditing = useCallback(() => {
    setEditingSnapshot(buildAttendanceSnapshot())
    setModifiedRecords(new Map())
    setIsEditing(true)
  }, [buildAttendanceSnapshot])

  const handleSaveEditing = useCallback(async () => {
    if (sessionId && modifiedRecords.size > 0) {
      const attendance = Array.from(modifiedRecords.entries()).map(([student_id, status]) => ({
        student_id,
        status,
      }))
      try {
        await updateAttendance.mutateAsync({ sessionId, attendance })
        await queryClient.invalidateQueries({ queryKey: ['faculty-attendance-summary'], exact: false })
        setSnackbar({ message: 'Attendance updated successfully', severity: 'success' })
      } catch (err: any) {
        const detail =
          err?.response?.data?.detail ||
          err?.message ||
          'Failed to save attendance.'
        setSnackbar({ message: detail, severity: 'error' })
        return // stay in edit mode so the user can retry
      }
    }
    setModifiedRecords(new Map())
    setEditingSnapshot(new Map())
    setIsEditing(false)
  }, [sessionId, modifiedRecords, updateAttendance, queryClient])

  const handleCancelEditing = useCallback(() => {
    const baseStatuses = new Map<string, string>()
    for (const r of summary?.records ?? []) {
      baseStatuses.set(r.student_id, r.status)
    }
    const restored = new Map<string, 'present' | 'absent'>()
    for (const [studentId, snapshotStatus] of editingSnapshot) {
      if (baseStatuses.get(studentId) !== snapshotStatus) {
        restored.set(studentId, snapshotStatus)
      }
    }
    setModifiedRecords(restored)
    setEditingSnapshot(new Map())
    setIsEditing(false)
  }, [editingSnapshot, summary])

  const toggleStudent = useCallback((studentId: string, currentStatus: string) => {
    const newStatus: 'present' | 'absent' = currentStatus === 'present' ? 'absent' : 'present'
    setModifiedRecords((prev) => {
      const next = new Map(prev)
      // If the toggled value matches the snapshot (original), drop the delta;
      // otherwise record the change.
      const original = editingSnapshot.get(studentId)
      if (original === newStatus) {
        next.delete(studentId)
      } else {
        next.set(studentId, newStatus)
      }
      return next
    })
  }, [editingSnapshot])

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: 400 }}>
        <CircularProgress />
      </Box>
    )
  }

  if (!session && !historyLoading) {
    return (
      <Box sx={{ p: 4 }}>
        <Button variant="text" startIcon={<ArrowLeft size={18} />} onClick={() => navigate(-1)} sx={{ mb: 3 }}>
          Back to Sessions
        </Button>
        <Alert severity="error">Session not found</Alert>
      </Box>
    )
  }

  if (!session) return null

  const statusInfo = STATUS_COLORS[session.status?.toUpperCase()] || STATUS_COLORS.CLOSED

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      {/* Header */}
      <Box sx={{ p: 3, borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 1.5, maxWidth: 1400, mx: 'auto' }}>
          <Stack direction="row" spacing={2} alignItems="center" sx={{ minWidth: 0, flexGrow: { xs: 1, sm: 0 } }}>
            <IconButton onClick={() => navigate(-1)} aria-label="Go back" sx={{ flexShrink: 0 }}>
              <ArrowLeft size={24} />
            </IconButton>
            <Box sx={{ width: 48, height: 48, borderRadius: 2, bgcolor: brandTeal, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <BookOpen size={24} color="#fff" />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h5" sx={{ fontWeight: 700, whiteSpace: { xs: 'nowrap', sm: 'normal' }, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {session.subject_name || session.course_code}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {formatSectionLabel(session.section_id)} &bull; {session.course_code}
              </Typography>
            </Box>
          </Stack>
          <Stack direction="row" spacing={1} alignItems="center" sx={{ flexWrap: 'wrap', justifyContent: { xs: 'flex-start', sm: 'flex-end' } }}>
            <Chip
              label={session.status?.toUpperCase() === 'ACTIVE' ? 'Live' : session.status?.toUpperCase() === 'CLOSED' ? 'Completed' : session.status}
              size="medium"
              sx={{ fontWeight: 700, textTransform: 'capitalize', color: statusInfo.color, bgcolor: statusInfo.bg, border: 'none' }}
            />
            <Chip label={session.session_type || 'Lecture'} variant="outlined" size="medium" sx={{ fontWeight: 600, textTransform: 'capitalize' }} />
          </Stack>
        </Box>
      </Box>

      {/* Content */}
      <Box sx={{ p: 3, maxWidth: 1400, mx: 'auto' }}>
        <Grid container spacing={3}>
          {/* Session Information */}
          <Grid size={{ xs: 12, md: 6 }}>
            <Card sx={{ p: 3, borderRadius: 3, height: '100%' }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <BookOpen size={20} color={brandTeal} /> Session Information
              </Typography>
              <InfoTable>
                <InfoRow label="Session ID" value={session.id} />
                <InfoRow label="Course" value={`${session.subject_name || session.course_code} (${session.course_code})`} />
                <InfoRow label="Section" value={formatSectionLabel(session.section_id)} />
                <InfoRow label="Status" value={<Chip label={session.status} size="small" sx={{ fontWeight: 600, color: statusInfo.color, bgcolor: statusInfo.bg, border: 'none' }} />} />
                <InfoRow label="Session Type" value={session.session_type || 'Lecture'} />
              </InfoTable>
            </Card>
          </Grid>

          {/* Faculty Details */}
          <Grid size={{ xs: 12, md: 6 }}>
            <Card sx={{ p: 3, borderRadius: 3, height: '100%' }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <User size={20} color={brandTeal} /> Faculty Details
              </Typography>
              <InfoTable>
                <InfoRow label="Name" value={(profile as any)?.profile?.name || profile?.name || profile?.full_name || '-'} />
                <InfoRow label="Email" value={(profile as any)?.profile?.email || (profile as any)?.email || '-'} />
              </InfoTable>
            </Card>
          </Grid>

          {/* Room & Schedule */}
          <Grid size={{ xs: 12, md: 6 }}>
            <Card sx={{ p: 3, borderRadius: 3 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <MapPin size={20} color={brandTeal} /> Room & Schedule
              </Typography>
              <InfoTable>
                <InfoRow label="Room" value={session.room_id || '-'} />
                <InfoRow label="Started At" value={formatDateTime(session.started_at)} />
                <InfoRow label="Ended At" value={formatDateTime(session.ended_at)} />
              </InfoTable>
            </Card>
          </Grid>

          {/* Attendance Summary */}
          <Grid size={{ xs: 12, md: 6 }}>
            <Card sx={{ p: 3, borderRadius: 3 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Users size={20} color={brandTeal} /> Attendance Summary
              </Typography>
              <Stack spacing={2}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="body2" color="text.secondary">Present</Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography variant="h5" sx={{ fontWeight: 700, color: 'success.main' }}>{presentCount}</Typography>
                    <Tooltip title={copiedType === 'present' ? 'Copied!' : 'Copy present list'}>
                      <IconButton size="small" onClick={() => copyList('present')}>
                        {copiedType === 'present' ? <Check size={16} color="#16A34A" /> : <Copy size={16} color="#A8A29E" />}
                      </IconButton>
                    </Tooltip>
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="body2" color="text.secondary">Absent</Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography variant="h5" sx={{ fontWeight: 700, color: 'error.main' }}>{absentCount}</Typography>
                    <Tooltip title={copiedType === 'absent' ? 'Copied!' : 'Copy absent list'}>
                      <IconButton size="small" onClick={() => copyList('absent')}>
                        {copiedType === 'absent' ? <Check size={16} color="#DC2626" /> : <Copy size={16} color="#A8A29E" />}
                      </IconButton>
                    </Tooltip>
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Typography variant="body2" color="text.secondary">Total</Typography>
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>{totalStudents}</Typography>
                </Box>
                <Box sx={{ mt: 1 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                    <Typography variant="caption" color="text.secondary">Attendance Rate</Typography>
                    <Typography variant="caption" sx={{ fontWeight: 700 }}>{presentPct}%</Typography>
                  </Box>
                  <LinearProgress variant="determinate" value={presentPct}
                    color={presentPct >= 75 ? 'success' : presentPct >= 50 ? 'warning' : 'error'}
                    sx={{ height: 10, borderRadius: 5 }} />
                </Box>
              </Stack>
            </Card>
          </Grid>

          {/* Timetable Slot */}
          <Grid size={{ xs: 12 }}>
            <TimetableSlotSection slot={slotForSection} loading={timetableLoading} slotDefs={slotDefs} />
          </Grid>

          {/* Student Grid */}
          <Grid size={{ xs: 12 }}>
            <Card sx={{ borderRadius: 3 }}>
              <Box sx={{ p: 3, pb: 2, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0, flex: { xs: '1 1 auto', sm: 'initial' } }}>
                  <GraduationCap size={20} color={brandTeal} />
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>
                    Student Attendance ({summary?.records?.length ?? 0})
                  </Typography>
                </Box>
                <Stack direction="row" spacing={1} alignItems="center">
                  {isEditing ? (
                    <>
                      <Tooltip title="Save changes">
                        <IconButton size="small" onClick={handleSaveEditing} disabled={updateAttendance.isPending}
                          sx={{ color: 'success.main', '&:hover': { color: 'success.dark' } }}>
                          <Check size={18} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Discard changes">
                        <IconButton size="small" onClick={handleCancelEditing} disabled={updateAttendance.isPending}
                          sx={{ color: 'error.main', '&:hover': { color: 'error.dark' } }}>
                          <X size={18} />
                        </IconButton>
                      </Tooltip>
                    </>
                  ) : canCorrect ? (
                    <Tooltip title="Correct attendance">
                      <IconButton size="small" onClick={handleStartEditing}>
                        <Pencil size={18} color="#A8A29E" />
                      </IconButton>
                    </Tooltip>
                  ) : null}
                  <Tooltip title={copiedType === 'all' ? 'Copied!' : 'Copy all'}>
                    <IconButton size="small" onClick={() => copyList('all')}>
                      {copiedType === 'all' ? <Check size={18} color="#16A34A" /> : <Copy size={18} color="#A8A29E" />}
                    </IconButton>
                  </Tooltip>
                </Stack>
              </Box>

              {(!summary?.records || summary.records.length === 0) ? (
                <Box sx={{ p: 4, textAlign: 'center' }}>
                  <Typography variant="body2" color="text.secondary">No attendance records found</Typography>
                </Box>
              ) : (
                <Box sx={{ px: 3, pb: 3 }}>
                  {presentRecords.length > 0 && (
                    <Box sx={{ mb: 3 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                        <UserCheck size={16} color="#16A34A" />
                        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#16A34A' }}>
                          Present ({presentRecords.length})
                        </Typography>
                        <Tooltip title={copiedType === 'present' ? 'Copied!' : 'Copy present list'}>
                          <IconButton size="small" onClick={() => copyList('present')} sx={{ ml: 0.5 }}>
                            {copiedType === 'present' ? <Check size={16} color="#16A34A" /> : <Copy size={16} color="#A8A29E" />}
                          </IconButton>
                        </Tooltip>
                      </Box>
                      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', gap: 1 }}>
                        {presentRecords.map((record) => (
                          <StudentBox
                            key={record.student_id}
                            record={record}
                            studentId={studentIdFor(record)}
                            navigate={navigate}
                            isEditing={isEditing}
                            onToggle={() => toggleStudent(record.student_id, 'present')}
                            effectiveStatus="present"
                          />
                        ))}
                      </Box>
                    </Box>
                  )}

                  {absentRecords.length > 0 && (
                    <Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                        <UserX size={16} color="#DC2626" />
                        <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#DC2626' }}>
                          Absent ({absentRecords.length})
                        </Typography>
                        <Tooltip title={copiedType === 'absent' ? 'Copied!' : 'Copy absent list'}>
                          <IconButton size="small" onClick={() => copyList('absent')} sx={{ ml: 0.5 }}>
                            {copiedType === 'absent' ? <Check size={16} color="#DC2626" /> : <Copy size={16} color="#A8A29E" />}
                          </IconButton>
                        </Tooltip>
                      </Box>
                      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', gap: 1 }}>
                        {absentRecords.map((record) => (
                          <StudentBox
                            key={record.student_id}
                            record={record}
                            studentId={studentIdFor(record)}
                            navigate={navigate}
                            isEditing={isEditing}
                            onToggle={() => toggleStudent(record.student_id, 'absent')}
                            effectiveStatus="absent"
                          />
                        ))}
                      </Box>
                    </Box>
                  )}
                </Box>
              )}
            </Card>
          </Grid>
        </Grid>
      </Box>

      <Snackbar open={!!snackbar} autoHideDuration={4000} onClose={() => setSnackbar(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        {snackbar ? <Alert severity={snackbar.severity} onClose={() => setSnackbar(null)}>{snackbar.message}</Alert> : undefined}
      </Snackbar>
    </Box>
  )
}

// Student Box Component (matches SessionDetail.tsx exactly)
const StudentBox: React.FC<{
  record: AttendanceRecord;
  studentId?: string;
  navigate?: (path: string) => void;
  isEditing?: boolean;
  onToggle?: () => void;
  effectiveStatus: 'present' | 'absent';
}> = ({ record, studentId, navigate, isEditing, onToggle, effectiveStatus }) => {
  const roll = record.roll_number || record.student_id || ''
  const isLateral = roll.toUpperCase().includes('N35')
  const digits = roll.slice(-2)
  const display = isLateral ? `Le-${digits}` : digits
  const isPresent = effectiveStatus === 'present'
  return (
    <Box
      onClick={(e) => {
        if (isEditing && onToggle) {
          e.stopPropagation()
          onToggle()
        } else if (navigate && studentId) {
          navigate(`/dashboard/faculty/students/${studentId}`)
        }
      }}
      sx={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        p: 1, borderRadius: 2, cursor: 'pointer',
        border: '1px solid',
        borderColor: isPresent ? 'success.light' : 'error.light',
        bgcolor: isPresent ? 'success.50' : 'error.50',
        transition: 'all 0.15s ease',
        opacity: isEditing ? 1 : 1,
        '&:hover': isEditing
          ? { transform: 'translateY(-2px)', boxShadow: 2, borderColor: isPresent ? 'error.main' : 'success.main', bgcolor: isPresent ? 'error.50' : 'success.50' }
          : { transform: 'translateY(-2px)', boxShadow: 2, borderColor: isPresent ? 'success.main' : 'error.main' },
      }}
    >
      <Typography variant="h6" sx={{ fontWeight: 700, color: isPresent ? 'success.main' : 'error.main', lineHeight: 1 }}>
        {display}
      </Typography>
      <Typography variant="caption" sx={{ mt: 0.5, color: 'text.secondary', textAlign: 'center', lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
        {record.roll_number || record.student_id}
      </Typography>
    </Box>
  )
}

const InfoTable = ({ children }: { children: React.ReactNode }) => (
  <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
    <Box component="tbody">{children}</Box>
  </Box>
)

const InfoRow = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <Box component="tr" sx={{ borderBottom: '1px solid', borderColor: 'divider' }}>
    <Box component="td" sx={{ py: 1.5, pr: 2, fontWeight: 600, color: 'text.secondary', width: { xs: 110, sm: 160 }, verticalAlign: 'top' }}>{label}</Box>
    <Box component="td" sx={{ py: 1.5, color: 'text.primary', minWidth: 0, overflowWrap: 'break-word', wordBreak: 'break-word' }}>{value}</Box>
  </Box>
)

export default FacultySessionDetail
