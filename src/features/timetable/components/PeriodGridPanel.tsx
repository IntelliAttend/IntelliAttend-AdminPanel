import { useState } from 'react'
import {
  Alert, Box, Button, Card, Dialog, DialogActions, DialogContent,
  DialogTitle, IconButton, MenuItem, Snackbar, Stack, Table, TableBody,
  TableCell, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material'
import { Plus, Save, Trash2 } from 'lucide-react'
import {
  useCreatePeriodGrid, usePeriodGrids, usePeriods, useSavePeriods,
  type PeriodRow,
} from '../api/useTimetableAdmin'

type Message = { msg: string; severity: 'success' | 'error' }

const emptyRow = (periodNumber: number): PeriodRow => ({
  period_number: periodNumber,
  label: `Period ${periodNumber}`,
  start_time: '09:00',
  end_time: '09:50',
  kind: 'class',
  sort_order: periodNumber,
})

interface EditorProps {
  gridId: string
  periods: PeriodRow[]
  onMessage: (message: Message) => void
}

function PeriodsEditor({ gridId, periods, onMessage }: EditorProps) {
  const [rows, setRows] = useState<PeriodRow[]>(() => periods.map((row) => ({ ...row })))
  const savePeriods = useSavePeriods()

  const update = (index: number, patch: Partial<PeriodRow>) => {
    setRows((current) =>
      current.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)),
    )
  }

  const handleSave = async () => {
    try {
      await savePeriods.mutateAsync({ gridId, periods: rows })
      onMessage({ msg: 'Period grid saved.', severity: 'success' })
    } catch (err: any) {
      onMessage({
        msg: err?.response?.data?.detail || err?.message || 'Save failed',
        severity: 'error',
      })
    }
  }

  return (
    <Card variant="outlined">
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>#</TableCell>
            <TableCell>Label</TableCell>
            <TableCell>Start</TableCell>
            <TableCell>End</TableCell>
            <TableCell>Kind</TableCell>
            <TableCell align="right" />
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row, index) => (
            <TableRow key={`${row.id ?? 'new'}-${index}`}>
              <TableCell sx={{ width: 70 }}>
                <TextField
                  size="small"
                  type="number"
                  value={row.period_number}
                  onChange={(event) => update(index, { period_number: Number(event.target.value) })}
                />
              </TableCell>
              <TableCell>
                <TextField
                  size="small"
                  fullWidth
                  value={row.label}
                  onChange={(event) => update(index, { label: event.target.value })}
                />
              </TableCell>
              <TableCell>
                <TextField
                  size="small"
                  value={row.start_time}
                  onChange={(event) => update(index, { start_time: event.target.value })}
                  placeholder="09:00"
                />
              </TableCell>
              <TableCell>
                <TextField
                  size="small"
                  value={row.end_time}
                  onChange={(event) => update(index, { end_time: event.target.value })}
                  placeholder="09:50"
                />
              </TableCell>
              <TableCell>
                <TextField
                  select
                  size="small"
                  value={row.kind}
                  onChange={(event) => update(index, { kind: event.target.value as PeriodRow['kind'] })}
                >
                  <MenuItem value="class">Class</MenuItem>
                  <MenuItem value="lab">Lab</MenuItem>
                  <MenuItem value="break">Break</MenuItem>
                </TextField>
              </TableCell>
              <TableCell align="right">
                <Tooltip title="Remove period">
                  <IconButton
                    size="small"
                    onClick={() => setRows((current) => current.filter((_, i) => i !== index))}
                  >
                    <Trash2 size={16} />
                  </IconButton>
                </Tooltip>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Stack direction="row" spacing={1} sx={{ p: 2 }}>
        <Button
          startIcon={<Plus size={16} />}
          onClick={() => setRows((current) => [...current, emptyRow(current.length + 1)])}
        >
          Add period
        </Button>
        <Button
          variant="contained"
          startIcon={<Save size={16} />}
          onClick={handleSave}
          disabled={savePeriods.isPending}
        >
          Save periods
        </Button>
      </Stack>
    </Card>
  )
}

export default function PeriodGridPanel() {
  const { data: grids = [], isLoading } = usePeriodGrids()
  const createGrid = useCreatePeriodGrid()
  const [selectedGridId, setSelectedGridId] = useState('')
  const gridId = selectedGridId || grids[0]?.id || ''
  const { data: periods = [] } = usePeriods(gridId || null)
  const [createOpen, setCreateOpen] = useState(false)
  const [draft, setDraft] = useState({ code: '', name: '' })
  const [snack, setSnack] = useState<Message | null>(null)

  const editorKey = `${gridId}:${periods
    .map((row) => `${row.period_number}-${row.label}-${row.start_time}-${row.end_time}-${row.kind}`)
    .join('|')}`

  const handleCreate = async () => {
    try {
      const result = await createGrid.mutateAsync(draft)
      setSelectedGridId(result.id)
      setCreateOpen(false)
      setDraft({ code: '', name: '' })
      setSnack({ msg: 'Period grid created.', severity: 'success' })
    } catch (err: any) {
      setSnack({
        msg: err?.response?.data?.detail || err?.message || 'Create failed',
        severity: 'error',
      })
    }
  }

  return (
    <Box>
      <Stack direction="row" spacing={2} sx={{ mb: 2 }} alignItems="center">
        <TextField
          select
          size="small"
          label="Period grid"
          value={gridId}
          onChange={(event) => setSelectedGridId(event.target.value)}
          sx={{ minWidth: 280 }}
        >
          {grids.map((grid) => (
            <MenuItem key={grid.id} value={grid.id}>
              {grid.name} ({grid.code})
            </MenuItem>
          ))}
        </TextField>
        <Button variant="outlined" startIcon={<Plus size={16} />} onClick={() => setCreateOpen(true)}>
          New grid
        </Button>
      </Stack>

      {isLoading && <Typography>Loading…</Typography>}
      {!isLoading && grids.length === 0 && (
        <Alert severity="info">No period grids yet. Create one to define the daily periods.</Alert>
      )}

      {gridId && (
        <PeriodsEditor key={editorKey} gridId={gridId} periods={periods} onMessage={setSnack} />
      )}

      <Dialog open={createOpen} onClose={() => setCreateOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>New period grid</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              size="small"
              label="Code"
              value={draft.code}
              onChange={(event) => setDraft({ ...draft, code: event.target.value })}
            />
            <TextField
              size="small"
              label="Name"
              value={draft.name}
              onChange={(event) => setDraft({ ...draft, name: event.target.value })}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={handleCreate} disabled={!draft.code || !draft.name}>
            Create
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={Boolean(snack)} autoHideDuration={3500} onClose={() => setSnack(null)}>
        <Alert severity={snack?.severity ?? 'info'} onClose={() => setSnack(null)}>
          {snack?.msg}
        </Alert>
      </Snackbar>
    </Box>
  )
}
