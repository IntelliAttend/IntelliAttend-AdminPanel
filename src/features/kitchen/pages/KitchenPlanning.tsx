import React, { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Snackbar,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material'
import DocumentLineEditor, { type LineFieldDef } from '../components/DocumentLineEditor'
import {
  KitchenTable,
  NumberCell,
  PageHeader,
  StatusChip,
  type KitchenColumn,
} from '../components/KitchenUi'
import { todayIso } from '../utils/format'
import {
  useHostelOptions,
  useKitchenCapabilities,
  useKitchenWrite,
  useLocations,
  useMealCounts,
  useMealPlan,
  useMealPlans,
  useRecipes,
  useShortages,
} from '../hooks/useKitchen'
import { MEAL_TYPES, mealLabel } from '../types'
import type {
  MealPlanRecord,
  MealType,
  PlanItemRecord,
  RequirementRecord,
  ShortageRecord,
} from '../types'
import { apiErrorMessage } from '../utils/apiErrorMessage'

type PlanLine = {
  recipe_id: string
  recipe_version_id: string
  servings_override: string
  display_order: string
}

type CreateForm = {
  plan_date: string
  meal_type: MealType
  expected_count: string
  preparation_allowance_pct: string
  stock_location_id: string
  hostel_id: string
  notes: string
}

interface Snack {
  message: string
  severity: 'success' | 'error'
}

const blankLine = (): PlanLine => ({
  recipe_id: '',
  recipe_version_id: '',
  servings_override: '',
  display_order: '1',
})

const calculationSummary = (calculation: Record<string, unknown>) => {
  const parts = Object.entries(calculation).map(([key, value]) => {
    const text = typeof value === 'object' && value !== null ? JSON.stringify(value) : String(value)
    return `${key}: ${text}`
  })
  return parts.length ? parts.join(' · ') : '—'
}

const KitchenPlanning: React.FC = () => {
  const { canManagePlans, canApprovePlans, canManagePurchases } = useKitchenCapabilities()
  const write = useKitchenWrite()
  const hostels = useHostelOptions()
  const locations = useLocations()
  const recipes = useRecipes()

  const [tab, setTab] = useState(0)
  const [dateFrom, setDateFrom] = useState(todayIso())
  const [dateTo, setDateTo] = useState(todayIso())
  const [hostelId, setHostelId] = useState('')
  const plans = useMealPlans({ dateFrom, dateTo, hostelId: hostelId || undefined })
  const shortages = useShortages(dateFrom, dateTo)

  const [detailPlanId, setDetailPlanId] = useState<string | null>(null)
  const detail = useMealPlan(detailPlanId)

  const [createOpen, setCreateOpen] = useState(false)
  const [createForm, setCreateForm] = useState<CreateForm>({
    plan_date: todayIso(),
    meal_type: 'BREAKFAST',
    expected_count: '',
    preparation_allowance_pct: '5',
    stock_location_id: '',
    hostel_id: '',
    notes: '',
  })
  const [createLines, setCreateLines] = useState<PlanLine[]>([blankLine()])

  const [purchaseConfirmOpen, setPurchaseConfirmOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [snack, setSnack] = useState<Snack | null>(null)

  const countOptions = useMealCounts({
    dateFrom: createForm.plan_date || todayIso(),
    dateTo: createForm.plan_date || todayIso(),
    hostelId: createForm.hostel_id || undefined,
  })

  const hostelName = (id: string) => hostels.data?.find((hostel) => hostel.id === id)?.name || id
  const hostelOptions = (hostels.data || []).map((hostel) => ({ value: hostel.id, label: hostel.name }))
  const kitchenLocations = (locations.data || []).filter((location) => location.location_type === 'KITCHEN')
  const locationName = (id: string) => locations.data?.find((location) => location.id === id)?.name || id
  const recipeName = (id: string) => recipes.data?.find((recipe) => recipe.id === id)?.name || id
  const kitchenLocationOptions = kitchenLocations.map((location) => ({
    value: location.id,
    label: location.code ? `${location.name} (${location.code})` : location.name,
  }))

  const planLineFields: LineFieldDef[] = [
    {
      name: 'recipe_id',
      label: 'Recipe',
      type: 'select',
      options: (recipes.data || []).map((recipe) => ({ value: recipe.id, label: recipe.name })),
      required: true,
    },
    { name: 'recipe_version_id', label: 'Version ID (optional)' },
    { name: 'servings_override', label: 'Servings override', type: 'number' },
    { name: 'display_order', label: 'Order', type: 'number', required: true },
  ]

  const setCreateField = <K extends keyof CreateForm>(key: K, value: CreateForm[K]) =>
    setCreateForm((current) => ({ ...current, [key]: value }))

  const runAction = async (path: string, message: string, body?: unknown) => {
    setBusy(true)
    try {
      await write('post', path, body)
      setSnack({ message, severity: 'success' })
    } catch (error) {
      setSnack({ message: apiErrorMessage(error), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const planTomorrow = async () => {
    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    const planDate = tomorrow.toISOString().slice(0, 10)
    await runAction(
      '/meal-plans/generate-day',
      `Planned all active sessions for ${planDate}`,
      { plan_date: planDate, hostel_id: hostelId || undefined },
    )
  }

  const openCreate = () => {
    const matchingCount = countOptions.data?.find(
      (count) => count.meal_type === createForm.meal_type && (!createForm.hostel_id || count.hostel_id === createForm.hostel_id)
    )
    setCreateForm((current) => ({
      ...current,
      expected_count: matchingCount ? String(matchingCount.expected_count) : '',
    }))
    setCreateLines([blankLine()])
    setSnack(null)
    setCreateOpen(true)
  }

  const createPlan = async () => {
    if (!createForm.plan_date) {
      setSnack({ message: 'Plan date is required', severity: 'error' })
      return
    }
    setBusy(true)
    try {
      await write('post', '/meal-plans', {
        plan_date: createForm.plan_date,
        meal_type: createForm.meal_type,
        expected_count: createForm.expected_count === '' ? undefined : Number(createForm.expected_count),
        preparation_allowance_pct: Number(createForm.preparation_allowance_pct) || 0,
        stock_location_id: createForm.stock_location_id || undefined,
        hostel_id: createForm.hostel_id || undefined,
        notes: createForm.notes || undefined,
        items: createLines
          .filter((line) => line.recipe_id)
          .map((line) => ({
            recipe_id: line.recipe_id,
            recipe_version_id: line.recipe_version_id || undefined,
            servings_override: line.servings_override === '' ? undefined : Number(line.servings_override),
            display_order: Number(line.display_order) || 1,
          })),
      })
      setSnack({ message: 'Meal plan created', severity: 'success' })
      setCreateOpen(false)
    } catch (error) {
      setSnack({ message: apiErrorMessage(error), severity: 'error' })
    } finally {
      setBusy(false)
    }
  }

  const createPurchasePlan = async () => {
    setPurchaseConfirmOpen(false)
    await runAction('/purchase-plans/from-shortages', 'Purchase plan created from shortages', {
      plan_date: dateFrom || todayIso(),
      hostel_id: hostelId || undefined,
    })
  }

  const planColumns: KitchenColumn<MealPlanRecord>[] = [
    { key: 'plan_date', label: 'Date' },
    { key: 'hostel', label: 'Hostel', render: (row) => hostelName(row.hostel_id) },
    { key: 'meal_type', label: 'Meal', render: (row) => mealLabel(row.meal_type) },
    {
      key: 'expected_count',
      label: 'Expected',
      align: 'right',
      render: (row) => <NumberCell value={row.expected_count} />,
    },
    {
      key: 'allowance',
      label: 'Allowance',
      align: 'right',
      render: (row) => <NumberCell value={row.preparation_allowance_pct} suffix="%" />,
    },
    { key: 'status', label: 'Status', render: (row) => <StatusChip status={row.status} /> },
    {
      key: 'recipe_count',
      label: 'Recipes',
      align: 'right',
      render: (row) => <NumberCell value={row.items.length} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) => (
        <Stack direction="row" spacing={0.5} justifyContent="flex-end" flexWrap="wrap">
          <Button size="small" onClick={() => setDetailPlanId(row.id)}>
            View
          </Button>
          <Button
            size="small"
            onClick={() => runAction(`/meal-plans/${row.id}/generate-requirements`, 'Requirements generated')}
            disabled={busy || !canManagePlans || row.status !== 'DRAFT'}
          >
            Requirements
          </Button>
          <Button
            size="small"
            onClick={() => runAction(`/meal-plans/${row.id}/apply-menu`, 'Menu applied to plan')}
            disabled={busy || !canManagePlans || row.status !== 'DRAFT'}
          >
            Apply menu
          </Button>
          <Button
            size="small"
            onClick={() => runAction(`/meal-plans/${row.id}/approve`, 'Meal plan approved')}
            disabled={busy || !canApprovePlans || row.status !== 'DRAFT'}
          >
            Approve
          </Button>
          <Button
            size="small"
            onClick={() => runAction(`/meal-plans/${row.id}/lock`, 'Meal plan locked')}
            disabled={busy || !canApprovePlans || row.status !== 'APPROVED'}
          >
            Lock
          </Button>
        </Stack>
      ),
    },
  ]

  const itemColumns: KitchenColumn<PlanItemRecord>[] = [
    { key: 'recipe', label: 'Recipe', render: (row) => row.recipe_name || recipeName(row.recipe_id) },
    {
      key: 'version',
      label: 'Version',
      render: (row) => (row.version_no ? `v${row.version_no}` : row.recipe_version_id || 'Latest'),
    },
    {
      key: 'servings_override',
      label: 'Servings override',
      align: 'right',
      render: (row) => <NumberCell value={row.servings_override} />,
    },
    {
      key: 'display_order',
      label: 'Order',
      align: 'right',
      render: (row) => <NumberCell value={row.display_order} />,
    },
  ]

  const requirementColumns: KitchenColumn<RequirementRecord>[] = [
    { key: 'ingredient', label: 'Ingredient', render: (row) => row.ingredient_name },
    { key: 'unit', label: 'Unit', render: (row) => row.unit_code },
    {
      key: 'required_qty',
      label: 'Required',
      align: 'right',
      render: (row) => <NumberCell value={row.required_qty} />,
    },
    {
      key: 'available_qty',
      label: 'Available',
      align: 'right',
      render: (row) => <NumberCell value={row.available_qty} />,
    },
    {
      key: 'shortage_qty',
      label: 'Shortage',
      align: 'right',
      render: (row) => (
        <Box component="span" sx={{ color: row.shortage_qty > 0 ? 'error.main' : 'inherit' }}>
          <NumberCell value={row.shortage_qty} />
        </Box>
      ),
    },
    {
      key: 'calculation',
      label: 'Calculation summary',
      render: (row) => calculationSummary(row.calculation),
    },
  ]

  const shortageColumns: KitchenColumn<ShortageRecord>[] = [
    { key: 'plan_date', label: 'Plan date' },
    { key: 'meal_type', label: 'Meal', render: (row) => mealLabel(row.meal_type) },
    { key: 'status', label: 'Status', render: (row) => <StatusChip status={row.status} /> },
    { key: 'ingredient', label: 'Ingredient', render: (row) => row.ingredient_name },
    { key: 'unit', label: 'Unit', render: (row) => row.unit_code },
    {
      key: 'required_qty',
      label: 'Required',
      align: 'right',
      render: (row) => <NumberCell value={row.required_qty} />,
    },
    {
      key: 'available_qty',
      label: 'Available',
      align: 'right',
      render: (row) => <NumberCell value={row.available_qty} />,
    },
    {
      key: 'shortage_qty',
      label: 'Shortage',
      align: 'right',
      render: (row) => <NumberCell value={row.shortage_qty} />,
    },
  ]

  return (
    <Box sx={{ p: 3 }}>
      <PageHeader
        title="Kitchen planning"
        subtitle="Daily meal plans, ingredient requirements and shortages."
        actions={
          canManagePlans ? (
            <Box sx={{ display: 'flex', gap: 1 }}>
              <Button variant="outlined" onClick={() => { void planTomorrow() }}>
                Plan all sessions for tomorrow
              </Button>
              <Button variant="contained" onClick={openCreate}>
                New meal plan
              </Button>
            </Box>
          ) : undefined
        }
      />

      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
        <TextField
          size="small"
          type="date"
          label="From date"
          value={dateFrom}
          onChange={(event) => setDateFrom(event.target.value)}
          InputLabelProps={{ shrink: true }}
        />
        <TextField
          size="small"
          type="date"
          label="To date"
          value={dateTo}
          onChange={(event) => setDateTo(event.target.value)}
          InputLabelProps={{ shrink: true }}
        />
        <FormControl size="small" sx={{ minWidth: 200 }}>
          <InputLabel id="kitchen-plan-hostel-filter">Hostel</InputLabel>
          <Select
            labelId="kitchen-plan-hostel-filter"
            label="Hostel"
            value={hostelId}
            onChange={(event) => setHostelId(event.target.value)}
          >
            <MenuItem value="">All hostels</MenuItem>
            {hostelOptions.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
      </Box>

      {hostels.isError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {apiErrorMessage(hostels.error)}
        </Alert>
      )}

      <Tabs value={tab} onChange={(_, value: number) => setTab(value)} sx={{ mb: 2 }}>
        <Tab label="Meal plans" />
        <Tab label="Shortages" />
      </Tabs>

      {tab === 0 && (
        <KitchenTable<MealPlanRecord>
          rows={plans.data || []}
          columns={planColumns}
          rowKey={(row) => row.id}
          loading={plans.isLoading}
          error={plans.error}
          emptyText="No meal plans for the selected range."
          pageSize={25}
        />
      )}

      {tab === 1 && (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box>
            {canManagePurchases && (
              <Button
                variant="contained"
                onClick={() => setPurchaseConfirmOpen(true)}
                disabled={(shortages.data || []).length === 0}
              >
                Create purchase plan from shortages
              </Button>
            )}
          </Box>
          <KitchenTable<ShortageRecord>
            rows={shortages.data || []}
            columns={shortageColumns}
            rowKey={(row) => `${row.plan_id}:${row.ingredient_id}:${row.unit_code}`}
            loading={shortages.isLoading}
            error={shortages.error}
            emptyText="No shortages in the selected range."
            pageSize={25}
          />
        </Box>
      )}

      <Dialog aria-labelledby="dialog-title-1"
        open={Boolean(detailPlanId)}
        onClose={() => setDetailPlanId(null)}
        fullWidth
        maxWidth="lg"
      >
        <DialogTitle id="dialog-title-1">
          Meal plan · {detail.data?.plan_date || ''} · {detail.data ? mealLabel(detail.data.meal_type) : ''}
        </DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          {detail.isLoading && <Typography variant="body2">Loading plan…</Typography>}
          {detail.isError && <Alert severity="error">{apiErrorMessage(detail.error)}</Alert>}
          {detail.data && (
            <>
              <Box sx={{ display: 'flex', gap: 3, flexWrap: 'wrap', alignItems: 'center' }}>
                <Typography variant="body2">
                  <strong>Hostel:</strong> {hostelName(detail.data.hostel_id)}
                </Typography>
                <Typography variant="body2">
                  <strong>Location:</strong> {locationName(detail.data.stock_location_id)}
                </Typography>
                <Typography variant="body2">
                  <strong>Expected:</strong> <NumberCell value={detail.data.expected_count} />
                </Typography>
                <Typography variant="body2">
                  <strong>Allowance:</strong> <NumberCell value={detail.data.preparation_allowance_pct} suffix="%" />
                </Typography>
                <StatusChip status={detail.data.status} />
                <Stack direction="row" spacing={1} flexWrap="wrap">
                  {canManagePlans && detail.data.status === 'DRAFT' && (
                    <>
                      <Button
                        size="small"
                        onClick={() => runAction(`/meal-plans/${detail.data.id}/generate-requirements`, 'Requirements generated')}
                        disabled={busy}
                      >
                        Generate requirements
                      </Button>
                      <Button
                        size="small"
                        onClick={() => runAction(`/meal-plans/${detail.data.id}/apply-menu`, 'Menu applied to plan')}
                        disabled={busy}
                      >
                        Apply menu
                      </Button>
                    </>
                  )}
                  {canApprovePlans && detail.data.status === 'DRAFT' && (
                    <Button
                      size="small"
                      onClick={() => runAction(`/meal-plans/${detail.data.id}/approve`, 'Meal plan approved')}
                      disabled={busy}
                    >
                      Approve
                    </Button>
                  )}
                  {canApprovePlans && detail.data.status === 'APPROVED' && (
                    <Button
                      size="small"
                      onClick={() => runAction(`/meal-plans/${detail.data.id}/lock`, 'Meal plan locked')}
                      disabled={busy}
                    >
                      Lock
                    </Button>
                  )}
                </Stack>
              </Box>

              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                Plan items
              </Typography>
              <KitchenTable<PlanItemRecord>
                rows={detail.data.items}
                columns={itemColumns}
                rowKey={(row) => row.id}
                emptyText="No recipes in this plan."
                pageSize={5}
              />

              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                Ingredient requirements
              </Typography>
              <KitchenTable<RequirementRecord>
                rows={detail.data.requirements}
                columns={requirementColumns}
                rowKey={(row) => row.id}
                emptyText="No requirements generated yet."
                pageSize={5}
              />
            </>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDetailPlanId(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-2" open={createOpen} onClose={() => setCreateOpen(false)} fullWidth maxWidth="lg">
        <DialogTitle id="dialog-title-2">New meal plan</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
            <TextField
              size="small"
              type="date"
              label="Plan date"
              value={createForm.plan_date}
              onChange={(event) => setCreateField('plan_date', event.target.value)}
              InputLabelProps={{ shrink: true }}
              required
            />
            <FormControl fullWidth size="small">
              <InputLabel id="kitchen-plan-meal-type">Meal type</InputLabel>
              <Select
                labelId="kitchen-plan-meal-type"
                label="Meal type"
                value={createForm.meal_type}
                onChange={(event) => setCreateField('meal_type', event.target.value as MealType)}
              >
                {MEAL_TYPES.map((meal) => (
                  <MenuItem key={meal} value={meal}>
                    {mealLabel(meal)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              size="small"
              type="number"
              label="Expected count"
              value={createForm.expected_count}
              onChange={(event) => setCreateField('expected_count', event.target.value)}
              inputProps={{ min: 0 }}
              helperText={countOptions.isLoading ? 'Loading today’s meal counts…' : 'Defaults from the matching meal count when available.'}
            />
            <TextField
              size="small"
              type="number"
              label="Preparation allowance (%)"
              value={createForm.preparation_allowance_pct}
              onChange={(event) => setCreateField('preparation_allowance_pct', event.target.value)}
              inputProps={{ min: 0, max: 100, step: 'any' }}
            />
            <FormControl fullWidth size="small">
              <InputLabel id="kitchen-plan-location">Kitchen location</InputLabel>
              <Select
                labelId="kitchen-plan-location"
                label="Kitchen location"
                value={createForm.stock_location_id}
                onChange={(event) => setCreateField('stock_location_id', event.target.value)}
              >
                <MenuItem value="">Default location</MenuItem>
                {kitchenLocationOptions.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl fullWidth size="small">
              <InputLabel id="kitchen-plan-hostel">Hostel</InputLabel>
              <Select
                labelId="kitchen-plan-hostel"
                label="Hostel"
                value={createForm.hostel_id}
                onChange={(event) => setCreateField('hostel_id', event.target.value)}
              >
                <MenuItem value="">Default hostel</MenuItem>
                {hostelOptions.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>
          <TextField
            size="small"
            label="Notes"
            value={createForm.notes}
            onChange={(event) => setCreateField('notes', event.target.value)}
            multiline
            minRows={2}
          />
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            Recipes
          </Typography>
          <DocumentLineEditor<PlanLine>
            lines={createLines}
            fields={planLineFields}
            defaults={blankLine()}
            onChange={setCreateLines}
            addLabel="Add recipe"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={createPlan} disabled={busy}>
            Create plan
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-3" open={purchaseConfirmOpen} onClose={() => setPurchaseConfirmOpen(false)}>
        <DialogTitle id="dialog-title-3">Create purchase plan from shortages?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            A draft purchase plan will be created for shortages from {dateFrom || todayIso()}
            {hostelId ? ` (${hostelName(hostelId)})` : ''}.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPurchaseConfirmOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={createPurchasePlan} disabled={busy}>
            Create
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={5000}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        {snack ? (
          <Alert severity={snack.severity} onClose={() => setSnack(null)}>
            {snack.message}
          </Alert>
        ) : undefined}
      </Snackbar>
    </Box>
  )
}

export default KitchenPlanning
