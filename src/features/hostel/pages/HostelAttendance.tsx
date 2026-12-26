import React from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Checkbox,
  Chip,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { ClipboardCheck } from 'lucide-react'
import { useAuthStore } from '@store/authStore'
import { useAvailability } from '../hooks/useHostel'
import {
  useHostelAttendanceHistory,
  useHostelAttendanceRoster,
  useHostelAttendanceSummary,
  useHostelAttendanceWrite,
} from '../hooks/useHostelOperations'
import { apiErrorMessage } from '../utils/apiErrorMessage'
import type { AttendanceStatus, HostelAttendanceStudent } from '../types'

const today = () => new Date().toISOString().slice(0, 10)
const monthBack = () => {
  const d = new Date()
  d.setDate(d.getDate() - 30)
  return d.toISOString().slice(0, 10)
}

const statusColor = (status: string): 'success' | 'error' | 'info' | 'warning' | 'default' =>
  status === 'present' ? 'success'
    : status === 'absent' ? 'error'
      : status === 'on_leave' ? 'info'
        : status === 'approved' ? 'success' : 'default'

const statusLabel = (status: AttendanceStatus) =>
  status === 'present' ? 'Present'
    : status === 'absent' ? 'Absent'
      : status === 'on_leave' ? 'On Leave' : 'Not Marked'

const STATUSES: AttendanceStatus[] = ['present', 'absent', 'on_leave', 'not_marked']

