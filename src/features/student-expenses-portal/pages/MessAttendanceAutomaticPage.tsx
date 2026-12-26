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
  Typography,
} from '@mui/material'
import { ScanLine } from 'lucide-react'
import { studentExpensesApi } from '@features/student-expenses/api'
import { useSeAttendance, useSeCapabilities, useSeConfig, useSeMutation } from '@features/student-expenses/hooks/useStudentExpenses'
import {
  EmptyState,
  ErrorAlert,
  LoadingState,
  RefreshButton,
} from '@features/student-expenses/components/SeUi'
import { PageHeader, StatCard } from '@features/accounts/components/AccountsUi'
import { errorMessage, todayIso, TABLE_HEAD_SX } from '@features/student-expenses/utils/format'

interface ScanResult {
  student: { student_id: string; name: string }
  meal_session: string
  date: string
  status: string
  source: string
  duplicate: boolean
}

export default function MessAttendanceAutomaticPage() {
  const caps = useSeCapabilities()
  const config = useSeConfig()
  const [date, setDate] = useState(todayIso())
  const [mealSession, setMealSession] = useState('LUNCH')
  const [hostelId, setHostelId] = useState('')
  const [identifier, setIdentifier] = useState('')
  const [source, setSource] = useState('QR')
  const [result, setResult] = useState<ScanResult | null>(null)
  const [scanError, setScanError] = useState<string | null>(null)
  const [history, setHistory] = useState<ScanResult[]>([])

  const filters = useMemo(() => ({ date, meal_session: mealSession, hostel_id: hostelId || undefined }), [date, mealSession, hostelId])
  const { data, isLoading, isFetching, error, refetch } = useSeAttendance(filters)
  const scanMut = useSeMutation(async (body: Record<string, unknown>) => studentExpensesApi.scanAttendance(body))

  const mealSessions = config.data?.meal_sessions ?? [
    { code: 'BREAKFAST', label: 'Breakfast' },
    { code: 'LUNCH', label: 'Lunch' },
    { code: 'EVENING_SNACK', label: 'Evening Snacks' },
    { code: 'DINNER', label: 'Dinner' },
  ]

  const doScan = async () => {
    setScanError(null)
    setResult(null)
    const value = identifier.trim()
    if (!value) { setScanError('Scan a QR/barcode or enter the admission number / student ID.'); return }
    try {
      const res = await scanMut.mutateAsync({ identifier: value, meal_session: mealSession, date, source })
      const entry: ScanResult = {
        student: res.student, meal_session: res.meal_session, date: res.date,
        status: res.status, source: res.source, duplicate: res.duplicate,
      }
      setResult(entry)
      setHistory((prev) => [entry, ...prev].slice(0, 20))
      setIdentifier('')
      void refetch()
    } catch (e) {
      setScanError(errorMessage(e))
    }
  }

  const summary = data?.summary

  return (
    <Box>
      <PageHeader
        title="Mess Attendance — Automatic"
        subtitle="QR / barcode / RFID scanning with registration and meal validation"
        actions={<RefreshButton onRefresh={() => void refetch()} busy={isFetching} />}
      />
      <ErrorAlert message={scanError ?? (error ? errorMessage(error) : null)} />
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} flexWrap="wrap">
          <IntelliDateField label="Date" type="date" size="small" value={date} onChange={(e) => setDate(e.target.value)} InputLabelProps={{ shrink: true }} sx={{ minWidth: 160 }} />
          <TextField select label="Meal Session" size="small" value={mealSession} onChange={(e) => setMealSession(e.target.value)} sx={{ minWidth: 190 }}>
            {mealSessions.map((m) => <MenuItem key={m.code} value={m.code}>{m.label}</MenuItem>)}
          </TextField>
          <TextField select label="Hostel" size="small" value={hostelId} onChange={(e) => setHostelId(e.target.value)} sx={{ minWidth: 180 }}>
            <MenuItem value="">All Hostels</MenuItem>
            {(config.data?.hostels ?? []).map((h) => <MenuItem key={h.id} value={h.id}>{h.name}</MenuItem>)}
          </TextField>
        </Stack>
      </Paper>

      {summary && (
        <Grid container spacing={2} sx={{ mb: 2 }}>
          <Grid size={{ xs: 6, md: 3 }}><StatCard label="Registered" value={summary.registered} /></Grid>
          <Grid size={{ xs: 6, md: 3 }}><StatCard label="Present" value={summary.present} color="success.main" /></Grid>
          <Grid size={{ xs: 6, md: 3 }}><StatCard label="Absent" value={summary.absent} color={summary.absent > 0 ? 'warning.main' : undefined} /></Grid>
          <Grid size={{ xs: 6, md: 3 }}><StatCard label="Attendance %" value={`${summary.percentage}%`} /></Grid>
        </Grid>
      )}

      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Typography fontWeight={700} sx={{ mb: 1.5 }}>Scan Student Card</Typography>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }}>
          <TextField select label="Source" size="small" value={source} onChange={(e) => setSource(e.target.value)} sx={{ minWidth: 150 }}>
            <MenuItem value="QR">QR Code</MenuItem>
            <MenuItem value="BARCODE">Barcode</MenuItem>
            <MenuItem value="RFID">RFID Card</MenuItem>
          </TextField>
          <TextField
            label="Scanned Code / Admission No" size="small" autoFocus
            value={identifier} onChange={(e) => setIdentifier(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') void doScan() }}
            placeholder="Scan or type member code, then press Enter…"
            sx={{ minWidth: 280, flex: 1 }}
          />
          <Button variant="contained" startIcon={<ScanLine size={16} />} onClick={() => void doScan()} disabled={!caps.canAttendance || scanMut.isPending}>
            {scanMut.isPending ? 'Marking…' : 'Mark Attendance'}
          </Button>
        </Stack>
        {result && (
          <Alert severity={result.duplicate ? 'warning' : 'success'} sx={{ mt: 2 }}>
            {result.duplicate
              ? `${result.student.name} was already marked present for ${result.meal_session} on ${result.date} (${result.source}).`
              : `${result.student.name} marked PRESENT for ${result.meal_session} on ${result.date} via ${result.source}.`}
          </Alert>
        )}
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          Scanning validates an active mess registration and meal enablement for the session. Duplicate scans are reported, never double-marked.
        </Typography>
      </Paper>

      {history.length > 0 && (
        <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
          <Typography fontWeight={700} sx={{ mb: 1 }}>This Session's Scans</Typography>
          <Table size="small" sx={TABLE_HEAD_SX}>
            <TableHead><TableRow><TableCell>Student</TableCell><TableCell>Session</TableCell><TableCell>Source</TableCell><TableCell>Status</TableCell></TableRow></TableHead>
            <TableBody>
              {history.map((h, i) => (
                <TableRow key={i}>
                  <TableCell>{h.student.name}</TableCell>
                  <TableCell>{h.meal_session}</TableCell>
                  <TableCell>{h.source}</TableCell>
                  <TableCell><Chip size="small" label={h.duplicate ? 'ALREADY PRESENT' : h.status} color="success" variant="outlined" /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Paper>
      )}

      {isLoading ? <LoadingState /> : (data?.items.length ?? 0) === 0 ? (
        <EmptyState message="No hostel members are registered for mess attendance." />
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
                </TableRow>
              </TableHead>
              <TableBody>
                {(data?.items ?? []).map((row) => (
                  <TableRow key={row.student_id} hover>
                    <TableCell>{row.name}</TableCell>
                    <TableCell>{row.admission_no ?? '—'}</TableCell>
                    <TableCell><Chip size="small" label={row.meal_enabled ? 'YES' : 'NO'} color={row.meal_enabled ? 'success' : 'default'} variant="outlined" /></TableCell>
                    <TableCell>{row.status ? <Chip size="small" label={row.status} color={row.status === 'PRESENT' ? 'success' : 'error'} variant="outlined" /> : <Chip size="small" label="UNMARKED" variant="outlined" />}</TableCell>
                    <TableCell>{row.source ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}
    </Box>
  )
}
