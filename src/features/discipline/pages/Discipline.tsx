/**
 * Discipline - what a student did, and what it blocks.
 *
 * The point of this screen is the last column: a record whose type blocks
 * exit and is still open stops the transfer certificate. So the office can
 * see the consequence of leaving a case open.
 */

import { useState } from 'react'
import {
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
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
import { ShieldAlert } from 'lucide-react'
import ActionSnackbar from '@shared/components/ActionSnackbar'
import { Reveal } from '@shared/components/Reveal'
import {
  useExitBlocking,
  useRecordDiscipline,
  useResolveDiscipline,
  useStudentDiscipline,
} from '../hooks/useDiscipline'

export default function Discipline() {
  const [studentId, setStudentId] = useState('')
  const [recordOpen, setRecordOpen] = useState(false)
  const [form, setForm] = useState({
    type_code: '',
    details: '',
    action_taken: '',
    occurred_on: '',
  })
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)

  const { data: records = [], isLoading } = useStudentDiscipline(studentId.trim() || undefined)
  const { data: blocking = [] } = useExitBlocking(studentId.trim() || undefined)
  const record = useRecordDiscipline()
  const resolve = useResolveDiscipline()

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    try {
      await fn()
      setSnack({ message: ok, severity: 'success' })
    } catch (e: unknown) {
      const msg =
        (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
        'That was refused.'
      setSnack({ message: msg, severity: 'error' })
    }
  }

  const submitRecord = async () => {
    if (!studentId.trim() || !form.type_code.trim()) {
      setSnack({ message: 'A student and a type are required.', severity: 'error' })
      return
    }
    await run(
      () =>
        record.mutateAsync({
          student_id: studentId.trim(),
          type_code: form.type_code.trim(),
          details: form.details.trim() || null,
          action_taken: form.action_taken.trim() || null,
          occurred_on: form.occurred_on.trim() || null,
        }),
      'Recorded.',
    )
    setRecordOpen(false)
    setForm({ type_code: '', details: '', action_taken: '', occurred_on: '' })
  }

  return (
    <Box sx={{ p: 3, maxWidth: 1100, mx: 'auto' }}>
      <Reveal>
        <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>
          Discipline
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          An open case of a blocking type stops the transfer certificate.
        </Typography>
      </Reveal>

      <Reveal delay={80}>
        <Stack direction="row" spacing={2} sx={{ mb: 2, alignItems: 'center' }}>
          <TextField
            label="Student id"
            value={studentId}
            onChange={(e) => setStudentId(e.target.value)}
            size="small"
            helperText="Whose record to read."
          />
          <Button variant="contained" disabled={!studentId.trim()} onClick={() => setRecordOpen(true)}>
            Record something
          </Button>
        </Stack>
      </Reveal>

      {blocking.length > 0 && (
        <Reveal delay={100}>
          <Card sx={{ mb: 2, p: 2, borderColor: 'error.main', borderWidth: 1 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <ShieldAlert size={18} color="#ef4444" />
              <Typography variant="body2" fontWeight={600} color="error.main">
                This student cannot be issued a transfer certificate until these are resolved:
              </Typography>
            </Stack>
            <Stack direction="row" spacing={1} sx={{ mt: 1, flexWrap: 'wrap' }}>
              {blocking.map((b) => (
                <Chip key={b.id} size="small" color="error" label={b.type_name ?? b.type_code} />
              ))}
            </Stack>
          </Card>
        </Reveal>
      )}

      <Reveal delay={140}>
        <Card>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Type</TableCell>
                  <TableCell>Severity</TableCell>
                  <TableCell>Details</TableCell>
                  <TableCell>Occurred</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {isLoading && (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <Box sx={{ textAlign: 'center', py: 3 }}>
                        <CircularProgress size={22} />
                      </Box>
                    </TableCell>
                  </TableRow>
                )}
                {!isLoading && records.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                        Nothing recorded.
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
                {records.map((r) => (
                  <TableRow key={r.id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>
                        {r.type_name ?? r.type_code}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        color={r.severity === 'severe' ? 'error' : r.severity === 'major' ? 'warning' : 'default'}
                        label={r.severity}
                      />
                    </TableCell>
                    <TableCell>{r.details ?? '—'}</TableCell>
                    <TableCell>{r.occurred_on ?? '—'}</TableCell>
                    <TableCell>
                      <Chip size="small" color={r.status === 'open' ? 'error' : 'success'} label={r.status} />
                    </TableCell>
                    <TableCell align="right">
                      {r.status === 'open' && (
                        <Button
                          size="small"
                          variant="text"
                          onClick={() =>
                            run(
                              () => resolve.mutateAsync({ recordId: r.id, comment: 'Resolved' }),
                              'Resolved.',
                            )
                          }
                        >
                          Resolve
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Reveal>

      <Dialog aria-labelledby="dialog-title-1" open={recordOpen} onClose={() => setRecordOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-1">Record an incident</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Type code"
              value={form.type_code}
              onChange={(e) => setForm({ ...form, type_code: e.target.value })}
              size="small"
              helperText="The offence code, e.g. theft"
              required
            />
            <TextField
              label="Details"
              value={form.details}
              onChange={(e) => setForm({ ...form, details: e.target.value })}
              size="small"
              multiline
              minRows={2}
            />
            <TextField
              label="Action taken"
              value={form.action_taken}
              onChange={(e) => setForm({ ...form, action_taken: e.target.value })}
              size="small"
            />
            <TextField
              label="Occurred on"
              value={form.occurred_on}
              onChange={(e) => setForm({ ...form, occurred_on: e.target.value })}
              size="small"
              placeholder="2026-03-14"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRecordOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={submitRecord} disabled={record.isPending}>
            Record
          </Button>
        </DialogActions>
      </Dialog>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}
