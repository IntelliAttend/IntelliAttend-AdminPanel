import React, { useEffect, useMemo, useRef, useState } from 'react'
import { newId } from '@shared/utils/id'
import { IntelliDateField } from '@shared/components/IntelliDateField'
import { useNavigate, useParams } from 'react-router-dom'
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
  FormControlLabel,
  Grid,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import {
  ArrowLeft,
  CheckCircle2,
  FileText,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
} from 'lucide-react'
import AttachmentField from '@shared/components/AttachmentField'
import ActionSnackbar, { type SnackbarMessage } from '@shared/components/ActionSnackbar'
import { useArtifactUrl, useUploadArtifacts, useRedeemCapture } from '@shared/hooks/useArtifacts'
import { useMeContext } from '@hooks/useMeContext'
import {
  useAccountHeads,
  useAccountsList,
  useAccountsSettings,
  useCreateVoucherEntry,
  useNextVoucherNumber,
  usePayeeTypes,
  useUpdateVoucher,
  useVoucher,
} from '../hooks/useAccounts'
import { ErrorNote, PageHeader, SectionCard } from '../components/AccountsUi'
import { money } from '../utils/format'
import { amountInWords, openVoucherPdf } from '../utils/voucherPdf'
import { VOUCHER_TYPES } from '../types'
import type {
  Account,
  AccountHead,
  PayeeType,
  VoucherDetail,
  VoucherEntryPayload,
  VoucherType,
} from '../types'

const MODE_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'CASH', label: 'Cash' },
  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
  { value: 'CHEQUE', label: 'Cheque' },
  { value: 'UPI', label: 'UPI' },
  { value: 'NEFT', label: 'NEFT' },
  { value: 'RTGS', label: 'RTGS' },
  { value: 'OTHER', label: 'Other' },
]
const BANK_MODES = new Set(['BANK_TRANSFER', 'CHEQUE', 'UPI', 'NEFT', 'RTGS'])
const HIDDEN_MODE_TYPES = new Set<VoucherType>(['CONTRA', 'JOURNAL'])
const PARTY_REQUIRED_TYPES = new Set(['PAYMENT', 'RECEIPT', 'DEBIT_NOTE', 'CREDIT_NOTE'])

const TYPE_HELP: Record<string, string> = {
  PAYMENT: 'Money paid to a party. Debits the selected head and credits cash/bank.',
  RECEIPT: 'Money received from a party. Debits cash/bank and credits the selected head.',
  CONTRA: 'Transfer between two cash/bank accounts. No party or expense head is involved.',
  JOURNAL: 'Manual adjustment. Choose the account to debit and the account to credit.',
  DEBIT_NOTE: 'Debit note against a party. Debits the selected head and credits cash/bank.',
  CREDIT_NOTE: 'Credit note in favour of a party. Debits cash/bank and credits the selected head.',
}

