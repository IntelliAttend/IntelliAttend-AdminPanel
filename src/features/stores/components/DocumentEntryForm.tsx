import { useMemo, useRef, useState } from 'react'
import { IntelliDateField } from '@shared/components/IntelliDateField'
import { useNavigate } from 'react-router-dom'
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  IconButton,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { Barcode, Plus, RotateCcw, Save, Trash2, XCircle } from 'lucide-react'
import ActionSnackbar, { type SnackbarMessage } from '@shared/components/ActionSnackbar'
import {
  useCreateDocument,
  useStoreConfig,
  useStoreDocuments,
  useStoresCapabilities,
} from '../hooks/useStores'
import { PageHeader, SectionCard } from './StoresUi'
import { errorMessage, money, todayIso } from '../utils/format'
import type { StoreDocument, StoreItem, StoreStudentOption } from '../types'

type EntryType = 'PURCHASE' | 'SALE' | 'OUTWARD' | 'ADJUSTMENT' | 'PURCHASE_RETURN' | 'SALE_RETURN'

interface LineRow {
  key: string
  item_id: string
  batch_no: string
  quantity: string
  rate: string
  discount: string
  tax: string
}

const RETURN_ORIGINALS: Record<string, string> = {
  PURCHASE_RETURN: 'PURCHASE',
  SALE_RETURN: 'SALE',
}

const ADJUSTMENT_TYPES = [
  { value: 'INCREASE', label: 'Stock Increase' },
  { value: 'DECREASE', label: 'Stock Decrease' },
  { value: 'DAMAGED', label: 'Damaged Stock' },
  { value: 'EXPIRED', label: 'Expired Stock' },
  { value: 'LOST', label: 'Lost Stock' },
  { value: 'CORRECTION', label: 'Physical Stock Correction' },
]

const blankLine = (): LineRow => ({
  key: crypto.randomUUID(),
  item_id: '',
  batch_no: 'DEFAULT',
  quantity: '',
  rate: '',
  discount: '',
  tax: '',
})

const lineAmount = (line: LineRow) =>
  Math.max(
    0,
    Number(line.quantity || 0) * Number(line.rate || 0) -
      Number(line.discount || 0) +
      Number(line.tax || 0),
  )

