import { useState } from 'react'
import type { FC } from 'react'
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Snackbar,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material'
import { Plus } from 'lucide-react'
import { useAuthStore } from '@store/authStore'
import DocumentLineEditor from '../components/DocumentLineEditor'
import type { LineFieldDef } from '../components/DocumentLineEditor'
import { KitchenTable, NumberCell, PageHeader, StatusChip } from '../components/KitchenUi'
import { todayIso } from '../utils/format'
import type { KitchenColumn } from '../components/KitchenUi'
import {
  useConsumption,
  useHostelOptions,
  useIngredients,
  useIssues,
  useKitchenCapabilities,
  useKitchenWrite,
  useLocations,
  useUnits,
  useWastage,
} from '../hooks/useKitchen'
import type { ConsumptionRecord, IssueRecord, WastageRecord } from '../types'
import { MEAL_TYPES, WASTAGE_REASONS } from '../types'
import { apiErrorMessage } from '../utils/apiErrorMessage'

type Snack = { message: string; severity: 'success' | 'error' }
type IssueForm = {
  hostel_id: string
  issue_date: string
  meal_type: string
  from_location_id: string
  to_location_id: string
  notes: string
}
type IssueLine = {
  ingredient_id: string
  unit_id: string
  batch_id: string
  quantity: string
  remarks: string
}
type ConsumptionForm = {
  hostel_id: string
  consumption_date: string
  meal_type: string
  stock_location_id: string
  notes: string
}
type StockLine = {
  ingredient_id: string
  unit_id: string
  batch_id: string
  quantity: string
}
type WastageForm = {
  hostel_id: string
  wastage_date: string
  meal_type: string
  stock_location_id: string
  consumption_id: string
  reason: string
  notes: string
}

const optional = (value: string) => (value.trim() ? value.trim() : null)
const labelOf = (value: string) =>
  value.split('_').map((part) => part.charAt(0) + part.slice(1).toLowerCase()).join(' ')
const timestamp = (value?: string | null) => (value ? value.replace('T', ' ').slice(0, 19) : '—')
const asLineOptions = (rows: { id: string; name: string }[] | undefined) =>
  (rows || []).map((row) => ({ value: row.id, label: row.name }))
const mealOptions = MEAL_TYPES.map((meal) => ({ value: meal, label: labelOf(meal) }))
const reasonOptions = WASTAGE_REASONS.map((reason) => ({ value: reason, label: labelOf(reason) }))

const newIssueLine = (): IssueLine => ({
  ingredient_id: '',
  unit_id: '',
  batch_id: '',
  quantity: '',
  remarks: '',
})

const newStockLine = (): StockLine => ({
  ingredient_id: '',
  unit_id: '',
  batch_id: '',
  quantity: '',
})

