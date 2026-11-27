import React from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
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
import type { AttendanceStatus } from '../types'

const today = () => new Date().toISOString().slice(0, 10)
const monthBack = () => {
  const d = new Date()
  d.setDate(d.getDate() - 30)
  return d.toISOString().slice(0, 10)
}

const statusColor = (status: string) =>
  status === 'present' ? 'success'
    : status === 'absent' ? 'error'
      : status === 'approved' ? 'success' : 'default'

const statusLabel = (status: AttendanceStatus) =>
  status === 'present' ? 'Present'
    : status === 'absent' ? 'Absent' : 'Not Marked'

const HostelAttendance: React.FC = () => {
  const [day, setDay] = React.useState(today())
  const [roomId, setRoomId] = React.useState('')
  const [draft, setDraft] = React.useState<Record<string, AttendanceStatus>>({})
  const [busy, setBusy] = React.useState(false)
  const [notice, setNotice] = React.useState<{ message: string; severity: 'success' | 'error' } | null>(null)
  const [historyStart, setHistoryStart] = React.useState(monthBack())
  const [historyEnd, setHistoryEnd] = React.useState(today())
  const [historyStudent, setHistoryStudent] = React.useState('')

  const capabilities = useAuthStore((state) => state.capabilities)
  const canMark = capabilities.includes('attendance.mark')
  const write = useHostelAttendanceWrite()

  const availability = useAvailability({})
  const rooms = React.useMemo(() => {
    const map = new Map<string, string>()
    ;(availability.data || []).forEach((row) => map.set(row.room_id, row.room_number))
    return [...map.entries()].map(([id, number]) => ({ id, number })).sort((a, b) => a.number.localeCompare(b.number))
  }, [availability.data])

  const roster = useHostelAttendanceRoster(day, roomId || undefined)
  const summary = useHostelAttendanceSummary(day)
  const history = useHostelAttendanceHistory(
    historyStart,
    historyEnd,
    historyStudent || undefined,
    roomId || undefined,
  )

  React.useEffect(() => {
    const next: Record<string, AttendanceStatus> = {}
    roster.data?.forEach((row) => {
      next[row.student_id] = row.status
    })
    setDraft(next)
  }, [roster.data])

  const save = async () => {
    const records = (roster.data || []).map((row) => ({
      student_id: row.student_id,
      status: draft[row.student_id] === 'not_marked' ? 'absent' : (draft[row.student_id] || 'absent'),
    }))
    if (!records.length) {
      setNotice({ message: 'No students in this room for the selected date', severity: 'error' })
      return
    }
    setBusy(true)
    try {
      await write('post', '/marks', { attendance_date: day, room_id: roomId, records })
      setNotice({ message: 'Attendance saved to the central Attendance Engine', severity: 'success' })
    } catch (error) {
      setNotice({ message: apiErrorMessage(error), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const cards = [
    { label: 'Total students', value: summary.data?.total_students, color: '#1976d2' },
    { label: 'Present', value: summary.data?.present, color: '#2e7d32' },
    { label: 'Absent', value: summary.data?.absent, color: '#d32f2f' },
    { label: 'Not marked', value: summary.data?.not_marked, color: '#757575' },
    { label: 'Attendance %', value: `${summary.data?.attendance_percentage ?? 0}%`, color: '#0288d1' },
  ]

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 0.5 }}>
        <ClipboardCheck color="primary" />
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Daily hostel attendance</Typography>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Marks are written to the central Attendance Engine. Absence never releases a permanent bed.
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
        <FormControl size="small" sx={{ minWidth: 180 }}>
          <InputLabel id="room-select">Room</InputLabel>
          <Select
            labelId="room-select"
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
          <Button variant="contained" onClick={() => void save()} disabled={busy || !roomId || !roster.data?.length}>
            Save attendance
          </Button>
        )}
        {!roomId && (
          <Typography variant="caption" color="text.secondary">
            Select a room to mark attendance.
          </Typography>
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

      {summary.data && summary.data.hostel_summary.length > 0 && (
        <Paper variant="outlined" sx={{ p: 2, mb: 3 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>Hostel-wise summary</Typography>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            {summary.data.hostel_summary.map((row) => (
              <Chip
                key={row.hostel_id}
                label={`${row.hostel_name}: ${row.present}/${row.total_students} present (${row.percentage}%)`}
                color="info"
                variant="outlined"
              />
            ))}
          </Box>
        </Paper>
      )}

      <Paper variant="outlined" sx={{ mb: 3 }}>
        <Box sx={{ p: 2 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Student roster</Typography>
        </Box>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Student</TableCell>
                <TableCell>Student ID</TableCell>
                <TableCell>Room</TableCell>
                <TableCell>Bed</TableCell>
                <TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(roster.data || []).map((row) => (
                <TableRow key={row.student_id}>
                  <TableCell>{row.student_name}</TableCell>
                  <TableCell>{row.student_id}</TableCell>
                  <TableCell>{row.room_number || '—'}</TableCell>
                  <TableCell>{row.seat_code || '—'}</TableCell>
                  <TableCell>
                    {canMark && roomId ? (
                      <FormControl size="small" sx={{ minWidth: 140 }}>
                        <InputLabel id={`status-${row.student_id}`}>Status</InputLabel>
                        <Select
                          labelId={`status-${row.student_id}`}
                          label="Status"
                          value={draft[row.student_id] || row.status}
                          onChange={(event) => setDraft({ ...draft, [row.student_id]: event.target.value as AttendanceStatus })}
                        >
                          <MenuItem value="present">Present</MenuItem>
                          <MenuItem value="absent">Absent</MenuItem>
                        </Select>
                      </FormControl>
                    ) : (
                      <Chip size="small" label={statusLabel(row.status)} color={statusColor(row.status) as 'success' | 'error' | 'default'} />
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {!roster.isLoading && (roster.data || []).length === 0 && (
                <TableRow><TableCell colSpan={5} align="center">No active students for this selection.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>Student-wise / date-wise history</Typography>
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
            <TableRow><TableCell>Student</TableCell><TableCell>Date</TableCell><TableCell>Status</TableCell><TableCell>Marked at</TableCell></TableRow>
          </TableHead>
          <TableBody>
            {(history.data || []).map((row, index) => (
              <TableRow key={`${row.student_id}-${row.date}-${index}`}>
                <TableCell>{row.student_name || row.student_id}</TableCell>
                <TableCell>{row.date || '—'}</TableCell>
                <TableCell><Chip size="small" label={row.status} color={statusColor(row.status) as 'success' | 'error' | 'default'} /></TableCell>
                <TableCell>{row.marked_at ? new Date(row.marked_at).toLocaleString() : '—'}</TableCell>
              </TableRow>
            ))}
            {!history.isLoading && (history.data || []).length === 0 && (
              <TableRow><TableCell colSpan={4} align="center">No attendance history for this period.</TableCell></TableRow>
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
