/**
 * Withdrawal — the last spine stage.
 *
 * A withdrawal ends a student's enrolments. Approvals flow through the
 * same generic workflow engine as admissions and refunds, so the action
 * bar mirrors the seeded transitions. NO local status logic.
 */
import { useState } from 'react'
import {
  Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, MenuItem, Stack, Table, TableBody, TableCell, TableHead,
  TableRow, TextField, Typography,
} from '@mui/material'
import {
  EmptyState, ErrorState, InlineLoader, PageHeader, Panel,
} from '@features/platform/ui'
import { useWithdrawalAct, useWithdrawalRequests } from '../api/useWithdrawal'
import { NEXT_ACTIONS, type WithdrawalRequest } from '../types'

const when = (v: string | null) => {
  if (!v) return '—'
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString()
}

const human = (v: string) => String(v ?? '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

export default function Withdrawal() {
  const [status, setStatus] = useState('')
  const [target, setTarget] = useState<WithdrawalRequest | null>(null)
  const [action, setAction] = useState('')
  const [comment, setComment] = useState('')

  const requests = useWithdrawalRequests(status || undefined)
  const act = useWithdrawalAct()

  const items = requests.data ?? []

  const submit = async () => {
    if (!target || !action) return
    try {
      await act.mutateAsync({ id: target.id, action: action as never, comment: comment.trim() || null })
      setTarget(null)
      setAction('')
      setComment('')
    } catch {
      // Keep the dialog open with the inline error.
    }
  }

  return (
    <Box>
      <PageHeader
        title="Withdrawals"
        subtitle="Student withdrawals, approvals and the applied change to enrolments. Every transition is audited."
        breadcrumb="Academic / Withdrawals"
      />

      <Panel
        title="Requests"
        subtitle={`${items.length} request${items.length === 1 ? '' : 's'}`}
        actions={
          <TextField select size="small" label="Status" value={status} onChange={(e) => setStatus(e.target.value)} sx={{ minWidth: 160 }}>
            <MenuItem value="">All</MenuItem>
            {Array.from(new Set(items.map((i) => i.status))).map((s) => (
              <MenuItem key={s} value={s}>{human(s)}</MenuItem>
            ))}
          </TextField>
        }
      >
        {requests.isPending && <InlineLoader label="Loading withdrawals…" />}
        {requests.isError && <ErrorState message="Could not load withdrawals." onRetry={() => void requests.refetch()} />}
        {requests.isSuccess && items.length === 0 && (
          <EmptyState title="No withdrawals" message="No withdrawal requests match the current filter." />
        )}
        {items.length > 0 && (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Student</TableCell>
                <TableCell>Category</TableCell>
                <TableCell>Status</TableCell>
                <TableCell>Requested</TableCell>
                <TableCell align="right">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((r) => {
                const actions = NEXT_ACTIONS[r.status] ?? []
                return (
                  <TableRow key={r.id} hover>
                    <TableCell>
                      <Typography variant="body2">{r.student_id}</Typography>
                      <Typography variant="caption" color="text.secondary">{r.reason || '—'}</Typography>
                    </TableCell>
                    <TableCell>{human(r.category)}</TableCell>
                    <TableCell><Chip size="small" label={human(r.status)} variant="outlined" /></TableCell>
                    <TableCell>{when(r.requested_at)}</TableCell>
                    <TableCell align="right">
                      {actions.length > 0 ? (
                        <Button
                          size="small"
                          variant="outlined"
                          onClick={() => { setTarget(r); setAction(actions[0]); setComment('') }}
                        >
                          Act
                        </Button>
                      ) : (
                        <Typography variant="caption" color="text.secondary">—</Typography>
                      )}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </Panel>

      <Dialog open={Boolean(target)} onClose={() => setTarget(null)} fullWidth maxWidth="sm">
        <DialogTitle>Withdrawal action — {target?.student_id}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField select fullWidth label="Action" value={action} onChange={(e) => setAction(e.target.value)}>
              {(target ? NEXT_ACTIONS[target.status] ?? [] : []).map((a) => (
                <MenuItem key={a} value={a}>{human(a)}</MenuItem>
              ))}
            </TextField>
            <TextField
              fullWidth
              multiline
              minRows={3}
              label="Comment (optional)"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
            {act.isError && (
              <Alert severity="error">
                {act.error instanceof Error ? act.error.message : 'The transition was refused by the server.'}
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTarget(null)}>Cancel</Button>
          <Button variant="contained" onClick={() => void submit()} disabled={!action || act.isPending}>
            {act.isPending ? 'Applying…' : 'Apply'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
