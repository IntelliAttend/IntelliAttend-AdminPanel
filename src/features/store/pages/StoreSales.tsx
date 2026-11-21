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
import DocumentLineEditor from '../components/DocumentLineEditor'
import { useMasters, useSale, useSales, useSalesReturns, useStoreWrite } from '../hooks/useStore'
import type { SaleRecord } from '../types'
import { apiErrorMessage } from '../utils/apiErrorMessage'

type SaleLine = {
  item_id: string
  batch_number: string
  quantity: string
  unit_price: string
  gst_pct: string
}

type SaleReturnLine = {
  sale_item_id: string
  quantity: string
}

const today = () => new Date().toISOString().slice(0, 10)

const blankSaleLine = (): SaleLine => ({
  item_id: '',
  batch_number: '',
  quantity: '',
  unit_price: '',
  gst_pct: '0',
})

const blankReturnLine = (): SaleReturnLine => ({ sale_item_id: '', quantity: '' })

const money = (value: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(value || 0)

const StoreSales: React.FC = () => {
  const [tab, setTab] = useState(0)
  const [saleOpen, setSaleOpen] = useState(false)
  const [returnOpen, setReturnOpen] = useState(false)
  const [form, setForm] = useState({
    sale_number: '',
    sale_date: today(),
    department: '',
    remarks: '',
  })
  const [lines, setLines] = useState<SaleLine[]>([blankSaleLine()])
  const [selectedSaleId, setSelectedSaleId] = useState('')
  const [returnForm, setReturnForm] = useState({ return_number: '', return_date: today(), remarks: '' })
  const [returnLines, setReturnLines] = useState<SaleReturnLine[]>([blankReturnLine()])
  const [busy, setBusy] = useState(false)
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)

  const sales = useSales()
  const salesReturns = useSalesReturns()
  const items = useMasters('items')
  const selectedSale = useSale(selectedSaleId || null)
  const write = useStoreWrite()

  const itemOptions = (items.data || []).map((row) => ({
    value: row.id,
    label: row.name || row.code || row.id,
  }))
  const saleOptions = (sales.data || []).map((row) => ({
    value: row.id,
    label: `${row.sale_number} · ${row.department || 'counter sale'}`,
  }))
  const saleItemOptions = (selectedSale.data?.items || []).map((row) => ({
    value: row.id,
    label: `${itemOptions.find((item) => item.value === row.item_id)?.label || row.item_id} · ${row.quantity} @ ${money(row.unit_price)}`,
  }))

  const openSale = () => {
    setForm({ sale_number: '', sale_date: today(), department: '', remarks: '' })
    setLines([blankSaleLine()])
    setSaleOpen(true)
  }

  const openReturn = (sale: SaleRecord) => {
    setSelectedSaleId(sale.id)
    setReturnForm({ return_number: '', return_date: today(), remarks: '' })
    setReturnLines([blankReturnLine()])
    setReturnOpen(true)
  }

  const saveSale = async () => {
    if (!form.sale_date) {
      setSnack({ message: 'Sale date is required', severity: 'error' })
      return
    }
    if (lines.some((line) => !line.item_id || !line.quantity || !line.unit_price)) {
      setSnack({ message: 'Every line needs an item, quantity and unit price', severity: 'error' })
      return
    }
    setBusy(true)
    try {
      await write('post', '/sales', {
        sale_number: form.sale_number || undefined,
        sale_date: form.sale_date,
        department: form.department || undefined,
        remarks: form.remarks || undefined,
        items: lines.map((line) => ({
          item_id: line.item_id,
          batch_number: line.batch_number || undefined,
          quantity: Number(line.quantity),
          unit_price: Number(line.unit_price),
          gst_pct: Number(line.gst_pct || 0),
        })),
      })
      setSnack({ message: 'Sale / issue posted and stock updated', severity: 'success' })
      setSaleOpen(false)
    } catch (error) {
      setSnack({ message: apiErrorMessage(error), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const saveReturn = async () => {
    if (!selectedSaleId || !returnForm.return_date) {
      setSnack({ message: 'Sale and return date are required', severity: 'error' })
      return
    }
    if (returnLines.some((line) => !line.sale_item_id || !line.quantity)) {
      setSnack({ message: 'Every return line needs a sale item and quantity', severity: 'error' })
      return
    }
    setBusy(true)
    try {
      await write('post', `/sales/${selectedSaleId}/returns`, {
        return_number: returnForm.return_number || undefined,
        return_date: returnForm.return_date,
        remarks: returnForm.remarks || undefined,
        items: returnLines.map((line) => ({
          sale_item_id: line.sale_item_id,
          quantity: Number(line.quantity),
        })),
      })
      setSnack({ message: 'Sale return posted', severity: 'success' })
      setReturnOpen(false)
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
          <Typography variant="h5" sx={{ fontWeight: 700 }}>Sales & internal issues</Typography>
          <Typography variant="body2" color="text.secondary">
            Issues and counter sales reduce batch stock; returns restore it.
          </Typography>
        </Box>
        <Button variant="contained" onClick={openSale}>Record sale / issue</Button>
      </Box>

      <Tabs value={tab} onChange={(_, value: number) => setTab(value)} sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}>
        <Tab label="Sales / issues" />
        <Tab label="Sales returns" />
      </Tabs>

      {tab === 0 && (
        <Paper>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Sale no.</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell>Department</TableCell>
                  <TableCell align="right">Amount</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Remarks</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(sales.data || []).map((row) => (
                  <TableRow key={row.id} hover>
                    <TableCell>{row.sale_number}</TableCell>
                    <TableCell>{row.sale_date}</TableCell>
                    <TableCell>{row.department || '—'}</TableCell>
                    <TableCell align="right">{money(row.total_amount)}</TableCell>
                    <TableCell><Chip size="small" label={row.status} color="success" /></TableCell>
                    <TableCell>{row.remarks || '—'}</TableCell>
                    <TableCell align="right">
                      <Button size="small" onClick={() => openReturn(row)}>Return</Button>
                    </TableCell>
                  </TableRow>
                ))}
                {!sales.isLoading && (sales.data || []).length === 0 && (
                  <TableRow><TableCell colSpan={7} align="center">No sales or issues recorded yet.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      {tab === 1 && (
        <Paper>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Return no.</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell>Sale</TableCell>
                  <TableCell align="right">Amount</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(salesReturns.data || []).map((row) => (
                  <TableRow key={row.id} hover>
                    <TableCell>{row.return_number}</TableCell>
                    <TableCell>{row.return_date}</TableCell>
                    <TableCell>{saleOptions.find((sale) => sale.value === row.sale_id)?.label || row.sale_id}</TableCell>
                    <TableCell align="right">{money(row.total_amount)}</TableCell>
                  </TableRow>
                ))}
                {!salesReturns.isLoading && (salesReturns.data || []).length === 0 && (
                  <TableRow><TableCell colSpan={4} align="center">No sales returns recorded.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      <Dialog open={saleOpen} onClose={() => setSaleOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>Record sale / internal issue</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' } }}>
            <TextField
              size="small"
              label="Sale number"
              value={form.sale_number}
              onChange={(event) => setForm({ ...form, sale_number: event.target.value })}
              helperText="Leave blank to auto-generate"
            />
            <TextField
              size="small"
              type="date"
              label="Sale date"
              value={form.sale_date}
              onChange={(event) => setForm({ ...form, sale_date: event.target.value })}
              InputLabelProps={{ shrink: true }}
              required
            />
            <TextField
              size="small"
              label="Department"
              value={form.department}
              onChange={(event) => setForm({ ...form, department: event.target.value })}
              helperText="Required for internal issues"
            />
            <TextField
              size="small"
              label="Remarks"
              value={form.remarks}
              onChange={(event) => setForm({ ...form, remarks: event.target.value })}
            />
          </Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Sale lines</Typography>
          <DocumentLineEditor
            lines={lines}
            onChange={setLines}
            defaults={blankSaleLine()}
            addLabel="Add sale line"
            fields={[
              { name: 'item_id', label: 'Item', type: 'select', options: itemOptions, required: true },
              { name: 'batch_number', label: 'Batch' },
              { name: 'quantity', label: 'Quantity', type: 'number', required: true },
              { name: 'unit_price', label: 'Unit price', type: 'number', required: true },
              { name: 'gst_pct', label: 'GST %', type: 'number' },
            ]}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSaleOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={saveSale} disabled={busy}>Save sale</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={returnOpen} onClose={() => setReturnOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>Return sold / issued items</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <TextField
            select
            size="small"
            label="Sale"
            value={selectedSaleId}
            onChange={(event) => setSelectedSaleId(event.target.value)}
            required
          >
            <MenuItem value="">Select sale</MenuItem>
            {saleOptions.map((option) => (
              <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
            ))}
          </TextField>
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' } }}>
            <TextField
              size="small"
              label="Return number"
              value={returnForm.return_number}
              onChange={(event) => setReturnForm({ ...returnForm, return_number: event.target.value })}
            />
            <TextField
              size="small"
              type="date"
              label="Return date"
              value={returnForm.return_date}
              onChange={(event) => setReturnForm({ ...returnForm, return_date: event.target.value })}
              InputLabelProps={{ shrink: true }}
              required
            />
            <TextField
              size="small"
              label="Remarks"
              value={returnForm.remarks}
              onChange={(event) => setReturnForm({ ...returnForm, remarks: event.target.value })}
            />
          </Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Return lines</Typography>
          <DocumentLineEditor
            lines={returnLines}
            onChange={setReturnLines}
            defaults={blankReturnLine()}
            addLabel="Add return line"
            fields={[
              { name: 'sale_item_id', label: 'Sold line', type: 'select', options: saleItemOptions, required: true },
              { name: 'quantity', label: 'Quantity', type: 'number', required: true },
            ]}
          />
          {selectedSale.isLoading && <Typography variant="caption">Loading sale lines…</Typography>}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReturnOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={saveReturn} disabled={busy}>Save return</Button>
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

export default StoreSales
