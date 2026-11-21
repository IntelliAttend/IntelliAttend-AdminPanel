import React, { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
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
import { apiErrorMessage } from '../utils/apiErrorMessage'
import { useBatches, useCurrentStock, useLedger, useMasters, useStoreWrite } from '../hooks/useStore'

const today = () => new Date().toISOString().slice(0, 10)

const money = (value: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(value || 0)

const statusColor = (status: string) =>
  status === 'OK' ? 'success' : status === 'LOW' ? 'warning' : status === 'OVER' ? 'info' : 'error'

const StoreStock: React.FC = () => {
  const [categoryId, setCategoryId] = useState('')
  const [itemId, setItemId] = useState('')
  const [batchId, setBatchId] = useState('')
  const [lowStockOnly, setLowStockOnly] = useState(false)
  const [ledgerItemId, setLedgerItemId] = useState('')
  const [ledgerBatchId, setLedgerBatchId] = useState('')
  const [ledgerType, setLedgerType] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [openingOpen, setOpeningOpen] = useState(false)
  const [opening, setOpening] = useState({
    item_id: '',
    batch_number: '',
    quantity: '',
    unit_cost: '0',
    opening_date: today(),
    remarks: '',
  })
  const [busy, setBusy] = useState(false)
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)

  const items = useMasters('items')
  const categories = useMasters('categories')
  const batches = useBatches(itemId || undefined)
  const allBatches = useBatches()
  const stock = useCurrentStock({
    categoryId: categoryId || undefined,
    itemId: itemId || undefined,
    batchId: batchId || undefined,
    lowStockOnly,
  })
  const ledger = useLedger({
    itemId: ledgerItemId || undefined,
    batchId: ledgerBatchId || undefined,
    transactionType: ledgerType || undefined,
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
  })
  const write = useStoreWrite()

  const itemOptions = (items.data || []).map((row) => ({
    value: row.id,
    label: row.name || row.code || row.id,
  }))
  const categoryOptions = (categories.data || []).map((row) => ({
    value: row.id,
    label: row.name || row.code || row.id,
  }))
  const transactionTypes = Array.from(
    new Set((ledger.data || []).map((row) => row.transaction_type))
  ).sort()

  const rows = stock.data || []
  const totalValue = rows.reduce((sum, row) => sum + row.stock_value, 0)
  const lowCount = rows.filter((row) => row.status === 'LOW' || row.status === 'OUT').length

  const postOpening = async () => {
    if (!opening.item_id || !opening.quantity || !opening.opening_date) {
      setSnack({ message: 'Item, quantity and date are required', severity: 'error' })
      return
    }
    setBusy(true)
    try {
      await write('post', '/opening-stock', {
        item_id: opening.item_id,
        batch_number: opening.batch_number || undefined,
        quantity: Number(opening.quantity),
        unit_cost: Number(opening.unit_cost || 0),
        opening_date: opening.opening_date,
        remarks: opening.remarks || undefined,
      })
      setSnack({ message: 'Opening stock posted', severity: 'success' })
      setOpeningOpen(false)
      setOpening({
        item_id: '',
        batch_number: '',
        quantity: '',
        unit_cost: '0',
        opening_date: today(),
        remarks: '',
      })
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
          <Typography variant="h5" sx={{ fontWeight: 700 }}>Current stock & ledger</Typography>
          <Typography variant="body2" color="text.secondary">
            Batch-level balances are derived from the append-only transaction ledger.
          </Typography>
        </Box>
        <Button variant="contained" onClick={() => setOpeningOpen(true)}>Post opening stock</Button>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, mb: 3 }}>
        <Card variant="outlined">
          <CardContent>
            <Typography variant="caption" color="text.secondary">Stock rows</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>{rows.length}</Typography>
          </CardContent>
        </Card>
        <Card variant="outlined">
          <CardContent>
            <Typography variant="caption" color="text.secondary">Low / out of stock</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, color: '#ed6c02' }}>{lowCount}</Typography>
          </CardContent>
        </Card>
        <Card variant="outlined">
          <CardContent>
            <Typography variant="caption" color="text.secondary">Stock value</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, color: '#2e7d32' }}>{money(totalValue)}</Typography>
          </CardContent>
        </Card>
      </Box>

      <Paper sx={{ p: 2.5, mb: 3 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>Current stock</Typography>
        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', mb: 2 }}>
          <TextField
            select
            size="small"
            label="Category"
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="">All</MenuItem>
            {categoryOptions.map((option) => (
              <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Item"
            value={itemId}
            onChange={(event) => {
              setItemId(event.target.value)
              setBatchId('')
            }}
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="">All</MenuItem>
            {itemOptions.map((option) => (
              <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Batch"
            value={batchId}
            onChange={(event) => setBatchId(event.target.value)}
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="">All</MenuItem>
            {(batches.data || []).map((row) => (
              <MenuItem key={row.id} value={row.id}>{row.batch_number}</MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Stock status"
            value={lowStockOnly ? 'LOW' : 'ALL'}
            onChange={(event) => setLowStockOnly(event.target.value === 'LOW')}
            sx={{ minWidth: 150 }}
          >
            <MenuItem value="ALL">All</MenuItem>
            <MenuItem value="LOW">Low / out only</MenuItem>
          </TextField>
        </Box>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Location</TableCell>
                <TableCell>Item</TableCell>
                <TableCell>Batch</TableCell>
                <TableCell align="right">Opening</TableCell>
                <TableCell align="right">Purchased</TableCell>
                <TableCell align="right">Sold / issued</TableCell>
                <TableCell align="right">Adjusted</TableCell>
                <TableCell align="right">Available</TableCell>
                <TableCell align="right">Min / reorder</TableCell>
                <TableCell align="right">Avg cost</TableCell>
                <TableCell align="right">Value</TableCell>
                <TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {stock.isLoading && (
                <TableRow><TableCell colSpan={12} align="center">Loading…</TableCell></TableRow>
              )}
              {!stock.isLoading && stock.error && (
                <TableRow>
                  <TableCell colSpan={12} align="center">
                    <Typography color="error" variant="body2">{apiErrorMessage(stock.error)}</Typography>
                  </TableCell>
                </TableRow>
              )}
              {!stock.isLoading && !stock.error && rows.length === 0 && (
                <TableRow><TableCell colSpan={12} align="center">No stock rows match these filters.</TableCell></TableRow>
              )}
              {rows.map((row) => (
                <TableRow key={row.balance_id} hover>
                  <TableCell>{row.location_name}</TableCell>
                  <TableCell>{row.item_name} <Typography component="span" variant="caption">({row.item_code})</Typography></TableCell>
                  <TableCell>{row.batch_number}</TableCell>
                  <TableCell align="right">{row.opening_qty}</TableCell>
                  <TableCell align="right">{row.purchased_qty}</TableCell>
                  <TableCell align="right">{row.sold_qty + row.indent_issued_qty}</TableCell>
                  <TableCell align="right">{row.adjustment_qty}</TableCell>
                  <TableCell align="right"><strong>{row.available_qty}</strong></TableCell>
                  <TableCell align="right">{row.minimum_qty} / {row.reorder_level}</TableCell>
                  <TableCell align="right">{money(row.average_cost)}</TableCell>
                  <TableCell align="right">{money(row.stock_value)}</TableCell>
                  <TableCell><Chip size="small" color={statusColor(row.status)} label={row.status} /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Paper sx={{ p: 2.5 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>Stock transaction ledger</Typography>
        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', mb: 2 }}>
          <TextField
            select
            size="small"
            label="Item"
            value={ledgerItemId}
            onChange={(event) => {
              setLedgerItemId(event.target.value)
              setLedgerBatchId('')
            }}
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="">All</MenuItem>
            {itemOptions.map((option) => (
              <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Batch"
            value={ledgerBatchId}
            onChange={(event) => setLedgerBatchId(event.target.value)}
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="">All</MenuItem>
            {(allBatches.data || []).map((row) => (
              <MenuItem key={row.id} value={row.id}>{row.batch_number}</MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Transaction"
            value={ledgerType}
            onChange={(event) => setLedgerType(event.target.value)}
            sx={{ minWidth: 170 }}
          >
            <MenuItem value="">All</MenuItem>
            {transactionTypes.map((value) => (
              <MenuItem key={value} value={value}>{value}</MenuItem>
            ))}
          </TextField>
          <TextField size="small" label="From" type="date" value={dateFrom} onChange={(event) => setDateFrom(event.target.value)} InputLabelProps={{ shrink: true }} />
          <TextField size="small" label="To" type="date" value={dateTo} onChange={(event) => setDateTo(event.target.value)} InputLabelProps={{ shrink: true }} />
        </Box>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Date</TableCell>
                <TableCell>Item</TableCell>
                <TableCell>Batch</TableCell>
                <TableCell>Transaction</TableCell>
                <TableCell>Reference</TableCell>
                <TableCell align="right">Quantity</TableCell>
                <TableCell align="right">Unit cost</TableCell>
                <TableCell align="right">Balance after</TableCell>
                <TableCell>Remarks</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(ledger.data || []).slice(0, 200).map((row) => (
                <TableRow key={row.id} hover>
                  <TableCell>{row.transaction_date ? String(row.transaction_date).slice(0, 10) : '—'}</TableCell>
                  <TableCell>{row.item_name}</TableCell>
                  <TableCell>{row.batch_number}</TableCell>
                  <TableCell>{row.transaction_type}</TableCell>
                  <TableCell>{row.reference_type}</TableCell>
                  <TableCell align="right">{row.quantity}</TableCell>
                  <TableCell align="right">{money(row.unit_cost)}</TableCell>
                  <TableCell align="right">{row.balance_after}</TableCell>
                  <TableCell>{row.remarks || '—'}</TableCell>
                </TableRow>
              ))}
              {!ledger.isLoading && (ledger.data || []).length === 0 && (
                <TableRow><TableCell colSpan={9} align="center">No transactions recorded.</TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Dialog open={openingOpen} onClose={() => setOpeningOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Post opening stock</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <TextField
            select
            size="small"
            label="Item"
            value={opening.item_id}
            onChange={(event) => setOpening({ ...opening, item_id: event.target.value })}
            required
          >
            <MenuItem value="">Select item</MenuItem>
            {itemOptions.map((option) => (
              <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
            ))}
          </TextField>
          <TextField
            size="small"
            label="Batch number"
            value={opening.batch_number}
            onChange={(event) => setOpening({ ...opening, batch_number: event.target.value })}
            helperText="Leave blank to use the DEFAULT batch"
          />
          <TextField
            size="small"
            label="Quantity"
            type="number"
            value={opening.quantity}
            onChange={(event) => setOpening({ ...opening, quantity: event.target.value })}
            required
          />
          <TextField
            size="small"
            label="Unit cost"
            type="number"
            value={opening.unit_cost}
            onChange={(event) => setOpening({ ...opening, unit_cost: event.target.value })}
          />
          <TextField
            size="small"
            label="Opening date"
            type="date"
            value={opening.opening_date}
            onChange={(event) => setOpening({ ...opening, opening_date: event.target.value })}
            InputLabelProps={{ shrink: true }}
            required
          />
          <TextField
            size="small"
            label="Remarks"
            value={opening.remarks}
            onChange={(event) => setOpening({ ...opening, remarks: event.target.value })}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpeningOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={postOpening} disabled={busy}>Post stock</Button>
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

export default StoreStock
