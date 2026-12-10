/**
 * Workflow Inbox — the operator's action surface.
 *
 * Shows instances awaiting an action the caller is allowed to take.
 * State transitions come from the server's `available_actions`; the
 * client never decides what is legal.
 */
import { useState } from 'react'
import {
  Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, MenuItem, Stack, Table, TableBody, TableCell, TableHead,
  TableRow, TextField, Typography,
} from '@mui/material'
import {
  EmptyState, ErrorState, InlineLoader, PageHeader, Panel, SectionLabel,
} from '@features/platform/ui'
import { useWorkflowAct, useWorkflowDefinitions, useWorkflowInbox } from '../api/useWorkflow'
import { useFeeStructures } from '@features/fees/hooks/useFees'
import type { InboxItem } from '../types'

const human = (code: string) =>
  String(code ?? '—').replace(/\./g, ' ').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

const when = (v: string | null) => {
  if (!v) return '—'
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString()
}

export default function WorkflowInbox() {
  const [state, setState] = useState('')
  const [selected, setSelected] = useState<InboxItem | null>(null)
  const [action, setAction] = useState('')
  const [comment, setComment] = useState('')
  const [feeStructureId, setFeeStructureId] = useState('')

  const inbox = useWorkflowInbox(state || undefined)
  const definitions = useWorkflowDefinitions()
  const act = useWorkflowAct()
  const { data: feeStructures = [] } = useFeeStructures()

  const items = inbox.data ?? []
  const defs = definitions.data ?? []

  const submit = async () => {
    if (!selected || !action) return
    try {
      await act.mutateAsync({
        id: selected.id,
        body: {
          action,
          comment: comment.trim() || null,
          fee_structure_id: action === 'agree_fee' && feeStructureId ? feeStructureId : null,
        },
      })
      setSelected(null)
      setAction('')
      setComment('')
      setFeeStructureId('')
    } catch {
      // The mutation exposes the error inline below; keep the dialog open
      // so the operator can correct the input.
    }
  }

  return (
    <Box>
      <PageHeader
        title="Workflow Inbox"
        subtitle="Approvals, certificates, refunds and other state changes awaiting your action. The server decides which actions are legal."
        breadcrumb="Academic / Workflow"
      />

      <Panel
        title="Awaiting action"
        subtitle={`${items.length} item${items.length === 1 ? '' : 's'}`}
        actions={
          <TextField
            select
            size="small"
            label="State"
            value={state}
            onChange={(e) => setState(e.target.value)}
            sx={{ minWidth: 160 }}
          >
            <MenuItem value="">All states</MenuItem>
            {Array.from(new Set(items.map((i) => i.state))).map((s) => (
              <MenuItem key={s} value={s}>{human(s)}</MenuItem>
            ))}
          </TextField>
        }
      >
        {inbox.isPending && <InlineLoader label="Loading inbox…" />}
        {inbox.isError && <ErrorState message="Could not load the workflow inbox." onRetry={() => void inbox.refetch()} />}
        {inbox.isSuccess && items.length === 0 && (
          <EmptyState
            title="Nothing awaiting you"
            message="There are no workflow instances with an action available to your permissions right now."
            icon="✓"
          />
        )}
        {items.length > 0 && (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Workflow</TableCell>
                <TableCell>Entity</TableCell>
                <TableCell>State</TableCell>
                <TableCell>Due</TableCell>
                <TableCell>Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {items.map((i) => (
                <TableRow key={i.id} hover>
                  <TableCell>{human(i.workflow_code)}</TableCell>
                  <TableCell>
                    <Typography variant="body2">{human(i.entity_type)}</Typography>
                    <Typography variant="caption" color="text.secondary">{i.entity_id}</Typography>
                  </TableCell>
                  <TableCell><Chip size="small" label={human(i.state)} color="warning" variant="outlined" /></TableCell>
                  <TableCell>{when(i.due_at)}</TableCell>
                  <TableCell>
                    <Button
                      size="small"
                      variant="outlined"
                      onClick={() => { setSelected(i); setAction(i.actions[0]?.action ?? ''); setComment('') }}
                    >
                      Act
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      <Box sx={{ mt: 3 }}>
        <Panel title="Seeded definitions" subtitle="Flows available on this tenant">
          {definitions.isPending && <InlineLoader label="Loading definitions…" />}
          {definitions.isError && <ErrorState message="Could not load definitions." />}
          {definitions.isSuccess && defs.length === 0 && (
            <EmptyState title="No definitions" message="No active workflow definitions are seeded for this tenant." />
          )}
          {defs.length > 0 && (
            <Stack spacing={1}>
              <SectionLabel note="These are data, not code.">
                {defs.length} flow{defs.length === 1 ? '' : 's'}
              </SectionLabel>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Name</TableCell>
                    <TableCell>Code</TableCell>
                    <TableCell>Entity</TableCell>
                    <TableCell>Initial state</TableCell>
                    <TableCell>Version</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {defs.map((d) => (
                    <TableRow key={d.code}>
                      <TableCell>{d.name}</TableCell>
                      <TableCell><Typography variant="caption">{d.code}</Typography></TableCell>
                      <TableCell>{d.entity}</TableCell>
                      <TableCell>{human(d.initial_state)}</TableCell>
                      <TableCell>{d.version}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Stack>
          )}
        </Panel>
      </Box>

      <Dialog open={Boolean(selected)} onClose={() => setSelected(null)} fullWidth maxWidth="sm">
        <DialogTitle>Apply action — {selected ? human(selected.workflow_code) : ''}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              select
              fullWidth
              label="Action"
              value={action}
              onChange={(e) => setAction(e.target.value)}
            >
              {(selected?.actions ?? []).map((a) => (
                <MenuItem key={a.action} value={a.action}>{a.label || human(a.action)} → {human(a.to_state)}</MenuItem>
              ))}
            </TextField>
            {action === 'agree_fee' && (
              <TextField
                select
                fullWidth
                label="Fee structure"
                value={feeStructureId}
                onChange={(e) => setFeeStructureId(e.target.value)}
                helperText="Required for fee selection parity with inline approval"
              >
                <MenuItem value="">Select a structure</MenuItem>
                {feeStructures.map((s: { id: string; name: string }) => (
                  <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>
                ))}
              </TextField>
            )}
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
                {act.error instanceof Error ? act.error.message : 'The action was refused by the server.'}
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelected(null)}>Cancel</Button>
          <Button
            variant="contained"
            onClick={() => void submit()}
            disabled={!action || act.isPending}
          >
            {act.isPending ? 'Applying…' : 'Apply'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
