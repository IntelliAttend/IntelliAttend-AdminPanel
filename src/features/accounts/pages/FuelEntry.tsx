import React, { useEffect, useMemo, useRef, useState } from 'react'
import { newId } from '@shared/utils/id'
import { IntelliDateField } from '@shared/components/IntelliDateField'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  TablePagination,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  Download,
  FileSpreadsheet,
  FileText,
  Pencil,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  XCircle,
} from 'lucide-react'
import ActionSnackbar, { type SnackbarMessage } from '@shared/components/ActionSnackbar'
import { accountsApi, openBlob, saveBlob } from '../api'
import {
  useAccountsCapabilities,
  useAccountsSettings,
  useCancelFuelEntryVoucher,
  useCreateFuelEntryVoucher,
  useFuelEntryConfig,
  useFuelEntryList,
  useFuelEntryReport,
  useNextVoucherNumber,
  useUpdateFuelEntryVoucher,
  useVoucher,
  useVoucherParties,
} from '../hooks/useAccounts'
import {
  AccountsTable,
  ErrorNote,
  type Column,
  PageHeader,
  SectionCard,
  StatCard,
  StatusChip,
} from '../components/AccountsUi'
import { money, shortDate } from '../utils/format'
import type { FuelEntryPayload, Voucher, VoucherDetail } from '../types'

const MODE_LABELS: Record<string, string> = {
  CASH: 'Cash',
  BANK: 'Bank',
  UPI: 'UPI',
  CHEQUE: 'Cheque',
  ONLINE_TRANSFER: 'Online Transfer',
  BANK_TRANSFER: 'Bank Transfer',
  NEFT: 'NEFT',
  RTGS: 'RTGS',
  OTHER: 'Other',
}
const BANK_MODES = new Set(['BANK', 'BANK_TRANSFER', 'CHEQUE', 'UPI', 'NEFT', 'RTGS', 'ONLINE_TRANSFER'])
const todayIso = () => new Date().toISOString().slice(0, 10)

const ERROR_TEXT: Record<string, string> = {
  VEHICLE_REQUIRED: 'Select a vehicle.',
  VEHICLE_NOT_FOUND: 'The selected vehicle no longer exists.',
  VEHICLE_INACTIVE: 'This vehicle is inactive.',
  INVALID_FUEL_QUANTITY: 'Fuel quantity must be greater than zero.',
  INVALID_FUEL_READING: 'Enter a valid meter reading.',
  FUEL_READING_BEHIND_PREVIOUS: 'Current reading cannot be behind the previous reading.',
  INVALID_FUEL_TYPE: 'Choose a valid fuel type.',
  INVALID_FUEL_STATION: 'Fuel station name is too long.',
  INVALID_FUEL_ENTRY: 'The selected vehicle and accounts must form a valid fuel entry.',
  FUEL_ENTRY_REQUIRED: 'Complete the fuel information.',
  PARTY_REQUIRED: 'Payment To is required.',
  INVALID_PARTY_NAME: 'Payment To is too long.',
  ACCOUNT_REQUIRED: 'Choose the fuel expense account.',
  CASH_ACCOUNT_REQUIRED: 'Choose the credit cash or bank account.',
  INVALID_EXPENSE_ACCOUNT: 'The debit account must be an active account under an expense head.',
  INVALID_VOUCHER_ACCOUNT: 'The selected account is not active.',
  ACCOUNT_HEAD_MISMATCH: 'The account does not belong to the selected head of account.',
  PAYMENT_MODE_ACCOUNT_MISMATCH: 'Choose a cash account for Cash and a bank account for bank modes.',
  INVALID_PAYMENT_MODE: 'This payment mode is not enabled.',
  INVALID_AMOUNT: 'Enter an amount greater than zero.',
  INVALID_DATE: 'Enter a valid date.',
  DATE_OUTSIDE_FINANCIAL_YEAR: 'The date is outside the active financial year.',
  DATE_OUTSIDE_ALLOWED_PERIOD: 'The date is older than the allowed back-dating period.',
  FUTURE_DATE_NOT_ALLOWED: 'Future dates are not allowed.',
  PAST_DATE_NOT_ALLOWED: 'Past-dated vouchers are disabled in Accounts Settings.',
  VOUCHER_NOT_EDITABLE: 'Only draft or pending vouchers can be edited.',
  DUPLICATE_VOUCHER_NUMBER: 'The voucher number was taken. Save again.',
  FUEL_ENTRY_NOT_FOUND: 'Fuel entry not found.',
  CHEQUE_NO_REQUIRED: 'Enter the cheque / reference number.',
  NARRATION_TOO_LONG: 'Narration is too long.',
  TOO_MANY_ATTACHMENTS: 'Attach no more than 10 documents.',
  MODULE_NOT_ENABLED: 'The Accounts module is not enabled for this institution.',
}

function apiMessage(error: unknown): string {
  const err = error as {
    response?: { data?: { detail?: string | { error_code?: string; message?: string } } }
    message?: string
  }
  const detail = err.response?.data?.detail
  if (typeof detail === 'string') return ERROR_TEXT[detail] || detail
  if (detail?.error_code) return ERROR_TEXT[detail.error_code] || detail.message || detail.error_code
  return err.message || 'Something went wrong. Please try again.'
}

interface FormState {
  vehicleId: string
  date: string
  party: string
  debitHeadId: string
  debitAccountId: string
  creditHeadId: string
  creditAccountId: string
  mode: string
  bankAccountId: string
  reference: string
  fuelType: string
  quantity: string
  rate: string
  amount: string
  reading: string
  previousReading: string
  driver: string
  narration: string
}

function blankForm(): FormState {
  return {
    vehicleId: '',
    date: todayIso(),
    party: '',
    debitHeadId: '',
    debitAccountId: '',
    creditHeadId: '',
    creditAccountId: '',
    mode: 'CASH',
    bankAccountId: '',
    reference: '',
    fuelType: 'DIESEL',
    quantity: '',
    rate: '',
    amount: '',
    reading: '',
    previousReading: '',
    driver: '',
    narration: '',
  }
}

const vehicleLabel = (vehicle: {
  vehicle_number: string
  vehicle_name: string
  vehicle_type?: string | null
  fuel_type?: string | null
}) =>
  `${vehicle.vehicle_number} — ${vehicle.vehicle_name}${vehicle.vehicle_type ? ` (${vehicle.vehicle_type})` : ''}`

interface ListFilters {
  search: string
  date_from: string
  date_to: string
  payment_mode: string
  account_id: string
  vehicle_id: string
  status: string
  sort_by: string
  sort_dir: string
  page: number
  page_size: number
}

