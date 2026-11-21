import React, { useState } from 'react'
import { Box, Paper, Tab, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tabs, Typography } from '@mui/material'
import { usePurchasePlan, useReorderPlan } from '../hooks/useStore'
import type { ReorderPlanItem } from '../types'
import { apiErrorMessage } from '../utils/apiErrorMessage'

const money = (value: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(value || 0)

const PlanTable: React.FC<{ rows: ReorderPlanItem[]; loading: boolean; error: unknown; showSupplier: boolean }> = ({
  rows,
  loading,
  error,
  showSupplier,
}) => (
  <TableContainer>
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell>Location</TableCell>
          <TableCell>Item</TableCell>
          <TableCell align="right">Current</TableCell>
          <TableCell align="right">Minimum</TableCell>
          <TableCell align="right">Reorder</TableCell>
          <TableCell align="right">Maximum</TableCell>
          <TableCell align="right">Suggested</TableCell>
          {showSupplier && <TableCell>Supplier</TableCell>}
          <TableCell align="right">Avg cost</TableCell>
          <TableCell align="right">Estimated cost</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {loading && (
          <TableRow><TableCell colSpan={showSupplier ? 10 : 9} align="center">Loading…</TableCell></TableRow>
        )}
        {!loading && Boolean(error) && (
          <TableRow>
            <TableCell colSpan={showSupplier ? 10 : 9} align="center">
              <Typography color="error" variant="body2">{apiErrorMessage(error)}</Typography>
            </TableCell>
          </TableRow>
        )}
        {!loading && !error && rows.length === 0 && (
          <TableRow>
            <TableCell colSpan={showSupplier ? 10 : 9} align="center">
              Nothing to reorder right now. Suggested quantity uses 2 × minimum − current.
            </TableCell>
          </TableRow>
        )}
        {rows.map((row) => (
          <TableRow key={`${row.stock_location_id}-${row.batch_id}-${row.item_id}`} hover>
            <TableCell>{row.location_name}</TableCell>
            <TableCell>{row.item_name} <Typography component="span" variant="caption">({row.item_code})</Typography></TableCell>
            <TableCell align="right">{row.current_qty}</TableCell>
            <TableCell align="right">{row.minimum_qty}</TableCell>
            <TableCell align="right">{row.reorder_level}</TableCell>
            <TableCell align="right">{row.maximum_qty}</TableCell>
            <TableCell align="right"><strong>{row.suggested_qty}</strong></TableCell>
            {showSupplier && <TableCell>{row.supplier_name || 'Unassigned'}</TableCell>}
            <TableCell align="right">{money(row.average_cost)}</TableCell>
            <TableCell align="right">{money(row.estimated_cost)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </TableContainer>
)

const StorePlanning: React.FC = () => {
  const [tab, setTab] = useState(0)
  const reorder = useReorderPlan()
  const purchase = usePurchasePlan()

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>Purchase planning</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Low-stock rows only. Suggested quantity = max(0, 2 × minimum − current), valued at the
        weighted-average cost.
      </Typography>
      <Tabs value={tab} onChange={(_, value: number) => setTab(value)} sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}>
        <Tab label="Reorder plan" />
        <Tab label="Purchase plan (supplier)" />
      </Tabs>
      <Paper>
        {tab === 0 ? (
          <PlanTable
            rows={reorder.data || []}
            loading={reorder.isLoading}
            error={reorder.error}
            showSupplier={false}
          />
        ) : (
          <PlanTable
            rows={purchase.data || []}
            loading={purchase.isLoading}
            error={purchase.error}
            showSupplier
          />
        )}
      </Paper>
    </Box>
  )
}

export default StorePlanning
