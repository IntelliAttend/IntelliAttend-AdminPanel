import { useState } from 'react'
import type { FC, ReactNode } from 'react'
import { Alert, Box, Button, Paper, Tab, Tabs, TextField, Typography } from '@mui/material'
import {
  KitchenTable,
  NumberCell,
  PageHeader,
  StatusChip,
} from '../components/KitchenUi'
import type { KitchenColumn } from '../components/KitchenUi'
import { downloadCsv, todayIso } from '../utils/format'
import {
  useAuditEvents,
  useConsumptionReport,
  useKitchenCapabilities,
  useShortageReport,
  useSnackReport,
  useStockSummary,
  useWastageReport,
} from '../hooks/useKitchen'
import type {
  AuditEventRecord,
  ConsumptionReportRecord,
  ShortageRecord,
  SnackReportRecord,
  StockSummaryRecord,
  WastageReportRecord,
} from '../types'
import { mealLabel } from '../types'

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
const labelOf = (value: string) =>
  value.split('_').map((part) => part.charAt(0) + part.slice(1).toLowerCase()).join(' ')
const timestamp = (value: string) => value.replace('T', ' ').slice(0, 19)
const shortId = (value?: string | null) => (value ? value.slice(0, 8) : '—')
const jsonPreview = (value: Record<string, unknown> | null | undefined) => {
  if (!value || Object.keys(value).length === 0) return '—'
  const text = JSON.stringify(value)
  return text.length > 140 ? `${text.slice(0, 140)}…` : text
}

function MetricCard({ label, value, suffix }: { label: string; value?: number | null; suffix?: string }) {
  return (
    <Paper variant="outlined" sx={{ p: 2, minWidth: 170 }}>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
        {label}
      </Typography>
      <Typography variant="h6" sx={{ fontWeight: 700, mt: 0.5 }}>
        <NumberCell value={value} suffix={suffix} />
      </Typography>
    </Paper>
  )
}