const HostelAttendance: React.FC = () => {
  const authHostelId = useAuthStore((state) => state.hostelId)
  const capabilities = useAuthStore((state) => state.capabilities)
  const canMark = capabilities.includes('attendance.mark')

  const [day, setDay] = React.useState(today())
  const [hostelId, setHostelId] = React.useState(authHostelId || '')
  const [roomId, setRoomId] = React.useState('')
  const [marking, setMarking] = React.useState(false)
  const [selected, setSelected] = React.useState<Set<string>>(new Set())
  const [draft, setDraft] = React.useState<Record<string, { status: AttendanceStatus; remarks: string }>>({})
  const [busy, setBusy] = React.useState(false)
  const [notice, setNotice] = React.useState<{ message: string; severity: 'success' | 'error' } | null>(null)
  const [historyStart, setHistoryStart] = React.useState(monthBack())
  const [historyEnd, setHistoryEnd] = React.useState(today())
  const [historyStudent, setHistoryStudent] = React.useState('')

  const write = useHostelAttendanceWrite()
  const availability = useAvailability({})
  const rooms = React.useMemo(() => {
    const map = new Map<string, string>()
    ;(availability.data || []).forEach((row) => map.set(row.room_id, row.room_number))
    return [...map.entries()]
      .map(([id, number]) => ({ id, number }))
      .sort((a, b) => a.number.localeCompare(b.number))
  }, [availability.data])

  const roster = useHostelAttendanceRoster(day, roomId || undefined, hostelId || undefined)
  const summary = useHostelAttendanceSummary(day, hostelId || undefined)
  const history = useHostelAttendanceHistory(
    historyStart,
    historyEnd,
    historyStudent || undefined,
    roomId || undefined,
    hostelId || undefined,
  )

  React.useEffect(() => {
    const next: Record<string, { status: AttendanceStatus; remarks: string }> = {}
    roster.data?.forEach((row) => {
      next[row.student_id] = { status: row.status, remarks: row.remarks || '' }
    })
    setDraft(next)
    setSelected(new Set())
  }, [roster.data])

  const startMarking = () => {
    if (!canMark) return
    setMarking(true)
    const next: Record<string, { status: AttendanceStatus; remarks: string }> = {}
    roster.data?.forEach((row) => {
      next[row.student_id] = {
        status: row.status === 'not_marked' ? 'present' : row.status,
        remarks: row.remarks || '',
      }
    })
    setDraft(next)
  }

  const setStatus = (studentId: string, status: AttendanceStatus) =>
    setDraft((current) => ({
      ...current,
      [studentId]: { status, remarks: current[studentId]?.remarks || '' },
    }))

  const setRemarks = (studentId: string, remarks: string) =>
    setDraft((current) => ({
      ...current,
      [studentId]: { status: current[studentId]?.status || 'present', remarks },
    }))

  const bulk = (action: 'all-present' | 'selected-present' | 'selected-absent' | 'selected-leave') => {
    const targets = action === 'all-present'
      ? (roster.data || []).map((row) => row.student_id)
      : [...selected]
    const status: AttendanceStatus =
      action === 'selected-absent' ? 'absent' : action === 'selected-leave' ? 'on_leave' : 'present'
    if (!targets.length) {
      setNotice({ message: 'Select at least one student first', severity: 'error' })
      return
    }
    setDraft((current) => {
      const next = { ...current }
      targets.forEach((studentId) => {
        next[studentId] = { status, remarks: next[studentId]?.remarks || '' }
      })
      return next
    })
  }

  const submit = async () => {
    const records = (roster.data || []).map((row) => ({
      student_id: row.student_id,
      status: draft[row.student_id]?.status === 'not_marked' ? 'absent' : (draft[row.student_id]?.status || 'absent'),
      remarks: draft[row.student_id]?.remarks || null,
    }))
    if (!records.length) {
      setNotice({ message: 'No students in the selected scope', severity: 'error' })
      return
    }
    setBusy(true)
    try {
      await write('post', '/marks', {
        attendance_date: day,
        room_id: roomId || null,
        records,
      })
      setNotice({ message: 'Attendance saved to the central Attendance Engine', severity: 'success' })
      setMarking(false)
    } catch (error) {
      setNotice({ message: apiErrorMessage(error), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const grouped = React.useMemo(() => {
    const result: Record<AttendanceStatus, HostelAttendanceStudent[]> = {
      present: [], absent: [], on_leave: [], not_marked: [],
    }
    ;(roster.data || []).forEach((row) => result[row.status]?.push(row))
    return result
  }, [roster.data])

  const cards = [
    { label: 'Total students', value: summary.data?.total_students, color: '#1976d2' },
    { label: 'Present', value: summary.data?.present, color: '#2e7d32' },
    { label: 'Absent', value: summary.data?.absent, color: '#d32f2f' },
    { label: 'On leave', value: summary.data?.on_leave, color: '#0288d1' },
    { label: 'Not marked', value: summary.data?.not_marked, color: '#757575' },
    { label: "Today's attendance", value: `${summary.data?.attendance_percentage ?? 0}%`, color: '#7b1fa2' },
  ]

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 0.5 }}>
        <ClipboardCheck color="primary" />
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Student Attendance</Typography>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Hostel Dashboard attendance is written to the same central Attendance Engine used by the Admin Panel.
        Marking a student absent never releases their permanent bed.
      </Typography>

      <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', mb: 2, flexWrap: 'wrap' }}>
        <TextField
          size="small"
          type="date"
          label="Attendance date"
          value={day}
          onChange={(event) => setDay(event.target.value)}
          InputLabelProps={{ shrink: true }}
        />
        <TextField
          size="small"
          label="Hostel"
          value={hostelId}
          onChange={(event) => setHostelId(event.target.value)}
          disabled={Boolean(authHostelId)}
          InputLabelProps={{ shrink: true }}
          sx={{ minWidth: 190 }}
        />
        <FormControl size="small" sx={{ minWidth: 160 }}>
          <InputLabel id="room-filter">Room</InputLabel>
          <Select
            labelId="room-filter"
            label="Room"
            value={roomId}
            onChange={(event) => setRoomId(event.target.value)}
          >
            <MenuItem value="">All rooms</MenuItem>
            {rooms.map((room) => (
              <MenuItem key={room.id} value={room.id}>{room.number}</MenuItem>
            ))}
          </Select>
        </FormControl>
        {canMark && (
          <Button variant="contained" onClick={startMarking} disabled={!roster.data?.length}>
            Mark Today&apos;s Attendance
          </Button>
        )}
      </Box>

      <Grid container spacing={2} sx={{ mb: 3 }}>
        {cards.map((card) => (
          <Grid size={{ xs: 6, sm: 4, md: 2 }} key={card.label}>
            <Card variant="outlined">
              <CardContent>
                <Typography variant="caption" color="text.secondary">{card.label}</Typography>
                <Typography variant="h5" sx={{ fontWeight: 700, color: card.color }}>{card.value ?? 0}</Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>Hostel-wise attendance</Typography>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {(summary.data?.hostel_summary || []).map((row) => (
            <Chip
              key={row.hostel_id}
              color="info"
              variant="outlined"
              label={`${row.hostel_name}: ${row.present}/${row.total_students} present (${row.percentage}%)`}
            />
          ))}
          {!summary.data?.hostel_summary?.length && (
            <Typography variant="body2" color="text.secondary">No hostel attendance yet.</Typography>
          )}
        </Box>
      </Paper>

      <Paper variant="outlined" sx={{ mb: 3 }}>
        <Box sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Room-wise attendance</Typography>
          <Typography variant="caption" color="text.secondary">Room-wise views come from the same attendance records.</Typography>
        </Box>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Room</TableCell>
              <TableCell align="right">Total</TableCell>
              <TableCell align="right">Present</TableCell>
              <TableCell align="right">Absent</TableCell>
              <TableCell align="right">On leave</TableCell>
              <TableCell align="right">Not marked</TableCell>
              <TableCell align="right">%</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(summary.data?.room_summary || []).map((row) => (
              <TableRow key={row.room_id || row.room_number}>
                <TableCell>{row.room_number}</TableCell>
                <TableCell align="right">{row.total_students}</TableCell>
                <TableCell align="right">{row.present}</TableCell>
                <TableCell align="right">{row.absent}</TableCell>
                <TableCell align="right">{row.on_leave}</TableCell>
                <TableCell align="right">{row.not_marked}</TableCell>
                <TableCell align="right">{row.percentage}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>

      <Paper variant="outlined" sx={{ mb: 3 }}>
        <Box sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            {marking ? 'Mark attendance' : "Today's submitted attendance"}
          </Typography>
          {marking && (
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              <Button size="small" onClick={() => bulk('all-present')}>Mark All Present</Button>
              <Button size="small" onClick={() => bulk('selected-present')}>Mark Selected Present</Button>
              <Button size="small" onClick={() => bulk('selected-absent')}>Mark Selected Absent</Button>
              <Button size="small" onClick={() => bulk('selected-leave')}>Mark Selected On Leave</Button>
              <Button size="small" variant="contained" onClick={() => void submit()} disabled={busy || !roster.data?.length}>
                Submit Attendance
              </Button>
              <Button size="small" onClick={() => setMarking(false)}>Cancel</Button>
            </Box>
          )}
        </Box>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                {marking && <TableCell padding="checkbox" />}
                <TableCell>Student ID</TableCell>
                <TableCell>Student Name</TableCell>
                <TableCell>Hostel</TableCell>
                <TableCell>Room Number</TableCell>
                <TableCell>Bed Number</TableCell>
                <TableCell>Attendance Status</TableCell>
                <TableCell>Remarks</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(roster.data || []).map((row) => (
                <TableRow key={row.student_id} hover={marking}>
                  {marking && (
                    <TableCell padding="checkbox">
                      <Checkbox
                        size="small"
                        checked={selected.has(row.student_id)}
                        onChange={(event) => {
                          const next = new Set(selected)
                          if (event.target.checked) next.add(row.student_id)
                          else next.delete(row.student_id)
                          setSelected(next)
                        }}
                      />
                    </TableCell>
                  )}
                  <TableCell>{row.student_id}</TableCell>
                  <TableCell>{row.student_name}</TableCell>
                  <TableCell>{row.hostel_name || row.hostel_id}</TableCell>
                  <TableCell>{row.room_number || '—'}</TableCell>
                  <TableCell>{row.seat_code || '—'}</TableCell>
                  <TableCell>
                    {marking ? (
                      <FormControl size="small" sx={{ minWidth: 140 }}>
                        <InputLabel id={`status-${row.student_id}`}>Status</InputLabel>
                        <Select
                          labelId={`status-${row.student_id}`}
                          label="Status"
                          value={draft[row.student_id]?.status || row.status}
                          onChange={(event) => setStatus(row.student_id, event.target.value as AttendanceStatus)}
                        >
                          {STATUSES.map((status) => (
                            <MenuItem key={status} value={status}>{statusLabel(status)}</MenuItem>
                          ))}
                        </Select>
                      </FormControl>
                    ) : (
                      <Chip
                        size="small"
                        label={statusLabel(row.status)}
                        color={statusColor(row.status)}
                      />
                    )}
                  </TableCell>
                  <TableCell>
                    {marking ? (
                      <TextField
                        size="small"
                        label="Remarks"
                        value={draft[row.student_id]?.remarks || ''}
                        onChange={(event) => setRemarks(row.student_id, event.target.value)}
                        InputLabelProps={{ shrink: true }}
                        sx={{ minWidth: 170 }}
                      />
                    ) : (
                      row.remarks || '—'
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {!roster.isLoading && (roster.data || []).length === 0 && (
                <TableRow>
                  <TableCell colSpan={marking ? 9 : 8} align="center">No allocated students for this selection.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>Student lists</Typography>
        <Grid container spacing={2}>
          {(['present', 'absent', 'on_leave', 'not_marked'] as AttendanceStatus[]).map((status) => (
            <Grid size={{ xs: 12, sm: 6, md: 3 }} key={status}>
              <Box sx={{ border: '1px solid #e0e0e0', borderRadius: 1, p: 1.5, minHeight: 120 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
                  {statusLabel(status)} ({grouped[status].length})
                </Typography>
                {grouped[status].slice(0, 6).map((row) => (
                  <Typography key={row.student_id} variant="caption" display="block">
                    {row.student_name} · {row.room_number || '—'} / {row.seat_code || '—'}
                  </Typography>
                ))}
                {grouped[status].length === 0 && (
                  <Typography variant="caption" color="text.secondary">None</Typography>
                )}
              </Box>
            </Grid>
          ))}
        </Grid>
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>Attendance history</Typography>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
          <TextField size="small" type="date" label="From" value={historyStart} onChange={(event) => setHistoryStart(event.target.value)} InputLabelProps={{ shrink: true }} />
          <TextField size="small" type="date" label="To" value={historyEnd} onChange={(event) => setHistoryEnd(event.target.value)} InputLabelProps={{ shrink: true }} />
          <FormControl size="small" sx={{ minWidth: 220 }}>
            <InputLabel id="history-student">Student</InputLabel>
            <Select labelId="history-student" label="Student" value={historyStudent} onChange={(event) => setHistoryStudent(event.target.value)}>
              <MenuItem value="">All students</MenuItem>
              {(roster.data || []).map((row) => (
                <MenuItem key={row.student_id} value={row.student_id}>{row.student_name}</MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Student</TableCell>
              <TableCell>Date</TableCell>
              <TableCell>Room</TableCell>
              <TableCell>Status</TableCell>
              <TableCell>Marked by</TableCell>
              <TableCell>Remarks</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {(history.data || []).map((row, index) => (
              <TableRow key={`${row.student_id}-${row.date}-${index}`}>
                <TableCell>{row.student_name || row.student_id}</TableCell>
                <TableCell>{row.date || '—'}</TableCell>
                <TableCell>{row.room_number || '—'}</TableCell>
                <TableCell><Chip size="small" label={row.status} color={statusColor(row.status)} /></TableCell>
                <TableCell>{row.marked_by || '—'}</TableCell>
                <TableCell>{row.remarks || '—'}</TableCell>
              </TableRow>
            ))}
            {!history.isLoading && (history.data || []).length === 0 && (
              <TableRow><TableCell colSpan={6} align="center">No attendance history for this period.</TableCell></TableRow>
            )}
          </TableBody>
        </Table>
      </Paper>

      <Snackbar open={Boolean(notice)} autoHideDuration={5000} onClose={() => setNotice(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        {notice ? <Alert severity={notice.severity} onClose={() => setNotice(null)}>{notice.message}</Alert> : undefined}
      </Snackbar>
    </Box>
  )
}

export default HostelAttendance
