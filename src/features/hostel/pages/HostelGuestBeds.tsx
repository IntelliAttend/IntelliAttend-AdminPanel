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
import { BedDouble } from 'lucide-react'
import { useAuthStore } from '@store/authStore'
import {
  useEligibleBeds,
  useGuestAllocations,
  useGuests,
  useHostelOperationsWrite,
  useOperationsDashboard,
  useOperationsReport,
  useTemporaryBeds,
} from '../hooks/useHostelOperations'
import { apiErrorMessage } from '../utils/apiErrorMessage'
import type { GuestAllocation, GuestRecord, TemporaryBed } from '../types'

const today = () => new Date().toISOString().slice(0, 10)
const iso = (value: string) => (value ? new Date(value).toISOString() : '')
const fmt = (value: string | null) => (value ? new Date(value).toLocaleString() : '—')

const statusColor = (status: string) =>
  status === 'CHECKED_IN' || status === 'APPROVED' ? 'success'
    : status === 'PENDING' ? 'warning'
      : status === 'CHECKED_OUT' || status === 'RELEASED' ? 'info'
        : status === 'EXPIRED' || status === 'REJECTED' || status === 'CANCELLED' ? 'error' : 'default'

const HostelGuestBeds: React.FC = () => {
  const [tab, setTab] = React.useState(0)
  const [report, setReport] = React.useState('guests')
  const [day, setDay] = React.useState(today())
  const [windowFrom, setWindowFrom] = React.useState(`${today()}T09:00`)
  const [windowUntil, setWindowUntil] = React.useState(`${today()}T18:00`)
  const [busy, setBusy] = React.useState(false)
  const [notice, setNotice] = React.useState<{ message: string; severity: 'success' | 'error' } | null>(null)

  const [tempDialog, setTempDialog] = React.useState(false)
  const [tempSeat, setTempSeat] = React.useState('')
  const [tempReason, setTempReason] = React.useState('')
  const [guestDialog, setGuestDialog] = React.useState(false)
  const [guestForm, setGuestForm] = React.useState({ full_name: '', contact_number: '', id_reference: '', purpose: 'VISIT', person_visited: '', arrival_at: '', expected_departure_at: '', remarks: '' })
  const [allocationDialog, setAllocationDialog] = React.useState(false)
  const [allocationForm, setAllocationForm] = React.useState({ guest_id: '', seat_id: '', availability_id: '', valid_from: '', valid_until: '', remarks: '' })

  const capabilities = useAuthStore((state) => state.capabilities)
  const canApprove = capabilities.includes('hostel.bed.approve')
  const write = useHostelOperationsWrite()

  const dashboard = useOperationsDashboard(day)
  const eligible = useEligibleBeds(iso(windowFrom), iso(windowUntil), tab === 1 || tab === 3)
  const temporary = useTemporaryBeds()
  const guests = useGuests()
  const allocations = useGuestAllocations()
  const reportData = useOperationsReport(report)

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

  const selectedEligible = (eligible.data || []).find((row) => row.seat_id === tempSeat)
  const saveTemporary = async () => {
    if (!selectedEligible) {
      setNotice({ message: 'Choose an eligible bed', severity: 'error' })
      return
    }
    const ok = await run(() => write('post', '/temporary-beds', {
      seat_id: selectedEligible.seat_id,
      student_id: selectedEligible.student_id || null,
      leave_record_id: selectedEligible.leave_record_id || null,
      valid_from: iso(windowFrom),
      valid_until: iso(windowUntil),
      reason: tempReason || null,
    }), 'Temporary bed requested')
    if (ok) setTempDialog(false)
  }

  const decideTemporary = async (row: TemporaryBed, decision: 'APPROVED' | 'REJECTED') => {
    await run(() => write('put', `/temporary-beds/${row.id}/decision`, { decision }), `Bed ${decision.toLowerCase()}`)
  }

  const saveGuest = async () => {
    if (!guestForm.full_name || !guestForm.contact_number || !guestForm.arrival_at || !guestForm.expected_departure_at) {
      setNotice({ message: 'Name, contact and dates are required', severity: 'error' })
      return
    }
    const ok = await run(() => write('post', '/guests', {
      ...guestForm,
      arrival_at: iso(guestForm.arrival_at),
      expected_departure_at: iso(guestForm.expected_departure_at),
    }), 'Guest registered')
    if (ok) setGuestDialog(false)
  }

  const saveAllocation = async () => {
    if (!allocationForm.guest_id || !allocationForm.seat_id || !allocationForm.valid_from || !allocationForm.valid_until) {
      setNotice({ message: 'Guest, bed and dates are required', severity: 'error' })
      return
    }
    const ok = await run(() => write('post', '/guest-allocations', {
      ...allocationForm,
      availability_id: allocationForm.availability_id || null,
      valid_from: iso(allocationForm.valid_from),
      valid_until: iso(allocationForm.valid_until),
    }), 'Guest allocation created')
    if (ok) setAllocationDialog(false)
  }

  const allocationAction = async (row: GuestAllocation, action: 'approve' | 'check-in' | 'check-out' | 'expire') => {
    const paths: Record<typeof action, string> = {
      approve: `/guest-allocations/${row.id}/decision`,
      'check-in': `/guest-allocations/${row.id}/check-in`,
      'check-out': `/guest-allocations/${row.id}/check-out`,
      expire: `/guest-allocations/${row.id}/expire`,
    }
    const body = action === 'approve' ? { decision: 'APPROVED' } : {}
    await run(() => write(action === 'approve' ? 'put' : 'post', paths[action], body), `Guest ${action} recorded`)
  }

  const cards = [
    { label: 'Total students', value: dashboard.data?.total_students, color: '#1976d2' },
    { label: 'Available beds', value: dashboard.data?.available_beds, color: '#2e7d32' },
    { label: 'Temporarily allocated', value: dashboard.data?.temporary_beds, color: '#7b1fa2' },
    { label: 'Current guests', value: dashboard.data?.current_guests, color: '#0288d1' },
    { label: 'Expected checkouts', value: dashboard.data?.expected_checkouts, color: '#ed6c02' },
    { label: 'Overdue checkouts', value: dashboard.data?.overdue_checkouts, color: '#d32f2f' },
  ]

  const approvedForSeat = (seatId: string) =>
    (temporary.data || []).filter((row) => row.seat_id === seatId && row.status === 'APPROVED')

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 0.5 }}>
        <BedDouble color="primary" />
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Guest beds & daily occupancy</Typography>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Absence never releases a bed. Occupied beds require an approved leave record before temporary use.
      </Typography>

      <Tabs value={tab} onChange={(_, value: number) => setTab(value)} variant="scrollable" scrollButtons="auto" sx={{ mb: 2 }}>
        <Tab label="Dashboard" />
        <Tab label="Temporary beds" />
        <Tab label="Guests" />
        <Tab label="Allocations" />
        <Tab label="Reports" />
      </Tabs>

      {tab === 0 && (
        <Box>
          <Box sx={{ mb: 2 }}><TextField size="small" type="date" label="Date" value={day} onChange={(e) => setDay(e.target.value)} InputLabelProps={{ shrink: true }} /></Box>
          <Grid container spacing={2} sx={{ mb: 3 }}>
            {cards.map((card) => (
              <Grid size={{ xs: 6, sm: 4, md: 2 }} key={card.label}>
                <Card variant="outlined"><CardContent>
                  <Typography variant="caption" color="text.secondary">{card.label}</Typography>
                  <Typography variant="h5" sx={{ fontWeight: 700, color: card.color }}>{card.value ?? 0}</Typography>
                </CardContent></Card>
              </Grid>
            ))}
          </Grid>
          <Paper variant="outlined">
            <Box sx={{ p: 2 }}><Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Room-wise bed occupancy</Typography></Box>
            <Table size="small">
              <TableHead><TableRow><TableCell>Room</TableCell><TableCell align="right">Total</TableCell><TableCell align="right">Permanent</TableCell><TableCell align="right">Temporary</TableCell><TableCell align="right">Available</TableCell><TableCell align="right">Unavailable</TableCell></TableRow></TableHead>
              <TableBody>
                {(dashboard.data?.room_occupancy || []).map((row) => (
                  <TableRow key={row.room}>
                    <TableCell>{row.room}</TableCell>
                    <TableCell align="right">{row.total}</TableCell>
                    <TableCell align="right"><Chip size="small" label={row.permanent} /></TableCell>
                    <TableCell align="right"><Chip size="small" color="secondary" label={row.temporary} /></TableCell>
                    <TableCell align="right"><Chip size="small" color="success" label={row.available} /></TableCell>
                    <TableCell align="right"><Chip size="small" color="default" label={row.unavailable} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Paper>
        </Box>
      )}

      {tab === 1 && (
        <Box>
          <Box sx={{ display: 'flex', gap: 2, mb: 2, flexWrap: 'wrap', alignItems: 'center' }}>
            <TextField size="small" type="datetime-local" label="From" value={windowFrom} onChange={(e) => setWindowFrom(e.target.value)} InputLabelProps={{ shrink: true }} />
            <TextField size="small" type="datetime-local" label="Until" value={windowUntil} onChange={(e) => setWindowUntil(e.target.value)} InputLabelProps={{ shrink: true }} />
            <Button size="small" variant="contained" onClick={() => setTempDialog(true)}>Request temporary bed</Button>
          </Box>
          <Paper variant="outlined">
            <Box sx={{ p: 2 }}><Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Eligible beds</Typography></Box>
            <Table size="small">
              <TableHead><TableRow><TableCell>Room</TableCell><TableCell>Bed</TableCell><TableCell>Source</TableCell><TableCell>Student</TableCell><TableCell align="right">Action</TableCell></TableRow></TableHead>
              <TableBody>
                {(eligible.data || []).map((row) => (
                  <TableRow key={row.seat_id}>
                    <TableCell>{row.room_number}</TableCell><TableCell>{row.seat_code}</TableCell>
                    <TableCell><Chip size="small" color={row.source === 'VACANT' ? 'success' : 'info'} label={row.source} /></TableCell>
                    <TableCell>{row.student_id || '—'}</TableCell>
                    <TableCell align="right"><Button size="small" onClick={() => { setTempSeat(row.seat_id); setTempDialog(true) }}>Request</Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Paper>
          <Paper variant="outlined" sx={{ mt: 2 }}>
            <Box sx={{ p: 2 }}><Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Temporary bed requests</Typography></Box>
            <Table size="small">
              <TableHead><TableRow><TableCell>Bed</TableCell><TableCell>Window</TableCell><TableCell>Status</TableCell><TableCell align="right">Actions</TableCell></TableRow></TableHead>
              <TableBody>
                {(temporary.data || []).map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{row.room_number} / {row.seat_code}</TableCell>
                    <TableCell>{fmt(row.valid_from)} → {fmt(row.valid_until)}</TableCell>
                    <TableCell><Chip size="small" color={statusColor(row.status)} label={row.status} /></TableCell>
                    <TableCell align="right">
                      {canApprove && row.status === 'PENDING' && (
                        <>
                          <Button size="small" onClick={() => void decideTemporary(row, 'APPROVED')} disabled={busy}>Approve</Button>
                          <Button size="small" color="error" onClick={() => void decideTemporary(row, 'REJECTED')} disabled={busy}>Reject</Button>
                        </>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Paper>
        </Box>
      )}

      {tab === 2 && (
        <Paper variant="outlined">
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', p: 1.5 }}>
            <Button size="small" variant="contained" onClick={() => setGuestDialog(true)}>Register guest</Button>
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead><TableRow><TableCell>Guest</TableCell><TableCell>Contact</TableCell><TableCell>Reference</TableCell><TableCell>Purpose</TableCell><TableCell>Arrival</TableCell><TableCell>Status</TableCell></TableRow></TableHead>
              <TableBody>
                {(guests.data || []).map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{row.full_name}</TableCell><TableCell>{row.contact_number}</TableCell>
                    <TableCell>{row.id_reference || '—'}</TableCell><TableCell>{row.purpose}</TableCell>
                    <TableCell>{fmt(row.arrival_at)}</TableCell>
                    <TableCell><Chip size="small" color={statusColor(row.status)} label={row.status} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {tab === 3 && (
        <Paper variant="outlined">
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', p: 1.5 }}>
            <Button size="small" variant="contained" onClick={() => setAllocationDialog(true)}>Allocate bed</Button>
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead><TableRow><TableCell>Guest</TableCell><TableCell>Room / Bed</TableCell><TableCell>Period</TableCell><TableCell>Status</TableCell><TableCell align="right">Actions</TableCell></TableRow></TableHead>
              <TableBody>
                {(allocations.data || []).map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{row.guest_name || row.guest_id}</TableCell>
                    <TableCell>{row.room_number} / {row.seat_code}</TableCell>
                    <TableCell>{fmt(row.valid_from)} → {fmt(row.valid_until)}</TableCell>
                    <TableCell><Chip size="small" color={statusColor(row.status)} label={row.status} /></TableCell>
                    <TableCell align="right">
                      {canApprove && row.status === 'PENDING' && <Button size="small" onClick={() => void allocationAction(row, 'approve')} disabled={busy}>Approve</Button>}
                      {row.status === 'APPROVED' && <Button size="small" onClick={() => void allocationAction(row, 'check-in')} disabled={busy}>Check in</Button>}
                      {row.status === 'CHECKED_IN' && (
                        <>
                          <Button size="small" onClick={() => void allocationAction(row, 'check-out')} disabled={busy}>Check out</Button>
                          <Button size="small" color="error" onClick={() => void allocationAction(row, 'expire')} disabled={busy}>Expire</Button>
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

      {tab === 4 && (
        <Paper variant="outlined" sx={{ p: 2 }}>
          <FormControl size="small" sx={{ minWidth: 240, mb: 2 }}>
            <InputLabel id="report-type">Report</InputLabel>
            <Select labelId="report-type" label="Report" value={report} onChange={(e) => setReport(e.target.value)}>
              <MenuItem value="guests">Guest registration</MenuItem>
              <MenuItem value="checkins">Guest check-in / check-out</MenuItem>
              <MenuItem value="temporary_allocations">Temporary bed history</MenuItem>
              <MenuItem value="room_occupancy">Room-wise occupancy</MenuItem>
              <MenuItem value="bed_utilization">Bed utilization</MenuItem>
            </Select>
          </FormControl>
          <Table size="small">
            <TableHead><TableRow>{Object.keys(reportData.data?.rows?.[0] || { value: 'No rows' }).map((key) => <TableCell key={key}>{key}</TableCell>)}</TableRow></TableHead>
            <TableBody>
              {(reportData.data?.rows || []).map((row, index) => (
                <TableRow key={index}>{Object.values(row).map((value, cell) => <TableCell key={cell}>{String(value ?? '—')}</TableCell>)}</TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      )}

      <Dialog aria-labelledby="dialog-title-1" open={tempDialog} onClose={() => setTempDialog(false)} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-1">Request temporary bed</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          <TextField select label="Eligible bed" value={tempSeat} onChange={(e) => setTempSeat(e.target.value)} InputLabelProps={{ shrink: true }}>
            {(eligible.data || []).map((row) => <MenuItem key={row.seat_id} value={row.seat_id}>{row.room_number} / {row.seat_code} · {row.source}</MenuItem>)}
          </TextField>
          <TextField label="Reason" value={tempReason} onChange={(e) => setTempReason(e.target.value)} InputLabelProps={{ shrink: true }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTempDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => void saveTemporary()} disabled={busy}>Request</Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-2" open={guestDialog} onClose={() => setGuestDialog(false)} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-2">Register guest</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          <TextField label="Full name" value={guestForm.full_name} onChange={(e) => setGuestForm({ ...guestForm, full_name: e.target.value })} InputLabelProps={{ shrink: true }} />
          <TextField label="Contact number" value={guestForm.contact_number} onChange={(e) => setGuestForm({ ...guestForm, contact_number: e.target.value })} InputLabelProps={{ shrink: true }} />
          <TextField label="ID / reference" value={guestForm.id_reference} onChange={(e) => setGuestForm({ ...guestForm, id_reference: e.target.value })} InputLabelProps={{ shrink: true }} />
          <TextField label="Purpose" value={guestForm.purpose} onChange={(e) => setGuestForm({ ...guestForm, purpose: e.target.value })} InputLabelProps={{ shrink: true }} />
          <TextField label="Person visited" value={guestForm.person_visited} onChange={(e) => setGuestForm({ ...guestForm, person_visited: e.target.value })} InputLabelProps={{ shrink: true }} />
          <TextField type="datetime-local" label="Arrival" value={guestForm.arrival_at} onChange={(e) => setGuestForm({ ...guestForm, arrival_at: e.target.value })} InputLabelProps={{ shrink: true }} />
          <TextField type="datetime-local" label="Expected departure" value={guestForm.expected_departure_at} onChange={(e) => setGuestForm({ ...guestForm, expected_departure_at: e.target.value })} InputLabelProps={{ shrink: true }} />
          <TextField label="Remarks" value={guestForm.remarks} onChange={(e) => setGuestForm({ ...guestForm, remarks: e.target.value })} InputLabelProps={{ shrink: true }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setGuestDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => void saveGuest()} disabled={busy}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-3" open={allocationDialog} onClose={() => setAllocationDialog(false)} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-3">Allocate bed to guest</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          <TextField select label="Guest" value={allocationForm.guest_id} onChange={(e) => setAllocationForm({ ...allocationForm, guest_id: e.target.value })} InputLabelProps={{ shrink: true }}>
            {(guests.data || []).map((row: GuestRecord) => <MenuItem key={row.id} value={row.id}>{row.full_name}</MenuItem>)}
          </TextField>
          <TextField select label="Eligible bed" value={allocationForm.seat_id} onChange={(e) => setAllocationForm({ ...allocationForm, seat_id: e.target.value, availability_id: '' })} InputLabelProps={{ shrink: true }}>
            {(eligible.data || []).map((row) => <MenuItem key={row.seat_id} value={row.seat_id}>{row.room_number} / {row.seat_code} · {row.source}</MenuItem>)}
          </TextField>
          {approvedForSeat(allocationForm.seat_id).length > 0 && (
            <TextField select label="Approved temporary availability" value={allocationForm.availability_id} onChange={(e) => setAllocationForm({ ...allocationForm, availability_id: e.target.value })} InputLabelProps={{ shrink: true }}>
              {approvedForSeat(allocationForm.seat_id).map((row) => <MenuItem key={row.id} value={row.id}>{fmt(row.valid_from)} → {fmt(row.valid_until)}</MenuItem>)}
            </TextField>
          )}
          <TextField type="datetime-local" label="From" value={allocationForm.valid_from} onChange={(e) => setAllocationForm({ ...allocationForm, valid_from: e.target.value })} InputLabelProps={{ shrink: true }} />
          <TextField type="datetime-local" label="Until" value={allocationForm.valid_until} onChange={(e) => setAllocationForm({ ...allocationForm, valid_until: e.target.value })} InputLabelProps={{ shrink: true }} />
          <TextField label="Remarks" value={allocationForm.remarks} onChange={(e) => setAllocationForm({ ...allocationForm, remarks: e.target.value })} InputLabelProps={{ shrink: true }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAllocationDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => void saveAllocation()} disabled={busy}>Allocate</Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={Boolean(notice)} autoHideDuration={6000} onClose={() => setNotice(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        {notice ? <Alert severity={notice.severity} onClose={() => setNotice(null)}>{notice.message}</Alert> : undefined}
      </Snackbar>
    </Box>
  )
}

export default HostelGuestBeds
