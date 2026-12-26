import { useMemo, useState } from 'react'
import { IntelliDateField } from '@shared/components/IntelliDateField'
import {
  Alert,
  Box,
  Button,
  Chip,
  Grid,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { ScanLine, Save, UserCheck, UserX } from 'lucide-react'
import { studentExpensesApi } from '../api'
import { useSeAttendance, useSeCapabilities, useSeConfig, useSeMutation } from '../hooks/useStudentExpenses'
import {
  EmptyState,
  ErrorAlert,
  LoadingState,
  RefreshButton,
} from '../components/SeUi'
import {
  PageHeader,
} from '@features/accounts/components/AccountsUi'
import { StatusCard } from '../components/SeUi'
import { errorMessage, todayIso, TABLE_HEAD_SX } from '../utils/format'


type Mark = 'PRESENT' | 'ABSENT'

export default function MessAttendancePage() {
  const caps = useSeCapabilities()
  const config = useSeConfig()
  const [date, setDate] = useState(todayIso())
  const [mealSession, setMealSession] = useState('LUNCH')
  const [hostelId, setHostelId] = useState('')
  const [overrides, setOverrides] = useState<Record<string, Mark>>({})
  const [scanValue, setScanValue] = useState('')
  const [scanSource, setScanSource] = useState('QR')
  const [scanMessage, setScanMessage] = useState<{ severity: 'success' | 'warning' | 'error'; text: string } | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const filters = useMemo(() => ({ date, meal_session: mealSession, hostel_id: hostelId || undefined }), [date, mealSession, hostelId])
  const { data, isLoading, isFetching, error, refetch } = useSeAttendance(filters)
  const bulkMut = useSeMutation(async (body: Record<string, unknown>) => studentExpensesApi.bulkAttendance(body))
  const scanMut = useSeMutation(async (body: Record<string, unknown>) => studentExpensesApi.scanAttendance(body))

  const markOf = (row: { student_id: string; status?: string | null }): Mark | undefined =>
    overrides[row.student_id] ?? (row.status === 'PRESENT' || row.status === 'ABSENT' ? row.status : undefined)
  const resetMarks = () => setOverrides({})

  const mealSessions = config.data?.meal_sessions ?? [
    { code: 'BREAKFAST', label: 'Breakfast' },
    { code: 'LUNCH', label: 'Lunch' },
    { code: 'EVENING_SNACK', label: 'Evening Snacks' },
    { code: 'DINNER', label: 'Dinner' },
  ]

  const saveBulk = async () => {
    setActionError(null)
    const marks = (data?.items ?? []).map((row) => ({ student_id: row.student_id, status: markOf(row) })).filter((m) => m.status)
    if (marks.length === 0) { setActionError('Mark at least one student before saving.'); return }
    try {
      await bulkMut.mutateAsync({ date, meal_session: mealSession, hostel_id: hostelId || undefined, marks })
    } catch (e) {
      setActionError(errorMessage(e))
    }
  }

  const doScan = async () => {
    setScanMessage(null)
    setActionError(null)
    const identifier = scanValue.trim()
    if (!identifier) { setScanMessage({ severity: 'error', text: 'Scan a QR/barcode or enter admission number / student ID.' }); return }
    try {
      const result = await scanMut.mutateAsync({ identifier, meal_session: mealSession, date, source: scanSource })
      setScanMessage({
        severity: result.duplicate ? 'warning' : 'success',
        text: result.duplicate
          ? `${result.student.name} already marked present for ${result.meal_session} on ${result.date} (${result.source}).`
          : `${result.student.name} marked PRESENT for ${result.meal_session} via ${result.source}.`,
      })
      setScanValue('')
      void refetch()
    } catch (e) {
      setScanMessage({ severity: 'error', text: errorMessage(e) })
    }
  }

  const summary = data?.summary

  return (
    <Box>
      <PageHeader
        title="Mess Attendance"
        subtitle="Manual roster marking and QR / barcode scanning per meal session"
        actions={<RefreshButton onRefresh={() => void refetch()} busy={isFetching} />}
      />
      <ErrorAlert message={actionError ?? (error ? errorMessage(error) : null)} />
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} flexWrap="wrap">
          <IntelliDateField label="Date" type="date" size="small" value={date} onChange={(e) => { setDate(e.target.value); resetMarks() }} InputLabelProps={{ shrink: true }} sx={{ minWidth: 160 }} />
          <TextField select label="Meal Session" size="small" value={mealSession} onChange={(e) => { setMealSession(e.target.value); resetMarks() }} sx={{ minWidth: 190 }}>
            {mealSessions.map((m) => <MenuItem key={m.code} value={m.code}>{m.label}</MenuItem>)}
          </TextField>
          <TextField select label="Hostel" size="small" value={hostelId} onChange={(e) => { setHostelId(e.target.value); resetMarks() }} sx={{ minWidth: 180 }}>
            <MenuItem value="">All Hostels</MenuItem>
            {(config.data?.hostels ?? []).map((h) => <MenuItem key={h.id} value={h.id}>{h.name}</MenuItem>)}
          </TextField>
          <Button variant="contained" startIcon={<Save size={15} />} onClick={() => void saveBulk()} disabled={!caps.canAttendance || bulkMut.isPending}>
            {bulkMut.isPending ? 'Saving…' : 'Save Marks'}
          </Button>
        </Stack>
      </Paper>

      {summary && (
        <Grid container spacing={2} sx={{ mb: 2 }}>
          <Grid size={{xs: 6, md: 3}}><StatusCard label="Registered" value={String(summary.registered)} /></Grid>
          <Grid size={{xs: 6, md: 3}}><StatusCard label="Present" value={String(summary.present)} icon={<UserCheck size={18} />} /></Grid>
          <Grid size={{xs: 6, md: 3}}><StatusCard label="Absent" value={String(summary.absent)} icon={<UserX size={18} />} tone={summary.absent > 0 ? 'warning' : undefined} /></Grid>
          <Grid size={{xs: 6, md: 3}}><StatusCard label="Attendance %" value={`${summary.percentage}%`} /></Grid>
        </Grid>
      )}

      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Typography fontWeight={700} sx={{ mb: 1.5 }}>Scan Attendance (QR / Barcode / RFID)</Typography>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }}>
          <TextField select label="Source" size="small" value={scanSource} onChange={(e) => setScanSource(e.target.value)} sx={{ minWidth: 150 }}>
            <MenuItem value="QR">QR Code</MenuItem>
            <MenuItem value="BARCODE">Barcode</MenuItem>
            <MenuItem value="RFID">RFID Card</MenuItem>
          </TextField>
          <TextField label="Scanned Code / Admission No" size="small" value={scanValue} onChange={(e) => setScanValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') void doScan() }} placeholder="Scan or type member code…" sx={{ minWidth: 280, flex: 1 }} />
          <Button variant="contained" startIcon={<ScanLine size={16} />} onClick={() => void doScan()} disabled={!caps.canAttendance || scanMut.isPending}>
            {scanMut.isPending ? 'Marking…' : 'Mark Attendance'}
          </Button>
        </Stack>
        {scanMessage && <Alert severity={scanMessage.severity} sx={{ mt: 2 }}>{scanMessage.text}</Alert>}
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          Scanning validates an active mess registration and the meal enablement for that session; duplicates are reported, not double-marked.
        </Typography>
      </Paper>

      {isLoading ? <LoadingState /> : (data?.items.length ?? 0) === 0 ? (
        <EmptyState message="No hostel members are registered for mess attendance. Register students in the hostel module first." />
      ) : (
        <Paper variant="outlined">
          <TableContainer>
            <Table size="small" sx={TABLE_HEAD_SX}>
              <TableHead>
                <TableRow>
                  <TableCell>Student</TableCell>
                  <TableCell>Admission / Member Code</TableCell>
                  <TableCell>Meal Enabled</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Source</TableCell>
                  <TableCell>Mark</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(data?.items ?? []).map((row) => {
                  const mark = markOf(row)
                  return (
                    <TableRow key={row.student_id} hover>
                      <TableCell>{row.name}</TableCell>
                      <TableCell>{row.admission_no ?? '—'}</TableCell>
                      <TableCell>
                        <Chip size="small" label={row.meal_enabled ? 'YES' : 'NO'} color={row.meal_enabled ? 'success' : 'default'} variant="outlined" />
                      </TableCell>
                      <TableCell>
                        {mark ? <Chip size="small" label={mark} color={mark === 'PRESENT' ? 'success' : 'error'} variant="outlined" /> : <Chip size="small" label="UNMARKED" variant="outlined" />}
                      </TableCell>
                      <TableCell>{row.source ?? '—'}</TableCell>
                      <TableCell>
                        <ToggleButtonGroup
                          size="small"
                          exclusive
                          value={mark ?? ''}
                          onChange={(_, value: Mark | null) => {
                            if (value) setOverrides((prev) => ({ ...prev, [row.student_id]: value }))
                          }}
                          disabled={!caps.canAttendance}
                        >
                          <ToggleButton value="PRESENT" color="success">Present</ToggleButton>
                          <ToggleButton value="ABSENT" color="error">Absent</ToggleButton>
                        </ToggleButtonGroup>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </TableContainer>
          <Typography variant="body2" sx={{ px: 2, py: 1.5 }}>
            {data?.meal_label} · {data?.date} · Unmarked: <strong>{summary?.unmarked ?? 0}</strong>
          </Typography>
        </Paper>
      )}
    </Box>
  )
}
