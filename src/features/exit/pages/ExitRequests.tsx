/**
 * Exit - the transfer certificate, and the gates in front of it.
 *
 * This screen is the clearest difference from the incumbent. They issue a
 * certificate by writing a row. Here three gates have to pass, and two of
 * them are recomputed by the server at the moment of issue:
 *
 *   dues      from the fee ledger      - cannot be ticked
 *   documents confirmed by the office  - the only manual gate
 *   conduct   from the discipline record - cannot be ticked
 *
 * So the screen shows which gate is blocking, and the server decides.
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
import { CheckCircle2, FileBadge, ShieldAlert, XCircle } from 'lucide-react'
import ActionSnackbar from '@shared/components/ActionSnackbar'
import { Reveal } from '@shared/components/Reveal'
import {
  useClearExitDues,
  useExitAction,
  useExitRequest,
  useExitRequests,
  useIssueExitDocuments,
  useRequestExit,
  useSetExitClearance,
} from '../hooks/useExits'

const STATUS_LABELS: Record<string, string> = {
  requested: 'Requested',
  cleared: 'Cleared',
  approved: 'Approved',
  issued: 'Issued',
  rejected: 'Rejected',
  cancelled: 'Cancelled',
}

const GATE_LABELS: Record<string, string> = {
  dues: 'Dues',
  documents: 'Documents',
  conduct: 'Conduct',
}

export default function ExitRequests() {
  const [selected, setSelected] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState({ student_id: '', reason: '', destination: '' })
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)

  const { data: requests = [], isLoading } = useExitRequests()
  const { data: detail } = useExitRequest(selected ?? undefined)
  const requestExit = useRequestExit()
  const clearDues = useClearExitDues()
  const setClearance = useSetExitClearance()
  const act = useExitAction()
  const issue = useIssueExitDocuments()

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

  const submitRequest = async () => {
    if (!form.student_id.trim()) {
      setSnack({ message: 'A student is required.', severity: 'error' })
      return
    }
    await run(
      () =>
        requestExit.mutateAsync({
          student_id: form.student_id.trim(),
          reason: form.reason.trim() || null,
          destination: form.destination.trim() || null,
        }),
      'Exit request raised.',
    )
    setCreateOpen(false)
    setForm({ student_id: '', reason: '', destination: '' })
  }

  return (
    <Box sx={{ p: 3, maxWidth: 1200, mx: 'auto' }}>
      <Reveal>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
          <Box>
            <Typography variant="h5" fontWeight={700}>
              Transfer certificates
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Three gates. Dues and conduct are computed by the server; documents are confirmed
              by the office.
            </Typography>
          </Box>
          <Button variant="contained" onClick={() => setCreateOpen(true)}>
            Raise an exit request
          </Button>
        </Stack>
      </Reveal>

      <Reveal delay={80}>
        <Card sx={{ mb: 3 }}>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Student</TableCell>
                  <TableCell>Reason</TableCell>
                  <TableCell>Destination</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Open</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {isLoading && (
                  <TableRow>
                    <TableCell colSpan={5}>
                      <Box sx={{ textAlign: 'center', py: 3 }}>
                        <CircularProgress size={22} />
                      </Box>
                    </TableCell>
                  </TableRow>
                )}
                {!isLoading && requests.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5}>
                      <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                        No exit requests.
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
                {requests.map((r) => (
                  <TableRow key={r.id} hover selected={selected === r.id}>
                    <TableCell>
                      <Typography variant="body2" fontFamily="monospace">
                        {r.student_id}
                      </Typography>
                    </TableCell>
                    <TableCell>{r.reason ?? '—'}</TableCell>
                    <TableCell>{r.destination ?? '—'}</TableCell>
                    <TableCell>
                      <Chip size="small" label={STATUS_LABELS[r.status] ?? r.status} />
                    </TableCell>
                    <TableCell align="right">
                      <Button size="small" variant="text" onClick={() => setSelected(r.id)}>
                        Open
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Reveal>

      {selected && (
        <Reveal delay={120}>
          <Card sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
              Gates · {selected}
            </Typography>

            <Stack spacing={1} sx={{ mb: 2 }}>
              {(detail?.clearances ?? []).map((c) => (
                <Stack
                  key={c.kind}
                  direction="row"
                  spacing={1}
                  alignItems="center"
                  sx={{
                    border: '1px solid',
                    borderColor: c.is_cleared ? 'success.main' : 'divider',
                    borderRadius: 1,
                    px: 1.5,
                    py: 1,
                  }}
                >
                  {c.is_cleared ? (
                    <CheckCircle2 size={18} color="#10b981" />
                  ) : (
                    <XCircle size={18} color="#ef4444" />
                  )}
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="body2" fontWeight={600}>
                      {GATE_LABELS[c.kind] ?? c.kind}
                    </Typography>
                    {c.detail && (
                      <Typography variant="caption" color="text.secondary">
                        {c.detail}
                      </Typography>
                    )}
                  </Box>
                  {c.kind === 'documents' ? (
                    <Button
                      size="small"
                      variant={c.is_cleared ? 'text' : 'outlined'}
                      onClick={() =>
                        run(
                          () =>
                            setClearance.mutateAsync({
                              exitId: selected,
                              kind: c.kind,
                              cleared: !c.is_cleared,
                              detail: c.is_cleared ? null : 'Confirmed by the office',
                            }),
                          c.is_cleared ? 'Documents gate reopened.' : 'Documents confirmed.',
                        )
                      }
                    >
                      {c.is_cleared ? 'Reopen' : 'Confirm returned'}
                    </Button>
                  ) : (
                    <Typography variant="caption" color="text.secondary">
                      computed
                    </Typography>
                  )}
                </Stack>
              ))}
            </Stack>

            {(detail?.outstanding.length ?? 0) > 0 && (
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
                <ShieldAlert size={18} color="#f59e0b" />
                <Typography variant="body2" color="warning.main">
                  Blocked on: {detail?.outstanding.join(', ')}
                </Typography>
              </Stack>
            )}

            <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: 'wrap' }}>
              <Button
                size="small"
                variant="outlined"
                disabled={clearDues.isPending}
                onClick={() => run(() => clearDues.mutateAsync(selected), 'Dues rechecked.')}
              >
                Recheck dues
              </Button>
              <Button
                size="small"
                variant="outlined"
                disabled={act.isPending}
                onClick={() =>
                  run(
                    () => act.mutateAsync({ exitId: selected, action: 'approve' }),
                    'Exit approved.',
                  )
                }
              >
                Approve
              </Button>
              <Button
                size="small"
                variant="contained"
                startIcon={<FileBadge size={14} />}
                disabled={issue.isPending || (detail?.outstanding.length ?? 0) > 0}
                onClick={() =>
                  run(
                    () => issue.mutateAsync({ exitId: selected }),
                    'Transfer certificate issued.',
                  )
                }
              >
                Issue certificate
              </Button>
            </Stack>

            {(detail?.documents.length ?? 0) > 0 && (
              <TableContainer>
                <Table size="small">
                  <TableHead>
                    <TableRow>
                      <TableCell>Document</TableCell>
                      <TableCell>Number</TableCell>
                      <TableCell>Issued</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {detail?.documents.map((d) => (
                      <TableRow key={d.kind}>
                        <TableCell>{d.kind.replace(/_/g, ' ')}</TableCell>
                        <TableCell>
                          <Typography variant="body2" fontFamily="monospace">
                            {d.number ?? '—'}
                          </Typography>
                        </TableCell>
                        <TableCell>{d.issued_at ?? '—'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Card>
        </Reveal>
      )}

      <Dialog aria-labelledby="dialog-title-1" open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-1">Raise an exit request</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Student id"
              value={form.student_id}
              onChange={(e) => setForm({ ...form, student_id: e.target.value })}
              size="small"
              required
            />
            <TextField
              label="Reason"
              value={form.reason}
              onChange={(e) => setForm({ ...form, reason: e.target.value })}
              size="small"
              multiline
              minRows={2}
            />
            <TextField
              label="Destination"
              value={form.destination}
              onChange={(e) => setForm({ ...form, destination: e.target.value })}
              size="small"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={submitRequest} disabled={requestExit.isPending}>
            Raise request
          </Button>
        </DialogActions>
      </Dialog>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}
