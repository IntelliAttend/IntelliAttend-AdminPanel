import React, { useState } from 'react'
import {
  Box,
  Card,
  CardContent,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { useMovementReport, useStockSummary } from '../hooks/useStore'
import { apiErrorMessage } from '../utils/apiErrorMessage'

const money = (value: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(value || 0)

const StoreReports: React.FC = () => {
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const summary = useStockSummary()
  const movement = useMovementReport(dateFrom || undefined, dateTo || undefined)

  const summaryRows = summary.data || []
  const totalQty = summaryRows.reduce((sum, row) => sum + row.quantity, 0)
  const totalValue = summaryRows.reduce((sum, row) => sum + row.value, 0)

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>Store reports</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Stock summary by category and transaction movement by date. Both respect the keeper scope.
      </Typography>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)' }, mb: 3 }}>
        <Card variant="outlined">
          <CardContent>
            <Typography variant="caption" color="text.secondary">Quantity on hand</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>{totalQty}</Typography>
          </CardContent>
        </Card>
        <Card variant="outlined">
          <CardContent>
            <Typography variant="caption" color="text.secondary">Valuation</Typography>
            <Typography variant="h5" sx={{ fontWeight: 700, color: '#2e7d32' }}>{money(totalValue)}</Typography>
          </CardContent>
        </Card>
      </Box>

      <Paper sx={{ p: 2.5, mb: 3 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>Stock summary by category</Typography>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Category</TableCell>
                <TableCell align="right">Items</TableCell>
                <TableCell align="right">Quantity</TableCell>
                <TableCell align="right">Value</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {summaryRows.map((row) => (
                <TableRow key={row.category_id || 'uncategorised'} hover>
                  <TableCell>{row.category_name}</TableCell>
                  <TableCell align="right">{row.items}</TableCell>
                  <TableCell align="right">{row.quantity}</TableCell>
                  <TableCell align="right">{money(row.value)}</TableCell>
                </TableRow>
              ))}
              {!summary.isLoading && summaryRows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} align="center">
                    {summary.error ? apiErrorMessage(summary.error) : 'No stock to summarise.'}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Paper sx={{ p: 2.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2, gap: 2, flexWrap: 'wrap' }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Movement by transaction type</Typography>
          <Box sx={{ display: 'flex', gap: 1.5 }}>
            <TextField
              size="small"
              type="date"
              label="From"
              value={dateFrom}
              onChange={(event) => setDateFrom(event.target.value)}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              size="small"
              type="date"
              label="To"
              value={dateTo}
              onChange={(event) => setDateTo(event.target.value)}
              InputLabelProps={{ shrink: true }}
            />
          </Box>
        </Box>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Date</TableCell>
                <TableCell>Transaction</TableCell>
                <TableCell align="right">Lines</TableCell>
                <TableCell align="right">Quantity</TableCell>
                <TableCell align="right">Value</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(movement.data || []).map((row) => (
                <TableRow key={`${row.date}-${row.transaction_type}`} hover>
                  <TableCell>{row.date}</TableCell>
                  <TableCell>{row.transaction_type}</TableCell>
                  <TableCell align="right">{row.lines}</TableCell>
                  <TableCell align="right">{row.quantity}</TableCell>
                  <TableCell align="right">{money(row.value)}</TableCell>
                </TableRow>
              ))}
              {!movement.isLoading && (movement.data || []).length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} align="center">
                    {movement.error ? apiErrorMessage(movement.error) : 'No movements in this period.'}
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>
    </Box>
  )
}

export default StoreReports
