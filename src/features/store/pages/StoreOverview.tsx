import React from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { ArrowRight, Package } from 'lucide-react'
import { useAuthStore } from '@store/authStore'
import { useCurrentStock, useDashboard } from '../hooks/useStore'

const STAT_CARDS = [
  { key: 'total_items', label: 'Items in stock', color: '#1976d2' },
  { key: 'total_locations', label: 'Locations', color: '#6d4c41' },
  { key: 'stock_value', label: 'Stock value', color: '#2e7d32' },
  { key: 'low_stock_items', label: 'Low stock', color: '#ed6c02' },
  { key: 'out_of_stock_items', label: 'Out of stock', color: '#d32f2f' },
  { key: 'pending_indents', label: 'Pending indents', color: '#9c27b0' },
] as const

const money = (value: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value || 0)

const statusColor = (status: string) =>
  status === 'OK' ? 'success' : status === 'LOW' ? 'warning' : status === 'OVER' ? 'info' : 'error'

const StoreOverview: React.FC = () => {
  const navigate = useNavigate()
  const stockLocationId = useAuthStore((state) => state.stockLocationId)
  const persona = useAuthStore((state) => state.persona)
  const dashboard = useDashboard()
  const stock = useCurrentStock()

  return (
    <Box sx={{ p: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
        <Package color="primary" />
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Store / inventory</Typography>
        <Chip size="small" label={persona || 'store_keeper'} color="primary" />
        <Chip size="small" variant="outlined" label={stockLocationId || 'all locations'} />
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        Live stock, purchase and issue activity for your assigned stock location. All figures come
        from the Store API.
      </Typography>

      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)' },
          mb: 3,
        }}
      >
        {STAT_CARDS.map((card) => (
          <Card key={card.key} variant="outlined">
            <CardContent>
              <Typography variant="caption" color="text.secondary">{card.label}</Typography>
              <Typography variant="h5" sx={{ fontWeight: 700, color: card.color }}>
                {dashboard.isLoading
                  ? '…'
                  : card.key === 'stock_value'
                    ? money(dashboard.data?.stock_value ?? 0)
                    : (dashboard.data?.[card.key] ?? 0)}
              </Typography>
            </CardContent>
          </Card>
        ))}
      </Box>

      <Paper sx={{ p: 2.5, mb: 3 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Current stock snapshot</Typography>
          <Button size="small" endIcon={<ArrowRight size={14} />} onClick={() => navigate('/dashboard/store/stock')}>
            Full stock
          </Button>
        </Box>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Location</TableCell>
                <TableCell>Item</TableCell>
                <TableCell>Batch</TableCell>
                <TableCell align="right">Available</TableCell>
                <TableCell align="right">Avg cost</TableCell>
                <TableCell align="right">Value</TableCell>
                <TableCell>Status</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {(stock.data || []).slice(0, 8).map((row) => (
                <TableRow key={row.balance_id} hover>
                  <TableCell>{row.location_name}</TableCell>
                  <TableCell>{row.item_name} <Typography component="span" variant="caption" color="text.secondary">({row.item_code})</Typography></TableCell>
                  <TableCell>{row.batch_number}</TableCell>
                  <TableCell align="right">{row.available_qty}</TableCell>
                  <TableCell align="right">{money(row.average_cost)}</TableCell>
                  <TableCell align="right">{money(row.stock_value)}</TableCell>
                  <TableCell>
                    <Chip size="small" color={statusColor(row.status)} label={row.status} />
                  </TableCell>
                </TableRow>
              ))}
              {!stock.isLoading && (stock.data || []).length === 0 && (
                <TableRow>
                  <TableCell colSpan={7} align="center">No stock rows yet. Add an opening stock or purchase.</TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
        <Button variant="contained" onClick={() => navigate('/dashboard/store/purchases')}>Record purchase</Button>
        <Button variant="outlined" onClick={() => navigate('/dashboard/store/sales')}>Record sale / issue</Button>
        <Button variant="outlined" onClick={() => navigate('/dashboard/store/indents')}>Manage indents</Button>
        <Button variant="outlined" onClick={() => navigate('/dashboard/store/planning')}>Purchase planning</Button>
        <Button variant="outlined" onClick={() => navigate('/dashboard/store/masters')}>Configure masters</Button>
      </Box>
    </Box>
  )
}

export default StoreOverview
