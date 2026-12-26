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
  useHostelOptions,
  useIngredients,
  useKitchenCapabilities,
  useKitchenWrite,
  useLocations,
  usePurchasePlans,
  useReceipts,
  useSuppliers,
  useUnits,
} from '../hooks/useKitchen'
import type { PurchasePlanRecord, ReceiptRecord } from '../types'
import { apiErrorMessage } from '../utils/apiErrorMessage'

type Snack = { message: string; severity: 'success' | 'error' }
type PlanForm = { plan_date: string; hostel_id: string; notes: string }
type PlanLine = {
  ingredient_id: string
  unit_id: string
  requested_qty: string
  estimated_unit_cost: string
  supplier_id: string
  notes: string
}
type ReceiptForm = {
  stock_location_id: string
  supplier_id: string
  purchase_plan_id: string
  receipt_number: string
  receipt_date: string
  invoice_number: string
  notes: string
}
type ReceiptLine = {
  ingredient_id: string
  unit_id: string
  batch_number: string
  expiry_date: string
  quantity: string
  unit_cost: string
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0)
const optional = (value: string) => (value.trim() ? value.trim() : null)
const asLineOptions = (rows: { id: string; name: string }[] | undefined) =>
  (rows || []).map((row) => ({ value: row.id, label: row.name }))

const newPlanLine = (): PlanLine => ({
  ingredient_id: '',
  unit_id: '',
  requested_qty: '',
  estimated_unit_cost: '0',
  supplier_id: '',
  notes: '',
})

const newReceiptLine = (): ReceiptLine => ({
  ingredient_id: '',
  unit_id: '',
  batch_number: 'DEFAULT',
  expiry_date: '',
  quantity: '',
  unit_cost: '0',
})