const KitchenReports: FC = () => {
  const [tab, setTab] = useState(0)
  const [dateFrom, setDateFrom] = useState(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`
  })
  const [dateTo, setDateTo] = useState(todayIso())

  const { canViewReports, canExportReports, canViewAudit } = useKitchenCapabilities()
  const consumption = useConsumptionReport(dateFrom, dateTo, canViewReports)
  const wastage = useWastageReport(dateFrom, dateTo, canViewReports)
  const stock = useStockSummary()
  const shortages = useShortageReport(dateFrom, dateTo)
  const snacks = useSnackReport({ dateFrom, dateTo })
  const audit = useAuditEvents(200)

  const consumptionData = consumption.data || []
  const wastageData = wastage.data || []
  const stockData = stock.data || []
  const shortageData = shortages.data || []
  const auditData = audit.data || []

  const consumptionRows: Record<string, unknown>[] = consumptionData.map((row) => ({
    Date: row.date,
    Meal: row.meal_type,
    Ingredient: row.ingredient_name,
    Unit: row.unit_code,
    Quantity: row.quantity,
  }))
  const wastageRows: Record<string, unknown>[] = wastageData.map((row) => ({
    Date: row.date,
    Meal: row.meal_type,
    Reason: row.reason,
    Ingredient: row.ingredient_name,
    Unit: row.unit_code,
    Quantity: row.quantity,
  }))
  const stockRows: Record<string, unknown>[] = stockData.map((row) => ({
    Ingredient: row.ingredient_name,
    Unit: row.unit_code,
    Quantity: row.quantity,
    Value: row.value,
    ReorderLevel: row.reorder_level,
  }))
  const shortageRows: Record<string, unknown>[] = shortageData.map((row) => ({
    PlanDate: row.plan_date,
    Meal: row.meal_type,
    Ingredient: row.ingredient_name,
    Unit: row.unit_code,
    RequiredQty: row.required_qty,
    AvailableQty: row.available_qty,
    ShortageQty: row.shortage_qty,
    Status: row.status,
  }))
  const snackData = snacks.data || []
  const snackRows: Record<string, unknown>[] = snackData.map((row) => ({
    Period: row.period,
    Session: mealLabel(row.meal_type),
    SnackItem: row.snack_item,
    Ingredient: row.ingredient_name,
    Unit: row.unit_code,
    ExpectedCount: row.expected_count,
    ServedCount: row.confirmed_count,
    RequiredQty: row.required_qty,
    ShortageQty: row.shortage_qty,
    ConsumedQty: row.consumed_qty,
    WastageQty: row.wastage_qty,
    EstimatedCost: row.estimated_cost,
  }))
  const auditRows: Record<string, unknown>[] = auditData.map((row) => ({
    CreatedAt: row.created_at,
    Action: row.action,
    EntityType: row.entity_type,
    EntityId: row.entity_id,
    ActorId: row.actor_id,
    Before: jsonPreview(row.before_data),
    After: jsonPreview(row.after_data),
  }))

  const consumptionColumns: KitchenColumn<ConsumptionReportRecord>[] = [
    { key: 'date', label: 'Date' },
    { key: 'meal_type', label: 'Meal', render: (row) => mealLabel(row.meal_type) },
    { key: 'ingredient_name', label: 'Ingredient' },
    { key: 'unit_code', label: 'Unit' },
    { key: 'quantity', label: 'Quantity', align: 'right', render: (row) => <NumberCell value={row.quantity} /> },
  ]

  const wastageColumns: KitchenColumn<WastageReportRecord>[] = [
    { key: 'date', label: 'Date' },
    { key: 'meal_type', label: 'Meal', render: (row) => mealLabel(row.meal_type) },
    { key: 'reason', label: 'Reason', render: (row) => labelOf(row.reason) },
    { key: 'ingredient_name', label: 'Ingredient' },
    { key: 'unit_code', label: 'Unit' },
    { key: 'quantity', label: 'Quantity', align: 'right', render: (row) => <NumberCell value={row.quantity} /> },
  ]

  const stockColumns: KitchenColumn<StockSummaryRecord>[] = [
    { key: 'ingredient_name', label: 'Ingredient' },
    { key: 'unit_code', label: 'Unit' },
    { key: 'quantity', label: 'Quantity', align: 'right', render: (row) => <NumberCell value={row.quantity} /> },
    { key: 'value', label: 'Value', align: 'right', render: (row) => <NumberCell value={row.value} /> },
    {
      key: 'reorder_level',
      label: 'Reorder level',
      align: 'right',
      render: (row) => (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 1 }}>
          <NumberCell value={row.reorder_level} />
          {row.quantity <= row.reorder_level && (
            <Typography component="span" variant="caption" color="warning.main" sx={{ fontWeight: 700 }}>
              LOW
            </Typography>
          )}
        </Box>
      ),
    },
  ]

  const shortageColumns: KitchenColumn<ShortageRecord>[] = [
    { key: 'plan_date', label: 'Plan date' },
    { key: 'meal_type', label: 'Meal', render: (row) => mealLabel(row.meal_type) },
    { key: 'ingredient_name', label: 'Ingredient' },
    { key: 'unit_code', label: 'Unit' },
    { key: 'required_qty', label: 'Required', align: 'right', render: (row) => <NumberCell value={row.required_qty} /> },
    { key: 'available_qty', label: 'Available', align: 'right', render: (row) => <NumberCell value={row.available_qty} /> },
    { key: 'shortage_qty', label: 'Shortage', align: 'right', render: (row) => <NumberCell value={row.shortage_qty} /> },
    { key: 'status', label: 'Status', render: (row) => <StatusChip status={row.status} /> },
  ]

  const snackColumns: KitchenColumn<SnackReportRecord>[] = [
    { key: 'period', label: 'Period' },
    { key: 'meal_type', label: 'Session', render: (row) => mealLabel(row.meal_type) },
    { key: 'snack_item', label: 'Snack item' },
    { key: 'ingredient_name', label: 'Ingredient' },
    { key: 'expected_count', label: 'Expected', align: 'right' },
    { key: 'confirmed_count', label: 'Served', align: 'right' },
    { key: 'required_qty', label: 'Required', align: 'right', render: (row) => <NumberCell value={row.required_qty} /> },
    { key: 'shortage_qty', label: 'Shortage', align: 'right', render: (row) => <NumberCell value={row.shortage_qty} /> },
    { key: 'consumed_qty', label: 'Consumed', align: 'right', render: (row) => <NumberCell value={row.consumed_qty} /> },
    { key: 'wastage_qty', label: 'Waste', align: 'right', render: (row) => <NumberCell value={row.wastage_qty} /> },
    { key: 'estimated_cost', label: 'Cost', align: 'right', render: (row) => <NumberCell value={row.estimated_cost} /> },
  ]

  const auditColumns: KitchenColumn<AuditEventRecord>[] = [
    { key: 'created_at', label: 'Created at', render: (row) => timestamp(row.created_at) },
    { key: 'action', label: 'Action' },
    { key: 'entity_type', label: 'Entity' },
    { key: 'entity_id', label: 'Entity ID', render: (row) => shortId(row.entity_id) },
    { key: 'actor_id', label: 'Actor', render: (row) => shortId(row.actor_id) },
    { key: 'before', label: 'Before', render: (row) => jsonPreview(row.before_data) },
    { key: 'after', label: 'After', render: (row) => jsonPreview(row.after_data) },
  ]

  const exportButton = (filename: string, rows: Record<string, unknown>[]): ReactNode => (
    <Button
      size="small"
      variant="outlined"
      disabled={!canExportReports || rows.length === 0}
      onClick={() => downloadCsv(filename, rows)}
    >
      Export CSV
    </Button>
  )

  const rangeControls = (
    <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center', mb: 2 }}>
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
  )

  return (
    <Box sx={{ p: 3 }}>
      <PageHeader title="Reports & audit" subtitle="Consumption, wastage, stock summary, shortages and the audit trail." />
      {!canViewReports ? (
        <Alert severity="warning">Your role does not include report visibility</Alert>
      ) : (
        <>
          {dateFrom > dateTo && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              The start date is after the end date. Adjust the range to see records.
            </Alert>
          )}
          {rangeControls}
          <Tabs value={tab} onChange={(_, value: number) => setTab(value)} variant="scrollable" scrollButtons="auto" sx={{ mb: 3 }}>
            <Tab label="Consumption" />
            <Tab label="Wastage" />
            <Tab label="Stock summary" />
            <Tab label="Shortages" />
            <Tab label="Snacks" />
            {canViewAudit && <Tab label="Audit trail" />}
          </Tabs>
          {!canViewAudit && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              Your role does not include audit visibility
            </Alert>
          )}

          {tab === 0 && (
            <>
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
                <MetricCard label="Total quantity" value={sum(consumptionData.map((row) => row.quantity))} />
                <MetricCard label="Report lines" value={consumptionData.length} />
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
                {exportButton(`kitchen-consumption-${dateFrom}-to-${dateTo}.csv`, consumptionRows)}
              </Box>
              <KitchenTable
                rows={consumptionData}
                columns={consumptionColumns}
                rowKey={(row) => `${row.date}-${row.meal_type}-${row.ingredient_id}`}
                loading={consumption.isLoading}
                error={consumption.error}
                emptyText="No posted consumption in this date range."
              />
            </>
          )}

          {tab === 1 && (
            <>
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
                <MetricCard label="Total quantity" value={sum(wastageData.map((row) => row.quantity))} />
                <MetricCard label="Report lines" value={wastageData.length} />
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
                {exportButton(`kitchen-wastage-${dateFrom}-to-${dateTo}.csv`, wastageRows)}
              </Box>
              <KitchenTable
                rows={wastageData}
                columns={wastageColumns}
                rowKey={(row) => `${row.date}-${row.meal_type}-${row.reason}-${row.ingredient_id}`}
                loading={wastage.isLoading}
                error={wastage.error}
                emptyText="No posted wastage in this date range."
              />
            </>
          )}

          {tab === 2 && (
            <>
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
                <MetricCard label="Total quantity" value={sum(stockData.map((row) => row.quantity))} />
                <MetricCard label="Total value" value={sum(stockData.map((row) => row.value))} />
                <MetricCard label="Ingredients" value={stockData.length} />
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
                {exportButton(`kitchen-stock-summary-${dateTo}.csv`, stockRows)}
              </Box>
              <KitchenTable
                rows={stockData}
                columns={stockColumns}
                rowKey={(row) => row.ingredient_id}
                loading={stock.isLoading}
                error={stock.error}
                emptyText="No stock summary available."
              />
            </>
          )}

          {tab === 3 && (
            <>
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
                <MetricCard label="Total shortage qty" value={sum(shortageData.map((row) => row.shortage_qty))} />
                <MetricCard label="Shortage lines" value={shortageData.length} />
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
                {exportButton(`kitchen-shortages-${dateFrom}-to-${dateTo}.csv`, shortageRows)}
              </Box>
              <KitchenTable
                rows={shortageData}
                columns={shortageColumns}
                rowKey={(row) => `${row.plan_id}-${row.ingredient_id}`}
                loading={shortages.isLoading}
                error={shortages.error}
                emptyText="No shortages in this date range."
              />
            </>
          )}

          {tab === 4 && (
            <>
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
                <MetricCard label="Snack report lines" value={snackData.length} />
                <MetricCard label="Total required" value={sum(snackData.map((row) => row.required_qty))} />
                <MetricCard label="Total consumed" value={sum(snackData.map((row) => row.consumed_qty))} />
                <MetricCard label="Total wastage" value={sum(snackData.map((row) => row.wastage_qty))} />
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
                {exportButton(`kitchen-snacks-${dateFrom}-to-${dateTo}.csv`, snackRows)}
              </Box>
              <KitchenTable
                rows={snackData}
                columns={snackColumns}
                rowKey={(row) => `${row.period}-${row.meal_type}-${row.snack_item}-${row.ingredient_id}`}
                loading={snacks.isLoading}
                error={snacks.error}
                emptyText="No snack requirements or consumption in this date range."
              />
            </>
          )}

          {tab === 5 && canViewAudit && (
            <>
              <Alert severity="info" sx={{ mb: 2 }}>
                Showing the latest {auditData.length} audit events.
              </Alert>
              <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
                <MetricCard label="Audit events" value={auditData.length} />
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
                {exportButton(`kitchen-audit-events-${dateTo}.csv`, auditRows)}
              </Box>
              <KitchenTable
                rows={auditData}
                columns={auditColumns}
                rowKey={(row) => row.id}
                loading={audit.isLoading}
                error={audit.error}
                emptyText="No audit events yet."
              />
            </>
          )}
        </>
      )}
    </Box>
  )
}

export default KitchenReports
