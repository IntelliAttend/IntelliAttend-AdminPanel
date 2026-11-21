import React, { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Paper,
  Snackbar,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import DocumentLineEditor from '../components/DocumentLineEditor'
import { useAdjustments, useMasters, useStoreWrite } from '../hooks/useStore'
import { apiErrorMessage } from '../utils/apiErrorMessage'

type AdjustmentLine = {
  item_id: string
  batch_number: string
  counted_qty: string
  unit_cost: string
  reason: string
}

const ADJUSTMENT_TYPES = [
  'INCREASE',
  'DECREASE',
  'DAMAGED',
  'EXPIRED',
  'LOST',
  'PHYSICAL_CORRECTION',
]

const today = () => new Date().toISOString().slice(0, 10)

const blankLine = (): AdjustmentLine => ({
  item_id: '',
  batch_number: '',
  counted_qty: '',
  unit_cost: '0',
  reason: '',
})

const StoreAdjustments: React.FC = () => {
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({
    adjustment_number: '',
    adjustment_date: today(),
    adjustment_type: 'PHYSICAL_CORRECTION',
    reason: '',
    remarks: '',
  })
  const [lines, setLines] = useState<AdjustmentLine[]>([blankLine()])
  const [busy, setBusy] = useState(false)
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)

  const adjustments = useAdjustments()
  const items = useMasters('items')
  const write = useStoreWrite()

  const itemOptions = (items.data || []).map((row) => ({
    value: row.id,
    label: row.name || row.code || row.id,
  }))

  const openDialog = () => {
    setForm({
      adjustment_number: '',
      adjustment_date: today(),
      adjustment_type: 'PHYSICAL_CORRECTION',
      reason: '',
      remarks: '',
    })
    setLines([blankLine()])
    setOpen(true)
  }

  const save = async () => {
    if (!form.adjustment_date || !form.adjustment_type) {
      setSnack({ message: 'Date and adjustment type are required', severity: 'error' })
      return
    }
    if (lines.some((line) => !line.item_id || line.counted_qty === '')) {
      setSnack({ message: 'Every line needs an item and counted quantity', severity: 'error' })
      return
    }
    setBusy(true)
    try {
      await write('post', '/adjustments', {
        adjustment_number: form.adjustment_number || undefined,
        adjustment_date: form.adjustment_date,
        adjustment_type: form.adjustment_type,
        reason: form.reason || undefined,
        remarks: form.remarks || undefined,
        items: lines.map((line) => ({
          item_id: line.item_id,
          batch_number: line.batch_number || undefined,
          counted_qty: Number(line.counted_qty),
          unit_cost: Number(line.unit_cost || 0),
          reason: line.reason || undefined,
        })),
      })
      setSnack({ message: 'Adjustment posted; stock variance applied', severity: 'success' })
      setOpen(false)
    } catch (error) {
      setSnack({ message: apiErrorMessage(error), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700 }}>Stock adjustments</Typography>
          <Typography variant="body2" color="text.secondary">
            Counted quantity is compared with system quantity; the variance is posted as a movement.
          </Typography>
        </Box>
        <Button variant="contained" onClick={openDialog}>Record adjustment</Button>
      </Box>

      <Paper>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Adjustment no.</TableCell>
                <TableCell>Date</TableCell>
                <TableCell>Type</TableCell>
                <TableCell>Reason</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(adjustments.data || []).map((row) => (
                <TableRow key={row.id} hover>
                  <TableCell>{row.adjustment_number}</TableCell>
                  <TableCell>{row.adjustment_date}</TableCell>
                  <TableCell>
                    <Chip size="small" label={row.adjustment_type} color="warning" variant="outlined" />
                  </TableCell>
                  <TableCell>{row.reason || '—'}</TableCell>
                </TableRow>
              ))}
              {!adjustments.isLoading && (adjustments.data || []).length === 0 && (
                <TableRow><TableCell colSpan={4} align="center">No adjustments recorded.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>Record stock adjustment</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' } }}>
            <TextField
              size="small"
              label="Adjustment number"
              value={form.adjustment_number}
              onChange={(event) => setForm({ ...form, adjustment_number: event.target.value })}
              helperText="Leave blank to auto-generate"
            />
            <TextField
              size="small"
              type="date"
              label="Adjustment date"
              value={form.adjustment_date}
              onChange={(event) => setForm({ ...form, adjustment_date: event.target.value })}
              InputLabelProps={{ shrink: true }}
              required
            />
            <TextField
              select
              size="small"
              label="Type"
              value={form.adjustment_type}
              onChange={(event) => setForm({ ...form, adjustment_type: event.target.value })}
              required
            >
              {ADJUSTMENT_TYPES.map((value) => (
                <MenuItem key={value} value={value}>{value}</MenuItem>
              ))}
            </TextField>
            <TextField
              size="small"
              label="Reason"
              value={form.reason}
              onChange={(event) => setForm({ ...form, reason: event.target.value })}
            />
            <TextField
              size="small"
              label="Remarks"
              value={form.remarks}
              onChange={(event) => setForm({ ...form, remarks: event.target.value })}
            />
          </Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Counted lines</Typography>
          <DocumentLineEditor
            lines={lines}
            onChange={setLines}
            defaults={blankLine()}
            addLabel="Add adjustment line"
            fields={[
              { name: 'item_id', label: 'Item', type: 'select', options: itemOptions, required: true },
              { name: 'batch_number', label: 'Batch' },
              { name: 'counted_qty', label: 'Counted qty', type: 'number', required: true },
              { name: 'unit_cost', label: 'Unit cost', type: 'number' },
              { name: 'reason', label: 'Line reason' },
            ]}
          />
          <Typography variant="caption" color="text.secondary">
            A line whose counted quantity equals the system quantity is rejected with “no change”.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={save} disabled={busy}>Save adjustment</Button>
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

export default StoreAdjustments