const KitchenPurchases: FC = () => {
  const [tab, setTab] = useState(0)
  const [snack, setSnack] = useState<Snack | null>(null)
  const [busy, setBusy] = useState(false)

  const [approvePlan, setApprovePlan] = useState<PurchasePlanRecord | null>(null)
  const [approveQtys, setApproveQtys] = useState<Record<string, string>>({})
  const [approveNotes, setApproveNotes] = useState('')
  const [rejectPlan, setRejectPlan] = useState<PurchasePlanRecord | null>(null)
  const [rejectNotes, setRejectNotes] = useState('')

  const [planOpen, setPlanOpen] = useState(false)
  const [planForm, setPlanForm] = useState<PlanForm>({ plan_date: todayIso(), hostel_id: '', notes: '' })
  const [planLines, setPlanLines] = useState<PlanLine[]>([newPlanLine()])

  const [receiptOpen, setReceiptOpen] = useState(false)
  const [receiptForm, setReceiptForm] = useState<ReceiptForm>({
    stock_location_id: '',
    supplier_id: '',
    purchase_plan_id: '',
    receipt_number: '',
    receipt_date: todayIso(),
    invoice_number: '',
    notes: '',
  })
  const [receiptLines, setReceiptLines] = useState<ReceiptLine[]>([newReceiptLine()])

  const { canManagePurchases, canApprovePurchases } = useKitchenCapabilities()
  const write = useKitchenWrite()
  const authHostelId = useAuthStore((state) => state.hostelId)
  const [shortageHostelId, setShortageHostelId] = useState('')

  const hostels = useHostelOptions()
  const locations = useLocations()
  const ingredients = useIngredients()
  const units = useUnits()
  const suppliers = useSuppliers()
  const plans = usePurchasePlans()
  const receipts = useReceipts()

  const hostelName = (id: string | null | undefined) => hostels.data?.find((row) => row.id === id)?.name || '—'
  const locationName = (id: string) => locations.data?.find((row) => row.id === id)?.name || '—'
  const supplierName = (id: string) => suppliers.data?.find((row) => row.id === id)?.name || '—'
  const selectedShortageHostel = shortageHostelId || authHostelId || hostels.data?.[0]?.id || ''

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

  const openApprove = (plan: PurchasePlanRecord) => {
    setApproveQtys(
      Object.fromEntries(plan.items.map((item) => [item.id, String(item.approved_qty ?? item.requested_qty)]))
    )
    setApproveNotes('')
    setApprovePlan(plan)
  }

  const saveApproval = async () => {
    if (!approvePlan) return
    const approved_items = approvePlan.items.map((item) => ({
      ...item,
      approved_qty: Number(approveQtys[item.id] ?? item.requested_qty),
    }))
    if (approved_items.some((item) => !Number.isFinite(item.approved_qty) || item.approved_qty < 0)) {
      notify('Approved quantities must be zero or greater.', 'error')
      return
    }
    const ok = await perform(
      () => write('post', `/purchase-plans/${approvePlan.id}/approve`, {
        approved_items,
        notes: optional(approveNotes),
      }),
      'Purchase plan approved'
    )
    if (ok) setApprovePlan(null)
  }

  const saveRejection = async () => {
    if (!rejectPlan) return
    if (!rejectNotes.trim()) {
      notify('A rejection note is required.', 'error')
      return
    }
    const ok = await perform(
      () => write('post', `/purchase-plans/${rejectPlan.id}/reject`, { notes: optional(rejectNotes) }),
      'Purchase plan rejected'
    )
    if (ok) setRejectPlan(null)
  }

  const openPlan = () => {
    setPlanForm({ plan_date: todayIso(), hostel_id: authHostelId || hostels.data?.[0]?.id || '', notes: '' })
    setPlanLines([newPlanLine()])
    setPlanOpen(true)
  }

  const savePlan = async () => {
    if (!planForm.plan_date || !planForm.hostel_id) {
      notify('Plan date and hostel are required.', 'error')
      return
    }
    const items = planLines
      .filter((line) => line.ingredient_id && line.unit_id && line.requested_qty !== '')
      .map((line) => ({
        ingredient_id: line.ingredient_id,
        unit_id: line.unit_id,
        requested_qty: Number(line.requested_qty),
        estimated_unit_cost: line.estimated_unit_cost === '' ? 0 : Number(line.estimated_unit_cost),
        supplier_id: optional(line.supplier_id),
        notes: optional(line.notes),
      }))
    if (items.length === 0) {
      notify('Add at least one complete item line.', 'error')
      return
    }
    if (items.some((item) => !Number.isFinite(item.requested_qty) || item.requested_qty <= 0 ||
      !Number.isFinite(item.estimated_unit_cost) || item.estimated_unit_cost < 0)) {
      notify('Quantities must be positive and costs cannot be negative.', 'error')
      return
    }
    const ok = await perform(
      () => write('post', '/purchase-plans', {
        plan_date: planForm.plan_date,
        hostel_id: planForm.hostel_id,
        notes: optional(planForm.notes),
        items,
      }),
      'Purchase plan created'
    )
    if (ok) setPlanOpen(false)
  }

  const createFromShortages = async () => {
    if (!selectedShortageHostel) {
      notify('Select a hostel first.', 'error')
      return
    }
    await perform(
      () => write('post', '/purchase-plans/from-shortages', {
        plan_date: todayIso(),
        hostel_id: selectedShortageHostel,
      }),
      'Purchase plan generated from shortages'
    )
  }

  const openReceipt = () => {
    const storeLocation = locations.data?.find((row) => row.location_type === 'STORE' && row.is_active)
    setReceiptForm({
      stock_location_id: storeLocation?.id || locations.data?.[0]?.id || '',
      supplier_id: suppliers.data?.[0]?.id || '',
      purchase_plan_id: '',
      receipt_number: '',
      receipt_date: todayIso(),
      invoice_number: '',
      notes: '',
    })
    setReceiptLines([newReceiptLine()])
    setReceiptOpen(true)
  }

  const saveReceipt = async () => {
    if (!receiptForm.stock_location_id || !receiptForm.supplier_id || !receiptForm.receipt_date) {
      notify('Location, supplier and receipt date are required.', 'error')
      return
    }
    const items = receiptLines
      .filter((line) => line.ingredient_id && line.unit_id && line.quantity !== '')
      .map((line) => ({
        ingredient_id: line.ingredient_id,
        unit_id: line.unit_id,
        batch_number: line.batch_number.trim() || 'DEFAULT',
        expiry_date: optional(line.expiry_date),
        quantity: Number(line.quantity),
        unit_cost: line.unit_cost === '' ? 0 : Number(line.unit_cost),
      }))
    if (items.length === 0) {
      notify('Add at least one complete receipt line.', 'error')
      return
    }
    if (items.some((item) => !Number.isFinite(item.quantity) || item.quantity <= 0 ||
      !Number.isFinite(item.unit_cost) || item.unit_cost < 0)) {
      notify('Quantities must be positive and costs cannot be negative.', 'error')
      return
    }
    const ok = await perform(
      () => write('post', '/receipts', {
        stock_location_id: receiptForm.stock_location_id,
        supplier_id: receiptForm.supplier_id,
        purchase_plan_id: optional(receiptForm.purchase_plan_id),
        receipt_number: optional(receiptForm.receipt_number),
        receipt_date: receiptForm.receipt_date,
        invoice_number: optional(receiptForm.invoice_number),
        notes: optional(receiptForm.notes),
        items,
      }),
      'Receipt created'
    )
    if (ok) setReceiptOpen(false)
  }

  const approveReceipt = async (receipt: ReceiptRecord) => {
    if (!window.confirm('Approve this receipt? Stock will increase and this cannot be undone.')) return
    await perform(() => write('post', `/receipts/${receipt.id}/approve`), 'Receipt approved — stock updated')
  }

  const planLineFields: LineFieldDef[] = [
    { name: 'ingredient_id', label: 'Ingredient', type: 'select', options: asLineOptions(ingredients.data), required: true },
    { name: 'unit_id', label: 'Unit', type: 'select', options: asLineOptions(units.data), required: true },
    { name: 'requested_qty', label: 'Requested qty', type: 'number', required: true },
    { name: 'estimated_unit_cost', label: 'Est. unit cost', type: 'number' },
    {
      name: 'supplier_id',
      label: 'Supplier (optional)',
      type: 'select',
      options: [{ value: '', label: 'None' }, ...asLineOptions(suppliers.data)],
    },
    { name: 'notes', label: 'Notes' },
  ]

  const receiptLineFields: LineFieldDef[] = [
    { name: 'ingredient_id', label: 'Ingredient', type: 'select', options: asLineOptions(ingredients.data), required: true },
    { name: 'unit_id', label: 'Unit', type: 'select', options: asLineOptions(units.data), required: true },
    { name: 'batch_number', label: 'Batch number' },
    { name: 'expiry_date', label: 'Expiry date', type: 'date' },
    { name: 'quantity', label: 'Quantity', type: 'number', required: true },
    { name: 'unit_cost', label: 'Unit cost', type: 'number' },
  ]

  const planColumns: KitchenColumn<PurchasePlanRecord>[] = [
    { key: 'plan_date', label: 'Date' },
    { key: 'hostel', label: 'Hostel', render: (row) => hostelName(row.hostel_id) },
    { key: 'status', label: 'Status', render: (row) => <StatusChip status={row.status} /> },
    {
      key: 'requested_qty',
      label: 'Requested qty',
      align: 'right',
      render: (row) => <NumberCell value={sum(row.items.map((item) => item.requested_qty))} />,
    },
    {
      key: 'approved_qty',
      label: 'Approved qty',
      align: 'right',
      render: (row) => <NumberCell value={sum(row.items.map((item) => item.approved_qty ?? 0))} />,
    },
    {
      key: 'estimated_value',
      label: 'Estimated value',
      align: 'right',
      render: (row) => <NumberCell value={sum(row.items.map((item) => item.requested_qty * item.estimated_unit_cost))} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) => (
        <Box sx={{ display: 'flex', gap: 0.5, justifyContent: 'flex-end' }}>
          {canApprovePurchases && (
            <>
              <Button
                size="small"
                onClick={() => openApprove(row)}
                disabled={busy || row.status !== 'DRAFT' && row.status !== 'SUBMITTED'}
              >
                Approve
              </Button>
              <Button size="small" color="error" onClick={() => setRejectPlan(row)} disabled={busy}>
                Reject
              </Button>
            </>
          )}
        </Box>
      ),
    },
  ]

  const receiptColumns: KitchenColumn<ReceiptRecord>[] = [
    { key: 'receipt_number', label: 'Receipt no.', render: (row) => row.receipt_number || '—' },
    { key: 'receipt_date', label: 'Date' },
    { key: 'supplier', label: 'Supplier', render: (row) => supplierName(row.supplier_id) },
    { key: 'location', label: 'Location', render: (row) => locationName(row.stock_location_id) },
    { key: 'status', label: 'Status', render: (row) => <StatusChip status={row.status} /> },
    { key: 'item_count', label: 'Items', align: 'right', render: (row) => row.items.length },
    {
      key: 'total_value',
      label: 'Total value',
      align: 'right',
      render: (row) => <NumberCell value={sum(row.items.map((item) => item.quantity * item.unit_cost))} />,
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'right',
      render: (row) => (
        <Box sx={{ display: 'flex', justifyContent: 'flex-end' }}>
          {canApprovePurchases && (
            <Button size="small" onClick={() => approveReceipt(row)} disabled={busy || row.status === 'POSTED'}>
              Approve
            </Button>
          )}
        </Box>
      ),
    },
  ]

  return (
    <Box sx={{ p: 3 }}>
      <PageHeader
        title="Purchases"
        subtitle="Purchase plans, approvals and goods receipts. Only approved receipts increase stock."
      />
      <Alert severity="info" sx={{ mb: 2 }}>
        A receipt changes stock only after approval. Draft receipts and purchase plans are planning records only.
      </Alert>
      <Tabs value={tab} onChange={(_, value: number) => setTab(value)} variant="scrollable" scrollButtons="auto" sx={{ mb: 3 }}>
        <Tab label="Purchase plans" />
        <Tab label="Receipts" />
      </Tabs>

      {tab === 0 && (
        <>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center', mb: 2 }}>
            {canManagePurchases && (
              <>
                <TextField
                  select
                  size="small"
                  label="Hostel for shortages plan"
                  value={selectedShortageHostel}
                  onChange={(event) => setShortageHostelId(event.target.value)}
                  sx={{ minWidth: 220 }}
                >
                  <MenuItem value="">Select hostel</MenuItem>
                  {(hostels.data || []).map((hostel) => (
                    <MenuItem key={hostel.id} value={hostel.id}>{hostel.name}</MenuItem>
                  ))}
                </TextField>
                <Button variant="outlined" onClick={createFromShortages} disabled={busy || !selectedShortageHostel}>
                  From shortages
                </Button>
                <Button variant="contained" startIcon={<Plus size={14} />} onClick={openPlan} disabled={busy}>
                  New plan
                </Button>
              </>
            )}
          </Box>
          <KitchenTable
            rows={plans.data || []}
            columns={planColumns}
            rowKey={(row) => row.id}
            loading={plans.isLoading}
            error={plans.error}
            emptyText="No purchase plans yet."
          />
        </>
      )}

      {tab === 1 && (
        <>
          <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 2 }}>
            {canManagePurchases && (
              <Button variant="contained" startIcon={<Plus size={14} />} onClick={openReceipt} disabled={busy}>
                New receipt
              </Button>
            )}
          </Box>
          <KitchenTable
            rows={receipts.data || []}
            columns={receiptColumns}
            rowKey={(row) => row.id}
            loading={receipts.isLoading}
            error={receipts.error}
            emptyText="No receipts yet."
          />
        </>
      )}

      {/* Purchase plan approval */}
      <Dialog aria-labelledby="dialog-title-1" open={Boolean(approvePlan)} onClose={() => setApprovePlan(null)} fullWidth maxWidth="md">
        <DialogTitle id="dialog-title-1">Approve purchase plan</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          <Alert severity="info">
            Edit the approved quantity for each line. Requested quantities are used as the default.
          </Alert>
          {approvePlan?.items.map((item) => (
            <Box key={item.id} sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
              <Box sx={{ flex: 1, minWidth: 160 }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{item.ingredient_name}</Typography>
                <Typography variant="caption" color="text.secondary">{item.unit_code}</Typography>
              </Box>
              <Typography variant="body2" color="text.secondary">
                Requested: <NumberCell value={item.requested_qty} />
              </Typography>
              <TextField
                size="small"
                type="number"
                label="Approved qty"
                value={approveQtys[item.id] ?? ''}
                onChange={(event) => setApproveQtys((current) => ({ ...current, [item.id]: event.target.value }))}
                slotProps={{ htmlInput: { min: 0, step: 'any' } }}
                sx={{ width: 150 }}
              />
            </Box>
          ))}
          <TextField
            fullWidth
            size="small"
            label="Notes"
            value={approveNotes}
            onChange={(event) => setApproveNotes(event.target.value)}
            multiline
            minRows={2}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setApprovePlan(null)}>Cancel</Button>
          <Button variant="contained" onClick={saveApproval} disabled={busy}>Approve plan</Button>
        </DialogActions>
      </Dialog>

      {/* Purchase plan rejection */}
      <Dialog aria-labelledby="dialog-title-2" open={Boolean(rejectPlan)} onClose={() => setRejectPlan(null)} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-2">Reject purchase plan</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          <TextField
            fullWidth
            size="small"
            label="Rejection notes"
            value={rejectNotes}
            onChange={(event) => setRejectNotes(event.target.value)}
            multiline
            minRows={3}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRejectPlan(null)}>Cancel</Button>
          <Button color="error" variant="contained" onClick={saveRejection} disabled={busy}>Reject plan</Button>
        </DialogActions>
      </Dialog>

      {/* New purchase plan */}
      <Dialog aria-labelledby="dialog-title-3" open={planOpen} onClose={() => setPlanOpen(false)} fullWidth maxWidth="lg">
        <DialogTitle id="dialog-title-3">New purchase plan</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <TextField
              size="small"
              type="date"
              label="Plan date"
              value={planForm.plan_date}
              onChange={(event) => setPlanForm((current) => ({ ...current, plan_date: event.target.value }))}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              select
              size="small"
              label="Hostel"
              value={planForm.hostel_id}
              onChange={(event) => setPlanForm((current) => ({ ...current, hostel_id: event.target.value }))}
              sx={{ minWidth: 200 }}
            >
              <MenuItem value="">Select hostel</MenuItem>
              {(hostels.data || []).map((hostel) => (
                <MenuItem key={hostel.id} value={hostel.id}>{hostel.name}</MenuItem>
              ))}
            </TextField>
            <TextField
              fullWidth
              size="small"
              label="Notes"
              value={planForm.notes}
              onChange={(event) => setPlanForm((current) => ({ ...current, notes: event.target.value }))}
            />
          </Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Items</Typography>
          <DocumentLineEditor
            lines={planLines}
            fields={planLineFields}
            defaults={newPlanLine()}
            onChange={setPlanLines}
            addLabel="Add item"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPlanOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={savePlan} disabled={busy}>Create plan</Button>
        </DialogActions>
      </Dialog>

      {/* New receipt */}
      <Dialog aria-labelledby="dialog-title-4" open={receiptOpen} onClose={() => setReceiptOpen(false)} fullWidth maxWidth="lg">
        <DialogTitle id="dialog-title-4">New goods receipt</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: '24px !important', overflowX: 'hidden' }}>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <TextField
              select
              size="small"
              label="Stock location"
              value={receiptForm.stock_location_id}
              onChange={(event) => setReceiptForm((current) => ({ ...current, stock_location_id: event.target.value }))}
              sx={{ minWidth: 190 }}
            >
              <MenuItem value="">Select location</MenuItem>
              {(locations.data || []).map((location) => (
                <MenuItem key={location.id} value={location.id}>{location.name}</MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="Supplier"
              value={receiptForm.supplier_id}
              onChange={(event) => setReceiptForm((current) => ({ ...current, supplier_id: event.target.value }))}
              sx={{ minWidth: 190 }}
            >
              <MenuItem value="">Select supplier</MenuItem>
              {(suppliers.data || []).map((supplier) => (
                <MenuItem key={supplier.id} value={supplier.id}>{supplier.name}</MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="Purchase plan (optional)"
              value={receiptForm.purchase_plan_id}
              onChange={(event) => setReceiptForm((current) => ({ ...current, purchase_plan_id: event.target.value }))}
              sx={{ minWidth: 190 }}
            >
              <MenuItem value="">None</MenuItem>
              {(plans.data || []).map((plan) => (
                <MenuItem key={plan.id} value={plan.id}>{plan.plan_date} · {hostelName(plan.hostel_id)}</MenuItem>
              ))}
            </TextField>
            <TextField
              size="small"
              label="Receipt number"
              value={receiptForm.receipt_number}
              onChange={(event) => setReceiptForm((current) => ({ ...current, receipt_number: event.target.value }))}
            />
            <TextField
              size="small"
              type="date"
              label="Receipt date"
              value={receiptForm.receipt_date}
              onChange={(event) => setReceiptForm((current) => ({ ...current, receipt_date: event.target.value }))}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              size="small"
              label="Invoice number"
              value={receiptForm.invoice_number}
              onChange={(event) => setReceiptForm((current) => ({ ...current, invoice_number: event.target.value }))}
            />
            <TextField
              fullWidth
              size="small"
              label="Notes"
              value={receiptForm.notes}
              onChange={(event) => setReceiptForm((current) => ({ ...current, notes: event.target.value }))}
            />
          </Box>
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Items</Typography>
          <DocumentLineEditor
            lines={receiptLines}
            fields={receiptLineFields}
            defaults={newReceiptLine()}
            onChange={setReceiptLines}
            addLabel="Add item"
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReceiptOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={saveReceipt} disabled={busy}>Create receipt</Button>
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

export default KitchenPurchases