const ERROR_TEXT: Record<string, string> = {
  PARTY_REQUIRED: 'Payment To is required for this transaction type.',
  INVALID_PARTY_NAME: 'Payment To must be 150 characters or fewer.',
  INVALID_AMOUNT: 'Enter an amount greater than zero.',
  INVALID_PAYMENT_MODE: 'The selected payment mode is not enabled for this institution.',
  PAYMENT_MODE_ACCOUNT_MISMATCH:
    'The selected account does not match the payment mode. Choose a cash account for cash and a bank account for bank modes.',
  INVALID_VOUCHER_ACCOUNT: 'The selected account is not active or does not belong to this institution.',
  ACCOUNT_HEAD_MISMATCH: 'The ledger account does not belong to the selected Head of Account.',
  DATE_OUTSIDE_FINANCIAL_YEAR: 'The voucher date is outside the active financial year.',
  DATE_OUTSIDE_ALLOWED_PERIOD: 'The voucher date is older than the allowed back-dating period.',
  FUTURE_DATE_NOT_ALLOWED: 'Voucher date cannot be in the future.',
  PAST_DATE_NOT_ALLOWED: 'Past-dated vouchers are disabled in Accounts Settings.',
  CONTRA_REQUIRES_CASH_BANK: 'Contra vouchers can only move money between cash/bank accounts.',
  CONTRA_ACCOUNTS_MUST_DIFFER: 'Choose two different accounts for a contra voucher.',
  VOUCHER_NOT_EDITABLE: 'Only draft or pending vouchers can be edited. Posted vouchers must be cancelled and re-entered.',
  CHEQUE_NO_REQUIRED: 'Cheque number is required for cheque payments.',
  INVALID_CHEQUE_NO: 'Cheque number must be 60 characters or fewer.',
  INVALID_BANK_NAME: 'Bank name must be 150 characters or fewer.',
  DUPLICATE_CHEQUE: 'This cheque number is already recorded for another voucher.',
  TOO_MANY_ATTACHMENTS: 'Attach no more than 10 documents.',
  DUPLICATE_VOUCHER_NUMBER: 'The voucher number was taken by another entry. Please save again.',
  ARTIFACT_ALREADY_BOUND: 'One of the selected attachments is already linked to another record.',
  ARTIFACT_NOT_FOUND: 'An uploaded attachment could not be found. Please re-upload it.',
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

const todayIso = () => new Date().toISOString().slice(0, 10)

interface FormState {
  type: VoucherType
  date: string
  payeeTypeId: string
  headId: string
  accountId: string
  cashAccountId: string
  mode: string
  amount: string
  narration: string
  reference: string
  chequeNo: string
  chequeDate: string
  bankName: string
}

const blankForm = (): FormState => ({
  type: 'PAYMENT',
  date: todayIso(),
  payeeTypeId: '',
  headId: '',
  accountId: '',
  cashAccountId: '',
  mode: 'CASH',
  amount: '',
  narration: '',
  reference: '',
  chequeNo: '',
  chequeDate: '',
  bankName: '',
})

const optionLabel = (head: AccountHead) => `${head.name} (${head.code})`
const accountLabel = (account: Account) =>
  `${account.name}${account.bank_name ? ` — ${account.bank_name}` : ''} (${account.code})`

const VoucherEntry: React.FC = () => {
  const navigate = useNavigate()
  const { id: editId } = useParams<{ id: string }>()
  const isEdit = Boolean(editId)

  const settings = useAccountsSettings()
  const heads = useAccountHeads()
  const accounts = useAccountsList()
  const { data: me } = useMeContext()
  const editVoucher = useVoucher(editId)
  const create = useCreateVoucherEntry()
  const update = useUpdateVoucher()
  const upload = useUploadArtifacts()
  const redeemCapture = useRedeemCapture()
  const [captureCode, setCaptureCode] = React.useState('')
  const [capturedIds, setCapturedIds] = React.useState<string[]>([])
  const [captureError, setCaptureError] = React.useState<string | null>(null)
  const artifactUrl = useArtifactUrl()

  const [form, setForm] = useState<FormState>(blankForm)
  const [files, setFiles] = useState<File[]>([])
  const payeeTypes = usePayeeTypes(false)
  const payeeOptions: PayeeType[] = useMemo(() => payeeTypes.data ?? [], [payeeTypes.data])
  const nextNumber = useNextVoucherNumber(form.type, form.date)
  const [voucherNoOverride, setVoucherNoOverride] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)
  const [discardConfirm, setDiscardConfirm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [printAfterSave, setPrintAfterSave] = useState(false)
  const [lastSaved, setLastSaved] = useState<VoucherDetail | null>(null)
  const idempotency = useRef<string>(newId())
  const prefilled = useRef(false)
  const defaults = useRef<FormState>(blankForm())

  const settingsData = settings.data
  const manualNumberRequired = settingsData?.voucher_number_mode === 'MANUAL'
  const manualOverrideAllowed = settingsData?.allow_manual_override ?? true
  const modeOptions = useMemo(() => {
    const defs = (settingsData?.payment_mode_defs ?? []).filter((d) => d.enabled)
    if (defs.length) return defs.map((d) => ({ value: d.value, label: d.label || d.value }))
    if (settingsData?.payment_modes?.length) {
      return settingsData.payment_modes.map((value) => ({
        value,
        label: MODE_OPTIONS.find((o) => o.value === value)?.label ?? value.replaceAll('_', ' '),
      }))
    }
    return MODE_OPTIONS
  }, [settingsData])
  const accountRows = useMemo(
    () => (accounts.data ?? []).filter((account) => account.is_active),
    [accounts.data],
  )
  const cashBankAccounts = useMemo(
    () => accountRows.filter((account) => ['CASH', 'BANK'].includes(account.account_type)),
    [accountRows],
  )
  // Cash/bank heads belong in the "Cash Account" selector, not as the
  // counter-account on a receipt/payment — picking them repeats the same
  // account on both sides and violates double-entry.
  const cashBankHeadIds = useMemo(
    () => new Set(cashBankAccounts.map((account) => account.head_id)),
    [cashBankAccounts],
  )
  const headRows = useMemo(
    () => (heads.data ?? []).filter(
      (head) => head.is_active && (form.type === 'CONTRA' || form.type === 'JOURNAL' || !cashBankHeadIds.has(head.id)),
    ),
    [heads.data, form.type, cashBankHeadIds],
  )

  // Prefill an existing draft/pending voucher once.
  useEffect(() => {
    if (!editVoucher.data || prefilled.current) return
    const detail = editVoucher.data
    const business =
      detail.lines.find(
        (line) => line.account_type !== 'CASH' && line.account_type !== 'BANK',
      ) ?? detail.lines[0]
    const cashLine =
      detail.lines.find(
        (line) =>
          line.account_id !== business?.account_id &&
          ['CASH', 'BANK'].includes(line.account_type ?? ''),
      ) ?? detail.lines.find((line) => line.account_id !== business?.account_id)
    const next: FormState = {
      type: detail.voucher_type,
      date: detail.voucher_date.slice(0, 10),
      payeeTypeId: detail.payee_type_id ?? '',
      headId: business?.head_id ?? '',
      accountId: business?.account_id ?? '',
      cashAccountId: cashLine?.account_id ?? '',
      mode: detail.payment_mode || 'CASH',
      amount: String(detail.total_debit),
      narration: detail.description ?? '',
      reference: detail.reference_no ?? '',
      chequeNo: detail.cheque_no ?? '',
      chequeDate: detail.cheque_date ?? '',
      bankName: detail.bank_name ?? '',
    }
    setForm(next)
    defaults.current = next
    prefilled.current = true
  }, [editVoucher.data])

  const printDefaultApplied = useRef(false)
  useEffect(() => {
    if (!settingsData || printDefaultApplied.current) return
    setPrintAfterSave(settingsData.print_voucher_after_save ?? true)
    printDefaultApplied.current = true
  }, [settingsData])

  // New-entry defaults: cash/bank account from settings and its matching mode.
  useEffect(() => {
    if (isEdit || prefilled.current || !settingsData) return
    setForm((current) => {
      if (current.cashAccountId) return current
      const cashId = settingsData.default_cash_account_id ?? ''
      const bankId = settingsData.default_bank_account_id ?? ''
      const next =
        current.mode === 'CASH' && cashId
          ? { ...current, cashAccountId: cashId }
          : BANK_MODES.has(current.mode) && bankId
            ? { ...current, cashAccountId: bankId }
            : current
      // Prefilled defaults are not user edits — keep the dirty baseline in sync
      // so a pristine form does not trigger the leave-confirmation.
      defaults.current = next
      return next
    })
  }, [isEdit, settingsData])

  // Default Payee Type from Voucher Settings (only for new, untouched vouchers).
  useEffect(() => {
    if (isEdit || prefilled.current || payeeTypes.isLoading || payeeOptions.length === 0) return
    const selected = payeeOptions.find((option) => option.id === form.payeeTypeId)
    if (selected) return
    const fallback = payeeOptions.find((option) => option.is_default) ?? payeeOptions[0]
    if (!fallback) return
    setForm((current) => {
      const next = { ...current, payeeTypeId: fallback.id }
      defaults.current = next
      return next
    })
  }, [isEdit, payeeTypes.isLoading, payeeOptions, form.payeeTypeId])

  // Keep the selected cash/bank account compatible with the mode.
  useEffect(() => {
    if (isEdit || prefilled.current) return
    setForm((current) => {
      if (!current.cashAccountId || current.type === 'CONTRA' || current.type === 'JOURNAL') {
        return current
      }
      const selected = cashBankAccounts.find((row) => row.id === current.cashAccountId)
      if (!selected) return current
      const valid =
        current.mode === 'CASH'
          ? selected.account_type === 'CASH'
          : BANK_MODES.has(current.mode)
            ? selected.account_type === 'BANK'
            : true
      if (valid) return current
      const replacement =
        current.mode === 'CASH'
          ? cashBankAccounts.find((row) => row.account_type === 'CASH')
          : cashBankAccounts.find((row) => row.account_type === 'BANK')
      return { ...current, cashAccountId: replacement?.id ?? '' }
    })
  }, [cashBankAccounts, isEdit, form.mode])

  const businessOptions = useMemo(() => {
    if (form.type === 'CONTRA') return cashBankAccounts
    if (form.type === 'JOURNAL') return accountRows
    return accountRows.filter((account) => !form.headId || account.head_id === form.headId)
  }, [accountRows, cashBankAccounts, form.headId, form.type])

  const cashOptions = useMemo(() => {
    if (form.type === 'CONTRA') return cashBankAccounts
    if (form.type === 'JOURNAL') return accountRows
    if (form.mode === 'CASH') {
      return cashBankAccounts.filter((account) => account.account_type === 'CASH')
    }
    if (BANK_MODES.has(form.mode)) {
      return cashBankAccounts.filter((account) => account.account_type === 'BANK')
    }
    return cashBankAccounts
  }, [accountRows, cashBankAccounts, form.mode, form.type])

  const selectedHead = headRows.find((head) => head.id === form.headId) ?? null
  const selectedAccount = accountRows.find((account) => account.id === form.accountId) ?? null
  const selectedCash = accountRows.find((account) => account.id === form.cashAccountId) ?? null
  const hasPartyField = PARTY_REQUIRED_TYPES.has(form.type)
  const needsHead = !['CONTRA', 'JOURNAL'].includes(form.type)

  // Account field is hidden in the simplified UI; auto-select a valid account to keep submission working.
  useEffect(() => {
    if (isEdit && prefilled.current) return
    setForm((current) => {
      if (current.accountId && businessOptions.some((a) => a.id === current.accountId)) return current
      const pick = businessOptions[0]
      return pick ? { ...current, accountId: pick.id } : current
    })
  }, [businessOptions, isEdit])

  const dirty = useMemo(
    () => JSON.stringify(form) !== JSON.stringify(defaults.current) || files.length > 0,
    [files.length, form],
  )

  useEffect(() => {
    const handler = (event: BeforeUnloadEvent) => {
      if (!dirty) return
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [dirty])

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((current) => ({ ...current, [key]: value }))
    setErrors((current) => {
      if (!current[key as string]) return current
      const next = { ...current }
      delete next[key as string]
      return next
    })
  }

  const changeType = (type: VoucherType) => {
    setForm((current) => ({
      ...current,
      type,
      payeeTypeId: PARTY_REQUIRED_TYPES.has(type) ? current.payeeTypeId : '',
      headId: ['CONTRA', 'JOURNAL'].includes(type) ? '' : current.headId,
      accountId: '',
      cashAccountId:
        type === 'CONTRA' && current.accountId ? current.cashAccountId : current.cashAccountId,
      mode: HIDDEN_MODE_TYPES.has(type) ? 'CASH' : current.mode,
      chequeNo: HIDDEN_MODE_TYPES.has(type) ? '' : current.chequeNo,
      chequeDate: HIDDEN_MODE_TYPES.has(type) ? '' : current.chequeDate,
      bankName: HIDDEN_MODE_TYPES.has(type) ? '' : current.bankName,
    }))
    setErrors({})
  }

  const changeMode = (mode: string) => {
    setForm((current) => {
      if (mode !== 'CHEQUE') {
        return { ...current, mode, chequeNo: '', chequeDate: '', bankName: '' }
      }
      const bank = accountRows.find((account) => account.id === current.cashAccountId)
      return {
        ...current,
        mode,
        chequeDate: current.chequeDate || current.date || todayIso(),
        bankName: current.bankName || bank?.bank_name || '',
      }
    })
    setErrors((current) => {
      const next = { ...current }
      delete next.mode
      delete next.chequeNo
      delete next.chequeDate
      delete next.bankName
      return next
    })
  }

  const validate = (): boolean => {
    const next: Record<string, string> = {}
    if (!form.date) next.date = 'Voucher date is required.'
    if (!form.type) next.type = 'Transaction type is required.'
    // Payment To is not used; the selected Payee Type supplies the party name.
    if (hasPartyField && !form.payeeTypeId) next.payeeTypeId = 'Select a Payee Type.'
    if (needsHead && !form.headId) next.headId = 'Select a Head of Account.'
    if (!form.accountId) {
      next.accountId =
        form.type === 'CONTRA'
          ? 'Select the account to transfer from.'
          : form.type === 'JOURNAL'
            ? 'Select the debit account.'
            : 'Select the ledger account.'
    }
    if (!form.cashAccountId) {
      next.cashAccountId =
        form.type === 'CONTRA'
          ? 'Select the account to transfer to.'
          : form.type === 'JOURNAL'
            ? 'Select the credit account.'
            : 'Select a cash or bank account.'
    }
    if (form.accountId && form.cashAccountId && form.accountId === form.cashAccountId) {
      next.cashAccountId = 'Debit and credit accounts must be different.'
    }
    if (
      needsHead &&
      selectedAccount &&
      form.headId &&
      selectedAccount.head_id !== form.headId
    ) {
      next.accountId = 'This account does not belong to the selected head.'
    }
    if (!HIDDEN_MODE_TYPES.has(form.type) && !form.mode) {
      next.mode = 'Select a mode of payment.'
    }
    if (!HIDDEN_MODE_TYPES.has(form.type) && form.mode === 'CHEQUE') {
      if (!form.chequeNo.trim()) next.chequeNo = 'Cheque number is required.'
      if (!form.chequeDate) next.chequeDate = 'Cheque date is required.'
      if (!form.bankName.trim()) next.bankName = 'Bank name is required.'
    }
    const amount = Number(form.amount)
    if (!form.amount.trim() || !Number.isFinite(amount) || amount <= 0) {
      next.amount = 'Enter an amount greater than zero.'
    } else if (amount >= 1e16) {
      next.amount = 'Amount exceeds the maximum supported value.'
    } else if (!/^\d+(\.\d{1,2})?$/.test(form.amount.trim())) {
      next.amount = 'Use up to two decimal places.'
    }
    if (!isEdit && manualNumberRequired && !voucherNoOverride.trim()) {
      next.voucherNo = 'Enter the voucher number manually (required by Accounts Settings).'
    }
    // Date/mandatory-field restrictions were removed from Accounts Settings.
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const resetForm = (keepType = false) => {
    const next = { ...blankForm(), type: keepType ? form.type : ('PAYMENT' as VoucherType) }
    if (settingsData) {
      next.cashAccountId =
        next.mode === 'CASH'
          ? settingsData.default_cash_account_id ?? ''
          : settingsData.default_bank_account_id ?? ''
    }
    setForm(next)
    defaults.current = next
    setFiles([])
    setErrors({})
    setLastSaved(null)
    setPrintAfterSave(settingsData?.print_voucher_after_save ?? true)
    idempotency.current = newId()
  }

  const handleClear = () => {
    if (isEdit) {
      if (prefilled.current && editVoucher.data) {
        const detail = editVoucher.data
        const business =
          detail.lines.find(
            (line) => line.account_type !== 'CASH' && line.account_type !== 'BANK',
          ) ?? detail.lines[0]
        const cashLine = detail.lines.find((line) => line.account_id !== business?.account_id)
        setForm({
          type: detail.voucher_type,
          date: detail.voucher_date.slice(0, 10),
          payeeTypeId: detail.payee_type_id ?? '',
          headId: business?.head_id ?? '',
          accountId: business?.account_id ?? '',
          cashAccountId: cashLine?.account_id ?? '',
          mode: detail.payment_mode || 'CASH',
          amount: String(detail.total_debit),
          narration: detail.description ?? '',
          reference: detail.reference_no ?? '',
          chequeNo: detail.cheque_no ?? '',
          chequeDate: detail.cheque_date ?? '',
          bankName: detail.bank_name ?? '',
        })
        setFiles([])
        setCapturedIds([])
        setErrors({})
        setSnack({ severity: 'info', message: 'Form reset to the saved voucher values.' })
        return
      }
      navigate('/dashboard/accounts/vouchers')
      return
    }
    if (dirty) {
      setDiscardConfirm(true)
      return
    }
    resetForm()
    setSnack({ severity: 'info', message: 'Form cleared.' })
  }

  const handleSave = async () => {
    if (saving) return
    if (isEdit && editVoucher.data && !['DRAFT', 'PENDING_APPROVAL'].includes(editVoucher.data.status)) {
      setSnack({
        severity: 'error',
        message: 'Only draft or pending vouchers can be edited.',
      })
      return
    }
    if (!validate()) {
      setSnack({ severity: 'warning', message: 'Please fix the highlighted fields.' })
      return
    }
    setSaving(true)
    try {
      let attachmentIds: string[] = [...capturedIds]
      if (files.length) {
        const uploaded = await upload.mutateAsync({
          files,
          kind: 'voucher',
          entity_type: 'voucher',
        })
        attachmentIds = [...attachmentIds, ...uploaded]
      }
      const payload: VoucherEntryPayload = {
        voucher_no: !isEdit && voucherNoOverride.trim() ? voucherNoOverride.trim() : undefined,
        voucher_type: form.type,
        voucher_date: form.date,
        party_name: (payeeOptions.find((o)=>o.id===form.payeeTypeId)?.name ?? '').trim(),
        payee_type_id: form.payeeTypeId || null,
        head_id: form.headId,
        account_id: form.accountId,
        cash_account_id: form.cashAccountId,
        payment_mode: form.mode,
        amount: form.amount.trim(),
        narration: form.narration.trim(),
        reference_no: form.reference.trim() || undefined,
        cheque_no: form.mode === 'CHEQUE' ? form.chequeNo.trim() || undefined : undefined,
        cheque_date: form.mode === 'CHEQUE' ? form.chequeDate || undefined : undefined,
        bank_name: form.mode === 'CHEQUE' ? form.bankName.trim() || undefined : undefined,
        idempotency_key: isEdit ? undefined : idempotency.current,
        attachment_ids: attachmentIds,
      }
      const saved = isEdit
        ? await update.mutateAsync({ id: editId as string, body: payload })
        : await create.mutateAsync(payload)
      setLastSaved(saved)
      const warningText = saved.warnings?.length ? ` ${saved.warnings.join(' ')}` : ''
      const pendingText =
        saved.status === 'PENDING_APPROVAL'
          ? ' It exceeds the approval threshold and is saved as Pending Approval — an admin must approve it before posting.'
          : ''
      setSnack({
        severity: saved.warnings?.length ? 'warning' : 'success',
        message: saved.duplicate
          ? `Voucher ${saved.voucher_no} was already saved — duplicate prevented.`
          : `Voucher ${saved.voucher_no} saved successfully for ₹${Number(saved.total_debit).toLocaleString('en-IN')}.${pendingText}${warningText}`,
      })
      if (printAfterSave) {
        openVoucherPdf(saved, me?.institution)
      }
      if (isEdit) {
        navigate(`/dashboard/accounts/vouchers/${saved.id}`)
        return
      }
      resetForm(true)
      setLastSaved(saved)
    } catch (error) {
      setSnack({ severity: 'error', message: apiMessage(error) })
    } finally {
      setSaving(false)
    }
  }

  const openExistingAttachment = async (artifactId: string) => {
    try {
      const result = await artifactUrl.mutateAsync(artifactId)
      window.open(result.url, '_blank', 'noopener,noreferrer')
    } catch (error) {
      setSnack({ severity: 'error', message: apiMessage(error) })
    }
  }

  const editBlocked =
    isEdit &&
    editVoucher.data !== undefined &&
    !['DRAFT', 'PENDING_APPROVAL'].includes(editVoucher.data.status)

  const busy = saving || upload.isPending

  return (
    <Box>
      <PageHeader
        title={isEdit ? 'Edit Voucher' : 'Voucher Entry'}
        subtitle={
          isEdit
            ? 'Update a draft or pending voucher. Posted vouchers are corrected by cancellation and re-entry.'
            : 'Record a payment, receipt, contra or journal voucher with automatic double-entry posting.'
        }
        actions={
          <Button
            variant="outlined"
            startIcon={<ArrowLeft size={16} />}
            onClick={() => navigate('/dashboard/accounts/vouchers')}
          >
            Back to vouchers
          </Button>
        }
      />

      {(settings.error || heads.error || accounts.error || editVoucher.error) && (
        <ErrorNote error={settings.error || heads.error || accounts.error || editVoucher.error} />
      )}

      {editBlocked && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          Voucher {editVoucher.data?.voucher_no} is {editVoucher.data?.status.replaceAll('_', ' ')}.
          Posted vouchers cannot be edited; cancel it and create a corrected voucher instead.
        </Alert>
      )}

      {lastSaved && (
        <Alert
          severity="success"
          sx={{ mb: 2 }}
          action={
            <Stack direction="row" spacing={1}>
              <Button
                color="inherit"
                size="small"
                onClick={() => navigate(`/dashboard/accounts/vouchers/${lastSaved.id}`)}
              >
                View {lastSaved.voucher_no}
              </Button>
              <Button
                color="inherit"
                size="small"
                startIcon={<FileText size={14} />}
                onClick={() => void openVoucherPdf(lastSaved, me?.institution)}
              >
                Print
              </Button>
            </Stack>
          }
        >
          Saved voucher {lastSaved.voucher_no} — {money(lastSaved.total_debit)}. Ledger entries are
          posted and cash/bank balances are updated.
        </Alert>
      )}

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 8 }}>
          <SectionCard title="1. Transaction Information">
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  select
                  fullWidth
                  size="small"
                  label="Transaction Type"
                  value={form.type}
                  onChange={(event) => changeType(event.target.value as VoucherType)}
                  disabled={busy}
                  error={Boolean(errors.type)}
                  helperText={TYPE_HELP[form.type]}
                >
                  {VOUCHER_TYPES.map((type) => (
                    <MenuItem key={type} value={type}>
                      {type.replaceAll('_', ' ')}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  size="small"
                  label="Voucher Number"
                  value={
                    isEdit
                      ? editVoucher.data?.voucher_no ?? ''
                      : voucherNoOverride || nextNumber.data?.voucher_no || ''
                  }
                  onChange={(event) => setVoucherNoOverride(event.target.value)}
                  error={Boolean(errors.voucherNo)}
                  disabled={busy || isEdit || (!manualNumberRequired && !manualOverrideAllowed)}
                  placeholder={nextNumber.isLoading ? 'Generating…' : nextNumber.data?.voucher_no || 'Auto-generated'}
                  InputProps={{
                    endAdornment: (
                      <IconButton
                        size="small"
                        aria-label="Regenerate voucher number"
                        disabled={isEdit || (!manualNumberRequired && !manualOverrideAllowed)}
                        onClick={() => { setVoucherNoOverride(''); void nextNumber.refetch() }}
                      >
                        <RefreshCw size={14} />
                      </IconButton>
                    ),
                  }}
                  helperText={
                    isEdit
                      ? 'Voucher number is fixed after creation.'
                      : errors.voucherNo ||
                        (voucherNoOverride
                          ? 'Manual number will be used as entered. Clear it to use the auto number.'
                          : manualNumberRequired
                            ? 'Enter manually — required by Accounts Settings.'
                            : !manualOverrideAllowed
                              ? 'Auto-generated — manual override is disabled by Accounts Settings.'
                              : nextNumber.data?.financial_year
                                ? `Auto-generated for ${nextNumber.data.financial_year} • edit to enter manually`
                                : 'Auto-generated on save • edit to enter manually')
                  }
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
                  disabled={busy}
                  error={Boolean(errors.date)}
                  helperText={errors.date || undefined}
                  InputLabelProps={{ shrink: true }}
                />
              </Grid>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  size="small"
                  label="Reference No. (optional)"
                  value={form.reference}
                  onChange={(event) => set('reference', event.target.value)}
                  disabled={busy}
                  error={Boolean(errors.reference)}
                  helperText={errors.reference || 'Cheque / UTR / bill number'}
                  placeholder="Cheque / UTR / bill number"
                />
              </Grid>
            </Grid>
          </SectionCard>

          <SectionCard title="2. Transaction Amount">
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6 }}>
                <TextField
                  fullWidth
                  size="small"
                  label="Amount"
                  value={form.amount}
                  onChange={(event) => {
                    const value = event.target.value
                    if (/^\d*\.?\d{0,2}$/.test(value)) set('amount', value)
                  }}
                  disabled={busy}
                  error={Boolean(errors.amount)}
                  helperText={
                    errors.amount ||
                    (Number(form.amount) > 0
                      ? `${amountInWords(Number(form.amount))}`
                      : 'Enter the amount in INR.')
                  }
                  InputProps={{ startAdornment: <Typography sx={{ mr: 0.5, color: 'text.secondary' }}>₹</Typography> }}
                  inputProps={{ inputMode: 'decimal', autoComplete: 'off' }}
                />
              </Grid>

              {hasPartyField && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Autocomplete
                    options={payeeOptions}
                    loading={payeeTypes.isLoading}
                    value={payeeOptions.find((option) => option.id === form.payeeTypeId) ?? null}
                    getOptionLabel={(option) => `${option.name} (${option.code})`}
                    isOptionEqualToValue={(option, value) => option.id === value.id}
                    onChange={(_, value) => set('payeeTypeId', value?.id ?? '')}
                    disabled={busy}
                    noOptionsText={
                      payeeTypes.isError
                        ? 'Could not load Payee Types — retry.'
                        : 'No Payee Types configured. Add them in Accounts Settings → Voucher Settings.'
                    }
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        size="small"
                        label="Payee Type"
                        placeholder="Search payee types"
                        error={Boolean(errors.payeeTypeId) || payeeTypes.isError}
                        helperText={
                          errors.payeeTypeId ||
                          (payeeTypes.isError
                            ? 'Failed to load Payee Types.'
                            : 'Managed in Accounts Settings → Voucher Settings.')
                        }
                      />
                    )}
                  />
                </Grid>
              )}
              {/* Payment To is not used; the selected Payee Type supplies the party name on submit. */}
              {needsHead && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <Autocomplete
                    options={headRows}
                    value={selectedHead}
                    getOptionLabel={optionLabel}
                    onChange={(_, value) => {
                      setForm((current) => ({
                        ...current,
                        headId: value?.id ?? '',
                        accountId: '',
                      }))
                      setErrors((current) => ({ ...current, headId: '', accountId: '' }))
                    }}
                    disabled={busy}
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        size="small"
                        label="Head of Account"
                        error={Boolean(errors.headId)}
                        helperText={
                          errors.headId ||
                          'Fetched from the database. Administrators can add more heads in Chart of Accounts.'
                        }
                      />
                    )}
                  />
                </Grid>
              )}
              {/* Account field hidden from UI (auto-selected from head) to keep voucher creation valid */}
              {!HIDDEN_MODE_TYPES.has(form.type) && (
                <Grid size={{ xs: 12, sm: 6 }}>
                  <TextField
                    select
                    fullWidth
                    size="small"
                    label="Mode of Payment"
                    value={form.mode}
                    onChange={(event) => changeMode(event.target.value)}
                    disabled={busy}
                    error={Boolean(errors.mode)}
                    helperText={
                      errors.mode ||
                      'Modes are configurable in Accounts Settings.'
                    }
                  >
                    {modeOptions.map((option) => (
                      <MenuItem key={option.value} value={option.value}>
                        {option.label}
                      </MenuItem>
                    ))}
                  </TextField>
                </Grid>
              )}
              <Grid size={{ xs: 12, sm: 6 }}>
                <Autocomplete
                  options={cashOptions}
                  value={selectedCash}
                  getOptionLabel={accountLabel}
                  onChange={(_, value) =>
                    setForm((current) => ({
                      ...current,
                      cashAccountId: value?.id ?? '',
                      bankName:
                        current.mode === 'CHEQUE' && value?.bank_name
                          ? value.bank_name
                          : current.bankName,
                    }))
                  }
                  disabled={busy}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      size="small"
                      label={
                        form.type === 'CONTRA'
                          ? 'To Cash/Bank Account'
                          : form.type === 'JOURNAL'
                            ? 'Credit Account'
                            : form.mode === 'CASH'
                              ? 'Cash Account'
                              : 'Bank Account'
                      }
                      error={Boolean(errors.cashAccountId)}
                      helperText={
                        errors.cashAccountId ||
                        (selectedCash
                          ? `Available balance ${money(selectedCash.balance)}`
                          : 'Cash/bank accounts are filtered by the payment mode.')
                      }
                    />
                  )}
                />
              </Grid>
              {form.mode === 'CHEQUE' && !HIDDEN_MODE_TYPES.has(form.type) && (
                <>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Cheque Number"
                      value={form.chequeNo}
                      onChange={(event) => set('chequeNo', event.target.value)}
                      disabled={busy}
                      error={Boolean(errors.chequeNo)}
                      helperText={errors.chequeNo || 'Recorded in the cheque register.'}
                      inputProps={{ maxLength: 60 }}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <IntelliDateField
                      fullWidth
                      size="small"
                      type="date"
                      label="Cheque Date"
                      value={form.chequeDate}
                      onChange={(event) => set('chequeDate', event.target.value)}
                      disabled={busy}
                      error={Boolean(errors.chequeDate)}
                      helperText={errors.chequeDate}
                      InputLabelProps={{ shrink: true }}
                    />
                  </Grid>
                  <Grid size={{ xs: 12, sm: 4 }}>
                    <TextField
                      fullWidth
                      size="small"
                      label="Bank Name"
                      value={form.bankName}
                      onChange={(event) => set('bankName', event.target.value)}
                      disabled={busy}
                      error={Boolean(errors.bankName)}
                      helperText={errors.bankName || 'Defaults to the selected bank account.'}
                      inputProps={{ maxLength: 150 }}
                    />
                  </Grid>
                </>
              )}

            </Grid>
          </SectionCard>

          <SectionCard title="3. Narration">
            <Grid container spacing={2}>
              <Grid size={{ xs: 12 }}>
                <TextField
                  fullWidth
                  multiline
                  minRows={3}
                  size="small"
                  label="Narration"
                  value={form.narration}
                  onChange={(event) => set('narration', event.target.value)}
                  disabled={busy}
                  error={Boolean(errors.narration)}
                  inputProps={{ maxLength: 2000 }}
                  helperText={
                    errors.narration ||
                    `${form.narration.length}/2000 — describe the purpose of this voucher.`
                  }
                />
              </Grid>
            </Grid>
          </SectionCard>

          <SectionCard title="4. Supporting Documents">

            {errors.attachment && (
              <Typography variant="caption" color="error" sx={{ display: 'block', mb: 1 }}>
                {errors.attachment}
              </Typography>
            )}
            <AttachmentField
              files={files}
              onFilesChange={setFiles}
              label="Voucher photo / supporting documents (upload from computer)"
              disabled={busy}
            />
            <Box sx={{ mt: 2, p: 1.5, borderRadius: 2, border: '1px dashed', borderColor: 'divider' }}>
              <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 0.75 }}>
                Or capture on a staff device and enter the code
              </Typography>
              <Stack direction="row" spacing={1} alignItems="center">
                <TextField
                  size="small"
                  label="Capture code"
                  value={captureCode}
                  onChange={(e) => { setCaptureCode(e.target.value.toUpperCase()); setCaptureError(null) }}
                  disabled={busy}
                  inputProps={{ maxLength: 8, style: { letterSpacing: '0.15em', fontFamily: 'monospace' } }}
                  sx={{ minWidth: 180 }}
                />
                <Button
                  size="small"
                  variant="outlined"
                  disabled={busy || captureCode.trim().length < 6 || redeemCapture.isPending}
                  onClick={async () => {
                    try {
                      const result = await redeemCapture.mutateAsync({ code: captureCode.trim() })
                      setCapturedIds((ids) => [...ids, result.artifact_id])
                      setCaptureCode('')
                      setCaptureError(null)
                    } catch {
                      setCaptureError('Invalid, expired, or already used capture code.')
                    }
                  }}
                >
                  {redeemCapture.isPending ? 'Linking…' : 'Link code'}
                </Button>
              </Stack>
              {captureError && (
                <Typography variant="caption" color="error" sx={{ display: 'block', mt: 0.75 }}>{captureError}</Typography>
              )}
              {capturedIds.length > 0 && (
                <Stack direction="row" spacing={1} sx={{ mt: 1 }} flexWrap="wrap" useFlexGap>
                  {capturedIds.map((id) => (
                    <Chip key={id} size="small" icon={<FileText size={13} />} label={`Captured ${id.slice(0, 8)}`}
                      onDelete={() => setCapturedIds((ids) => ids.filter((x) => x !== id))} />
                  ))}
                </Stack>
              )}
            </Box>
            {isEdit && (editVoucher.data?.attachments?.length ?? 0) > 0 && (
              <Box sx={{ mt: 1.5 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                  Already attached
                </Typography>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 0.75 }}>
                  {editVoucher.data?.attachments.map((attachment) => (
                    <Chip
                      key={attachment.id}
                      size="small"
                      icon={<FileText size={13} />}
                      label={attachment.file_name}
                      onClick={() => void openExistingAttachment(attachment.id)}
                      onDelete={() => void openExistingAttachment(attachment.id)}
                      deleteIcon={<Printer size={13} />}
                    />
                  ))}
                </Stack>
              </Box>
            )}
          </SectionCard>
        </Grid>

        <Grid size={{ xs: 12, lg: 4 }}>
          <Paper variant="outlined" sx={{ p: 2, position: { lg: 'sticky' }, top: { lg: 16 } }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 1.5 }}>
              5. Summary &amp; Actions
            </Typography>
            <Stack spacing={1.2}>
              <SummaryRow label="Transaction" value={form.type.replaceAll('_', ' ')} />
              <SummaryRow
                label="Voucher no."
                value={isEdit ? editVoucher.data?.voucher_no ?? '—' : nextNumber.data?.voucher_no ?? '—'}
              />
              <SummaryRow label="Date" value={form.date || '—'} />
              <SummaryRow label="Payee type" value={payeeOptions.find((p) => p.id === form.payeeTypeId)?.name ?? '—'} />
              <SummaryRow label="Head" value={selectedHead?.name ?? '—'} />
              <SummaryRow label="Account" value={selectedAccount?.name ?? '—'} />
              <SummaryRow
                label={form.type === 'CONTRA' ? 'To account' : 'Cash / bank'}
                value={selectedCash?.name ?? '—'}
              />
              <SummaryRow label="Amount" value={form.amount ? money(Number(form.amount)) : '—'} bold />
            </Stack>
            <FormControlLabel
              sx={{ mt: 1.5 }}
              control={
                <input
                  type="checkbox"
                  checked={printAfterSave}
                  onChange={(event) => setPrintAfterSave(event.target.checked)}
                  disabled={busy}
                  style={{ marginRight: 8 }}
                />
              }
              label="Print voucher after save"
            />
            <Stack spacing={1} sx={{ mt: 1.5 }}>
              <Button
                variant="contained"
                size="large"
                startIcon={busy ? <CircularProgress size={16} color="inherit" /> : <Save size={18} />}
                onClick={() => void handleSave()}
                disabled={busy || editBlocked}
              >
                {busy ? 'Saving…' : printAfterSave ? 'Save & Print' : isEdit ? 'Save changes' : 'Save voucher'}
              </Button>
              {printAfterSave && (
                <Typography variant="caption" color="text.secondary">
                  The voucher is posted first, then opened in a print-ready PDF preview.
                </Typography>
              )}
              <Button
                variant="outlined"
                startIcon={<RotateCcw size={16} />}
                onClick={handleClear}
                disabled={busy}
              >
                Clear
              </Button>
              <Button
                variant="text"
                startIcon={<Printer size={16} />}
                onClick={() => {
                  if (lastSaved) void openVoucherPdf(lastSaved, me?.institution)
                  else setSnack({
                    severity: 'info',
                    message: 'Save the voucher first, then print it from here or the voucher detail page.',
                  })
                }}
                disabled={!lastSaved || busy}
              >
                Print last saved
              </Button>
            </Stack>
            <Alert severity="info" icon={<CheckCircle2 size={16} />} sx={{ mt: 2 }}>
              Saving runs in one database transaction: voucher, balanced ledger entries, cash/bank
              balances, attachments and the audit trail are committed together.
            </Alert>
          </Paper>
        </Grid>
      </Grid>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />

      <Dialog aria-labelledby="dialog-title-1" open={discardConfirm} onClose={() => setDiscardConfirm(false)} maxWidth="sm">
        <DialogTitle id="dialog-title-1">Discard unsaved voucher entry?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            Unsaved changes will be lost. The form will return to a blank entry.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDiscardConfirm(false)}>Keep Editing</Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => {
              setDiscardConfirm(false)
              resetForm()
              setSnack({ severity: 'info', message: 'Form cleared.' })
            }}
          >
            Discard Changes
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

function SummaryRow({
  label,
  value,
  bold = false,
}: {
  label: string
  value: React.ReactNode
  bold?: boolean
}) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <Typography
        variant="body2"
        sx={{ fontWeight: bold ? 700 : 500, textAlign: 'right', wordBreak: 'break-word' }}
      >
        {value}
      </Typography>
    </Box>
  )
}

export default VoucherEntry