const blankListFilters = (): ListFilters => ({
  search: '',
  date_from: '',
  date_to: '',
  payment_mode: '',
  account_id: '',
  vehicle_id: '',
  status: '',
  sort_by: 'date',
  sort_dir: 'desc',
  page: 0,
  page_size: 20,
})

const FuelEntry: React.FC = () => {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const editId = params.get('edit') ?? ''
  const tabParam = params.get('tab')
  const tab = tabParam === 'list' || tabParam === 'reports' ? tabParam : 'entry'

  const caps = useAccountsCapabilities()
  const config = useFuelEntryConfig()
  const editVoucher = useVoucher(editId || undefined)
  const nextNumber = useNextVoucherNumber('PAYMENT', todayIso())
  const settings = useAccountsSettings()
  const create = useCreateFuelEntryVoucher()
  const update = useUpdateFuelEntryVoucher()
  const cancel = useCancelFuelEntryVoucher()

  const [form, setForm] = useState<FormState>(blankForm)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)
  const [saving, setSaving] = useState(false)
  const [lastSaved, setLastSaved] = useState<VoucherDetail | null>(null)
  const [vehicleSearch, setVehicleSearch] = useState('')
  const [partySearch, setPartySearch] = useState('')
  const parties = useVoucherParties(partySearch)
  const idempotency = useRef<string>(newId())
  const prefilled = useRef<string>('')

  const [filters, setFilters] = useState<ListFilters>(blankListFilters)
  const [cancelTarget, setCancelTarget] = useState<Voucher | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [busyRow, setBusyRow] = useState('')
  const [reportFilters, setReportFilters] = useState({ date_from: '', date_to: '' })

  const configData = config.data
  const vehicleRows = useMemo(() => configData?.vehicles ?? [], [configData])
  const accountRows = useMemo(() => configData?.accounts ?? [], [configData])
  const headRows = useMemo(() => configData?.heads ?? [], [configData])
  const modes = configData?.payment_modes ?? []
  const fuelTypes = configData?.fuel_types ?? []
  const selectedVehicle = vehicleRows.find((row) => row.id === form.vehicleId) ?? null
  const filteredVehicles = useMemo(() => {
    const term = vehicleSearch.trim().toLowerCase()
    if (!term) return vehicleRows
    return vehicleRows.filter((vehicle) =>
      [vehicle.vehicle_number, vehicle.vehicle_name, vehicle.vehicle_type ?? '', vehicle.fuel_type ?? '', vehicle.driver_name ?? '']
        .join(' ')
        .toLowerCase()
        .includes(term),
    )
  }, [vehicleRows, vehicleSearch])
  const debitAccounts = useMemo(
    () => accountRows.filter((row) => row.category === 'EXPENSE' && (!form.debitHeadId || row.head_id === form.debitHeadId)),
    [accountRows, form.debitHeadId],
  )
  const creditAccounts = useMemo(
    () => accountRows.filter((row) => ['CASH', 'BANK'].includes(row.account_type) && (!form.creditHeadId || row.head_id === form.creditHeadId)),
    [accountRows, form.creditHeadId],
  )
  const bankOptions = useMemo(
    () => accountRows.filter((row) => row.account_type === 'BANK' && row.bank_name),
    [accountRows],
  )
  const paymentAccounts = useMemo(
    () => accountRows.filter((row) =>
      form.mode === 'CASH' ? row.account_type === 'CASH' : row.account_type === 'BANK',
    ),
    [accountRows, form.mode],
  )
  const partyOptions = [
    ...(parties.data ?? []),
    ...(configData?.fuel_stations ?? [])
      .filter((station) => !(parties.data ?? []).some((party) => party.name === station))
      .map((station) => ({ name: station, last_used: null })),
  ]
  const quantity = Number(form.quantity) || 0
  const amount = Number(form.amount) || 0
  const previous = Number(form.previousReading) || selectedVehicle?.totals.last_reading || 0
  const current = Number(form.reading) || 0
  const consumption = quantity > 0 && current > previous ? (current - previous) / quantity : null

  const changeTab = (next: string) => {
    const nextParams = new URLSearchParams(params)
    if (next === 'entry') nextParams.delete('tab')
    else nextParams.set('tab', next)
    setParams(nextParams)
  }

  // Seed fuel expense account and payment account from DB-backed config.
  useEffect(() => {
    if (!configData || editId || prefilled.current) return
    setForm((currentForm) => {
      const next = { ...currentForm }
      if (!next.debitAccountId) {
        const fuel = accountRows.find((row) => row.code === 'ACC-VEH-FUEL')
          ?? debitAccounts.find((row) => row.code.includes('FUEL'))
          ?? debitAccounts[0]
        if (fuel) {
          next.debitAccountId = fuel.id
          next.debitHeadId = fuel.head_id
        }
      }
      if (!next.creditAccountId) {
        const preferred = currentForm.mode === 'CASH'
          ? configData.default_cash_account_id
          : configData.default_bank_account_id
        const account = accountRows.find((row) => row.id === preferred)
          ?? (currentForm.mode === 'CASH'
            ? accountRows.find((row) => row.account_type === 'CASH')
            : accountRows.find((row) => row.account_type === 'BANK'))
        if (account) {
          next.creditAccountId = account.id
          next.creditHeadId = account.head_id
          if (account.account_type === 'BANK') next.bankAccountId = account.id
        }
      }
      return next
    })
  }, [accountRows, configData, debitAccounts, editId])

  // Keep the debit account compatible with its head.
  useEffect(() => {
    if (editId || prefilled.current) return
    setForm((currentForm) => {
      const selected = accountRows.find((row) => row.id === currentForm.debitAccountId)
      if (selected && (!currentForm.debitHeadId || selected.head_id === currentForm.debitHeadId)) return currentForm
      const replacement = debitAccounts[0]
      return { ...currentForm, debitAccountId: replacement?.id ?? '', debitHeadId: replacement?.head_id ?? '' }
    })
  }, [accountRows, debitAccounts, editId])

  // Keep the payment account compatible with the payment mode.
  useEffect(() => {
    if (editId || prefilled.current) return
    setForm((currentForm) => {
      const selected = accountRows.find((row) => row.id === currentForm.creditAccountId)
      if (selected && selected.account_type === (currentForm.mode === 'CASH' ? 'CASH' : 'BANK')) return currentForm
      const replacement = paymentAccounts[0]
      return {
        ...currentForm,
        creditAccountId: replacement?.id ?? '',
        creditHeadId: replacement?.head_id ?? '',
        bankAccountId: replacement?.account_type === 'BANK' ? replacement.id : '',
      }
    })
  }, [accountRows, editId, paymentAccounts])

  // Prefill a draft/pending voucher for editing.
  useEffect(() => {
    if (!editId || !editVoucher.data || prefilled.current === editId) return
    const detail = editVoucher.data
    const debitLine = detail.lines.find((line) => line.debit > 0)
    const creditLine = detail.lines.find((line) => line.credit > 0)
    setForm({
      vehicleId: detail.fuel?.vehicle_id ?? '',
      date: detail.voucher_date.slice(0, 10),
      party: detail.party_name ?? '',
      debitHeadId: debitLine?.head_id ?? '',
      debitAccountId: debitLine?.account_id ?? '',
      creditHeadId: creditLine?.head_id ?? '',
      creditAccountId: creditLine?.account_id ?? '',
      mode: detail.payment_mode || 'CASH',
      bankAccountId: creditLine?.account_type === 'BANK' ? creditLine.account_id : '',
      reference: detail.reference_no ?? '',
      fuelType: detail.fuel?.fuel_type ?? 'DIESEL',
      quantity: String(detail.fuel?.quantity_litres ?? ''),
      rate: String(detail.fuel?.rate_per_litre ?? ''),
      amount: String(detail.total_debit),
      reading: String(detail.fuel?.current_reading ?? ''),
      previousReading: String(detail.fuel?.previous_reading ?? ''),
      driver: detail.fuel?.driver_name ?? '',
      narration: detail.description ?? '',
    })
    prefilled.current = editId
  }, [editId, editVoucher.data])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
    setErrors((current) => {
      if (!current[key as string]) return current
      const next = { ...current }
      delete next[key as string]
      return next
    })
  }

  const resetForm = () => {
    setForm(blankForm())
    setErrors({})
    setLastSaved(null)
    setVehicleSearch('')
    setPartySearch('')
    idempotency.current = newId()
    prefilled.current = ''
    if (editId) {
      const nextParams = new URLSearchParams(params)
      nextParams.delete('edit')
      setParams(nextParams)
    }
  }

  const startEdit = (row: Voucher) => {
    // One setParams call: changeTab on stale params would drop the edit param.
    const nextParams = new URLSearchParams(params)
    nextParams.set('edit', row.id)
    nextParams.delete('tab')
    setParams(nextParams)
    prefilled.current = ''
    setLastSaved(null)
  }

  const validate = (): boolean => {
    const next: Record<string, string> = {}
    if (!form.vehicleId) next.vehicleId = 'Select a vehicle.'
    if (!form.date) next.date = 'Date is required.'
    if (!editId && settings.data?.voucher_number_mode === 'MANUAL' && !nextNumber.data?.voucher_no) {
      next.voucher = 'A voucher number is required before saving.'
    }
    if (!form.party.trim()) next.party = 'Payment To is required.'
    if (!form.debitAccountId) next.debitAccountId = 'Choose the fuel expense account.'
    if (!form.creditAccountId) next.creditAccountId = 'Choose the credit cash / bank account.'
    if (!(Number(form.quantity) > 0)) next.quantity = 'Fuel quantity must be greater than zero.'
    if (!(Number(form.amount) > 0)) next.amount = 'Amount must be greater than zero.'
    if (form.reading === '' || Number(form.reading) < 0) next.reading = 'Enter a valid meter reading.'
    if (form.previousReading && Number(form.reading) < Number(form.previousReading)) {
      next.reading = 'Current reading cannot be behind the previous reading.'
    }
    if ((form.mode === 'CHEQUE' || form.mode === 'ONLINE_TRANSFER') && !form.reference.trim()) {
      next.reference = 'Enter the cheque / transaction reference number.'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const payload = (): FuelEntryPayload => ({
    voucher_no: !editId && settings.data?.voucher_number_mode === 'MANUAL'
      ? nextNumber.data?.voucher_no
      : undefined,
    voucher_date: form.date,
    party_name: form.party.trim(),
    head_id: form.debitHeadId,
    account_id: form.debitAccountId,
    cash_account_id: form.creditAccountId,
    payment_mode: form.mode,
    amount: form.amount,
    narration: form.narration.trim(),
    reference_no: form.reference.trim() || undefined,
    idempotency_key: editId ? undefined : idempotency.current,
    fuel_entry: {
      vehicle_id: form.vehicleId,
      fuel_type: form.fuelType,
      quantity_litres: form.quantity,
      reading: form.reading,
      previous_reading: form.previousReading || undefined,
      fuel_station: form.party.trim(),
      driver_name: form.driver.trim() || null,
    },
  })

  const save = async () => {
    if (!validate()) return
    setSaving(true)
    try {
      const body = payload()
      const saved = editId
        ? await update.mutateAsync({ id: editId, body })
        : await create.mutateAsync(body)
      setLastSaved(saved)
      setSnack({
        severity: 'success',
        message: saved.duplicate
          ? `Voucher ${saved.voucher_no} was already saved.`
          : `${editId ? 'Updated' : 'Saved'} ${saved.voucher_no} — ${money(saved.total_debit)} posted to the ledger.`,
      })
      if (!editId) {
        idempotency.current = newId()
        setForm({
          ...blankForm(),
          vehicleId: form.vehicleId,
          debitHeadId: form.debitHeadId,
          debitAccountId: form.debitAccountId,
          creditHeadId: form.creditHeadId,
          creditAccountId: form.creditAccountId,
          mode: form.mode,
          bankAccountId: form.bankAccountId,
          fuelType: form.fuelType,
        })
      }
    } catch (error) {
      setSnack({ severity: 'error', message: apiMessage(error) })
    } finally {
      setSaving(false)
    }
  }

  const performCancel = async () => {
    if (!cancelTarget) return
    setBusyRow(cancelTarget.id)
    try {
      await cancel.mutateAsync({ id: cancelTarget.id, reason: cancelReason.trim() || 'Cancelled by user' })
      setSnack({ severity: 'success', message: `${cancelTarget.voucher_no} cancelled and ledger reversed.` })
      setCancelTarget(null)
      setCancelReason('')
    } catch (error) {
      setSnack({ severity: 'error', message: apiMessage(error) })
    } finally {
      setBusyRow('')
    }
  }

  const listQuery = useMemo(
    () => ({
      search: filters.search,
      date_from: filters.date_from,
      date_to: filters.date_to,
      payment_mode: filters.payment_mode,
      account_id: filters.account_id,
      vehicle_id: filters.vehicle_id,
      voucher_status: filters.status,
      sort_by: filters.sort_by,
      sort_dir: filters.sort_dir,
      page: filters.page + 1,
      page_size: filters.page_size,
    }),
    [filters],
  )
  const list = useFuelEntryList(listQuery)
  const rows = list.data?.items ?? []
  const total = list.data?.total ?? 0
  const report = useFuelEntryReport(reportFilters)
  const reportData = report.data

  const exportRegister = async (format: 'excel' | 'pdf') => {
    try {
      const blob = await accountsApi.fuelEntryExport(format, listQuery)
      if (format === 'excel') saveBlob(blob, 'Fuel_Entries.xlsx')
      else openBlob(blob)
    } catch (error) {
      setSnack({ severity: 'error', message: apiMessage(error) })
    }
  }

  const downloadVoucher = async (row: Voucher, kind: 'pdf' | 'excel') => {
    setBusyRow(row.id)
    try {
      const blob = kind === 'pdf'
        ? await accountsApi.fuelEntryVoucherPdf(row.id)
        : await accountsApi.fuelEntryVoucherExcel(row.id)
      const name = `${row.voucher_no.replace(/[^A-Za-z0-9._-]/g, '-')}.${kind === 'pdf' ? 'pdf' : 'xlsx'}`
      if (kind === 'excel') saveBlob(blob, name)
      else openBlob(blob)
    } catch (error) {
      setSnack({ severity: 'error', message: apiMessage(error) })
    } finally {
      setBusyRow('')
    }
  }

  const columns: Array<Column<Voucher>> = [
    { key: 'voucher_no', header: 'Voucher No', minWidth: 110, render: (row) => (
      <Button size="small" onClick={() => navigate(`/dashboard/accounts/vouchers/${row.id}`)}>{row.voucher_no}</Button>
    ) },
    { key: 'date', header: 'Date', minWidth: 105, render: (row) => shortDate(row.voucher_date) },
    { key: 'vehicle', header: 'Vehicle No', minWidth: 120, render: (row) => row.vehicle_number ?? '—' },
    { key: 'party', header: 'Payment To', minWidth: 140, render: (row) => row.party_name ?? '—' },
    { key: 'qty', header: 'Fuel Quantity', align: 'right', minWidth: 110, render: (row) => row.fuel_quantity ?? '—' },
    { key: 'amount', header: 'Amount', align: 'right', minWidth: 100, render: (row) => money(row.total_debit) },
    { key: 'reading', header: 'Reading', align: 'right', minWidth: 100, render: (row) => row.fuel_reading ?? '—' },
    { key: 'mode', header: 'Payment Mode', minWidth: 120, render: (row) => MODE_LABELS[row.payment_mode] ?? row.payment_mode.replaceAll('_', ' ') },
    { key: 'account', header: 'Account', minWidth: 170, render: (row) => row.head_name ?? row.account_name ?? '—' },
    { key: 'status', header: 'Status', minWidth: 105, render: (row) => <StatusChip status={row.status} /> },
    { key: 'actions', header: 'Actions', minWidth: 220, render: (row) => (
      <Stack direction="row" spacing={0.5}>
        <Tooltip title="View">
          <IconButton size="small" aria-label={`View ${row.voucher_no}`} onClick={() => navigate(`/dashboard/accounts/vouchers/${row.id}`)}>
            <FileText size={15} />
          </IconButton>
        </Tooltip>
        {caps.canEditFuel && ['DRAFT', 'PENDING_APPROVAL'].includes(row.status) && (
          <Tooltip title="Edit"><IconButton size="small" aria-label={`Edit ${row.voucher_no}`} onClick={() => startEdit(row)}><Pencil size={15} /></IconButton></Tooltip>
        )}
        {caps.canPrintFuel && (
          <Tooltip title="Print"><span><IconButton size="small" aria-label={`Print ${row.voucher_no}`} disabled={busyRow === row.id} onClick={() => void downloadVoucher(row, 'pdf')}><Printer size={15} /></IconButton></span></Tooltip>
        )}
        {caps.canExportFuel && (
          <>
            <Tooltip title="Download PDF"><span><IconButton size="small" aria-label={`Download PDF ${row.voucher_no}`} disabled={busyRow === row.id} onClick={() => void downloadVoucher(row, 'pdf')}><Download size={15} /></IconButton></span></Tooltip>
            <Tooltip title="Download Excel"><span><IconButton size="small" aria-label={`Download Excel ${row.voucher_no}`} disabled={busyRow === row.id} onClick={() => void downloadVoucher(row, 'excel')}><FileSpreadsheet size={15} /></IconButton></span></Tooltip>
          </>
        )}
        {caps.canCancelFuel && row.status !== 'CANCELLED' && (
          <Tooltip title="Cancel voucher"><IconButton size="small" aria-label={`Cancel ${row.voucher_no}`} onClick={() => setCancelTarget(row)}><XCircle size={15} /></IconButton></Tooltip>
        )}
      </Stack>
    ) },
  ]

  const isSaving = saving || create.isPending || update.isPending

  return (
    <Box>
      <PageHeader
        title="Fuel Entry"
        subtitle="Record fuel purchases against a vehicle, post the double-entry voucher and track consumption."
        actions={
          <>
            <Button startIcon={<RefreshCw size={15} />} onClick={() => { void config.refetch(); void list.refetch(); void report.refetch() }}>Refresh</Button>
            {caps.canExportFuel && <Button startIcon={<FileSpreadsheet size={15} />} onClick={() => void exportRegister('excel')}>Export Excel</Button>}
            {caps.canPrintFuel && <Button startIcon={<FileText size={15} />} onClick={() => void exportRegister('pdf')}>Export PDF</Button>}
          </>
        }
      />

      <Paper variant="outlined" sx={{ mb: 2 }}>
        <Stack direction="row" spacing={1} sx={{ px: 2, pt: 1.5 }}>
          {[
            ['entry', 'Fuel Entry'],
            ['list', 'Fuel Entry List'],
            ['reports', 'Reports & Analytics'],
          ].map(([value, label]) => (
            <Button key={value} size="small" variant={tab === value ? 'contained' : 'text'} onClick={() => changeTab(value)}>
              {label}
            </Button>
          ))}
        </Stack>
      </Paper>

      {config.isError && <ErrorNote error={config.error} />}

      {tab === 'entry' && (
        <>
          {editId && editVoucher.data && ['POSTED', 'CANCELLED'].includes(editVoucher.data.status) && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              Only draft or pending vouchers can be edited. Cancel this voucher and re-enter it.
            </Alert>
          )}
          {lastSaved && !editId && (
            <Alert
              severity="success"
              sx={{ mb: 2 }}
              action={<Button color="inherit" size="small" onClick={() => navigate(`/dashboard/accounts/vouchers/${lastSaved.id}`)}>View {lastSaved.voucher_no}</Button>}
            >
              Fuel entry {lastSaved.voucher_no} saved — {money(lastSaved.total_debit)} posted to the ledger.
            </Alert>
          )}
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, lg: 8 }}>
              <SectionCard title="Voucher Information">
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      fullWidth size="small" label="Voucher No"
                      value={editId ? editVoucher.data?.voucher_no ?? '—' : nextNumber.data?.voucher_no ?? (nextNumber.isLoading ? 'Generating…' : '—')}
                      InputProps={{ readOnly: true }}
                      helperText={editId ? 'Voucher number is fixed after creation.' : 'Final number is assigned on save.'}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <IntelliDateField
                      fullWidth size="small" type="date" label="Date" value={form.date}
                      onChange={(event) => set('date', event.target.value)}
                      error={Boolean(errors.date)} helperText={errors.date || 'Financial year and past-date rules apply.'}
                      InputLabelProps={{ shrink: true }}
                      inputProps={{
                        max: todayIso(),
                        min: configData?.allow_past_dates && configData.past_date_limit_days > 0
                          ? new Date(Date.now() - configData.past_date_limit_days * 86400000).toISOString().slice(0, 10)
                          : todayIso(),
                      }}
                    />
                  </Grid>
                </Grid>
              </SectionCard>

              <SectionCard title="Payment & Accounts">
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Autocomplete
                      freeSolo options={partyOptions} inputValue={form.party}
                      loading={parties.isLoading}
                      getOptionLabel={(option) => typeof option === 'string' ? option : option.name}
                      onInputChange={(_, value, reason) => { set('party', value); if (reason === 'input' || reason === 'clear') setPartySearch(value) }}
                      onChange={(_, value) => { const name = typeof value === 'string' ? value : value?.name ?? ''; set('party', name); setPartySearch(name) }}
                      renderInput={(props) => (
                        <TextField {...props} size="small" label="Payment To" placeholder="Choose from history or type a name"
                          error={Boolean(errors.party)} helperText={errors.party || 'Vendor or other payment recipient.'} />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField select fullWidth size="small" label="Mode of Payment" value={form.mode}
                      onChange={(event) => {
                        const mode = event.target.value
                        set('mode', mode)
                        const replacement = accountRows.find((row) => row.account_type === (mode === 'CASH' ? 'CASH' : 'BANK'))
                        if (replacement) {
                          setForm((current) => ({ ...current, mode, creditAccountId: replacement.id, creditHeadId: replacement.head_id, bankAccountId: replacement.account_type === 'BANK' ? replacement.id : '' }))
                        }
                      }}
                    >
                      {modes.map((mode) => <MenuItem key={mode} value={mode}>{MODE_LABELS[mode] ?? mode.replaceAll('_', ' ')}</MenuItem>)}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField select fullWidth size="small" label="Head of Account (Debit)" value={form.debitHeadId}
                      onChange={(event) => set('debitHeadId', event.target.value)}
                      helperText="Fuel expense head from the chart of accounts.">
                      <MenuItem value="">Select head</MenuItem>
                      {headRows.filter((head) => head.category === 'EXPENSE').map((head) => (
                        <MenuItem key={head.id} value={head.id}>{head.name} ({head.code})</MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField select fullWidth size="small" label="Account (Debit)" value={form.debitAccountId}
                      onChange={(event) => set('debitAccountId', event.target.value)}
                      error={Boolean(errors.debitAccountId)} helperText={errors.debitAccountId || 'Accounts under the selected head.'}>
                      <MenuItem value="">Select account</MenuItem>
                      {debitAccounts.map((account) => <MenuItem key={account.id} value={account.id}>{account.name} ({account.code})</MenuItem>)}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField select fullWidth size="small" label="Head of Account To (Cr)" value={form.creditHeadId}
                      onChange={(event) => set('creditHeadId', event.target.value)}
                      helperText="Cash / Bank head for the credit side.">
                      <MenuItem value="">Select head</MenuItem>
                      {headRows.filter((head) => ['ASSET', 'CASH', 'BANK'].includes(head.category) || ['Cash Accounts', 'Bank Accounts'].includes(head.name)).map((head) => (
                        <MenuItem key={head.id} value={head.id}>{head.name} ({head.code})</MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField select fullWidth size="small" label="Account To (Cr)" value={form.creditAccountId}
                      onChange={(event) => set('creditAccountId', event.target.value)}
                      error={Boolean(errors.creditAccountId)} helperText={errors.creditAccountId || 'Cash / Bank account credited.'}>
                      <MenuItem value="">Select account</MenuItem>
                      {creditAccounts.map((account) => <MenuItem key={account.id} value={account.id}>{account.name} ({account.code})</MenuItem>)}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField select fullWidth size="small" label={form.mode === 'CASH' ? 'Cash Account' : 'Bank Account'} value={form.creditAccountId}
                      onChange={(event) => {
                        const account = accountRows.find((row) => row.id === event.target.value)
                        set('creditAccountId', event.target.value)
                        if (account) {
                          set('creditHeadId', account.head_id)
                          if (account.account_type === 'BANK') set('bankAccountId', account.id)
                        }
                      }}
                      helperText="Available accounts filtered by payment mode.">
                      <MenuItem value="">Select account</MenuItem>
                      {paymentAccounts.map((account) => (
                        <MenuItem key={account.id} value={account.id}>
                          {account.name}{account.bank_name ? ` — ${account.bank_name}` : ''} ({account.code})
                        </MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    {BANK_MODES.has(form.mode) ? (
                      <TextField select fullWidth size="small" label="Bank Name" value={form.bankAccountId || form.creditAccountId}
                        onChange={(event) => { set('bankAccountId', event.target.value); set('creditAccountId', event.target.value) }}
                        helperText="Registered bank accounts.">
                        <MenuItem value="">Select bank account</MenuItem>
                        {bankOptions.map((account) => <MenuItem key={account.id} value={account.id}>{account.bank_name} — {account.name}</MenuItem>)}
                      </TextField>
                    ) : (
                      <TextField fullWidth size="small" label="Selected Cash Account" value={form.creditAccountId}
                        InputProps={{ readOnly: true }} helperText="Cash is selected as the payment mode." />
                    )}
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField fullWidth size="small" label="Reference No. (optional)" value={form.reference}
                      onChange={(event) => set('reference', event.target.value)}
                      placeholder="Cheque / UTR / bill number" error={Boolean(errors.reference)} helperText={errors.reference} />
                  </Grid>
                </Grid>
              </SectionCard>

              <SectionCard title="Fuel Information">
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Autocomplete
                      options={filteredVehicles} value={selectedVehicle} loading={config.isLoading}
                      inputValue={vehicleSearch}
                      onInputChange={(_, value, reason) => { setVehicleSearch(value); if (reason === 'clear') set('vehicleId', '') }}
                      onChange={(_, value) => {
                        set('vehicleId', value?.id ?? '')
                        setVehicleSearch(value ? vehicleLabel(value) : '')
                        if (value?.driver_name) set('driver', value.driver_name)
                        if (value?.fuel_type) set('fuelType', value.fuel_type)
                        if (value?.totals.last_reading) setForm((current) => ({ ...current, previousReading: String(value.totals.last_reading) }))
                      }}
                      getOptionLabel={vehicleLabel}
                      isOptionEqualToValue={(option, value) => option.id === value.id}
                      renderInput={(props) => (
                        <TextField {...props} size="small" label="Vehicle" placeholder="Search number, name, type or fuel type"
                          error={Boolean(errors.vehicleId)} helperText={errors.vehicleId || 'Vehicle master record.'} />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField select fullWidth size="small" label="Fuel Type" value={form.fuelType}
                      onChange={(event) => set('fuelType', event.target.value)}>
                      {(fuelTypes.length ? fuelTypes : ['PETROL', 'DIESEL', 'CNG', 'ELECTRIC', 'OTHER']).map((type) => (
                        <MenuItem key={type} value={type}>{type}</MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField fullWidth size="small" type="number" label="Fuel Qty (litres)" value={form.quantity}
                      onChange={(event) => {
                        const quantity = event.target.value
                        setForm((current) => ({
                          ...current,
                          quantity,
                          amount: current.rate
                            ? (Number(quantity || 0) * Number(current.rate)).toFixed(2)
                            : current.amount,
                        }))
                      }}
                      error={Boolean(errors.quantity)} helperText={errors.quantity || 'Decimal or whole litres.'}
                      inputProps={{ step: '0.01', min: '0' }} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField fullWidth size="small" type="number" label="Rate / Litre" value={form.rate}
                      onChange={(event) => {
                        const rate = event.target.value
                        setForm((current) => ({
                          ...current,
                          rate,
                          amount: (Number(current.quantity || 0) * Number(rate || 0)).toFixed(2),
                        }))
                      }}
                      helperText="Total = quantity × rate"
                      inputProps={{ step: '0.01', min: '0' }} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField fullWidth size="small" type="number" label="Amount" value={form.amount}
                      onChange={(event) => set('amount', event.target.value)}
                      error={Boolean(errors.amount)} helperText={errors.amount || `Rate: ${money(quantity > 0 ? amount / quantity : 0)} per litre`}
                      inputProps={{ step: '0.01', min: '0' }} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField fullWidth size="small" type="number" label="Previous Meter Reading" value={form.previousReading}
                      onChange={(event) => set('previousReading', event.target.value)}
                      inputProps={{ step: '0.01', min: '0' }} helperText="From the last posted fuel entry." />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField fullWidth size="small" type="number" label="Reading (current)" value={form.reading}
                      onChange={(event) => set('reading', event.target.value)}
                      error={Boolean(errors.reading)} helperText={errors.reading || 'Current odometer / meter reading.'}
                      inputProps={{ step: '0.01', min: '0' }} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField fullWidth size="small" label="Driver (optional)" value={form.driver} onChange={(event) => set('driver', event.target.value)} />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Paper variant="outlined" sx={{ p: 2, height: '100%' }}>
                      <Typography variant="caption" color="text.secondary">Fuel consumption</Typography>
                      <Typography variant="h6" sx={{ fontWeight: 700 }}>
                        {consumption !== null ? `${consumption.toFixed(2)} km/L` : '—'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                        Distance travelled: {current > previous ? `${(current - previous).toFixed(2)} km` : '0.00 km'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                        Mileage: {consumption !== null ? `${consumption.toFixed(2)} km/L` : 'N/A'}
                      </Typography>
                    </Paper>
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <TextField fullWidth size="small" label="Narration" value={form.narration}
                      onChange={(event) => set('narration', event.target.value)} multiline minRows={3}
                      placeholder="Purpose of the purchase, bill details, etc." />
                  </Grid>
                </Grid>
              </SectionCard>

              <Paper variant="outlined" sx={{ p: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                <Button variant="contained" startIcon={isSaving ? <CircularProgress size={14} color="inherit" /> : <Save size={16} />}
                  onClick={() => void save()} disabled={isSaving || (editId ? !caps.canEditFuel : !caps.canCreateFuel)}>
                  {editId ? 'UPDATE' : 'SAVE'}
                </Button>
                <Button startIcon={<RotateCcw size={16} />} onClick={resetForm} disabled={isSaving}>CLEAR</Button>
                <Button startIcon={<Pencil size={16} />} onClick={() => {
                  if (lastSaved && ['DRAFT', 'PENDING_APPROVAL'].includes(lastSaved.status)) startEdit(lastSaved)
                  else setSnack({ severity: 'info', message: 'Choose a draft or pending voucher from the list to edit.' })
                }} disabled={isSaving}>EDIT</Button>
                <Button startIcon={<XCircle size={16} />} onClick={resetForm} disabled={isSaving}>CANCEL</Button>
              </Paper>
            </Grid>

            <Grid size={{ xs: 12, lg: 4 }}>
              <SectionCard title="Vehicle details & history">
                {selectedVehicle ? (
                  <Stack spacing={1.5}>
                    <Box>
                      <Typography variant="subtitle2">{selectedVehicle.vehicle_number}</Typography>
                      <Typography variant="body2" color="text.secondary">{selectedVehicle.vehicle_name}</Typography>
                    </Box>
                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                      <Chip size="small" variant="outlined" label={selectedVehicle.vehicle_type || 'Vehicle'} />
                      <Chip size="small" variant="outlined" label={selectedVehicle.fuel_type || form.fuelType} />
                    </Stack>
                    <Typography variant="caption" color="text.secondary">Driver: {selectedVehicle.driver_name || '—'}</Typography>
                    <Typography variant="caption" color="text.secondary">Last reading: {selectedVehicle.totals.last_reading || 0}</Typography>
                    <StatCard label="Lifetime fuel cost" value={money(selectedVehicle.totals.total)} />
                    <StatCard label="Litres this FY" value={selectedVehicle.totals.quantity} />
                    <StatCard label="This month" value={money(selectedVehicle.totals.month_total)} />
                    <Typography variant="caption" color="text.secondary">
                      {selectedVehicle.totals.voucher_count} voucher(s) · last fuel on{' '}
                      {selectedVehicle.totals.last_fuel_date ? shortDate(selectedVehicle.totals.last_fuel_date) : '—'}
                    </Typography>
                  </Stack>
                ) : (
                  <Alert severity="info">Search and select a vehicle to see its fuel history.</Alert>
                )}
              </SectionCard>
              <SectionCard title="Posting preview">
                <Typography variant="body2">Debit <strong>{accountRows.find((row) => row.id === form.debitAccountId)?.name || 'Fuel expense account'}</strong> {money(amount)}</Typography>
                <Typography variant="body2" sx={{ mt: 0.5 }}>Credit <strong>{accountRows.find((row) => row.id === form.creditAccountId)?.name || 'Cash / Bank account'}</strong> {money(amount)}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                  Voucher, balanced lines, ledger entries and audit commit in one transaction.
                </Typography>
              </SectionCard>
            </Grid>
          </Grid>
        </>
      )}

      {tab === 'list' && (
        <SectionCard
          title={`Fuel entry vouchers (${total})`}
          action={
            <Stack direction="row" spacing={1}>
              {caps.canExportFuel && <Button size="small" startIcon={<FileSpreadsheet size={14} />} onClick={() => void exportRegister('excel')}>Excel</Button>}
              {caps.canPrintFuel && <Button size="small" startIcon={<FileText size={14} />} onClick={() => void exportRegister('pdf')}>PDF</Button>}
            </Stack>
          }
        >
          <Grid container spacing={1.5} sx={{ mb: 2 }}>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField fullWidth size="small" label="Search voucher / vehicle" value={filters.search}
                onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value, page: 0 }))}
                InputProps={{ startAdornment: <Search size={15} style={{ marginRight: 6 }} /> }} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <IntelliDateField fullWidth size="small" type="date" label="Date from" value={filters.date_from}
                onChange={(event) => setFilters((current) => ({ ...current, date_from: event.target.value, page: 0 }))}
                InputLabelProps={{ shrink: true }} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <IntelliDateField fullWidth size="small" type="date" label="Date to" value={filters.date_to}
                onChange={(event) => setFilters((current) => ({ ...current, date_to: event.target.value, page: 0 }))}
                InputLabelProps={{ shrink: true }} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField select fullWidth size="small" label="Vehicle" value={filters.vehicle_id}
                onChange={(event) => setFilters((current) => ({ ...current, vehicle_id: event.target.value, page: 0 }))}>
                <MenuItem value="">All vehicles</MenuItem>
                {vehicleRows.map((vehicle) => <MenuItem key={vehicle.id} value={vehicle.id}>{vehicleLabel(vehicle)}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField select fullWidth size="small" label="Payment mode" value={filters.payment_mode}
                onChange={(event) => setFilters((current) => ({ ...current, payment_mode: event.target.value, page: 0 }))}>
                <MenuItem value="">All modes</MenuItem>
                {modes.map((mode) => <MenuItem key={mode} value={mode}>{MODE_LABELS[mode] ?? mode.replaceAll('_', ' ')}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField select fullWidth size="small" label="Account" value={filters.account_id}
                onChange={(event) => setFilters((current) => ({ ...current, account_id: event.target.value, page: 0 }))}>
                <MenuItem value="">All accounts</MenuItem>
                {accountRows.map((account) => <MenuItem key={account.id} value={account.id}>{account.name} ({account.code})</MenuItem>)}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField select fullWidth size="small" label="Status" value={filters.status}
                onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value, page: 0 }))}>
                <MenuItem value="">All statuses</MenuItem>
                {['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'POSTED', 'CANCELLED'].map((status) => (
                  <MenuItem key={status} value={status}>{status.replaceAll('_', ' ')}</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField select fullWidth size="small" label="Sort by" value={filters.sort_by}
                onChange={(event) => setFilters((current) => ({ ...current, sort_by: event.target.value, page: 0 }))}>
                <MenuItem value="date">Date</MenuItem>
                <MenuItem value="voucher_no">Voucher number</MenuItem>
                <MenuItem value="amount">Amount</MenuItem>
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField select fullWidth size="small" label="Order" value={filters.sort_dir}
                onChange={(event) => setFilters((current) => ({ ...current, sort_dir: event.target.value, page: 0 }))}>
                <MenuItem value="desc">Descending</MenuItem>
                <MenuItem value="asc">Ascending</MenuItem>
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <Button fullWidth variant="outlined" startIcon={<RotateCcw size={15} />} onClick={() => setFilters(blankListFilters())}>Clear filters</Button>
            </Grid>
          </Grid>
          {list.isError && <ErrorNote error={list.error} />}
          <Box sx={{ overflowX: 'auto' }}>
            <AccountsTable columns={columns} rows={rows} rowKey={(row) => row.id} empty="No fuel entry vouchers match these filters." />
          </Box>
          <TablePagination
            component="div" count={total} page={filters.page}
            onPageChange={(_, page) => setFilters((current) => ({ ...current, page }))}
            rowsPerPage={filters.page_size}
            onRowsPerPageChange={(event) => setFilters((current) => ({ ...current, page_size: Number(event.target.value), page: 0 }))}
            rowsPerPageOptions={[10, 20, 50, 100]}
          />
        </SectionCard>
      )}

      {tab === 'reports' && (
        <>
          <Grid container spacing={2} sx={{ mb: 2, alignItems: 'center' }}>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <IntelliDateField fullWidth size="small" type="date" label="Date from" value={reportFilters.date_from}
                onChange={(event) => setReportFilters((current) => ({ ...current, date_from: event.target.value }))}
                InputLabelProps={{ shrink: true }} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <IntelliDateField fullWidth size="small" type="date" label="Date to" value={reportFilters.date_to}
                onChange={(event) => setReportFilters((current) => ({ ...current, date_to: event.target.value }))}
                InputLabelProps={{ shrink: true }} />
            </Grid>
            <Grid size={{ xs: 12, sm: 12, md: 6 }}>
              <Stack direction="row" spacing={1}>
                <Button variant="outlined" size="small" onClick={() => setReportFilters({ date_from: '', date_to: '' })}>Clear range</Button>
                {caps.canExportFuel && <Button size="small" startIcon={<FileSpreadsheet size={14} />} onClick={() => void exportRegister('excel')}>Export filtered register</Button>}
              </Stack>
            </Grid>
          </Grid>
          {report.isError && <ErrorNote error={report.error} />}
          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}><StatCard label="Total expenditure" value={money(reportData?.summary.total ?? 0)} caption={`${reportData?.summary.count ?? 0} voucher(s)`} color="error.main" /></Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}><StatCard label="Total quantity" value={`${(reportData?.summary.total_quantity ?? 0).toFixed(2)} L`} /></Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}><StatCard label="Average cost / litre" value={money(reportData?.summary.avg_cost_per_litre ?? 0)} /></Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}><StatCard label="Vehicles fueled" value={reportData?.by_vehicle.length ?? 0} /></Grid>
          </Grid>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, md: 6 }}>
              <SectionCard title="Daily fuel expenses">
                <AccountsTable columns={[
                  { key: 'date', header: 'Date', render: (row) => row.date },
                  { key: 'qty', header: 'Qty (L)', align: 'right', render: (row) => row.quantity },
                  { key: 'total', header: 'Amount', align: 'right', render: (row) => money(row.total) },
                ]} rows={reportData?.daily ?? []} rowKey={(row) => row.date} empty="No daily fuel expenses for this range." />
              </SectionCard>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <SectionCard title="Monthly fuel expenses">
                <AccountsTable columns={[
                  { key: 'period', header: 'Month', render: (row) => row.period },
                  { key: 'qty', header: 'Qty (L)', align: 'right', render: (row) => row.quantity },
                  { key: 'total', header: 'Amount', align: 'right', render: (row) => money(row.total) },
                ]} rows={reportData?.monthly ?? []} rowKey={(row) => row.period} empty="No monthly fuel expenses for this range." />
              </SectionCard>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <SectionCard title="Vehicle-wise fuel expenses">
                <AccountsTable columns={[
                  { key: 'vehicle', header: 'Vehicle', render: (row) => `${row.vehicle_number} — ${row.vehicle_name}` },
                  { key: 'qty', header: 'Qty (L)', align: 'right', render: (row) => row.quantity },
                  { key: 'total', header: 'Amount', align: 'right', render: (row) => money(row.total) },
                ]} rows={reportData?.by_vehicle ?? []} rowKey={(row) => row.vehicle_id} empty="No vehicle-wise fuel expenses for this range." />
              </SectionCard>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <SectionCard title="Fuel quantity consumption">
                <AccountsTable columns={[
                  { key: 'vehicle', header: 'Vehicle', render: (row) => row.vehicle_number },
                  { key: 'qty', header: 'Litres', align: 'right', render: (row) => row.quantity },
                  { key: 'count', header: 'Fill-ups', align: 'right', render: (row) => row.count },
                ]} rows={reportData?.by_vehicle ?? []} rowKey={(row) => row.vehicle_id} empty="No consumption data for this range." />
              </SectionCard>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <SectionCard title="Fuel cost report">
                <AccountsTable columns={[
                  { key: 'vehicle', header: 'Vehicle', render: (row) => row.vehicle_number },
                  { key: 'total', header: 'Amount', align: 'right', render: (row) => money(row.total) },
                  { key: 'avg', header: 'Avg / litre', align: 'right', render: (row) => money(row.avg_cost_per_litre) },
                ]} rows={reportData?.by_vehicle ?? []} rowKey={(row) => row.vehicle_id} empty="No cost data for this range." />
              </SectionCard>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <SectionCard title="Payment mode-wise report">
                <AccountsTable columns={[
                  { key: 'mode', header: 'Mode', render: (row) => MODE_LABELS[row.payment_mode] ?? row.payment_mode },
                  { key: 'count', header: 'Vouchers', align: 'right', render: (row) => row.count },
                  { key: 'total', header: 'Amount', align: 'right', render: (row) => money(row.total) },
                ]} rows={reportData?.by_payment_mode ?? []} rowKey={(row) => row.payment_mode} empty="No payment mode data for this range." />
              </SectionCard>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <SectionCard title="Fuel expense ledger report">
                <AccountsTable columns={[
                  { key: 'date', header: 'Date', render: (row) => shortDate(row.date) },
                  { key: 'voucher', header: 'Voucher', render: (row) => row.voucher_no },
                  { key: 'account', header: 'Account', render: (row) => row.account },
                  { key: 'head', header: 'Head', render: (row) => row.head },
                  { key: 'debit', header: 'Debit', align: 'right', render: (row) => money(row.debit) },
                  { key: 'credit', header: 'Credit', align: 'right', render: (row) => money(row.credit) },
                ]} rows={reportData?.ledger ?? []} rowKey={(row) => `${row.id}-${row.debit}-${row.credit}`} empty="No fuel ledger entries for this institution." />
              </SectionCard>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <SectionCard title="Recent fuel entries">
                <AccountsTable columns={[
                  { key: 'date', header: 'Date', render: (row) => shortDate(row.date) },
                  { key: 'vehicle', header: 'Vehicle', render: (row) => `${row.vehicle_number} — ${row.vehicle_name}` },
                  { key: 'qty', header: 'Qty (L)', align: 'right', render: (row) => row.quantity },
                  { key: 'amount', header: 'Amount', align: 'right', render: (row) => money(row.amount) },
                  { key: 'reading', header: 'Reading', align: 'right', render: (row) => row.reading },
                  { key: 'status', header: 'Status', render: (row) => <StatusChip status={row.status} /> },
                ]} rows={reportData?.recent ?? []} rowKey={(row) => row.id} empty="No recent fuel entries." />
              </SectionCard>
            </Grid>
          </Grid>
        </>
      )}

      <Dialog aria-labelledby="dialog-title-1" open={Boolean(cancelTarget)} onClose={() => setCancelTarget(null)} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-1">Cancel {cancelTarget?.voucher_no}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Cancelling reverses the ledger entries and voids the linked fuel entry. This cannot be undone.
          </Typography>
          <TextField fullWidth size="small" label="Reason" value={cancelReason}
            onChange={(event) => setCancelReason(event.target.value)} multiline minRows={2} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCancelTarget(null)}>Close</Button>
          <Button color="error" variant="contained" onClick={() => void performCancel()} disabled={Boolean(busyRow)}>Cancel voucher</Button>
        </DialogActions>
      </Dialog>

      {snack && <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />}
    </Box>
  )
}

export default FuelEntry
