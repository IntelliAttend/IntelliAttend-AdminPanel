import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Alert,
  Box,
  Button,
  Chip,
  Paper,
  Snackbar,
  Typography,
} from '@mui/material'
import { ArrowRight, RefreshCw } from 'lucide-react'
import {
  KitchenTable,
  NumberCell,
  PageHeader,
  StatusChip,
} from '../components/KitchenUi'
import type { KitchenColumn } from '../components/KitchenUi'
import { todayIso } from '../utils/format'
import {
  useDashboard,
  useKitchenCapabilities,
  useMealCounts,
  usePurchasePlans,
  useShortages,
  useStock,
} from '../hooks/useKitchen'
import { MEAL_TYPES } from '../types'
import type {
  KitchenDashboard as KitchenDashboardSnapshot,
  PurchasePlanRecord,
  ShortageRecord,
  StockRecord,
} from '../types'
import { mealLabel } from '../types'
import { apiErrorMessage } from '../utils/apiErrorMessage'

interface StatCardProps {
  label: string
  value?: React.ReactNode
  loading?: boolean
  error?: unknown
  onRetry?: () => void
  retrying?: boolean
  caption?: React.ReactNode
  color?: string
}

const StatCard: React.FC<StatCardProps> = ({ label, value, loading, error, onRetry, retrying, caption, color }) => (
  <Paper variant="outlined" sx={{ p: 2, minHeight: 96 }}>
    <Typography variant="caption" color="text.secondary">{label}</Typography>
    {error ? (
      <Box sx={{ mt: 1 }}>
        <Typography variant="body2" color="error" sx={{ fontSize: 13 }}>
          {apiErrorMessage(error)}
        </Typography>
        {onRetry && (
          <Button size="small" onClick={onRetry} disabled={retrying} sx={{ mt: 0.5, p: 0 }}>
            {retrying ? 'Retrying…' : 'Retry'}
          </Button>
        )}
      </Box>
    ) : (
      <>
        <Typography variant="h5" sx={{ fontWeight: 700, mt: 0.5, color: color ?? 'text.primary' }}>
          {loading ? '…' : (value ?? '—')}
        </Typography>
        {caption && <Box sx={{ mt: 0.5 }}>{caption}</Box>}
      </>
    )}
  </Paper>
)

interface DashboardSectionProps {
  title: string
  actionLabel: string
  onAction: () => void
  children: React.ReactNode
}

const DashboardSection: React.FC<DashboardSectionProps> = ({ title, actionLabel, onAction, children }) => (
  <Box sx={{ mb: 3 }}>
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5, gap: 1 }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{title}</Typography>
      <Button size="small" endIcon={<ArrowRight size={14} />} onClick={onAction}>
        {actionLabel}
      </Button>
    </Box>
    {children}
  </Box>
)

