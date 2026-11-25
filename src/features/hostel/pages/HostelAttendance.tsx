import React from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  Grid,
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
import { ClipboardCheck } from 'lucide-react'
import { useAuthStore } from '@store/authStore'
import {
  useAttendance,
  useAttendanceDashboard,
  useHostelOperationsWrite,
  useLeaves,
  useOperationsReport,
} from '../hooks/useHostelOperations'
import { apiErrorMessage } from '../utils/apiErrorMessage'
import type { AttendanceStatus, LeaveRecord } from '../types'

const STATUSES: AttendanceStatus[] = ['PRESENT', 'ABSENT', 'ON_LEAVE', 'OUTSIDE_HOSTEL', 'NOT_MARKED']
const STATUS_LABELS: Record<AttendanceStatus, string> = {
  PRESENT: 'Present',
  ABSENT: 'Absent',
  ON_LEAVE: 'On Leave',
  OUTSIDE_HOSTEL: 'Outside Hostel',
  NOT_MARKED: 'Not Marked',
}

const today = () => new Date().toISOString().slice(0, 10)

const statusColor = (status: string) =>
  status === 'PRESENT' ? 'success'
    : status === 'ABSENT' ? 'error'
      : status === 'ON_LEAVE' ? 'info'
        : status === 'APPROVED' ? 'success' : 'default'

