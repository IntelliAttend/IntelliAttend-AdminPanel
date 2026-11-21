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
import {
  useMasters,
  usePurchase,
  usePurchaseReturns,
  usePurchases,
  useStoreWrite,
} from '../hooks/useStore'
import type { PurchaseRecord } from '../types'
import { apiErrorMessage } from '../utils/apiErrorMessage'

type PurchaseLine = {
  item_id: string
  batch_number: string
  quantity: string
  unit_cost: string
  gst_pct: string
}

type PurchaseReturnLine = {
  purchase_item_id: string
  quantity: string
}

const today = () => new Date().toISOString().slice(0, 10)

const blankPurchaseLine = (): PurchaseLine => ({
  item_id: '',
  batch_number: '',
  quantity: '',
  unit_cost: '',
  gst_pct: '0',
})

const blankReturnLine = (): PurchaseReturnLine => ({ purchase_item_id: '', quantity: '' })

const money = (value: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(value || 0)

const StorePurchases: React.FC = () => {
  const [tab, setTab] = useState(0)
  const [purchaseOpen, setPurchaseOpen] = useState(false)
  const [returnOpen, setReturnOpen] = useState(false)
  const [form, setForm] = useState({ supplier_id: '', purchase_number: '', purchase_date: today(), remarks: '' })
  const [lines, setLines] = useState<PurchaseLine[]>([blankPurchaseLine()])
  const [selectedPurchaseId, setSelectedPurchaseId] = useState('')
  const [returnForm, setReturnForm] = useState({ return_number: '', return_date: today(), remarks: '' })
  const [returnLines, setReturnLines] = useState<PurchaseReturnLine[]>([blankReturnLine()])
  const [busy, setBusy] = useState(false)
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)

  const purchases = usePurchases()
  const purchaseReturns = usePurchaseReturns()
  const suppliers = useMasters('suppliers')
  const items = useMasters('items')
  const selectedPurchase = usePurchase(selectedPurchaseId || null)
  const write = useStoreWrite()

  const supplierOptions = (suppliers.data || []).map((row) => ({
    value: row.id,
    label: row.name || row.code || row.id,
  }))
  const itemOptions = (items.data || []).map((row) => ({
    value: row.id,
    label: row.name || row.code || row.id,
  }))
  const purchaseOptions = (purchases.data || []).map((row) => ({
    value: row.id,
    label: `${row.purchase_number} · ${supplierOptions.find((s) => s.value === row.supplier_id)?.label || row.supplier_id}`,
  }))
  const purchaseItemOptions = (selectedPurchase.data?.items || []).map((row) => ({
    value: row.id,
    label: `${itemOptions.find((item) => item.value === row.item_id)?.label || row.item_id} · ${row.quantity} @ ${money(row.unit_cost)}`,
  }))

  const openPurchase = () => {
    setForm({ supplier_id: '', purchase_number: '', purchase_date: today(), remarks: '' })
    setLines([blankPurchaseLine()])
    setPurchaseOpen(true)
  }

  const openReturn = (purchase: PurchaseRecord) => {
    setSelectedPurchaseId(purchase.id)
    setReturnForm({ return_number: '', return_date: today(), remarks: '' })
    setReturnLines([blankReturnLine()])
    setReturnOpen(true)
  }

  const savePurchase = async () => {
    if (!form.supplier_id || !form.purchase_date) {
      setSnack({ message: 'Supplier and purchase date are required', severity: 'error' })
      return
    }
    if (lines.some((line) => !line.item_id || !line.quantity || !line.unit_cost)) {
      setSnack({ message: 'Every line needs an item, quantity and unit cost', severity: 'error' })
      return
    }
    setBusy(true)
    try {
      await write('post', '/purchases', {
        supplier_id: form.supplier_id,
        purchase_number: form.purchase_number || undefined,
        purchase_date: form.purchase_date,
        remarks: form.remarks || undefined,
        items: lines.map((line) => ({
          item_id: line.item_id,
          batch_number: line.batch_number || undefined,
          quantity: Number(line.quantity),
          unit_cost: Number(line.unit_cost),
          gst_pct: Number(line.gst_pct || 0),
        })),
      })
      setSnack({ message: 'Purchase posted and stock updated', severity: 'success' })
      setPurchaseOpen(false)
    } catch (error) {
      setSnack({ message: apiErrorMessage(error), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const saveReturn = async () => {
    if (!selectedPurchaseId || !returnForm.return_date) {
      setSnack({ message: 'Purchase and return date are required', severity: 'error' })
      return
    }
    if (returnLines.some((line) => !line.purchase_item_id || !line.quantity)) {
      setSnack({ message: 'Every return line needs a purchase item and quantity', severity: 'error' })
      return
    }
    setBusy(true)
    try {
      await write('post', `/purchases/${selectedPurchaseId}/returns`, {
        return_number: returnForm.return_number || undefined,
        return_date: returnForm.return_date,
        remarks: returnForm.remarks || undefined,
        items: returnLines.map((line) => ({
          purchase_item_id: line.purchase_item_id,
          quantity: Number(line.quantity),
        })),
      })
      setSnack({ message: 'Purchase return posted', severity: 'success' })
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
          <Typography variant="h5" sx={{ fontWeight: 700 }}>Purchases & purchase returns</Typography>
          <Typography variant="body2" color="text.secondary">
            Receipts increase batch stock and weighted-average cost; returns reverse the receipt.
          </Typography>
        </Box>
        <Button variant="contained" onClick={openPurchase}>Record purchase</Button>
      </Box>

      <Tabs value={tab} onChange={(_, value: number) => setTab(value)} sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}>
        <Tab label="Purchases" />
        <Tab label="Purchase returns" />
      </Tabs>

      {tab === 0 && (
        <Paper>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Purchase no.</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell>Supplier</TableCell>
                  <TableCell align="right">Amount</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Remarks</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(purchases.data || []).map((row) => (
                  <TableRow key={row.id} hover>
                    <TableCell>{row.purchase_number}</TableCell>
                    <TableCell>{row.purchase_date}</TableCell>
                    <TableCell>{supplierOptions.find((s) => s.value === row.supplier_id)?.label || row.supplier_id}</TableCell>
                    <TableCell align="right">{money(row.total_amount)}</TableCell>
                    <TableCell><Chip size="small" label={row.status} color="success" /></TableCell>
                    <TableCell>{row.remarks || '—'}</TableCell>
                    <TableCell align="right">
                      <Button size="small" onClick={() => openReturn(row)}>Return</Button>
                    </TableCell>
                  </TableRow>
                ))}
                {!purchases.isLoading && (purchases.data || []).length === 0 && (
                  <TableRow><TableCell colSpan={7} align="center">No purchases recorded yet.</TableCell></TableRow>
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
                  <TableCell>Purchase</TableCell>
                  <TableCell align="right">Amount</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(purchaseReturns.data || []).map((row) => (
                  <TableRow key={row.id} hover>
                    <TableCell>{row.return_number}</TableCell>
                    <TableCell>{row.return_date}</TableCell>
                    <TableCell>{purchaseOptions.find((p) => p.value === row.purchase_id)?.label || row.purchase_id}</TableCell>
                    <TableCell align="right">{money(row.total_amount)}</TableCell>
                  </TableRow>
                ))}
                {!purchaseReturns.isLoading && (purchaseReturns.data || []).length === 0 && (
                  <TableRow><TableCell colSpan={4} align="center">No purchase returns recorded.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </Paper>
      )}

      <Dialog open={purchaseOpen} onClose={() => setPurchaseOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>Record purchase</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' } }}>
            <TextField
              select
              size="small"
              label="Supplier"
              value={form.supplier_id}
              onChange={(event) => setForm({ ...form, supplier_id: event.target.value })}
              required
            >
              <MenuItem value="">Select supplier</MenuItem>
              {supplierOptions.map((option) => (
                <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
              ))}
            </TextField>
            <TextField
              size="small"
              label="Purchase number"
              value={form.purchase_number}
              onChange={(event) => setForm({ ...form, purchase_number: event.target.value })}
              helperText="Leave blank to auto-generate"
            />
            <TextField
              size="small"
              type="date"
              label="Purchase date"
              value={form.purchase_date}
              onChange={(event) => setForm({ ...form, purchase_date: event.target.value })}
              InputLabelProps={{ shrink: true }}
              required
            />
            <TextField
              size="small"
              label="Remarks"
              value={form.remarks}
              onChange={(event) => setForm({ ...form, remarks: event.target.value })}
            />
          </Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Purchase lines</Typography>
          <DocumentLineEditor
            lines={lines}
            onChange={setLines}
            defaults={blankPurchaseLine()}
            addLabel="Add purchase line"
            fields={[
              { name: 'item_id', label: 'Item', type: 'select', options: itemOptions, required: true },
              { name: 'batch_number', label: 'Batch' },
              { name: 'quantity', label: 'Quantity', type: 'number', required: true },
              { name: 'unit_cost', label: 'Unit cost', type: 'number', required: true },
              { name: 'gst_pct', label: 'GST %', type: 'number' },
            ]}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPurchaseOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={savePurchase} disabled={busy}>Save purchase</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={returnOpen} onClose={() => setReturnOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>Return purchased items</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <TextField
            select
            size="small"
            label="Purchase"
            value={selectedPurchaseId}
            onChange={(event) => setSelectedPurchaseId(event.target.value)}
            required
          >
            <MenuItem value="">Select purchase</MenuItem>
            {purchaseOptions.map((option) => (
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
              { name: 'purchase_item_id', label: 'Purchased line', type: 'select', options: purchaseItemOptions, required: true },
              { name: 'quantity', label: 'Quantity', type: 'number', required: true },
            ]}
          />
          {selectedPurchase.isLoading && <Typography variant="caption">Loading purchase lines…</Typography>}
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

export default StorePurchases