const KitchenOperations: FC = () => {
  const [tab, setTab] = useState(0)
  const [snack, setSnack] = useState<Snack | null>(null)
  const [busy, setBusy] = useState(false)

  const [issueOpen, setIssueOpen] = useState(false)
  const [issueForm, setIssueForm] = useState<IssueForm>({
    hostel_id: '',
    issue_date: todayIso(),
    meal_type: 'BREAKFAST',
    from_location_id: '',
    to_location_id: '',
    notes: '',
  })
  const [issueLines, setIssueLines] = useState<IssueLine[]>([newIssueLine()])

  const [consumptionOpen, setConsumptionOpen] = useState(false)
  const [consumptionForm, setConsumptionForm] = useState<ConsumptionForm>({
    hostel_id: '',
    consumption_date: todayIso(),
    meal_type: 'LUNCH',
    stock_location_id: '',
    notes: '',
  })
  const [consumptionLines, setConsumptionLines] = useState<StockLine[]>([newStockLine()])

  const [wastageOpen, setWastageOpen] = useState(false)
  const [wastageForm, setWastageForm] = useState<WastageForm>({
    hostel_id: '',
    wastage_date: todayIso(),
    meal_type: 'LUNCH',
    stock_location_id: '',
    consumption_id: '',
    reason: 'PREPARATION',
    notes: '',
  })
  const [wastageLines, setWastageLines] = useState<StockLine[]>([newStockLine()])

  const { canPostIssues, canPostConsumption, canPostWastage } = useKitchenCapabilities()
  const write = useKitchenWrite()
  const authHostelId = useAuthStore((state) => state.hostelId)
  const authLocationId = useAuthStore((state) => state.stockLocationId)

  const hostels = useHostelOptions()
  const locations = useLocations()
  const ingredients = useIngredients()
  const units = useUnits()
  const issues = useIssues()
  const consumption = useConsumption()
  const wastage = useWastage()

  const hostelName = (id: string | null | undefined) => hostels.data?.find((row) => row.id === id)?.name || '—'
  const locationName = (id: string) => locations.data?.find((row) => row.id === id)?.name || '—'
  const defaultHostel = authHostelId || hostels.data?.[0]?.id || ''
  const storeLocation = locations.data?.find((row) => row.location_type === 'STORE' && row.is_active)
  const kitchenLocation = locations.data?.find((row) => row.location_type === 'KITCHEN' && row.is_active)
  const defaultLocation = authLocationId || kitchenLocation?.id || locations.data?.[0]?.id || ''
  const postedConsumption = (consumption.data || []).filter((row) => row.status === 'POSTED')

  const notify = (message: string, severity: Snack['severity']) => setSnack({ message, severity })

  const perform = async (action: () => Promise<unknown>, message: string) => {
    setBusy(true)
    try {
      await action()
      notify(message, 'success')
      return true
    } catch (error) {
      notify(apiErrorMessage(error), 'error')
      return false
    } finally {
      setBusy(false)
    }
  }

  const openIssue = () => {
    setIssueForm({
      hostel_id: defaultHostel,
      issue_date: todayIso(),
      meal_type: 'BREAKFAST',
      from_location_id: storeLocation?.id || locations.data?.[0]?.id || '',
      to_location_id: kitchenLocation?.id || locations.data?.[0]?.id || '',
      notes: '',
    })
    setIssueLines([newIssueLine()])
    setIssueOpen(true)
  }

  const saveIssue = async () => {
    if (!issueForm.hostel_id || !issueForm.issue_date || !issueForm.from_location_id || !issueForm.to_location_id) {
      notify('Hostel, date and both locations are required.', 'error')
      return
    }
    if (issueForm.from_location_id === issueForm.to_location_id) {
      notify('Source and destination locations must be different.', 'error')
      return
    }
    const items = issueLines
      .filter((line) => line.ingredient_id && line.unit_id && line.quantity !== '')
      .map((line) => ({
        ingredient_id: line.ingredient_id,
        unit_id: line.unit_id,
        batch_id: optional(line.batch_id),
        quantity: Number(line.quantity),
        remarks: optional(line.remarks),
      }))
    if (items.length === 0) {
      notify('Add at least one complete item line.', 'error')
      return
    }
    if (items.some((item) => !Number.isFinite(item.quantity) || item.quantity <= 0)) {
      notify('Every line needs a positive quantity.', 'error')
      return
    }
    const ok = await perform(
      () => write('post', '/issues', {
        hostel_id: issueForm.hostel_id,
        issue_date: issueForm.issue_date,
        meal_type: issueForm.meal_type || undefined,
        from_location_id: issueForm.from_location_id,
        to_location_id: issueForm.to_location_id,
        notes: optional(issueForm.notes),
        items,
      }),
      'Issue created'
    )
    if (ok) setIssueOpen(false)
  }

  const openConsumption = () => {
    setConsumptionForm({
      hostel_id: defaultHostel,
      consumption_date: todayIso(),
      meal_type: 'LUNCH',
      stock_location_id: defaultLocation,
      notes: '',
    })
    setConsumptionLines([newStockLine()])
    setConsumptionOpen(true)
  }

  const stockLinePayload = (lines: StockLine[]) =>
    lines
      .filter((line) => line.ingredient_id && line.unit_id && line.quantity !== '')
      .map((line) => ({
        ingredient_id: line.ingredient_id,
        unit_id: line.unit_id,
        batch_id: optional(line.batch_id),
        quantity: Number(line.quantity),
      }))

  const saveConsumption = async () => {
    if (!consumptionForm.hostel_id || !consumptionForm.consumption_date || !consumptionForm.stock_location_id) {
      notify('Hostel, date and location are required.', 'error')
      return
    }
    const items = stockLinePayload(consumptionLines)
    if (items.length === 0) {
      notify('Add at least one complete item line.', 'error')
      return
    }
    if (items.some((item) => !Number.isFinite(item.quantity) || item.quantity <= 0)) {
      notify('Every line needs a positive quantity.', 'error')
      return
    }
    const ok = await perform(
      () => write('post', '/consumption', {
        hostel_id: consumptionForm.hostel_id,
        consumption_date: consumptionForm.consumption_date,
        meal_type: consumptionForm.meal_type,
        stock_location_id: consumptionForm.stock_location_id,
        notes: optional(consumptionForm.notes),
        items,
      }),
      'Consumption created'
    )
    if (ok) setConsumptionOpen(false)
  }

  const openWastage = () => {
    setWastageForm({
      hostel_id: defaultHostel,
      wastage_date: todayIso(),
      meal_type: 'LUNCH',
      stock_location_id: defaultLocation,
      consumption_id: '',
      reason: 'PREPARATION',
      notes: '',
    })
    setWastageLines([newStockLine()])
    setWastageOpen(true)
  }

  const saveWastage = async () => {
    if (!wastageForm.hostel_id || !wastageForm.wastage_date || !wastageForm.stock_location_id) {
      notify('Hostel, date and location are required.', 'error')
      return
    }
    const items = stockLinePayload(wastageLines)
    if (items.length === 0) {
      notify('Add at least one complete item line.', 'error')
      return
    }
    if (items.some((item) => !Number.isFinite(item.quantity) || item.quantity <= 0)) {
      notify('Every line needs a positive quantity.', 'error')
      return
    }
    const ok = await perform(
      () => write('post', '/wastage', {
        hostel_id: wastageForm.hostel_id,
        wastage_date: wastageForm.wastage_date,
        meal_type: wastageForm.meal_type,
        stock_location_id: wastageForm.stock_location_id,
        consumption_id: optional(wastageForm.consumption_id),
        reason: wastageForm.reason,
        notes: optional(wastageForm.notes),
        items,
      }),
      'Wastage created'
    )
    if (ok) setWastageOpen(false)
  }

  const postDocument = async (path: string, label: string) => {
    if (!window.confirm(`Post this ${label}? Stock movements are created and this cannot be undone.`)) return
    await perform(() => write('post', path), `${label} posted — stock updated`)
  }

  const ingredientOptions = asLineOptions(ingredients.data)
  const unitOptions = asLineOptions(units.data)
  const stockLineFields: LineFieldDef[] = [
    { name: 'ingredient_id', label: 'Ingredient', type: 'select', options: ingredientOptions, required: true },
    { name: 'unit_id', label: 'Unit', type: 'select', options: unitOptions, required: true },
    { name: 'batch_id', label: 'Batch ID (optional)' },
    { name: 'quantity', label: 'Quantity', type: 'number', required: true },
  ]
  const issueLineFields: LineFieldDef[] = [...stockLineFields, { name: 'remarks', label: 'Remarks' }]

  const issueColumns: KitchenColumn<IssueRecord>[] = [
    { key: 'issue_date', label: 'Date' },
    { key: 'meal_type', label: 'Session', render: (row) => (row.meal_type ? labelOf(row.meal_type) : '—') },
    { key: 'hostel', label: 'Hostel', render: (row) => hostelName(row.hostel_id) },
    { key: 'from_location', label: 'From', render: (row) => locationName(row.from_location_id) },
    { key: 'to_location', label: 'To', render: (row) => locationName(row.to_location_id) },
    { key: 'status', label: 'Status', render: (row) => <StatusChip status={row.status} /> },
    { key: 'items', label: 'Items', align: 'right', render: (row) => <NumberCell value={row.items.length} /> },
    { key: 'posted_at', label: 'Posted at', render: (row) => timestamp(row.posted_at) },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) => (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          {canPostIssues && (
            <Button size="small" onClick={() => postDocument(`/issues/${row.id}/post`, 'issue')} disabled={busy || row.status === 'POSTED'}>
              Post
            </Button>
          )}
        </Box>
      ),
    },
  ]

  const consumptionColumns: KitchenColumn<ConsumptionRecord>[] = [
    { key: 'consumption_date', label: 'Date' },
    { key: 'hostel', label: 'Hostel', render: (row) => hostelName(row.hostel_id) },
    { key: 'meal_type', label: 'Meal', render: (row) => labelOf(row.meal_type) },
    { key: 'location', label: 'Location', render: (row) => locationName(row.stock_location_id) },
    { key: 'status', label: 'Status', render: (row) => <StatusChip status={row.status} /> },
    { key: 'items', label: 'Items', align: 'right', render: (row) => <NumberCell value={row.items.length} /> },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) => (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          {canPostConsumption && (
            <Button size="small" onClick={() => postDocument(`/consumption/${row.id}/post`, 'consumption')} disabled={busy || row.status === 'POSTED'}>
              Post
            </Button>
          )}
        </Box>
      ),
    },
  ]

  const wastageColumns: KitchenColumn<WastageRecord>[] = [
    { key: 'wastage_date', label: 'Date' },
    { key: 'hostel', label: 'Hostel', render: (row) => hostelName(row.hostel_id) },
    { key: 'meal_type', label: 'Meal', render: (row) => labelOf(row.meal_type) },
    { key: 'reason', label: 'Reason', render: (row) => labelOf(row.reason) },
    { key: 'status', label: 'Status', render: (row) => <StatusChip status={row.status} /> },
    {
      key: 'consumption',
      label: 'Consumption',
      render: (row) => {
        if (!row.consumption_id) return '—'
        const linked = consumption.data?.find((item) => item.id === row.consumption_id)
        return linked ? `${linked.consumption_date} · ${labelOf(linked.meal_type)}` : row.consumption_id.slice(0, 8)
      },
    },
    { key: 'items', label: 'Items', align: 'right', render: (row) => <NumberCell value={row.items.length} /> },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) => (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          {canPostWastage && (
            <Button
              size="small"
              onClick={() => postDocument(`/wastage/${row.id}/post`, 'wastage')}
              disabled={busy || row.status === 'POSTED' || Boolean(row.consumption_id)}
            >
              Post
            </Button>
          )}
        </Box>
      ),
    },
  ]

  return (
    <Box sx={{ p: 3 }}>
      <PageHeader
        title="Kitchen operations"
        subtitle="Stock transfers, meal consumption and wastage. Posting a document creates ledger movements."
      />
      <Tabs value={tab} onChange={(_, value: number) => setTab(value)} variant="scrollable" scrollButtons="auto" sx={{ mb: 3 }}>
        <Tab label="Issues" />
        <Tab label="Consumption" />
        <Tab label="Wastage" />
      </Tabs>

      {tab === 0 && (
        <>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
            {canPostIssues && (
              <Button variant="contained" startIcon={<Plus size={14} />} onClick={openIssue} disabled={busy}>
                New issue
              </Button>
            )}
          </Box>
          <KitchenTable
            rows={issues.data || []}
            columns={issueColumns}
            rowKey={(row) => row.id}
            loading={issues.isLoading}
            error={issues.error}
            emptyText="No stock issues yet."
          />
        </>
      )}

      {tab === 1 && (
        <>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
            {canPostConsumption && (
              <Button variant="contained" startIcon={<Plus size={14} />} onClick={openConsumption} disabled={busy}>
                New consumption
              </Button>
            )}
          </Box>
          <KitchenTable
            rows={consumption.data || []}
            columns={consumptionColumns}
            rowKey={(row) => row.id}
            loading={consumption.isLoading}
            error={consumption.error}
            emptyText="No consumption records yet."
          />
        </>
      )}

      {tab === 2 && (
        <>
          <Alert severity="info" sx={{ mb: 2 }}>
            Wastage linked to a consumption record is posted automatically; do not post it again.
          </Alert>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
            {canPostWastage && (
              <Button variant="contained" startIcon={<Plus size={14} />} onClick={openWastage} disabled={busy}>
                New wastage
              </Button>
            )}
          </Box>
          <KitchenTable
            rows={wastage.data || []}
            columns={wastageColumns}
            rowKey={(row) => row.id}
            loading={wastage.isLoading}
            error={wastage.error}
            emptyText="No wastage records yet."
          />
        </>
      )}

      {/* New issue */}
      <Dialog aria-labelledby="dialog-title-1" open={issueOpen} onClose={() => setIssueOpen(false)} fullWidth maxWidth="lg">
        <DialogTitle id="dialog-title-1">New stock issue</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <TextField
              select
              size="small"
              label="Hostel"
              value={issueForm.hostel_id}
              onChange={(event) => setIssueForm((current) => ({ ...current, hostel_id: event.target.value }))}
              sx={{ minWidth: 180 }}
            >
              {hostels.data?.map((hostel) => <MenuItem key={hostel.id} value={hostel.id}>{hostel.name}</MenuItem>)}
            </TextField>
            <TextField
              size="small"
              type="date"
              label="Issue date"
              value={issueForm.issue_date}
              onChange={(event) => setIssueForm((current) => ({ ...current, issue_date: event.target.value }))}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              select
              size="small"
              label="Meal / snack session"
              value={issueForm.meal_type}
              onChange={(event) => setIssueForm((current) => ({ ...current, meal_type: event.target.value }))}
              sx={{ minWidth: 200 }}
            >
              {mealOptions.map((option) => <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>)}
            </TextField>
            <TextField
              select
              size="small"
              label="From location"
              value={issueForm.from_location_id}
              onChange={(event) => setIssueForm((current) => ({ ...current, from_location_id: event.target.value }))}
              sx={{ minWidth: 180 }}
            >
              <MenuItem value="">Select location</MenuItem>
              {(locations.data || []).map((location) => (
                <MenuItem key={location.id} value={location.id}>
                  {location.name} · {location.location_type}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="To location"
              value={issueForm.to_location_id}
              onChange={(event) => setIssueForm((current) => ({ ...current, to_location_id: event.target.value }))}
              sx={{ minWidth: 180 }}
            >
              <MenuItem value="">Select location</MenuItem>
              {(locations.data || []).map((location) => (
                <MenuItem key={location.id} value={location.id}>
                  {location.name} · {location.location_type}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              fullWidth
              size="small"
              label="Notes"
              value={issueForm.notes}
              onChange={(event) => setIssueForm((current) => ({ ...current, notes: event.target.value }))}
            />
          </Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Items</Typography>
          <DocumentLineEditor
            lines={issueLines}
            fields={issueLineFields}
            defaults={newIssueLine()}
            onChange={setIssueLines}
            addLabel="Add item"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setIssueOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={saveIssue} disabled={busy}>Create issue</Button>
        </DialogActions>
      </Dialog>

      {/* New consumption */}
      <Dialog aria-labelledby="dialog-title-2" open={consumptionOpen} onClose={() => setConsumptionOpen(false)} fullWidth maxWidth="lg">
        <DialogTitle id="dialog-title-2">New consumption</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <TextField
              select
              size="small"
              label="Hostel"
              value={consumptionForm.hostel_id}
              onChange={(event) => setConsumptionForm((current) => ({ ...current, hostel_id: event.target.value }))}
              sx={{ minWidth: 180 }}
            >
              {hostels.data?.map((hostel) => <MenuItem key={hostel.id} value={hostel.id}>{hostel.name}</MenuItem>)}
            </TextField>
            <TextField
              size="small"
              type="date"
              label="Consumption date"
              value={consumptionForm.consumption_date}
              onChange={(event) => setConsumptionForm((current) => ({ ...current, consumption_date: event.target.value }))}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              select
              size="small"
              label="Meal"
              value={consumptionForm.meal_type}
              onChange={(event) => setConsumptionForm((current) => ({ ...current, meal_type: event.target.value }))}
              sx={{ minWidth: 140 }}
            >
              {mealOptions.map((meal) => <MenuItem key={meal.value} value={meal.value}>{meal.label}</MenuItem>)}
            </TextField>
            <TextField
              select
              size="small"
              label="Stock location"
              value={consumptionForm.stock_location_id}
              onChange={(event) => setConsumptionForm((current) => ({ ...current, stock_location_id: event.target.value }))}
              sx={{ minWidth: 180 }}
            >
              <MenuItem value="">Select location</MenuItem>
              {(locations.data || []).map((location) => (
                <MenuItem key={location.id} value={location.id}>
                  {location.name} · {location.location_type}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              fullWidth
              size="small"
              label="Notes"
              value={consumptionForm.notes}
              onChange={(event) => setConsumptionForm((current) => ({ ...current, notes: event.target.value }))}
            />
          </Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Items</Typography>
          <DocumentLineEditor
            lines={consumptionLines}
            fields={stockLineFields}
            defaults={newStockLine()}
            onChange={setConsumptionLines}
            addLabel="Add item"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConsumptionOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={saveConsumption} disabled={busy}>Create consumption</Button>
        </DialogActions>
      </Dialog>

      {/* New wastage */}
      <Dialog aria-labelledby="dialog-title-3" open={wastageOpen} onClose={() => setWastageOpen(false)} fullWidth maxWidth="lg">
        <DialogTitle id="dialog-title-3">New wastage</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          <Alert severity="warning">
            Linking a posted consumption record records wastage as already posted; no second stock deduction occurs.
          </Alert>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <TextField
              select
              size="small"
              label="Hostel"
              value={wastageForm.hostel_id}
              onChange={(event) => setWastageForm((current) => ({ ...current, hostel_id: event.target.value }))}
              sx={{ minWidth: 180 }}
            >
              {hostels.data?.map((hostel) => <MenuItem key={hostel.id} value={hostel.id}>{hostel.name}</MenuItem>)}
            </TextField>
            <TextField
              size="small"
              type="date"
              label="Wastage date"
              value={wastageForm.wastage_date}
              onChange={(event) => setWastageForm((current) => ({ ...current, wastage_date: event.target.value }))}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              select
              size="small"
              label="Meal"
              value={wastageForm.meal_type}
              onChange={(event) => setWastageForm((current) => ({ ...current, meal_type: event.target.value }))}
              sx={{ minWidth: 140 }}
            >
              {mealOptions.map((meal) => <MenuItem key={meal.value} value={meal.value}>{meal.label}</MenuItem>)}
            </TextField>
            <TextField
              select
              size="small"
              label="Stock location"
              value={wastageForm.stock_location_id}
              onChange={(event) => setWastageForm((current) => ({ ...current, stock_location_id: event.target.value }))}
              sx={{ minWidth: 180 }}
            >
              <MenuItem value="">Select location</MenuItem>
              {(locations.data || []).map((location) => (
                <MenuItem key={location.id} value={location.id}>
                  {location.name} · {location.location_type}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="Consumption (optional)"
              value={wastageForm.consumption_id}
              onChange={(event) => setWastageForm((current) => ({ ...current, consumption_id: event.target.value }))}
              sx={{ minWidth: 220 }}
            >
              <MenuItem value="">None</MenuItem>
              {postedConsumption.map((row) => (
                <MenuItem key={row.id} value={row.id}>
                  {row.consumption_date} · {labelOf(row.meal_type)}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="Reason"
              value={wastageForm.reason}
              onChange={(event) => setWastageForm((current) => ({ ...current, reason: event.target.value }))}
              sx={{ minWidth: 160 }}
            >
              {reasonOptions.map((reason) => <MenuItem key={reason.value} value={reason.value}>{reason.label}</MenuItem>)}
            </TextField>
            <TextField
              fullWidth
              size="small"
              label="Notes"
              value={wastageForm.notes}
              onChange={(event) => setWastageForm((current) => ({ ...current, notes: event.target.value }))}
            />
          </Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Items</Typography>
          <DocumentLineEditor
            lines={wastageLines}
            fields={stockLineFields}
            defaults={newStockLine()}
            onChange={setWastageLines}
            addLabel="Add item"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setWastageOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={saveWastage} disabled={busy}>Create wastage</Button>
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

export default KitchenOperations