const HostelAttendance: React.FC = () => {
  const [tab, setTab] = React.useState(0)
  const [day, setDay] = React.useState(today())
  const [reportStart, setReportStart] = React.useState(today())
  const [reportEnd, setReportEnd] = React.useState(today())
  const [draft, setDraft] = React.useState<Record<string, { status: AttendanceStatus; remarks: string }>>({})
  const [busy, setBusy] = React.useState(false)
  const [notice, setNotice] = React.useState<{ message: string; severity: 'success' | 'error' } | null>(null)
  const [leaveOpen, setLeaveOpen] = React.useState(false)
  const [leaveForm, setLeaveForm] = React.useState({ student_id: '', leave_type: 'HOME', reason: '', valid_from: '', valid_until: '' })

  const capabilities = useAuthStore((state) => state.capabilities)
  const canApprove = capabilities.includes('hostel.bed.approve')
  const write = useHostelOperationsWrite()

  const dashboard = useAttendanceDashboard(day)
  const attendance = useAttendance(day)
  const leaves = useLeaves()
  const report = useOperationsReport('attendance', { start: reportStart, end: reportEnd })

  React.useEffect(() => {
    const next: Record<string, { status: AttendanceStatus; remarks: string }> = {}
    attendance.data?.forEach((row) => {
      next[row.student_id] = { status: row.status, remarks: row.remarks || '' }
    })
    setDraft(next)
  }, [attendance.data])

  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true)
    try {
      await action()
      setNotice({ message: success, severity: 'success' })
      return true
    } catch (error) {
      setNotice({ message: apiErrorMessage(error), severity: 'error' })
      return false
    } finally {
      setBusy(false)
    }
  }

  const saveAttendance = async () => {
    const records = (attendance.data || []).map((row) => ({
      student_id: row.student_id,
      status: draft[row.student_id]?.status || row.status,
      remarks: draft[row.student_id]?.remarks || null,
      check_in_at: row.check_in_at,
      check_out_at: row.check_out_at,
      expected_return_at: row.expected_return_at,
    }))
    await run(
      () => write('post', '/attendance', { attendance_date: day, records }),
      'Attendance saved',
    )
  }

  const saveLeave = async () => {
    if (!leaveForm.student_id || !leaveForm.valid_from || !leaveForm.valid_until) {
      setNotice({ message: 'Student and leave dates are required', severity: 'error' })
      return
    }
    const ok = await run(
      () => write('post', '/leaves', {
        ...leaveForm,
        valid_from: new Date(leaveForm.valid_from).toISOString(),
        valid_until: new Date(leaveForm.valid_until).toISOString(),
      }),
      'Leave request created',
    )
    if (ok) setLeaveOpen(false)
  }

  const decideLeave = async (row: LeaveRecord, decision: 'APPROVED' | 'CANCELLED') => {
    await run(() => write('put', `/leaves/${row.id}/decision`, { decision }), `Leave ${decision.toLowerCase()}`)
  }

  const cards = [
    { label: 'Total students', value: dashboard.data?.total_students, color: '#1976d2' },
    { label: 'Present', value: dashboard.data?.present, color: '#2e7d32' },
    { label: 'Absent', value: dashboard.data?.absent, color: '#d32f2f' },
    { label: 'On leave', value: dashboard.data?.on_leave, color: '#0288d1' },
    { label: 'Outside hostel', value: dashboard.data?.outside_hostel, color: '#ed6c02' },
    { label: 'Expected to return', value: dashboard.data?.expected_to_return, color: '#7b1fa2' },
    { label: 'Not marked', value: dashboard.data?.not_marked, color: '#757575' },
  ]

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 0.5 }}>
        <ClipboardCheck color="primary" />
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Daily hostel attendance</Typography>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Record attendance and approved leave. Absence alone does not release a bed.
      </Typography>

      <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', mb: 2, flexWrap: 'wrap' }}>
        <TextField size="small" type="date" label="Attendance date" value={day} onChange={(e) => setDay(e.target.value)} InputLabelProps={{ shrink: true }} />
        <Button variant="contained" onClick={() => void saveAttendance()} disabled={busy || !attendance.data?.length}>
          Save attendance
        </Button>
      </Box>

      <Grid container spacing={2} sx={{ mb: 3 }}>
        {cards.map((card) => (
          <Grid size={{ xs: 6, sm: 4, md: 3, lg: 2 }} key={card.label}>
            <Card variant="outlined">
              <CardContent>
                <Typography variant="caption" color="text.secondary">{card.label}</Typography>
                <Typography variant="h5" sx={{ fontWeight: 700, color: card.color }}>{card.value ?? 0}</Typography>
              </CardContent>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Tabs value={tab} onChange={(_, value: number) => setTab(value)} variant="scrollable" scrollButtons="auto" sx={{ mb: 2 }}>
        <Tab label="Attendance" />
        <Tab label="Leave records" />
        <Tab label="Reports" />
      </Tabs>

      {tab === 0 && (
        <Paper variant="outlined">
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Student</TableCell><TableCell>Room</TableCell><TableCell>Bed</TableCell>
                  <TableCell>Status</TableCell><TableCell>Remarks</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(attendance.data || []).map((row) => (
                  <TableRow key={row.student_id}>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{row.student_name || row.student_id}</Typography>
                      <Typography variant="caption" color="text.secondary">{row.student_id}</Typography>
                    </TableCell>
                    <TableCell>{row.room_number || '—'}</TableCell>
                    <TableCell>{row.seat_code || '—'}</TableCell>
                    <TableCell>
                      <FormControl size="small" sx={{ minWidth: 160 }}>
                        <InputLabel id={`status-${row.student_id}`}>Status</InputLabel>
                        <Select
                          labelId={`status-${row.student_id}`}
                          label="Status"
                          value={draft[row.student_id]?.status || row.status}
                          onChange={(event) => setDraft({
                            ...draft,
                            [row.student_id]: {
                              status: event.target.value as AttendanceStatus,
                              remarks: draft[row.student_id]?.remarks || '',
                            },
                          })}
                        >
                          {STATUSES.map((status) => <MenuItem key={status} value={status}>{STATUS_LABELS[status]}</MenuItem>)}
                        </Select>
                      </FormControl>
                    </TableCell>
                    <TableCell>
                      <TextField
                        size="small"
                        label="Remarks"
                        value={draft[row.student_id]?.remarks || ''}
                        onChange={(event) => setDraft({
                          ...draft,
                          [row.student_id]: {
                            status: draft[row.student_id]?.status || row.status,
                            remarks: event.target.value,
                          },
                        })}
                        InputLabelProps={{ shrink: true }}
                      />
                    </TableCell>
                  </TableRow>
                ))}
                {!attendance.isLoading && (attendance.data || []).length === 0 && (
                  <TableRow><TableCell colSpan={5} align="center">No active hostel students.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {tab === 1 && (
        <Paper variant="outlined">
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', p: 1.5 }}>
            <Button size="small" variant="contained" onClick={() => setLeaveOpen(true)}>Add leave</Button>
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Student</TableCell><TableCell>Type</TableCell><TableCell>From</TableCell>
                  <TableCell>To</TableCell><TableCell>Status</TableCell><TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(leaves.data || []).map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{row.student_name || row.student_id}</TableCell>
                    <TableCell>{row.leave_type}</TableCell>
                    <TableCell>{new Date(row.valid_from).toLocaleString()}</TableCell>
                    <TableCell>{new Date(row.valid_until).toLocaleString()}</TableCell>
                    <TableCell><Chip size="small" color={statusColor(row.status)} label={row.status} /></TableCell>
                    <TableCell align="right">
                      {canApprove && row.status === 'PENDING' && (
                        <>
                          <Button size="small" onClick={() => void decideLeave(row, 'APPROVED')} disabled={busy}>Approve</Button>
                          <Button size="small" color="error" onClick={() => void decideLeave(row, 'CANCELLED')} disabled={busy}>Cancel</Button>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {tab === 2 && (
        <Paper variant="outlined" sx={{ p: 2 }}>
          <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap' }}>
            <TextField size="small" type="date" label="From" value={reportStart} onChange={(e) => setReportStart(e.target.value)} InputLabelProps={{ shrink: true }} />
            <TextField size="small" type="date" label="To" value={reportEnd} onChange={(e) => setReportEnd(e.target.value)} InputLabelProps={{ shrink: true }} />
          </Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1 }}>Daily / monthly attendance report</Typography>
          <Table size="small">
            <TableHead><TableRow><TableCell>Student</TableCell><TableCell>Date</TableCell><TableCell>Status</TableCell><TableCell>Remarks</TableCell></TableRow></TableHead>
            <TableBody>
              {(report.data?.rows || []).map((row, index) => (
                <TableRow key={`${row.student_id}-${row.date}-${index}`}>
                  <TableCell>{String(row.student_name || row.student_id)}</TableCell>
                  <TableCell>{String(row.date)}</TableCell>
                  <TableCell><Chip size="small" color={statusColor(String(row.status))} label={String(row.status)} /></TableCell>
                  <TableCell>{String(row.remarks || '—')}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      )}

      <Dialog open={leaveOpen} onClose={() => setLeaveOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Add leave record</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          <TextField
            select
            label="Student"
            value={leaveForm.student_id}
            onChange={(e) => setLeaveForm({ ...leaveForm, student_id: e.target.value })}
            InputLabelProps={{ shrink: true }}
          >
            {(attendance.data || []).map((row) => <MenuItem key={row.student_id} value={row.student_id}>{row.student_name || row.student_id}</MenuItem>)}
          </TextField>
          <TextField label="Leave type" value={leaveForm.leave_type} onChange={(e) => setLeaveForm({ ...leaveForm, leave_type: e.target.value })} InputLabelProps={{ shrink: true }} />
          <TextField label="Reason" value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} InputLabelProps={{ shrink: true }} />
          <TextField type="datetime-local" label="From" value={leaveForm.valid_from} onChange={(e) => setLeaveForm({ ...leaveForm, valid_from: e.target.value })} InputLabelProps={{ shrink: true }} />
          <TextField type="datetime-local" label="To" value={leaveForm.valid_until} onChange={(e) => setLeaveForm({ ...leaveForm, valid_until: e.target.value })} InputLabelProps={{ shrink: true }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setLeaveOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => void saveLeave()} disabled={busy}>Save</Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={Boolean(notice)} autoHideDuration={5000} onClose={() => setNotice(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        {notice ? <Alert severity={notice.severity} onClose={() => setNotice(null)}>{notice.message}</Alert> : undefined}
      </Snackbar>
    </Box>
  )
}

export default HostelAttendance
