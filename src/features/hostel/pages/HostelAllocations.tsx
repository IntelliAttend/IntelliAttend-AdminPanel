import React from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Paper,
  Select,
  Snackbar,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from '@mui/material'
import { Plus } from 'lucide-react'
import { apiErrorMessage } from '../utils/apiErrorMessage'
import {
  useAllocationHistory,
  useAllocations,
  useHostelWrite,
  useRooms,
  useSeats,
  useStudents,
} from '../hooks/useHostel'

const formatDate = (value: string | null) =>
  value ? new Date(value).toLocaleString() : '—'

const seatLabel = (seats: { id: string; seat_code: string; room_id: string }[] | undefined, roomName: (id: string) => string, id: string) => {
  const seat = seats?.find((item) => item.id === id)
  return seat ? `${roomName(seat.room_id)} / ${seat.seat_code}` : id
}

const HostelAllocations: React.FC = () => {
  const navigate = useNavigate()
  const [tab, setTab] = React.useState(0)
  const [searchInput, setSearchInput] = React.useState('')
  const [search, setSearch] = React.useState('')
  const [seatId, setSeatId] = React.useState('')
  const [studentId, setStudentId] = React.useState('')
  const [remarks, setRemarks] = React.useState('')
  const [allocateOpen, setAllocateOpen] = React.useState(false)
  const [releaseId, setReleaseId] = React.useState<string | null>(null)
  const [releaseRemarks, setReleaseRemarks] = React.useState('')
  const [busy, setBusy] = React.useState(false)
  const [snack, setSnack] = React.useState<{ message: string; severity: 'success' | 'error' } | null>(null)

  React.useEffect(() => {
    const timer = setTimeout(() => setSearch(searchInput.trim()), 250)
    return () => clearTimeout(timer)
  }, [searchInput])

  const allocations = useAllocations('ACTIVE')
  const history = useAllocationHistory()
  const seats = useSeats()
  const rooms = useRooms()
  const students = useStudents(search)
  const write = useHostelWrite()

  const roomName = (id: string) => rooms.data?.find((item) => item.id === id)?.room_number || id
  const availableSeats = (seats.data || []).filter((seat) => seat.status === 'AVAILABLE')

  const openAllocate = () => {
    setSeatId(availableSeats[0]?.id || '')
    setStudentId('')
    setRemarks('')
    setSearchInput('')
    setSearch('')
    setAllocateOpen(true)
  }

  const allocate = async () => {
    if (!seatId || !studentId) {
      setSnack({ message: 'Choose an available seat and a student', severity: 'error' })
      return
    }
    setBusy(true)
    try {
      await write('post', '/allocations', { seat_id: seatId, student_id: studentId, remarks: remarks || null })
      setSnack({ message: 'Seat allocated', severity: 'success' })
      setAllocateOpen(false)
    } catch (error) {
      setSnack({ message: apiErrorMessage(error), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const release = async () => {
    if (!releaseId) return
    setBusy(true)
    try {
      await write('post', `/allocations/${releaseId}/release`, { remarks: releaseRemarks || null })
      setSnack({ message: 'Seat released', severity: 'success' })
      setReleaseId(null)
      setReleaseRemarks('')
    } catch (error) {
      setSnack({ message: apiErrorMessage(error), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const activeRows = allocations.data || []
  const historyRows = history.data || []

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>Allocations</Typography>
          <Typography variant="body2" color="text.secondary">
            Allocate available seats to students, release them, and audit the full history.
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<Plus />} onClick={openAllocate}>
          Allocate seat
        </Button>
      </Box>

      <Tabs value={tab} onChange={(_, value: number) => setTab(value)} sx={{ mb: 2 }}>
        <Tab label={`Active (${activeRows.length})`} />
        <Tab label={`History (${historyRows.length})`} />
      </Tabs>

      {tab === 0 && (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Seat</TableCell>
                <TableCell>Student</TableCell>
                <TableCell>Allocated from</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Remarks</TableCell>
                <TableCell align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {allocations.isLoading && (
                <TableRow><TableCell colSpan={6} align="center">Loading allocations…</TableCell></TableRow>
              )}
              {!allocations.isLoading && activeRows.length === 0 && (
                <TableRow><TableCell colSpan={6} align="center">No active allocations.</TableCell></TableRow>
              )}
              {activeRows.map((row) => (
                <TableRow key={row.id} hover>
                  <TableCell>{seatLabel(seats.data, roomName, row.seat_id)}</TableCell>
                  <TableCell>{row.student_id}</TableCell>
                  <TableCell>{formatDate(row.allocated_from)}</TableCell>
                  <TableCell><Chip size="small" color="success" label={row.status} /></TableCell>
                  <TableCell>{row.remarks || '—'}</TableCell>
                  <TableCell align="right">
                    <Button
                      size="small"
                      onClick={() => navigate(`/dashboard/hostel/joining?allocation=${encodeURIComponent(row.id)}`)}
                    >
                      Package
                    </Button>
                    <Button
                      size="small"
                      color="error"
                      onClick={() => { setReleaseId(row.id); setReleaseRemarks('') }}
                      disabled={busy}
                    >
                      Release
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {tab === 1 && (
        <TableContainer component={Paper} variant="outlined">
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>When</TableCell>
                <TableCell>Action</TableCell>
                <TableCell>Seat</TableCell>
                <TableCell>Student</TableCell>
                <TableCell>Transition</TableCell>
                <TableCell>Actor</TableCell>
                <TableCell>Remarks</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {history.isLoading && (
                <TableRow><TableCell colSpan={7} align="center">Loading history…</TableCell></TableRow>
              )}
              {!history.isLoading && historyRows.length === 0 && (
                <TableRow><TableCell colSpan={7} align="center">No history recorded yet.</TableCell></TableRow>
              )}
              {historyRows.map((row) => (
                <TableRow key={row.id} hover>
                  <TableCell>{formatDate(row.effective_at)}</TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      color={row.action === 'ALLOCATED' ? 'success' : row.action === 'RELEASED' ? 'warning' : 'primary'}
                      label={row.action}
                    />
                  </TableCell>
                  <TableCell>{seatLabel(seats.data, roomName, row.seat_id)}</TableCell>
                  <TableCell>{row.student_id}</TableCell>
                  <TableCell>{row.from_status || '—'} → {row.to_status || '—'}</TableCell>
                  <TableCell>{row.actor_id || '—'}</TableCell>
                  <TableCell>{row.remarks || '—'}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      <Dialog aria-labelledby="dialog-title-1" open={allocateOpen} onClose={() => setAllocateOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-1">Allocate a seat</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <FormControl fullWidth size="small">
            <InputLabel id="allocate-seat">Available seat</InputLabel>
            <Select
              labelId="allocate-seat"
              label="Available seat"
              value={seatId}
              onChange={(event) => setSeatId(event.target.value)}
            >
              {availableSeats.map((seat) => (
                <MenuItem key={seat.id} value={seat.id}>
                  {seatLabel(seats.data, roomName, seat.id)}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          {availableSeats.length === 0 && (
            <Alert severity="info">No available seats. Mark a reserved seat available in Masters first.</Alert>
          )}
          <TextField
            fullWidth
            size="small"
            label="Find student (name or email)"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
          <FormControl fullWidth size="small">
            <InputLabel id="allocate-student">Student</InputLabel>
            <Select
              labelId="allocate-student"
              label="Student"
              value={studentId}
              onChange={(event) => setStudentId(event.target.value)}
            >
              {(students.data || []).map((student) => (
                <MenuItem key={student.id} value={student.id}>
                  {student.name} — {student.email}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
          <TextField
            fullWidth
            size="small"
            label="Remarks (optional)"
            value={remarks}
            onChange={(event) => setRemarks(event.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAllocateOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={allocate} disabled={busy}>Allocate</Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-2" open={Boolean(releaseId)} onClose={() => setReleaseId(null)} fullWidth maxWidth="xs">
        <DialogTitle id="dialog-title-2">Release seat</DialogTitle>
        <DialogContent sx={{ pt: 1 }}>
          <TextField
            fullWidth
            size="small"
            label="Remarks (optional)"
            value={releaseRemarks}
            onChange={(event) => setReleaseRemarks(event.target.value)}
            sx={{ mt: 1 }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReleaseId(null)}>Cancel</Button>
          <Button variant="contained" color="error" onClick={release} disabled={busy}>Release</Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={5000}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        {snack ? <Alert severity={snack.severity} onClose={() => setSnack(null)}>{snack.message}</Alert> : undefined}
      </Snackbar>
    </Box>
  )
}

export default HostelAllocations