const KitchenDashboard: React.FC = () => {
  const navigate = useNavigate()
  const today = todayIso()

  const dashboard = useDashboard()
  const shortages = useShortages()
  const mealCounts = useMealCounts({ dateFrom: today, dateTo: today })
  const purchasePlans = usePurchasePlans()
  const stock = useStock({ lowStockOnly: true })
  const { canManagePlans, canManagePurchases, canManageMembers, canManageIngredients } = useKitchenCapabilities()

  const [refreshing, setRefreshing] = useState(false)
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)

  const readOnly = !canManagePlans && !canManagePurchases && !canManageMembers && !canManageIngredients

  const refreshAll = async () => {
    setRefreshing(true)
    try {
      const results = await Promise.all([
        dashboard.refetch(),
        shortages.refetch(),
        mealCounts.refetch(),
        purchasePlans.refetch(),
        stock.refetch(),
      ])
      const failed = results.find((result) => Boolean(result.error))
      if (failed) {
        setSnack({ message: apiErrorMessage(failed.error), severity: 'error' })
      } else {
        setSnack({ message: 'Kitchen dashboard refreshed', severity: 'success' })
      }
    } catch (err) {
      setSnack({ message: apiErrorMessage(err), severity: 'error' })
    } finally {
      setRefreshing(false)
    }
  }

  const statCards = [
    { label: 'Active members', value: dashboard.data?.active_members, color: '#1976d2' },
    { label: 'Plans today', value: dashboard.data?.plans_today, color: '#2e7d32' },
    { label: 'Pending purchase plans', value: dashboard.data?.pending_purchase_plans, color: '#ed6c02' },
    { label: 'Stock value', value: <NumberCell value={dashboard.data?.stock_value} />, color: '#6a1b9a' },
    { label: 'Shortage lines', value: dashboard.data?.shortage_lines, color: '#d32f2f' },
    { label: 'Consumed today (qty)', value: <NumberCell value={dashboard.data?.consumed_today_qty} /> },
    { label: 'Wasted today (qty)', value: <NumberCell value={dashboard.data?.wasted_today_qty} /> },
    { label: 'Snack consumption today', value: <NumberCell value={dashboard.data?.snack_consumption_today_qty} />, color: '#00897b' },
  ]

  const todayMealRows = mealCounts.data?.length
    ? mealCounts.data
    : (dashboard.data?.meal_counts_today ?? [])

  const mealCards = MEAL_TYPES.map((mealType) => {
    const row = todayMealRows.find((item) => item.meal_type === mealType)
    return (
      <StatCard
        key={mealType}
        label={`${mealLabel(mealType)} expected / confirmed`}
        value={`${row?.expected_count ?? 0} / ${row?.confirmed_count ?? 0}`}
        loading={mealCounts.isLoading && !dashboard.data?.meal_counts_today?.length}
        error={mealCounts.error}
        onRetry={() => { void refreshAll() }}
        retrying={refreshing}
        caption={<StatusChip status={row?.status ?? 'DRAFT'} />}
        color="#00838f"
      />
    )
  })

  const shortageColumns: KitchenColumn<ShortageRecord>[] = [
    { key: 'plan_date', label: 'Plan date' },
    { key: 'meal_type', label: 'Meal' },
    { key: 'ingredient_name', label: 'Ingredient' },
    { key: 'required_qty', label: 'Required', align: 'right', render: (row) => <NumberCell value={row.required_qty} /> },
    { key: 'available_qty', label: 'Available', align: 'right', render: (row) => <NumberCell value={row.available_qty} /> },
    {
      key: 'shortage_qty',
      label: 'Shortage',
      align: 'right',
      render: (row) => (
        <Box component="span" sx={{ color: row.shortage_qty > 0 ? 'error.main' : 'text.secondary', fontWeight: 700 }}>
          <NumberCell value={row.shortage_qty} />
        </Box>
      ),
    },
  ]

  const purchaseColumns: KitchenColumn<PurchasePlanRecord>[] = [
    { key: 'plan_date', label: 'Plan date' },
    { key: 'status', label: 'Status', render: (row) => <StatusChip status={row.status} /> },
    { key: 'item_count', label: 'Items', align: 'right', render: (row) => row.items?.length ?? 0 },
    { key: 'requested_by', label: 'Requested by', render: (row) => row.requested_by || '—' },
  ]

  const lowStockColumns: KitchenColumn<StockRecord>[] = [
    { key: 'location_name', label: 'Location', render: (row) => row.location_name || '—' },
    { key: 'ingredient_name', label: 'Ingredient' },
    { key: 'quantity', label: 'Qty', align: 'right', render: (row) => <NumberCell value={row.quantity} /> },
    { key: 'reorder_level', label: 'Reorder level', align: 'right', render: (row) => <NumberCell value={row.reorder_level} /> },
  ]

  type SnackMenuRow = NonNullable<KitchenDashboardSnapshot['todays_snack_menu']>[number]
  type SnackRequirementRow = NonNullable<KitchenDashboardSnapshot['snack_requirements']>[number]
  const snackMenuColumns: KitchenColumn<SnackMenuRow>[] = [
    { key: 'meal_type', label: 'Session', render: (row) => mealLabel(row.meal_type) },
    { key: 'snack_item', label: 'Snack item' },
    { key: 'servings_override', label: 'Servings override', align: 'right', render: (row) => row.servings_override ?? '—' },
  ]
  const snackRequirementColumns: KitchenColumn<SnackRequirementRow>[] = [
    { key: 'meal_type', label: 'Session', render: (row) => mealLabel(row.meal_type) },
    { key: 'ingredient_name', label: 'Ingredient' },
    { key: 'required_qty', label: 'Required', align: 'right', render: (row) => <NumberCell value={row.required_qty} /> },
    { key: 'available_qty', label: 'Available', align: 'right', render: (row) => <NumberCell value={row.available_qty} /> },
    { key: 'shortage_qty', label: 'Shortage', align: 'right', render: (row) => <NumberCell value={row.shortage_qty} /> },
  ]

  const pendingPurchases = (purchasePlans.data ?? []).filter(
    (plan) => plan.status === 'DRAFT' || plan.status === 'SUBMITTED'
  )

  return (
    <Box sx={{ p: 3 }}>
      <PageHeader
        title="Kitchen dashboard"
        subtitle={`Live hostel kitchen snapshot for ${today}. All figures are read from the Kitchen API.`}
        actions={
          <>
            {readOnly && <Chip size="small" variant="outlined" label="Read only" />}
            <Button
              size="small"
              startIcon={<RefreshCw size={14} />}
              onClick={() => { void refreshAll() }}
              disabled={refreshing}
            >
              Refresh
            </Button>
          </>
        }
      />

      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' },
          mb: 3,
        }}
      >
        {statCards.map((card) => (
          <StatCard
            key={card.label}
            label={card.label}
            value={card.value}
            color={card.color}
            loading={dashboard.isLoading}
            error={dashboard.error}
            onRetry={() => { void refreshAll() }}
            retrying={refreshing}
          />
        ))}
        {mealCards}
      </Box>

      <DashboardSection
        title="Ingredient shortages"
        actionLabel="Open planning"
        onAction={() => navigate('/dashboard/kitchen/planning')}
      >
        <KitchenTable
          rows={(shortages.data ?? []).slice(0, 20)}
          columns={shortageColumns}
          rowKey={(row) => `${row.plan_id}:${row.meal_type}:${row.ingredient_id}`}
          loading={shortages.isLoading}
          error={shortages.error}
          onRetry={() => { void refreshAll() }}
          retrying={refreshing}
          emptyText="No ingredient shortages reported."
        />
      </DashboardSection>

      <DashboardSection
        title="Pending purchase plans"
        actionLabel="Open purchases"
        onAction={() => navigate('/dashboard/kitchen/purchases')}
      >
        <KitchenTable
          rows={pendingPurchases}
          columns={purchaseColumns}
          rowKey={(row) => row.id}
          loading={purchasePlans.isLoading}
          error={purchasePlans.error}
          onRetry={() => { void refreshAll() }}
          retrying={refreshing}
          emptyText="No draft or submitted purchase plans."
        />
      </DashboardSection>

      <DashboardSection
        title="Low stock"
        actionLabel="Open stock"
        onAction={() => navigate('/dashboard/kitchen/stock')}
      >
        <KitchenTable
          rows={stock.data ?? []}
          columns={lowStockColumns}
          rowKey={(row) => row.id}
          loading={stock.isLoading}
          error={stock.error}
          onRetry={() => { void refreshAll() }}
          retrying={refreshing}
          emptyText="No ingredients are below their reorder level."
        />
      </DashboardSection>

      <DashboardSection
        title="Today's snack menu"
        actionLabel="Manage sessions"
        onAction={() => navigate('/dashboard/kitchen/snacks')}
      >
        <KitchenTable
          rows={dashboard.data?.todays_snack_menu ?? []}
          columns={snackMenuColumns}
          rowKey={(row) => `${row.meal_type}:${row.recipe_id}`}
          loading={dashboard.isLoading}
          error={dashboard.error}
          onRetry={() => { void refreshAll() }}
          retrying={refreshing}
          emptyText="No snack menu planned for today."
        />
      </DashboardSection>

      <DashboardSection
        title="Tomorrow's snack menu"
        actionLabel="Open planning"
        onAction={() => navigate('/dashboard/kitchen/snacks')}
      >
        <KitchenTable
          rows={dashboard.data?.tomorrows_snack_menu ?? []}
          columns={snackMenuColumns}
          rowKey={(row) => `${row.meal_type}:${row.recipe_id}`}
          loading={dashboard.isLoading}
          error={dashboard.error}
          onRetry={() => { void refreshAll() }}
          retrying={refreshing}
          emptyText="No snack menu planned for tomorrow."
        />
      </DashboardSection>

      <DashboardSection
        title="Snack ingredient requirements"
        actionLabel="Open sessions"
        onAction={() => navigate('/dashboard/kitchen/snacks')}
      >
        <KitchenTable
          rows={dashboard.data?.snack_requirements ?? []}
          columns={snackRequirementColumns}
          rowKey={(row) => `${row.meal_type}:${row.ingredient_id}`}
          loading={dashboard.isLoading}
          error={dashboard.error}
          onRetry={() => { void refreshAll() }}
          retrying={refreshing}
          emptyText="No snack requirements for today."
        />
      </DashboardSection>

      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={5000}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        {snack ? (
          <Alert severity={snack.severity} onClose={() => setSnack(null)}>{snack.message}</Alert>
        ) : undefined}
      </Snackbar>
    </Box>
  )
}

export default KitchenDashboard
