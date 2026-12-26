import { useState } from 'react'
import type { FC } from 'react'
import {
  Alert,
  Box,
  Checkbox,
  Chip,
  FormControlLabel,
  MenuItem,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material'
import { KitchenTable, NumberCell, PageHeader, StatusChip } from '../components/KitchenUi'
import type { KitchenColumn } from '../components/KitchenUi'
import { useIngredients, useKitchenCapabilities, useLocations, useStock, useStockLedger } from '../hooks/useKitchen'
import type { LedgerFilters, StockFilters } from '../hooks/useKitchen'
import type { LedgerRecord, StockRecord } from '../types'

interface FilterOption {
  id: string
  name: string
}

interface FilterSelectProps {
  label: string
  value: string
  options: FilterOption[]
  onChange: (value: string) => void
}

function FilterSelect({ label, value, options, onChange }: FilterSelectProps) {
  return (
    <TextField
      select
      size="small"
      label={label}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      sx={{ minWidth: 200 }}
    >
      <MenuItem value="">All</MenuItem>
      {options.map((option) => (
        <MenuItem key={option.id} value={option.id}>
          {option.name}
        </MenuItem>
      ))}
    </TextField>
  )
}

const shortId = (value?: string | null) => (value ? value.slice(0, 8) : '—')
const timestamp = (value: string) => value.replace('T', ' ').slice(0, 19)

const KitchenStock: FC = () => {
  const [tab, setTab] = useState(0)
  const [stockFilters, setStockFilters] = useState<StockFilters>({})
  const [ledgerFilters, setLedgerFilters] = useState<LedgerFilters>({})

  const { canViewStock } = useKitchenCapabilities()
  const locations = useLocations()
  const ingredients = useIngredients()
  const stock = useStock(stockFilters)
  const ledger = useStockLedger(ledgerFilters)

  const locationOptions = locations.data || []
  const ingredientOptions = ingredients.data || []

  const stockColumns: KitchenColumn<StockRecord>[] = [
    {
      key: 'location_name',
      label: 'Location',
      render: (row) => row.location_name || shortId(row.stock_location_id),
    },
    { key: 'location_type', label: 'Type', render: (row) => row.location_type || '—' },
    {
      key: 'ingredient_name',
      label: 'Ingredient',
      render: (row) => (
        <Box>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {row.ingredient_name}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {row.ingredient_code || shortId(row.ingredient_id)}
          </Typography>
        </Box>
      ),
    },
    { key: 'batch_number', label: 'Batch', render: (row) => row.batch_number || shortId(row.batch_id) },
    { key: 'expiry_date', label: 'Expiry', render: (row) => row.expiry_date || '—' },
    {
      key: 'quantity',
      label: 'Quantity',
      align: 'right',
      render: (row) => (
        <Typography variant="body2" color={row.quantity <= row.reorder_level ? 'warning.main' : 'text.primary'}>
          <NumberCell value={row.quantity} />
        </Typography>
      ),
    },
    { key: 'average_cost', label: 'Avg cost', align: 'right', render: (row) => <NumberCell value={row.average_cost} /> },
    { key: 'stock_value', label: 'Stock value', align: 'right', render: (row) => <NumberCell value={row.stock_value} /> },
    {
      key: 'reorder_level',
      label: 'Reorder level',
      align: 'right',
      render: (row) => (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1 }}>
          <NumberCell value={row.reorder_level} />
          {row.quantity <= row.reorder_level && <Chip size="small" color="warning" label="LOW" />}
        </Box>
      ),
    },
  ]

  const ledgerColumns: KitchenColumn<LedgerRecord>[] = [
    { key: 'occurred_at', label: 'Occurred at', render: (row) => timestamp(row.occurred_at) },
    {
      key: 'movement_type',
      label: 'Movement',
      render: (row) => <StatusChip status={row.movement_type} />,
    },
    {
      key: 'reference',
      label: 'Reference',
      render: (row) => (
        <Typography variant="body2">
          {row.reference_type || '—'}
          {row.reference_id ? ` · ${shortId(row.reference_id)}` : ''}
        </Typography>
      ),
    },
    { key: 'location', label: 'Location', render: (row) => row.location_name || shortId(row.stock_location_id) },
    { key: 'ingredient', label: 'Ingredient', render: (row) => row.ingredient_name || shortId(row.ingredient_id) },
    {
      key: 'quantity',
      label: 'Quantity',
      align: 'right',
      render: (row) => <NumberCell value={row.quantity} suffix={row.unit_code} />,
    },
    { key: 'unit_cost', label: 'Unit cost', align: 'right', render: (row) => <NumberCell value={row.unit_cost} /> },
    { key: 'balance_after', label: 'Balance after', align: 'right', render: (row) => <NumberCell value={row.balance_after} /> },
    { key: 'actor', label: 'Actor', render: (row) => shortId(row.actor_id) },
    { key: 'remarks', label: 'Remarks', render: (row) => row.remarks || '—' },
  ]

  return (
    <Box sx={{ p: 3 }}>
      <PageHeader title="Kitchen stock" subtitle="Current balances and the append-only movement ledger." />
      {!canViewStock ? (
        <Alert severity="warning">Your role does not include stock visibility</Alert>
      ) : (
        <>
          <Tabs value={tab} onChange={(_, value: number) => setTab(value)} variant="scrollable" scrollButtons="auto" sx={{ mb: 3 }}>
            <Tab label="Current stock" />
            <Tab label="Stock ledger" />
          </Tabs>

          {tab === 0 && (
            <>
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center', mb: 2 }}>
                <FilterSelect
                  label="Location"
                  value={stockFilters.locationId || ''}
                  options={locationOptions}
                  onChange={(locationId) => setStockFilters((current) => ({ ...current, locationId: locationId || undefined }))}
                />
                <FilterSelect
                  label="Ingredient"
                  value={stockFilters.ingredientId || ''}
                  options={ingredientOptions}
                  onChange={(ingredientId) => setStockFilters((current) => ({ ...current, ingredientId: ingredientId || undefined }))}
                />
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={Boolean(stockFilters.lowStockOnly)}
                      onChange={(event) => setStockFilters((current) => ({ ...current, lowStockOnly: event.target.checked }))}
                    />
                  }
                  label="Low stock only"
                />
              </Box>
              <KitchenTable
                rows={stock.data || []}
                columns={stockColumns}
                rowKey={(row) => row.id}
                loading={stock.isLoading}
                error={stock.error}
                emptyText="No stock balances match these filters."
              />
            </>
          )}

          {tab === 1 && (
            <>
              <Alert severity="info" sx={{ mb: 2 }}>
                The stock ledger is append-only. Only approved receipts and posted documents create movements; there is no manual stock adjustment.
              </Alert>
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center', mb: 2 }}>
                <FilterSelect
                  label="Location"
                  value={ledgerFilters.locationId || ''}
                  options={locationOptions}
                  onChange={(locationId) => setLedgerFilters((current) => ({ ...current, locationId: locationId || undefined }))}
                />
                <FilterSelect
                  label="Ingredient"
                  value={ledgerFilters.ingredientId || ''}
                  options={ingredientOptions}
                  onChange={(ingredientId) => setLedgerFilters((current) => ({ ...current, ingredientId: ingredientId || undefined }))}
                />
                <TextField
                  size="small"
                  type="date"
                  label="From"
                  value={ledgerFilters.dateFrom || ''}
                  onChange={(event) => setLedgerFilters((current) => ({ ...current, dateFrom: event.target.value || undefined }))}
                  InputLabelProps={{ shrink: true }}
                />
                <TextField
                  size="small"
                  type="date"
                  label="To"
                  value={ledgerFilters.dateTo || ''}
                  onChange={(event) => setLedgerFilters((current) => ({ ...current, dateTo: event.target.value || undefined }))}
                  InputLabelProps={{ shrink: true }}
                />
              </Box>
              <KitchenTable
                rows={ledger.data || []}
                columns={ledgerColumns}
                rowKey={(row) => row.id}
                loading={ledger.isLoading}
                error={ledger.error}
                emptyText="No ledger movements match these filters."
              />
            </>
          )}
        </>
      )}
    </Box>
  )
}

export default KitchenStock