export default function DocumentEntryForm({
  documentType,
  title,
  subtitle,
  afterSavePath,
}: {
  documentType: EntryType
  title: string
  subtitle?: string
  afterSavePath?: string
}) {
  const navigate = useNavigate()
  const caps = useStoresCapabilities()
  const config = useStoreConfig()
  const create = useCreateDocument()
  const isReturn = documentType in RETURN_ORIGINALS
  const originals = useStoreDocuments({
    document_type: RETURN_ORIGINALS[documentType],
    status_filter: 'POSTED',
    page_size: 100,
  })
  const permissionKey = {
    PURCHASE: 'canManagePurchase',
    PURCHASE_RETURN: 'canManagePurchase',
    SALE: 'canManageSale',
    SALE_RETURN: 'canManageSale',
    OUTWARD: 'canManageOutward',
    ADJUSTMENT: 'canManageStock',
  }[documentType] as keyof ReturnType<typeof useStoresCapabilities>
  const canSave = Boolean(caps[permissionKey])

  const idempotency = useRef(crypto.randomUUID())
  const [form, setForm] = useState({
    document_date: todayIso(),
    location_id: '',
    to_location_id: '',
    party_id: '',
    party_name: '',
    admission_no: '',
    student: null as StoreStudentOption | null,
    payment_mode: 'CASH',
    adjustment_type: 'INCREASE',
    reference_no: '',
    invoice_no: '',
    invoice_date: '',
    department: '',
    authorized_by: '',
    return_reason: '',
    refund_mode: 'CASH',
    narration: '',
    campus_id: '',
    source_document_id: '',
  })
  const [lines, setLines] = useState<LineRow[]>([blankLine()])
  const [barcode, setBarcode] = useState('')
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)

  const set = (key: keyof typeof form, value: string) =>
    setForm((current) => ({ ...current, [key]: value }))

  const items = useMemo(
    () => config.data?.items.filter((item) => item.is_active !== false) ?? [],
    [config.data?.items],
  )
  const itemsById = useMemo(() => new Map(items.map((item) => [item.id, item])), [items])

  const updateLine = (key: string, patch: Partial<LineRow>) =>
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)))

  const totals = useMemo(
    () => ({
      quantity: lines.reduce((sum, line) => sum + Number(line.quantity || 0), 0),
      amount: lines.reduce((sum, line) => sum + lineAmount(line), 0),
    }),
    [lines],
  )

  const onItemPicked = (lineKey: string, item: StoreItem | null) => {
    if (!item) {
      updateLine(lineKey, { item_id: '' })
      return
    }
    const defaultRate = documentType.startsWith('SALE') ? item.selling_price : item.purchase_price
    const tax = item.gst_rate && item.gst_rate > 0 ? '' : '0'
    updateLine(lineKey, {
      item_id: item.id,
      rate: defaultRate ? String(defaultRate) : '',
      tax,
    })
  }

  const onBarcodeSubmit = () => {
    const code = barcode.trim()
    if (!code) return
    const found = items.find(
      (item) =>
        item.barcode?.toLowerCase() === code.toLowerCase() ||
        item.code.toLowerCase() === code.toLowerCase(),
    )
    if (!found) {
      setSnack({ severity: 'error', message: `No item found for barcode/code "${code}".` })
      return
    }
    const blankIndex = lines.findIndex((line) => !line.item_id)
    if (blankIndex >= 0) {
      const target = lines[blankIndex]
      onItemPicked(target.key, found)
      updateLine(target.key, { quantity: '1' })
    } else {
      setLines((current) => [
        ...current,
        { ...blankLine(), item_id: found.id, quantity: '1', rate: found.selling_price ? String(found.selling_price) : '' },
      ])
    }
    setBarcode('')
    setSnack({ severity: 'success', message: `${found.name} added.` })
  }

  const onSourceChange = (document: StoreDocument | null) => {
    set('source_document_id', document?.id ?? '')
    if (!document) return
    set('party_id', document.party_id ?? '')
    set('party_name', document.party_name ?? '')
    set('admission_no', document.admission_no ?? '')
    set('location_id', document.location_id ?? '')
    setLines(
      document.items.map((item) => ({
        key: crypto.randomUUID(),
        item_id: item.item_id,
        batch_no: item.batch_no || 'DEFAULT',
        quantity: String(item.quantity),
        rate: String(item.rate),
        discount: String(item.discount || 0),
        tax: String(item.tax || 0),
      })),
    )
  }

  const validate = (): string | null => {
    if (!form.document_date) return 'Document date is required.'
    if (!form.location_id) return 'Store location is required.'
    if (documentType === 'OUTWARD' && !form.to_location_id) return 'Destination location is required.'
    if (documentType === 'OUTWARD' && form.to_location_id === form.location_id) return 'Destination must differ from the source.'
    if (isReturn && !form.source_document_id) return 'Select the original document being returned.'
    if (['PURCHASE', 'PURCHASE_RETURN'].includes(documentType) && !form.party_id && !form.party_name.trim()) {
      return 'Supplier is required.'
    }
    const valid = lines.filter((line) => line.item_id && Number(line.quantity) > 0)
    if (!valid.length) return 'Add at least one item line with a quantity greater than zero.'
    return null
  }

  const submit = async (saveAsDraft: boolean) => {
    const problem = validate()
    if (problem) {
      setSnack({ severity: 'warning', message: problem })
      return
    }
    try {
      const result = await create.mutateAsync({
        document_type: documentType,
        document_date: form.document_date,
        location_id: form.location_id,
        to_location_id: documentType === 'OUTWARD' ? form.to_location_id : undefined,
        party_id: form.party_id || undefined,
        party_name: form.party_name.trim() || undefined,
        admission_no: documentType.startsWith('SALE') ? form.admission_no || form.student?.admission_no || undefined : undefined,
        payment_mode: form.payment_mode,
        adjustment_type: documentType === 'ADJUSTMENT' ? form.adjustment_type : undefined,
        reference_no: form.reference_no || undefined,
        invoice_no: documentType === 'PURCHASE' ? form.invoice_no || undefined : undefined,
        invoice_date: documentType === 'PURCHASE' ? form.invoice_date || undefined : undefined,
        department: documentType === 'OUTWARD' ? form.department || undefined : undefined,
        authorized_by: documentType === 'OUTWARD' ? form.authorized_by || undefined : undefined,
        return_reason: isReturn ? form.return_reason || undefined : undefined,
        refund_mode: isReturn ? form.refund_mode || undefined : undefined,
        narration: form.narration || undefined,
        campus_id: form.campus_id || undefined,
        source_document_id: form.source_document_id || undefined,
        save_as_draft: saveAsDraft,
        idempotency_key: idempotency.current,
        items: lines
          .filter((line) => line.item_id && Number(line.quantity) > 0)
          .map((line) => ({
            item_id: line.item_id,
            batch_no: line.batch_no || 'DEFAULT',
            quantity: Number(line.quantity),
            rate: Number(line.rate || 0),
            discount: Number(line.discount || 0),
            tax: Number(line.tax || 0),
          })),
      })
      idempotency.current = crypto.randomUUID()
      setSnack({
        severity: 'success',
        message: result.duplicate
          ? `${result.document_no} was already saved.`
          : saveAsDraft
            ? `${result.document_no} saved as draft.`
            : result.status === 'PENDING'
              ? `${result.document_no} created and awaiting approval.`
              : `${result.document_no} posted — ${money(result.total_amount)}. Stock updated.`,
      })
      if (!saveAsDraft) {
        setLines([blankLine()])
        set('source_document_id', '')
        set('reference_no', '')
        set('invoice_no', '')
        set('narration', '')
        set('return_reason', '')
      }
      if (afterSavePath && !result.duplicate && !saveAsDraft) navigate(afterSavePath)
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const needsSupplier = ['PURCHASE', 'PURCHASE_RETURN'].includes(documentType)
  const needsStudent = ['SALE', 'SALE_RETURN'].includes(documentType)
  const isSale = documentType.startsWith('SALE')

  return (
    <Box>
      <PageHeader title={title} subtitle={subtitle} />
      {config.isError && <Alert severity="error">{errorMessage(config.error)}</Alert>}
      {!config.isLoading && (!config.data?.locations.length || !config.data?.items.length) && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Configure store locations and items first (Stores → Stock → Item Management).
        </Alert>
      )}

      <SectionCard
        title="Scan / search item"
        actions={(
          <Stack direction="row" spacing={1} alignItems="center">
            <TextField
              size="small"
              placeholder="Scan barcode or type item code, press Enter"
              value={barcode}
              onChange={(event) => setBarcode(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); onBarcodeSubmit() } }}
              InputProps={{ startAdornment: <Barcode size={15} style={{ marginRight: 6 }} /> }}
              sx={{ width: 320 }}
            />
            <Button size="small" variant="outlined" onClick={onBarcodeSubmit}>Add</Button>
          </Stack>
        )}
        sx={{ mb: 2 }}
      >
        <Typography variant="body2" color="text.secondary">
          Barcode scanners and code search add the matched item to the lines below.
        </Typography>
      </SectionCard>

      <SectionCard title="Document details">
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: 'repeat(4, 1fr)' }, gap: 2 }}>
          <IntelliDateField label="Date" type="date" size="small" InputLabelProps={{ shrink: true }} value={form.document_date} onChange={(event) => set('document_date', event.target.value)} />
          <TextField select label="Store / Warehouse" size="small" value={form.location_id} onChange={(event) => set('location_id', event.target.value)} required>
            {(config.data?.locations ?? []).map((location) => (
              <MenuItem key={location.id} value={location.id}>{location.name}</MenuItem>
            ))}
          </TextField>
          {documentType === 'OUTWARD' && (
            <>
              <TextField select label="Transfer To" size="small" value={form.to_location_id} onChange={(event) => set('to_location_id', event.target.value)} required>
                {(config.data?.locations ?? []).map((location) => (
                  <MenuItem key={location.id} value={location.id}>{location.name}</MenuItem>
                ))}
              </TextField>
              <TextField label="Department" size="small" value={form.department} onChange={(event) => set('department', event.target.value)} />
              <TextField label="Authorized By" size="small" value={form.authorized_by} onChange={(event) => set('authorized_by', event.target.value)} />
            </>
          )}
          {documentType === 'ADJUSTMENT' && (
            <TextField select label="Adjustment Type" size="small" value={form.adjustment_type} onChange={(event) => set('adjustment_type', event.target.value)}>
              {ADJUSTMENT_TYPES.map((option) => (
                <MenuItem key={option.value} value={option.value}>{option.label}</MenuItem>
              ))}
            </TextField>
          )}
          {documentType === 'PURCHASE' && (
            <>
              <TextField label="Invoice No" size="small" value={form.invoice_no} onChange={(event) => set('invoice_no', event.target.value)} />
              <IntelliDateField label="Invoice Date" type="date" size="small" InputLabelProps={{ shrink: true }} value={form.invoice_date} onChange={(event) => set('invoice_date', event.target.value)} />
            </>
          )}
          {isReturn && (
            <Autocomplete
              size="small"
              options={originals.data?.items ?? []}
              value={(originals.data?.items ?? []).find((row) => row.id === form.source_document_id) ?? null}
              onChange={(_, value) => onSourceChange(value ?? null)}
              getOptionLabel={(option) => `${option.document_no} · ${option.party_name ?? 'N/A'} · ${money(option.total_amount)}`}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              renderInput={(params) => <TextField {...params} label="Original Document" required />}
            />
          )}
          {needsSupplier ? (
            <Autocomplete
              freeSolo
              size="small"
              options={config.data?.suppliers ?? []}
              value={(config.data?.suppliers ?? []).find((supplier) => supplier.id === form.party_id) ?? null}
              inputValue={form.party_name}
              onInputChange={(_, value, reason) => {
                if (reason === 'input' || reason === 'clear') {
                  setForm((current) => ({ ...current, party_name: value, party_id: '' }))
                }
              }}
              onChange={(_, value) => {
                if (typeof value === 'string') {
                  setForm((current) => ({ ...current, party_id: '', party_name: value }))
                } else if (value) {
                  setForm((current) => ({ ...current, party_id: value.id, party_name: value.name }))
                }
              }}
              getOptionLabel={(option) => (typeof option === 'string' ? option : option.name)}
              isOptionEqualToValue={(option, value) => option.id === value.id}
              renderInput={(params) => <TextField {...params} label="Supplier" placeholder="Pick a supplier or type a name" />}
            />
          ) : needsStudent ? (
            <>
              <Autocomplete
                size="small"
                options={config.data?.students ?? []}
                value={form.student}
                onChange={(_, value) => {
                  setForm((current) => ({
                    ...current,
                    student: value,
                    party_id: value?.student_id ?? '',
                    party_name: value?.name ?? '',
                    admission_no: value?.admission_no ?? '',
                  }))
                }}
                getOptionLabel={(option) => `${option.admission_no} — ${option.name}`}
                isOptionEqualToValue={(option, value) => option.student_id === value.student_id}
                renderInput={(params) => <TextField {...params} label="Student" placeholder="Search admission no / name" />}
              />
              <TextField label="Admission No" size="small" value={form.admission_no} onChange={(event) => set('admission_no', event.target.value)} />
              {!form.student && (
                <TextField label="Customer / Student Name" size="small" value={form.party_name} onChange={(event) => set('party_name', event.target.value)} />
              )}
            </>
          ) : null}
          {isReturn && (
            <>
              <TextField label="Return Reason" size="small" value={form.return_reason} onChange={(event) => set('return_reason', event.target.value)} />
              <TextField select label="Refund Mode" size="small" value={form.refund_mode} onChange={(event) => set('refund_mode', event.target.value)}>
                {(config.data?.payment_modes ?? ['CASH']).map((mode) => (
                  <MenuItem key={mode} value={mode}>{mode.replaceAll('_', ' ')}</MenuItem>
                ))}
              </TextField>
            </>
          )}
          <TextField select label="Payment Mode" size="small" value={form.payment_mode} onChange={(event) => set('payment_mode', event.target.value)}>
            {(config.data?.payment_modes ?? ['CASH']).map((mode) => (
              <MenuItem key={mode} value={mode}>{mode.replaceAll('_', ' ')}</MenuItem>
            ))}
            <MenuItem value="CREDIT">Credit</MenuItem>
          </TextField>
          <TextField select label="Branch" size="small" value={form.campus_id} onChange={(event) => set('campus_id', event.target.value)}>
            <MenuItem value="">Main Branch</MenuItem>
            {(config.data?.branches ?? []).filter((branch) => branch.value !== 'current').map((branch) => (
              <MenuItem key={branch.value} value={branch.value}>{branch.label}</MenuItem>
            ))}
          </TextField>
          <TextField label="Reference No" size="small" value={form.reference_no} onChange={(event) => set('reference_no', event.target.value)} />
        </Box>
      </SectionCard>

      <SectionCard
        title="Items"
        actions={(
          <Button size="small" startIcon={<Plus size={15} />} onClick={() => setLines((current) => [...current, blankLine()])}>
            Add Item
          </Button>
        )}
        sx={{ mt: 2 }}
      >
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell sx={{ minWidth: 210 }}>Item</TableCell>
              <TableCell sx={{ width: 130 }}>Barcode</TableCell>
              <TableCell align="right" sx={{ width: 110 }}>Available</TableCell>
              <TableCell sx={{ width: 110 }}>Batch No</TableCell>
              <TableCell align="right" sx={{ width: 100 }}>Qty</TableCell>
              <TableCell align="right" sx={{ width: 115 }}>Rate</TableCell>
              <TableCell align="right" sx={{ width: 105 }}>Discount</TableCell>
              <TableCell align="right" sx={{ width: 100 }}>GST</TableCell>
              <TableCell align="right" sx={{ width: 125 }}>Amount</TableCell>
              <TableCell sx={{ width: 50 }} />
            </TableRow>
          </TableHead>
          <TableBody>
            {lines.map((line) => {
              const item = itemsById.get(line.item_id)
              const exceeds = isSale && item ? Number(line.quantity || 0) > (item.stock_quantity ?? 0) : false
              return (
                <TableRow key={line.key} sx={exceeds ? { bgcolor: 'error.light' } : undefined}>
                  <TableCell>
                    <Autocomplete
                      size="small"
                      options={items}
                      value={item ?? null}
                      onChange={(_, value: StoreItem | null) => onItemPicked(line.key, value)}
                      getOptionLabel={(option) => `${option.code} — ${option.name}`}
                      isOptionEqualToValue={(option, value) => option.id === value.id}
                      renderInput={(params) => <TextField {...params} placeholder="Search name, code or barcode" />}
                    />
                  </TableCell>
                  <TableCell>{item?.barcode || '—'}</TableCell>
                  <TableCell align="right" sx={{ color: exceeds ? 'error.main' : 'inherit', fontWeight: exceeds ? 700 : 400 }}>
                    {item ? (item.stock_quantity ?? 0).toFixed(2) : '—'}
                  </TableCell>
                  <TableCell>
                    <TextField size="small" value={line.batch_no} onChange={(event) => updateLine(line.key, { batch_no: event.target.value })} />
                  </TableCell>
                  <TableCell>
                    <TextField size="small" type="number" error={exceeds} helperText={exceeds ? 'Exceeds stock' : undefined} value={line.quantity} onChange={(event) => updateLine(line.key, { quantity: event.target.value })} inputProps={{ min: 0, step: '0.01' }} />
                  </TableCell>
                  <TableCell>
                    <TextField size="small" type="number" value={line.rate} onChange={(event) => updateLine(line.key, { rate: event.target.value })} inputProps={{ min: 0, step: '0.01' }} />
                  </TableCell>
                  <TableCell>
                    <TextField size="small" type="number" value={line.discount} onChange={(event) => updateLine(line.key, { discount: event.target.value })} inputProps={{ min: 0, step: '0.01' }} />
                  </TableCell>
                  <TableCell>
                    <TextField size="small" type="number" value={line.tax} onChange={(event) => updateLine(line.key, { tax: event.target.value })} inputProps={{ min: 0, step: '0.01' }} />
                  </TableCell>
                  <TableCell align="right">{money(lineAmount(line))}</TableCell>
                  <TableCell>
                    <Tooltip title="Remove line">
                      <span>
                        <IconButton aria-label="Remove line" size="small" disabled={lines.length === 1} onClick={() => setLines((current) => current.filter((row) => row.key !== line.key))}>
                          <Trash2 size={14} />
                        </IconButton>
                      </span>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
        <Stack direction="row" spacing={3} justifyContent="flex-end" sx={{ mt: 2 }}>
          <Typography variant="body2">Total Qty: <strong>{totals.quantity.toFixed(2)}</strong></Typography>
          <Typography variant="body2">Total Amount: <strong>{money(totals.amount)}</strong></Typography>
        </Stack>
      </SectionCard>

      <SectionCard sx={{ mt: 2 }}>
        <TextField label="Narration / Purpose" multiline minRows={2} fullWidth value={form.narration} onChange={(event) => set('narration', event.target.value)} sx={{ mb: 2 }} />
        <Stack direction="row" spacing={1}>
          <Button variant="contained" startIcon={<Save size={16} />} disabled={!canSave || create.isPending} onClick={() => void submit(false)}>
            {create.isPending ? 'Saving…' : 'SAVE'}
          </Button>
          <Button variant="outlined" disabled={!canSave || create.isPending} onClick={() => void submit(true)}>
            Save as Draft
          </Button>
          <Button startIcon={<RotateCcw size={16} />} onClick={() => { setLines([blankLine()]); set('source_document_id', ''); set('narration', '') }}>CLEAR</Button>
          <Button startIcon={<XCircle size={16} />} onClick={() => navigate(-1)}>CANCEL</Button>
        </Stack>
        {!canSave && (
          <Alert severity="info" sx={{ mt: 1.5 }}>Your role cannot post this document type.</Alert>
        )}
      </SectionCard>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}
