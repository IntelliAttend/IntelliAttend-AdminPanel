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
  Divider,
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
import {
  accountsApi,
  openBlob,
  saveBlob,
} from '../api'
import {
  useAccountsCapabilities,
  useAccountsDashboard,
  useAccountsList,
  useAccountsSettings,
  useCancelVehicleExpenseVoucher,
  useCreateVehicleExpenseVoucher,
  useNextVoucherNumber,
  useUpdateVehicleExpenseVoucher,
  useVehicleExpenseConfig,
  useVehicleExpenseReport,
  useVoucher,
  useVoucherParties,
  useVouchers,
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
import type { Account, PartySuggestion, Voucher, VoucherDetail } from '../types'

const BANK_MODES = new Set(['BANK_TRANSFER', 'CHEQUE', 'UPI', 'NEFT', 'RTGS'])
const MODE_LABELS: Record<string, string> = {
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank Transfer',
  CHEQUE: 'Cheque',
  UPI: 'UPI',
  NEFT: 'NEFT',
  RTGS: 'RTGS',
  OTHER: 'Other',
}
const todayIso = () => new Date().toISOString().slice(0, 10)

const ERROR_TEXT: Record<string, string> = {
  VEHICLE_NOT_FOUND: 'The selected vehicle no longer exists.',
  VEHICLE_INACTIVE: 'This vehicle is inactive. Choose another vehicle.',
  VEHICLE_REQUIRED: 'Select a vehicle.',
  INVALID_VEHICLE_CATEGORY: 'Choose a valid expense category.',
  INVALID_EXPENSE_ACCOUNT: 'The expense account must be an active account under an expense head.',
  ACCOUNT_HEAD_MISMATCH: 'The ledger account does not belong to the selected expense head.',
  PARTY_REQUIRED: 'Payment To is required.',
  INVALID_AMOUNT: 'Enter an amount greater than zero.',
  INVALID_PAYMENT_MODE: 'This payment mode is not enabled for the institution.',
  PAYMENT_MODE_ACCOUNT_MISMATCH: 'Choose a cash account for cash and a bank account for bank modes.',
  INVALID_VOUCHER_ACCOUNT: 'The selected account is not active or does not belong to this institution.',
  DATE_OUTSIDE_FINANCIAL_YEAR: 'The date is outside the active financial year.',
  DATE_OUTSIDE_ALLOWED_PERIOD: 'The date is older than the allowed back-dating period.',
  FUTURE_DATE_NOT_ALLOWED: 'Future dates are not allowed.',
  PAST_DATE_NOT_ALLOWED: 'Past-dated vouchers are disabled in Accounts Settings.',
  VOUCHER_NOT_EDITABLE: 'Only draft or pending vouchers can be edited. Cancel a posted voucher and re-enter it.',
  DUPLICATE_VOUCHER_NUMBER: 'The voucher number was taken by another entry. Save again.',
  CHEQUE_NO_REQUIRED: 'Cheque number is required for cheque payments.',
  INVALID_CHEQUE_NO: 'Cheque number must be 60 characters or fewer.',
  INVALID_BANK_NAME: 'Bank name must be 150 characters or fewer.',
  DUPLICATE_CHEQUE: 'This cheque number is already recorded on another voucher.',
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
  category: string
  headId: string
  accountId: string
  cashAccountId: string
  mode: string
  amount: string
  narration: string
  reference: string
  driver: string
}

const blankForm = (): FormState => ({
  vehicleId: '',
  date: todayIso(),
  party: '',
  category: 'FUEL',
  headId: '',
  accountId: '',
  cashAccountId: '',
  mode: 'CASH',
  amount: '',
  narration: '',
  reference: '',
  driver: '',
})

const vehicleLabel = (vehicle: { vehicle_number: string; vehicle_name: string; vehicle_type?: string | null }) =>
  `${vehicle.vehicle_number} — ${vehicle.vehicle_name}${vehicle.vehicle_type ? ` (${vehicle.vehicle_type})` : ''}`

interface ManageFilters {
  search: string
  date_from: string
  date_to: string
  payment_mode: string
  vehicle_id: string
  expense_category: string
  account_id: string
  status: string
  sort_by: string
  sort_dir: string
  page: number
  page_size: number
}

const blankFilters = (): ManageFilters => ({
  search: '',
  date_from: '',
  date_to: '',
  payment_mode: '',
  vehicle_id: '',
  expense_category: '',
  account_id: '',
  status: '',
  sort_by: 'date',
  sort_dir: 'desc',
  page: 0,
  page_size: 20,
})

const VehicleExpensesEntry: React.FC = () => {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const editId = params.get('edit') ?? ''
  const tabParam = params.get('tab')
  const tab = tabParam === 'manage' || tabParam === 'reports' ? tabParam : 'entry'

  const caps = useAccountsCapabilities()
  const config = useVehicleExpenseConfig()
  const accounts = useAccountsList()
  const nextNumber = useNextVoucherNumber('PAYMENT', todayIso())
  const settings = useAccountsSettings()
  const editVoucher = useVoucher(editId || undefined)
  const create = useCreateVehicleExpenseVoucher()
  const update = useUpdateVehicleExpenseVoucher()
  const cancelVoucher = useCancelVehicleExpenseVoucher()

  const [form, setForm] = useState<FormState>(blankForm)
  const [partySearch, setPartySearch] = useState('')
  const parties = useVoucherParties(partySearch)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)
  const [saving, setSaving] = useState(false)
  const [lastSaved, setLastSaved] = useState<VoucherDetail | null>(null)
  const [vehicleSearch, setVehicleSearch] = useState('')
  const idempotency = useRef<string>(newId())
  const prefilled = useRef<string>('')

  const [filters, setFilters] = useState<ManageFilters>(blankFilters)
  const [cancelTarget, setCancelTarget] = useState<Voucher | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [busyRow, setBusyRow] = useState('')
  const [reportFilters, setReportFilters] = useState({ date_from: '', date_to: '' })

  const configData = config.data
  const vehicleRows = useMemo(() => configData?.vehicles ?? [], [configData])
  const accountRows = useMemo(
    () => (accounts.data ?? []).filter((account) => account.is_active),
    [accounts.data],
  )
  const cashBankAccounts = useMemo(
    () => accountRows.filter((account) => account.account_type === 'CASH' || account.account_type === 'BANK'),
    [accountRows],
  )
  const cashOptions = useMemo(
    () =>
      cashBankAccounts.filter((account) =>
        form.mode === 'CASH'
          ? account.account_type === 'CASH'
          : BANK_MODES.has(form.mode)
            ? account.account_type === 'BANK'
            : true,
      ),
    [cashBankAccounts, form.mode],
  )
  const categoryRows = configData?.categories ?? []
  const selectedCategory = categoryRows.find((row) => row.value === form.category) ?? null
  const selectedVehicle = vehicleRows.find((vehicle) => vehicle.id === form.vehicleId) ?? null
  const selectedAccount = accountRows.find((account) => account.id === form.accountId) ?? null
  const partyOptions: PartySuggestion[] = parties.data ?? []
  const modes = configData?.payment_modes ?? []

  const filteredVehicles = useMemo(() => {
    const term = vehicleSearch.trim().toLowerCase()
    if (!term) return vehicleRows
    return vehicleRows.filter((vehicle) =>
      [vehicle.vehicle_number, vehicle.vehicle_name, vehicle.vehicle_type ?? '', vehicle.driver_name ?? '']
        .join(' ')
        .toLowerCase()
        .includes(term),
    )
  }, [vehicleRows, vehicleSearch])

  const changeTab = (next: string) => {
    const nextParams = new URLSearchParams(params)
    if (next === 'entry') nextParams.delete('tab')
    else nextParams.set('tab', next)
    setParams(nextParams)
  }

  // Seed defaults once the DB-backed config arrives.
  useEffect(() => {
    if (!configData || editId || prefilled.current) return
    setForm((current) => {
      const next = { ...current }
      if (!next.accountId && selectedCategory?.account_id) {
        next.accountId = selectedCategory.account_id
        next.headId = selectedCategory.head_id ?? ''
      }
      if (!next.cashAccountId) {
        next.cashAccountId =
          next.mode === 'CASH'
            ? configData.default_cash_account_id ?? cashBankAccounts.find((a) => a.account_type === 'CASH')?.id ?? ''
            : configData.default_bank_account_id ?? cashBankAccounts.find((a) => a.account_type === 'BANK')?.id ?? ''
      }
      return next
    })
  }, [cashBankAccounts, configData, editId, selectedCategory])

  // Keep the expense account compatible when the category changes.
  useEffect(() => {
    if (!selectedCategory || editId) return
    setForm((current) => {
      const account = accountRows.find((row) => row.id === current.accountId)
      if (account && (!selectedCategory.head_id || account.head_id === selectedCategory.head_id)) {
        return current
      }
      return {
        ...current,
        headId: selectedCategory.head_id ?? current.headId,
        accountId: selectedCategory.account_id ?? '',
      }
    })
  }, [accountRows, editId, selectedCategory])

  // Keep the cash/bank account compatible with the selected payment mode.
  useEffect(() => {
    if (editId) return
    setForm((current) => {
      const selected = cashBankAccounts.find((row) => row.id === current.cashAccountId)
      if (!selected) return current
      const valid =
        current.mode === 'CASH'
          ? selected.account_type === 'CASH'
          : BANK_MODES.has(current.mode)
            ? selected.account_type === 'BANK'
            : true
      if (valid) return current
      const replacement = cashOptions[0]
      return { ...current, cashAccountId: replacement?.id ?? '' }
    })
  }, [cashBankAccounts, cashOptions, editId, form.mode])

  // Prefill a draft/pending voucher for editing.
  useEffect(() => {
    if (!editId || !editVoucher.data || prefilled.current === editId) return
    const detail = editVoucher.data
    const business =
      detail.lines.find(
        (line) => line.account_type !== 'CASH' && line.account_type !== 'BANK',
      ) ?? detail.lines[0]
    const cashLine =
      detail.lines.find(
        (line) => line.account_id !== business?.account_id && ['CASH', 'BANK'].includes(line.account_type ?? ''),
      ) ?? detail.lines.find((line) => line.account_id !== business?.account_id)
    const next: FormState = {
      vehicleId: detail.vehicle?.vehicle_id ?? '',
      date: detail.voucher_date.slice(0, 10),
      party: detail.party_name ?? '',
      category: detail.vehicle?.category ?? 'OTHER',
      headId: business?.head_id ?? '',
      accountId: business?.account_id ?? '',
      cashAccountId: cashLine?.account_id ?? '',
      mode: detail.payment_mode || 'CASH',
      amount: String(detail.total_debit),
      narration: detail.description ?? '',
      reference: detail.reference_no ?? '',
      driver: detail.vehicle?.driver_name ?? '',
    }
    setForm(next)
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
    // One setParams call: a follow-up changeTab() would rebuild from the
    // stale `params` closure and drop the edit query param.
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
    if (!form.category) next.category = 'Choose an expense category.'
    if (!form.accountId) next.accountId = 'Choose an expense account.'
    if (!form.cashAccountId) next.cashAccountId = 'Choose a cash or bank account.'
    const amount = Number(form.amount)
    if (!form.amount || !Number.isFinite(amount) || amount <= 0) next.amount = 'Enter an amount greater than zero.'
    if (modeRequiresCheque(form.mode) && !form.reference.trim()) {
      next.reference = 'Enter the cheque / reference number for this payment mode.'
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const payload = (): import('../types').VehicleExpenseEntryPayload => ({
    voucher_no: !editId && settings.data?.voucher_number_mode === 'MANUAL'
      ? nextNumber.data?.voucher_no
      : undefined,
    voucher_date: form.date,
    party_name: form.party.trim(),
    head_id: form.headId || selectedCategory?.head_id || '',
    account_id: form.accountId,
    cash_account_id: form.cashAccountId,
    payment_mode: form.mode,
    amount: form.amount,
    narration: form.narration.trim(),
    reference_no: form.reference.trim() || undefined,
    idempotency_key: editId ? undefined : idempotency.current,
    vehicle_expense: {
      vehicle_id: form.vehicleId,
      category: form.category,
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
      if (saved.duplicate) {
        setSnack({ severity: 'info', message: `Voucher ${saved.voucher_no} was already saved.` })
      } else {
        setSnack({
          severity: 'success',
          message: `${editId ? 'Updated' : 'Saved'} ${saved.voucher_no} — ${money(saved.total_debit)} posted to the ledger.`,
        })
      }
      if (!editId) {
        idempotency.current = newId()
        setForm({
          ...blankForm(),
          category: form.category,
          accountId: form.accountId,
          headId: form.headId,
          mode: form.mode,
          cashAccountId: form.cashAccountId,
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
      await cancelVoucher.mutateAsync({ id: cancelTarget.id, reason: cancelReason.trim() || 'Cancelled by user' })
      setSnack({ severity: 'success', message: `${cancelTarget.voucher_no} cancelled and ledger reversed.` })
      setCancelTarget(null)
      setCancelReason('')
    } catch (error) {
      setSnack({ severity: 'error', message: apiMessage(error) })
    } finally {
      setBusyRow('')
    }
  }

  const voucherQuery = useMemo(
    () => ({
      source_domain: 'VEHICLE_EXPENSE',
      search: filters.search,
      date_from: filters.date_from,
      date_to: filters.date_to,
      payment_mode: filters.payment_mode,
      vehicle_id: filters.vehicle_id,
      expense_category: filters.expense_category,
      account_id: filters.account_id,
      voucher_status: filters.status,
      sort_by: filters.sort_by,
      sort_dir: filters.sort_dir,
      page: filters.page + 1,
      page_size: filters.page_size,
    }),
    [filters],
  )
  const vouchers = useVouchers(voucherQuery)
  const rows = vouchers.data?.items ?? []
  const total = vouchers.data?.total ?? 0
  const report = useVehicleExpenseReport(reportFilters)
  const dashboard = useAccountsDashboard(reportFilters)

  const reportData = report.data
  const vehicleTotals = dashboard.data?.vehicle_expenses

  const exportRegister = async (format: 'excel' | 'pdf') => {
    try {
      const blob = await accountsApi.vehicleExpenseExport(format, voucherQuery)
      const name = `Vehicle_Expenses.${format === 'excel' ? 'xlsx' : 'pdf'}`
      if (format === 'excel') saveBlob(blob, name)
      else openBlob(blob)
    } catch (error) {
      setSnack({ severity: 'error', message: apiMessage(error) })
    }
  }

  const downloadVoucher = async (row: Voucher, kind: 'pdf' | 'excel') => {
    setBusyRow(row.id)
    try {
      const blob =
        kind === 'pdf'
          ? await accountsApi.vehicleExpenseVoucherPdf(row.id)
          : await accountsApi.vehicleExpenseVoucherExcel(row.id)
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
    {
      key: 'sno',
      header: 'S.No',
      minWidth: 60,
      render: () => null,
    },
    {
      key: 'voucher_no',
      header: 'Voucher Number',
      minWidth: 120,
      render: (row) => (
        <Button size="small" onClick={() => navigate(`/dashboard/accounts/vouchers/${row.id}`)}>
          {row.voucher_no}
        </Button>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      minWidth: 110,
      render: (row) => shortDate(row.voucher_date),
    },
    {
      key: 'vehicle_number',
      header: 'Vehicle Number',
      minWidth: 130,
      render: (row) => row.vehicle_number ?? '—',
    },
    {
      key: 'vehicle_name',
      header: 'Vehicle Name',
      minWidth: 150,
      render: (row) => row.vehicle_name ?? '—',
    },
    { key: 'party', header: 'Payment To', minWidth: 140, render: (row) => row.party_name ?? '—' },
    {
      key: 'head',
      header: 'Expense Account',
      minWidth: 160,
      render: (row) => row.head_name ?? row.account_name ?? '—',
    },
    {
      key: 'mode',
      header: 'Payment Mode',
      minWidth: 130,
      render: (row) => MODE_LABELS[row.payment_mode] ?? row.payment_mode.replaceAll('_', ' '),
    },
    {
      key: 'bank',
      header: 'Cash/Bank Account',
      minWidth: 160,
      render: (row) => row.bank_account_name ?? row.credit_account_name ?? '—',
    },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      minWidth: 110,
      render: (row) => money(row.total_debit),
    },
    {
      key: 'narration',
      header: 'Narration',
      minWidth: 180,
      render: (row) => row.description ?? '—',
    },
    {
      key: 'created_by',
      header: 'Created By',
      minWidth: 130,
      render: (row) => row.created_by_name ?? row.created_by ?? '—',
    },
    { key: 'status', header: 'Status', minWidth: 110, render: (row) => <StatusChip status={row.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      minWidth: 260,
      render: (row) => (
        <Stack direction="row" spacing={0.5}>
          <Tooltip title="View">
            <IconButton
              size="small"
              aria-label={`View ${row.voucher_no}`}
              onClick={() => navigate(`/dashboard/accounts/vouchers/${row.id}`)}
            >
              <FileText size={15} />
            </IconButton>
          </Tooltip>
          {caps.canEditVehicleExpense && ['DRAFT', 'PENDING_APPROVAL'].includes(row.status) && (
            <Tooltip title="Edit">
              <IconButton
                size="small"
                aria-label={`Edit ${row.voucher_no}`}
                onClick={() => startEdit(row)}
              >
                <Pencil size={15} />
              </IconButton>
            </Tooltip>
          )}
          {caps.canPrintVehicleExpense && (
            <Tooltip title="Print">
              <IconButton
                size="small"
                aria-label={`Print ${row.voucher_no}`}
                disabled={busyRow === row.id}
                onClick={() => void downloadVoucher(row, 'pdf')}
              >
                <Printer size={15} />
              </IconButton>
            </Tooltip>
          )}
          {caps.canExportVehicleExpense && (
            <>
              <Tooltip title="Download PDF">
                <IconButton
                  size="small"
                  aria-label={`Download PDF ${row.voucher_no}`}
                  disabled={busyRow === row.id}
                  onClick={() => void downloadVoucher(row, 'pdf')}
                >
                  <Download size={15} />
                </IconButton>
              </Tooltip>
              <Tooltip title="Download Excel">
                <IconButton
                  size="small"
                  aria-label={`Download Excel ${row.voucher_no}`}
                  disabled={busyRow === row.id}
                  onClick={() => void downloadVoucher(row, 'excel')}
                >
                  <FileSpreadsheet size={15} />
                </IconButton>
              </Tooltip>
            </>
          )}
          {caps.canCancelVehicleExpense && row.status !== 'CANCELLED' && (
            <Tooltip title="Cancel voucher">
              <IconButton
                size="small"
                aria-label={`Cancel ${row.voucher_no}`}
                onClick={() => setCancelTarget(row)}
              >
                <XCircle size={15} />
              </IconButton>
            </Tooltip>
          )}
        </Stack>
      ),
    },
  ]
  // AccountsTable's render signature has no index; inject S.No via a closure map.
  const tableRows = rows.map((row, index) => ({ ...row, _sno: filters.page * filters.page_size + index + 1 }))
  const tableColumns: Array<Column<Voucher & { _sno: number }>> = columns.map((column) =>
    column.key === 'sno'
      ? { ...column, render: (row: Voucher & { _sno: number }) => row._sno }
      : { ...column, render: (row: Voucher & { _sno: number }) => column.render(row) },
  )

  const hasVehicleError = Boolean(errors.vehicleId)
  const isSaving = saving || create.isPending || update.isPending

  return (
    <Box>
      <PageHeader
        title="Vehicle Expenses"
        subtitle="Record fuel, maintenance, insurance and repair expenses against a vehicle and post them straight to the ledger."
        actions={
          <>
            <Button startIcon={<RefreshCw size={15} />} onClick={() => { void config.refetch(); void vouchers.refetch(); void report.refetch(); void dashboard.refetch() }}>
              Refresh
            </Button>
            {caps.canExportVehicleExpense && (
              <Button startIcon={<FileSpreadsheet size={15} />} onClick={() => void exportRegister('excel')}>
                Export Excel
              </Button>
            )}
            {caps.canPrintVehicleExpense && (
              <Button startIcon={<FileText size={15} />} onClick={() => void exportRegister('pdf')}>
                Export PDF
              </Button>
            )}
          </>
        }
      />

      <Paper variant="outlined" sx={{ mb: 2 }}>
        <Stack direction="row" spacing={1} sx={{ px: 2, pt: 1.5 }}>
          {[
            ['entry', 'Expense Entry'],
            ['manage', 'Manage Vouchers'],
            ['reports', 'Reports & Dashboard'],
          ].map(([value, label]) => (
            <Button
              key={value}
              onClick={() => changeTab(value)}
              variant={tab === value ? 'contained' : 'text'}
              size="small"
            >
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
              action={
                <Button color="inherit" size="small" onClick={() => navigate(`/dashboard/accounts/vouchers/${lastSaved.id}`)}>
                  View {lastSaved.voucher_no}
                </Button>
              }
            >
              Vehicle expense {lastSaved.voucher_no} saved — {money(lastSaved.total_debit)} posted to the ledger.
            </Alert>
          )}
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, lg: 8 }}>
              <SectionCard title="1. Vehicle & Expense">
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Autocomplete
                      options={filteredVehicles}
                      value={selectedVehicle ?? null}
                      loading={config.isLoading}
                      inputValue={vehicleSearch}
                      onInputChange={(_, value, reason) => {
                        setVehicleSearch(value)
                        if (reason === 'clear') set('vehicleId', '')
                      }}
                      onChange={(_, value) => {
                        set('vehicleId', value?.id ?? '')
                        setVehicleSearch(value ? vehicleLabel(value) : '')
                        if (value?.driver_name) set('driver', value.driver_name)
                      }}
                      getOptionLabel={vehicleLabel}
                      isOptionEqualToValue={(option, value) => option.id === value.id}
                      disabled={isSaving}
                      renderInput={(props) => (
                        <TextField
                          {...props}
                          size="small"
                          label="Vehicle"
                          placeholder="Search by number, name, type or driver"
                          error={hasVehicleError}
                          helperText={
                            errors.vehicleId ||
                            'Search vehicle number, name, type or driver details.'
                          }
                        />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      select
                      fullWidth
                      size="small"
                      label="Expense Category"
                      value={form.category}
                      onChange={(event) => set('category', event.target.value)}
                      disabled={isSaving}
                      helperText={selectedCategory?.label ?? 'Categories are configured in the chart of accounts.'}
                    >
                      {categoryRows.map((row) => (
                        <MenuItem key={row.value} value={row.value}>
                          {row.label}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Autocomplete
                      options={configData?.expense_accounts ?? []}
                      value={
                        (configData?.expense_accounts ?? []).find((row) => row.id === form.accountId) ?? null
                      }
                      getOptionLabel={(option) => `${option.name} (${option.code})`}
                      isOptionEqualToValue={(option, value) => option.id === value.id}
                      onChange={(_, value) => {
                        set('accountId', value?.id ?? '')
                        set('headId', value?.head_id ?? '')
                      }}
                      disabled={isSaving}
                      renderInput={(props) => (
                        <TextField
                          {...props}
                          size="small"
                          label="Expense Account"
                          error={Boolean(errors.accountId)}
                          helperText={errors.accountId || 'Active expense accounts from the chart of accounts.'}
                        />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Driver (optional)"
                      value={form.driver}
                      onChange={(event) => set('driver', event.target.value)}
                      disabled={isSaving}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <IntelliDateField
                      fullWidth
                      size="small"
                      type="date"
                      label="Date"
                      value={form.date}
                      onChange={(event) => set('date', event.target.value)}
                      disabled={isSaving}
                      error={Boolean(errors.date)}
                      helperText={
                        errors.date ||
                        (configData
                          ? configData.allow_past_dates
                            ? `Past dates allowed up to ${configData.past_date_limit_days || 'unlimited'} days • future dates blocked`
                            : 'Past and future dates are blocked in Accounts Settings'
                          : undefined)
                      }
                      InputLabelProps={{ shrink: true }}
                      inputProps={{
                        max: todayIso(),
                        min:
                          configData?.allow_past_dates && configData.past_date_limit_days > 0
                            ? new Date(Date.now() - configData.past_date_limit_days * 86400000)
                                .toISOString()
                                .slice(0, 10)
                            : todayIso(),
                      }}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Voucher Number"
                      value={
                        editId
                          ? editVoucher.data?.voucher_no ?? '—'
                          : nextNumber.data?.voucher_no ?? (nextNumber.isLoading ? 'Generating…' : '—')
                      }
                      InputProps={{
                        readOnly: true,
                        endAdornment: (
                          <IconButton size="small" aria-label="Refresh voucher number" onClick={() => void nextNumber.refetch()} disabled={Boolean(editId)}>
                            <RefreshCw size={14} />
                          </IconButton>
                        ),
                      }}
                      helperText={editId ? 'Voucher number is fixed after creation.' : 'Final number is assigned on save.'}
                    />
                  </Grid>
                </Grid>
              </SectionCard>

              <SectionCard title="2. Payment Information">
                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Autocomplete
                      freeSolo
                      options={partyOptions}
                      inputValue={form.party}
                      loading={parties.isLoading}
                      getOptionLabel={(option) => (typeof option === 'string' ? option : option.name)}
                      onInputChange={(_, value, reason) => {
                        set('party', value)
                        if (reason === 'input' || reason === 'clear') setPartySearch(value)
                      }}
                      onChange={(_, value) => {
                        const name = typeof value === 'string' ? value : value?.name ?? ''
                        set('party', name)
                        setPartySearch(name)
                      }}
                      disabled={isSaving}
                      renderInput={(props) => (
                        <TextField
                          {...props}
                          size="small"
                          label="Payment To"
                          placeholder="Choose from history or type a new name"
                          error={Boolean(errors.party)}
                          helperText={errors.party || 'Settings parties appear first, then previously used payees.'}
                        />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      select
                      fullWidth
                      size="small"
                      label="Payment Mode"
                      value={form.mode}
                      onChange={(event) => set('mode', event.target.value)}
                      disabled={isSaving}
                    >
                      {modes.map((mode) => (
                        <MenuItem key={mode} value={mode}>
                          {MODE_LABELS[mode] ?? mode.replaceAll('_', ' ')}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Autocomplete
                      options={cashOptions}
                      value={cashBankAccounts.find((row) => row.id === form.cashAccountId) ?? null}
                      getOptionLabel={(option: Account) =>
                        `${option.name}${option.bank_name ? ` — ${option.bank_name}` : ''} (${option.code})`
                      }
                      isOptionEqualToValue={(option, value) => option.id === value.id}
                      onChange={(_, value) => set('cashAccountId', value?.id ?? '')}
                      disabled={isSaving}
                      renderInput={(props) => (
                        <TextField
                          {...props}
                          size="small"
                          label="Cash / Bank Account"
                          error={Boolean(errors.cashAccountId)}
                          helperText={errors.cashAccountId || 'Filtered by the selected payment mode.'}
                        />
                      )}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Reference No. (optional)"
                      value={form.reference}
                      onChange={(event) => set('reference', event.target.value)}
                      placeholder="Cheque / UTR / bill number"
                      error={Boolean(errors.reference)}
                      helperText={errors.reference}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <TextField
                      fullWidth
                      size="small"
                      type="number"
                      label="Amount"
                      value={form.amount}
                      onChange={(event) => set('amount', event.target.value)}
                      disabled={isSaving}
                      error={Boolean(errors.amount)}
                      helperText={errors.amount || 'Enter a decimal amount greater than zero.'}
                      inputProps={{ step: '0.01', min: '0.01' }}
                    />
                  </Grid>
                  <Grid size={{ xs: 12 }}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Narration"
                      value={form.narration}
                      onChange={(event) => set('narration', event.target.value)}
                      disabled={isSaving}
                      multiline
                      minRows={3}
                      placeholder="Purpose of the expense, bill details, etc."
                    />
                  </Grid>
                </Grid>
              </SectionCard>

              <Paper variant="outlined" sx={{ p: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                <Button
                  variant="contained"
                  startIcon={isSaving ? <CircularProgress size={14} color="inherit" /> : <Save size={16} />}
                  onClick={() => void save()}
                  disabled={isSaving || (editId ? !caps.canEditVehicleExpense : !caps.canCreateVehicleExpense)}
                >
                  {editId ? 'UPDATE' : 'SAVE'}
                </Button>
                <Button startIcon={<RotateCcw size={16} />} onClick={resetForm} disabled={isSaving}>
                  CLEAR
                </Button>
                <Button
                  startIcon={<Pencil size={16} />}
                  onClick={() => {
                    if (lastSaved && ['DRAFT', 'PENDING_APPROVAL'].includes(lastSaved.status)) startEdit(lastSaved)
                    else setSnack({ severity: 'info', message: 'Choose a draft or pending voucher from Manage Vouchers to edit.' })
                  }}
                  disabled={isSaving}
                >
                  EDIT
                </Button>
                <Button startIcon={<XCircle size={16} />} onClick={resetForm} disabled={isSaving}>
                  CANCEL
                </Button>
              </Paper>
            </Grid>

            <Grid size={{ xs: 12, lg: 4 }}>
              <SectionCard title="Vehicle history">
                {selectedVehicle ? (
                  <Stack spacing={1.5}>
                    <Box>
                      <Typography variant="subtitle2">{selectedVehicle.vehicle_number}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {selectedVehicle.vehicle_name}
                      </Typography>
                    </Box>
                    <Chip size="small" variant="outlined" label={selectedVehicle.vehicle_type || 'Vehicle'} />
                    <Typography variant="caption" color="text.secondary">
                      Driver: {selectedVehicle.driver_name || '—'}
                    </Typography>
                    <Divider />
                    <StatCard label="Lifetime expenses" value={money(selectedVehicle.totals.total)} />
                    <StatCard label="This month" value={money(selectedVehicle.totals.month_total)} />
                    <StatCard label="This financial year" value={money(selectedVehicle.totals.year_total)} />
                    <Typography variant="caption" color="text.secondary">
                      {selectedVehicle.totals.voucher_count} voucher(s) • last expense{' '}
                      {selectedVehicle.totals.last_expense_date
                        ? shortDate(selectedVehicle.totals.last_expense_date)
                        : '—'}
                    </Typography>
                  </Stack>
                ) : (
                  <Alert severity="info">Search and select a vehicle to see its expense history.</Alert>
                )}
              </SectionCard>
              <SectionCard title="Posting preview">
                <Typography variant="body2">
                  Debit <strong>{selectedAccount?.name || 'Expense account'}</strong> {money(Number(form.amount) || 0)}
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.5 }}>
                  Credit{' '}
                  <strong>
                    {cashBankAccounts.find((row) => row.id === form.cashAccountId)?.name || 'Cash / Bank account'}
                  </strong>{' '}
                  {money(Number(form.amount) || 0)}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
                  Both lines and the ledger entries commit in one transaction.
                </Typography>
              </SectionCard>
            </Grid>
          </Grid>
        </>
      )}

      {tab === 'manage' && (
        <>
          <SectionCard
            title={`Vehicle expense vouchers (${total})`}
            action={
              <Stack direction="row" spacing={1}>
                {caps.canExportVehicleExpense && (
                  <Button size="small" startIcon={<FileSpreadsheet size={14} />} onClick={() => void exportRegister('excel')}>
                    Excel
                  </Button>
                )}
                {caps.canPrintVehicleExpense && (
                  <Button size="small" startIcon={<FileText size={14} />} onClick={() => void exportRegister('pdf')}>
                    PDF
                  </Button>
                )}
              </Stack>
            }
          >
            <Grid container spacing={1.5} sx={{ mb: 2 }}>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <TextField
                  fullWidth
                  size="small"
                  label="Search voucher / vehicle"
                  value={filters.search}
                  onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value, page: 0 }))}
                  InputProps={{ startAdornment: <Search size={15} style={{ marginRight: 6 }} /> }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <IntelliDateField
                  fullWidth
                  size="small"
                  type="date"
                  label="Date from"
                  value={filters.date_from}
                  onChange={(event) => setFilters((current) => ({ ...current, date_from: event.target.value, page: 0 }))}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 3 }}>
                <IntelliDateField
                  fullWidth
                  size="small"
                  type="date"
                  label="Date to"
                  value={filters.date_to}
                  onChange={(event) => setFilters((current) => ({ ...current, date_to: event.target.value, page: 0 }))}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Vehicle"
                  value={filters.vehicle_id}
                  onChange={(event) => setFilters((current) => ({ ...current, vehicle_id: event.target.value, page: 0 }))}
                >
                  <MenuItem value="">All vehicles</MenuItem>
                  {vehicleRows.map((vehicle) => (
                    <MenuItem key={vehicle.id} value={vehicle.id}>
                      {vehicleLabel(vehicle)}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Payment mode"
                  value={filters.payment_mode}
                  onChange={(event) => setFilters((current) => ({ ...current, payment_mode: event.target.value, page: 0 }))}
                >
                  <MenuItem value="">All modes</MenuItem>
                  {modes.map((mode) => (
                    <MenuItem key={mode} value={mode}>
                      {MODE_LABELS[mode] ?? mode.replaceAll('_', ' ')}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Category"
                  value={filters.expense_category}
                  onChange={(event) => setFilters((current) => ({ ...current, expense_category: event.target.value, page: 0 }))}
                >
                  <MenuItem value="">All categories</MenuItem>
                  {categoryRows.map((row) => (
                    <MenuItem key={row.value} value={row.value}>
                      {row.label}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Status"
                  value={filters.status}
                  onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value, page: 0 }))}
                >
                  <MenuItem value="">All statuses</MenuItem>
                  {['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'POSTED', 'CANCELLED'].map((status) => (
                    <MenuItem key={status} value={status}>
                      {status.replaceAll('_', ' ')}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Sort by"
                  value={filters.sort_by}
                  onChange={(event) => setFilters((current) => ({ ...current, sort_by: event.target.value, page: 0 }))}
                >
                  {[
                    ['date', 'Date'],
                    ['voucher_no', 'Voucher number'],
                    ['amount', 'Amount'],
                  ].map(([value, label]) => (
                    <MenuItem key={value} value={value}>
                      {label}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Order"
                  value={filters.sort_dir}
                  onChange={(event) => setFilters((current) => ({ ...current, sort_dir: event.target.value, page: 0 }))}
                >
                  <MenuItem value="desc">Descending</MenuItem>
                  <MenuItem value="asc">Ascending</MenuItem>
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <Button
                  fullWidth
                  variant="outlined"
                  startIcon={<RotateCcw size={15} />}
                  onClick={() => setFilters(blankFilters())}
                >
                  Clear filters
                </Button>
              </Grid>
            </Grid>
            {vouchers.isError && <ErrorNote error={vouchers.error} />}
            <Box sx={{ overflowX: 'auto' }}>
              <AccountsTable
                columns={tableColumns}
                rows={tableRows}
                rowKey={(row) => row.id}
                empty="No vehicle expense vouchers match these filters."
              />
            </Box>
            <TablePagination
              component="div"
              count={total}
              page={filters.page}
              onPageChange={(_, page) => setFilters((current) => ({ ...current, page }))}
              rowsPerPage={filters.page_size}
              onRowsPerPageChange={(event) =>
                setFilters((current) => ({ ...current, page_size: Number(event.target.value), page: 0 }))
              }
              rowsPerPageOptions={[10, 20, 50, 100]}
            />
          </SectionCard>
          <Typography variant="caption" color="text.secondary">
            Use the filters and sort controls above to narrow the register before exporting.
          </Typography>
        </>
      )}

      {tab === 'reports' && (
        <>
          <Grid container spacing={2} sx={{ mb: 2, alignItems: 'center' }}>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <IntelliDateField
                fullWidth
                size="small"
                type="date"
                label="Date from"
                value={reportFilters.date_from}
                onChange={(event) => setReportFilters((current) => ({ ...current, date_from: event.target.value }))}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <IntelliDateField
                fullWidth
                size="small"
                type="date"
                label="Date to"
                value={reportFilters.date_to}
                onChange={(event) => setReportFilters((current) => ({ ...current, date_to: event.target.value }))}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 12, md: 6 }}>
              <Stack direction="row" spacing={1}>
                <Button variant="outlined" size="small" onClick={() => setReportFilters({ date_from: '', date_to: '' })}>
                  Clear range
                </Button>
                {caps.canExportVehicleExpense && (
                  <Button size="small" startIcon={<FileSpreadsheet size={14} />} onClick={() => void exportRegister('excel')}>
                    Export filtered register
                  </Button>
                )}
              </Stack>
            </Grid>
          </Grid>
          {report.isError && <ErrorNote error={report.error} />}
          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <StatCard label="Total in range" value={money(reportData?.summary.total ?? 0)} caption={`${reportData?.summary.count ?? 0} voucher(s)`} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <StatCard label="Current month" value={money(reportData?.summary.current_month ?? 0)} caption={`${reportData?.summary.current_month_count ?? 0} voucher(s)`} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <StatCard label="Current financial year" value={money(reportData?.summary.current_fy ?? 0)} caption={`${reportData?.summary.current_fy_count ?? 0} voucher(s)`} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <StatCard label="Paid in cash" value={money(reportData?.summary.cash_total ?? 0)} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <StatCard label="Paid from bank" value={money(reportData?.summary.bank_total ?? 0)} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <StatCard label="Vehicles with expenses" value={reportData?.by_vehicle.length ?? 0} />
            </Grid>
          </Grid>
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, md: 6 }}>
              <SectionCard title="Vehicle-wise summary">
                <AccountsTable
                  columns={[
                    { key: 'vehicle', header: 'Vehicle', render: (row) => `${row.vehicle_number} — ${row.vehicle_name}` },
                    { key: 'count', header: 'Vouchers', align: 'right', render: (row) => row.count },
                    { key: 'total', header: 'Total', align: 'right', render: (row) => money(row.total) },
                  ]}
                  rows={reportData?.by_vehicle ?? []}
                  rowKey={(row) => row.vehicle_id}
                  empty="No vehicle-wise expenses for this range."
                />
              </SectionCard>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <SectionCard title="Category analysis">
                <AccountsTable
                  columns={[
                    { key: 'category', header: 'Category', render: (row) => row.label },
                    { key: 'count', header: 'Vouchers', align: 'right', render: (row) => row.count },
                    { key: 'total', header: 'Total', align: 'right', render: (row) => money(row.total) },
                  ]}
                  rows={reportData?.by_category ?? []}
                  rowKey={(row) => row.category}
                  empty="No category data for this range."
                />
              </SectionCard>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <SectionCard title="Monthly trend">
                <AccountsTable
                  columns={[
                    { key: 'period', header: 'Month', render: (row) => row.period },
                    { key: 'total', header: 'Total', align: 'right', render: (row) => money(row.total) },
                  ]}
                  rows={reportData?.monthly ?? []}
                  rowKey={(row) => row.period}
                  empty="No monthly data for this range."
                />
              </SectionCard>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <SectionCard title="Yearly trend">
                <AccountsTable
                  columns={[
                    { key: 'period', header: 'Year', render: (row) => row.period },
                    { key: 'total', header: 'Total', align: 'right', render: (row) => money(row.total) },
                  ]}
                  rows={reportData?.yearly ?? []}
                  rowKey={(row) => row.period}
                  empty="No yearly data for this range."
                />
              </SectionCard>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <SectionCard title="Recent vehicle expenses">
                <AccountsTable
                  columns={[
                    { key: 'date', header: 'Date', render: (row) => shortDate(row.date) },
                    { key: 'vehicle', header: 'Vehicle', render: (row) => `${row.vehicle_number} — ${row.vehicle_name}` },
                    { key: 'category', header: 'Category', render: (row) => row.category.replaceAll('_', ' ') },
                    { key: 'mode', header: 'Mode', render: (row) => MODE_LABELS[row.payment_mode] ?? row.payment_mode },
                    { key: 'amount', header: 'Amount', align: 'right', render: (row) => money(row.amount) },
                    { key: 'status', header: 'Status', render: (row) => <StatusChip status={row.status} /> },
                  ]}
                  rows={reportData?.recent ?? []}
                  rowKey={(row) => row.id}
                  empty="No recent vehicle expenses."
                />
              </SectionCard>
            </Grid>
          </Grid>
          {vehicleTotals && (
            <Alert severity="info" sx={{ mt: 2 }}>
              Dashboard totals agree with the report: {money(vehicleTotals.total)} in range,{' '}
              {money(vehicleTotals.current_month)} this month and {money(vehicleTotals.current_fy)} this FY.
            </Alert>
          )}
        </>
      )}

      <Dialog aria-labelledby="dialog-title-1" open={Boolean(cancelTarget)} onClose={() => setCancelTarget(null)} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-1">Cancel {cancelTarget?.voucher_no}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Cancelling reverses the ledger entries and marks the linked vehicle expense CANCELLED. This cannot be undone.
          </Typography>
          <TextField
            fullWidth
            size="small"
            label="Reason"
            value={cancelReason}
            onChange={(event) => setCancelReason(event.target.value)}
            multiline
            minRows={2}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCancelTarget(null)}>Close</Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => void performCancel()}
            disabled={Boolean(busyRow)}
          >
            Cancel voucher
          </Button>
        </DialogActions>
      </Dialog>

      {snack && <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />}
    </Box>
  )
}

function modeRequiresCheque(mode: string): boolean {
  return mode === 'CHEQUE'
}

export default VehicleExpensesEntry
