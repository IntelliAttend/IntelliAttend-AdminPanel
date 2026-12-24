import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { IntelliDateField } from '@shared/components/IntelliDateField'
import { useNavigate } from 'react-router-dom'
import { useMeContext } from '@hooks/useMeContext'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Menu,
  MenuItem,
  Paper,
  Skeleton,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  ArrowDownWideNarrow,
  ArrowUpWideNarrow,
  Columns3,
  Eye,
  FileDown,
  FileSpreadsheet,
  Filter,
  GripVertical,
  Paperclip,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Ban,
  Search,
  X,
} from 'lucide-react'
import ActionSnackbar, { type SnackbarMessage } from '@shared/components/ActionSnackbar'
import { accountsApi, openBlob, saveBlob } from '../api'
import {
  useAccountHeads,
  useAccountsCapabilities,
  useAccountsSettings,
  useCancelVoucher,
  useVoucherConfig,
  useVouchers,
} from '../hooks/useAccounts'
import { ErrorNote, PageHeader } from '../components/AccountsUi'
import { money, shortDate } from '../utils/format'
import {
  exportReceiptsExcel,
  exportReceiptsPdf,
  type Orientation,
  type ReceiptColumn,
  type ReceiptRow,
} from '@features/fees/utils/receiptsExport'
import type { Voucher } from '../types'

type ColumnKey =
  | 'voucher_no' | 'voucher_date' | 'payee_type_name' | 'party_name' | 'voucher_type'
  | 'debit_account_name' | 'credit_account_name' | 'total_debit'
  | 'description' | 'payment_mode' | 'cheque_no' | 'cheque_date'
  | 'bank_name' | 'status' | 'actions'

interface GridColumn {
  key: ColumnKey
  header: string
  width: number
  render: (row: Voucher) => React.ReactNode
  value: (row: Voucher) => string | number | null | undefined
  align?: 'left' | 'right'
  serverSort?: string
}

const STATUS_CHIP: Record<string, 'default' | 'success' | 'warning' | 'error' | 'info'> = {
  POSTED: 'success',
  APPROVED: 'info',
  PENDING_APPROVAL: 'warning',
  DRAFT: 'default',
  CANCELLED: 'error',
}

const MODE_LABELS: Record<string, string> = {
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank Transfer',
  CHEQUE: 'Cheque',
  UPI: 'UPI',
  NEFT: 'NEFT',
  RTGS: 'RTGS',
  OTHER: 'Other',
}

const modeLabel = (mode: string) => MODE_LABELS[mode] ?? mode.replaceAll('_', ' ')

const todayIso = () => {
  const now = new Date()
  return `${now.getFullYear()}-${`${now.getMonth() + 1}`.padStart(2, '0')}-${`${now.getDate()}`.padStart(2, '0')}`
}

const monthStartIso = () => `${todayIso().slice(0, 7)}-01`

const errorMessage = (error: unknown): string => {
  const err = error as {
    response?: { status?: number; data?: { detail?: string | { error_code?: string; message?: string } } }
    message?: string
  }
  const detail = err.response?.data?.detail
  if (typeof detail === 'string') return detail.replaceAll('_', ' ')
  if (detail?.message) return detail.message
  if (detail?.error_code) return detail.error_code.replaceAll('_', ' ')
  if (err.response?.status === 409) return 'This change conflicts with existing data. Refresh and try again.'
  return err.message ?? 'Something went wrong.'
}

const ManageVouchers: React.FC = () => {
  const navigate = useNavigate()
  const { data: me } = useMeContext()
  const config = useVoucherConfig()
  const heads = useAccountHeads()
  const settings = useAccountsSettings()
  const { canCreateVoucher, canEditVoucher, canCancelVoucher, canExportReport } =
    useAccountsCapabilities()
  const cancel = useCancelVoucher()

  const modes = settings.data?.payment_modes?.length
    ? settings.data.payment_modes
    : Object.keys(MODE_LABELS)

  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState(todayIso())
  const [draftType, setDraftType] = useState('')
  const [draftStatus, setDraftStatus] = useState('')
  const [draftHead, setDraftHead] = useState('')
  const [draftMode, setDraftMode] = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [applied, setApplied] = useState<Record<string, string | number | undefined>>(() => ({
    date_from: monthStartIso(),
    date_to: todayIso(),
    page: 1,
    page_size: 20,
    sort_by: 'date',
    sort_dir: 'desc',
  }))
  const [dateError, setDateError] = useState('')
  const [exportingPdf, setExportingPdf] = useState(false)
  const [orientation, setOrientation] = useState<Orientation>('landscape')
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)

  const [hidden, setHidden] = useState<Set<ColumnKey>>(new Set())
  const [widths, setWidths] = useState<Record<string, number>>({})
  const [columnMenu, setColumnMenu] = useState<HTMLElement | null>(null)
  const [showColumnFilters, setShowColumnFilters] = useState(false)
  const [columnSearch, setColumnSearch] = useState<Record<string, string>>({})
  const [groupBy, setGroupBy] = useState<string | null>(null)
  const [groupRows, setGroupRows] = useState<Voucher[] | null>(null)
  const [groupLoading, setGroupLoading] = useState(false)
  const [localSort, setLocalSort] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(null)
  const [busyRow, setBusyRow] = useState<string | null>(null)
  const [exporting, setExporting] = useState(false)
  const [cancelTarget, setCancelTarget] = useState<Voucher | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [cancelError, setCancelError] = useState<string | null>(null)
  const dragStart = useRef<{ x: number; width: number; key: string } | null>(null)

  const filters = useMemo(
    () => ({ ...applied }),
    [applied],
  )
  const vouchers = useVouchers(filters)
  const statuses = useMemo(() => config.data?.statuses ?? [], [config.data?.statuses])
  const types = useMemo(() => config.data?.voucher_types ?? [], [config.data?.voucher_types])

  const statusLabel = useCallback(
    (status: string) =>
      statuses.find((option) => option.value === status)?.label ?? status.replaceAll('_', ' '),
    [statuses],
  )

  const cancelVoucher = useCallback((row: Voucher) => {
    setCancelError(null)
    setCancelReason('')
    setCancelTarget(row)
  }, [])

  const confirmCancelVoucher = async () => {
    if (!cancelTarget) return
    const reason = cancelReason.trim()
    if (!reason) { setCancelError('Reason is required.'); return }
    setCancelError(null)
    setBusyRow(`cancel-${cancelTarget.id}`)
    try {
      await cancel.mutateAsync({ id: cancelTarget.id, reason })
      setSnack({ severity: 'success', message: `${cancelTarget.voucher_no} cancelled with a reversal entry.` })
      await vouchers.refetch()
      setCancelTarget(null)
      setCancelReason('')
    } catch (error) {
      setCancelError(errorMessage(error))
    } finally {
      setBusyRow(null)
    }
  }

  const columns: GridColumn[] = useMemo(
    () => [
      {
        key: 'voucher_no',
        header: 'Voucher No',
        width: widths.voucher_no ?? 132,
        value: (row) => row.voucher_no,
        render: (row) => (
          <Button
            size="small"
            variant="text"
            sx={{ p: 0, minWidth: 0, fontWeight: 700, textTransform: 'none' }}
            onClick={() => navigate(`/dashboard/accounts/vouchers/${row.id}`)}
          >
            {row.voucher_no}
          </Button>
        ),
        serverSort: 'voucher_no',
      },
      {
        key: 'voucher_date',
        header: 'Date',
        width: widths.voucher_date ?? 112,
        value: (row) => row.voucher_date,
        render: (row) => shortDate(row.voucher_date),
        serverSort: 'date',
      },
      {
        key: 'payee_type_name',
        header: 'Payee Type',
        width: widths.payee_type_name ?? 130,
        value: (row) => row.payee_type_name,
        render: (row) => row.payee_type_name || '—',
      },
      {
        key: 'party_name',
        header: 'Payment To',
        width: widths.party_name ?? 170,
        value: (row) => row.party_name,
        render: (row) => row.party_name || '—',
      },
      {
        key: 'voucher_type',
        header: 'Transaction Type',
        width: widths.voucher_type ?? 135,
        value: (row) => row.voucher_type,
        render: (row) => row.voucher_type.replaceAll('_', ' '),
      },
      {
        key: 'debit_account_name',
        header: 'Debit Account',
        width: widths.debit_account_name ?? 200,
        value: (row) => row.debit_account_name,
        render: (row) => row.debit_account_name || '—',
      },
      {
        key: 'credit_account_name',
        header: 'Credit Account',
        width: widths.credit_account_name ?? 200,
        value: (row) => row.credit_account_name,
        render: (row) => row.credit_account_name || '—',
      },
      {
        key: 'total_debit',
        header: 'Amount',
        width: widths.total_debit ?? 130,
        value: (row) => row.total_debit,
        render: (row) => <strong>{money(row.total_debit)}</strong>,
        align: 'right',
        serverSort: 'amount',
      },
      {
        key: 'description',
        header: 'Remarks',
        width: widths.description ?? 230,
        value: (row) => row.description,
        render: (row) => row.description || row.remarks || '—',
      },
      {
        key: 'payment_mode',
        header: 'Pay Mode',
        width: widths.payment_mode ?? 135,
        value: (row) => row.payment_mode,
        render: (row) => modeLabel(row.payment_mode),
      },
      {
        key: 'cheque_no',
        header: 'Cheque No',
        width: widths.cheque_no ?? 120,
        value: (row) => row.cheque_no,
        render: (row) => row.cheque_no || '—',
      },
      {
        key: 'cheque_date',
        header: 'Cheque Date',
        width: widths.cheque_date ?? 120,
        value: (row) => row.cheque_date,
        render: (row) => (row.cheque_date ? shortDate(row.cheque_date) : '—'),
      },
      {
        key: 'bank_name',
        header: 'Bank Name',
        width: widths.bank_name ?? 160,
        value: (row) => row.bank_name,
        render: (row) => row.bank_name || '—',
      },
      {
        key: 'status',
        header: 'Status',
        width: widths.status ?? 120,
        value: (row) => row.status,
        render: (row) => (
          <Chip
            size="small"
            variant="outlined"
            color={STATUS_CHIP[row.status] ?? 'default'}
            label={statusLabel(row.status)}
          />
        ),
      },
      {
        key: 'actions',
        header: 'Actions',
        width: widths.actions ?? 170,
        value: () => '',
        render: (row) => (
          <Stack direction="row" spacing={0.5} justifyContent="flex-end">
            <Tooltip title="View voucher">
              <IconButton size="small" aria-label={`View ${row.voucher_no}`} onClick={() => navigate(`/dashboard/accounts/vouchers/${row.id}`)}>
                <Eye size={15} />
              </IconButton>
            </Tooltip>
            {canEditVoucher && ['DRAFT', 'PENDING_APPROVAL'].includes(row.status) && (
              <Tooltip title="Edit voucher">
                <IconButton size="small" aria-label={`Edit ${row.voucher_no}`} onClick={() => navigate(`/dashboard/accounts/vouchers/${row.id}/edit`)}>
                  <Pencil size={15} />
                </IconButton>
              </Tooltip>
            )}
            <Tooltip title="Print voucher">
              <IconButton size="small" aria-label={`Print ${row.voucher_no}`} disabled={busyRow === `print-${row.id}`} onClick={() => void printVoucher(row)}>
                {busyRow === `print-${row.id}` ? <CircularProgress size={14} /> : <Printer size={15} />}
              </IconButton>
            </Tooltip>
            <Tooltip title="Download PDF">
              <IconButton size="small" aria-label={`Download PDF ${row.voucher_no}`} disabled={busyRow === `pdf-${row.id}`} onClick={() => void downloadVoucher(row)}>
                {busyRow === `pdf-${row.id}` ? <CircularProgress size={14} /> : <FileDown size={15} />}
              </IconButton>
            </Tooltip>
            <Tooltip title="View attachments">
              <IconButton
                size="small"
                aria-label={`Attachments ${row.voucher_no}`}
                disabled={!row.attachment_count}
                onClick={() => navigate(`/dashboard/accounts/vouchers/${row.id}#attachments`)}
              >
                <AttachmentIcon count={row.attachment_count ?? 0} />
              </IconButton>
            </Tooltip>
            {canCancelVoucher && row.status !== 'CANCELLED' && (
              <Tooltip title="Cancel voucher.">
                <IconButton size="small" color="error" aria-label="Cancel voucher." onClick={() => void cancelVoucher(row)}>
                  <Ban size={15} />
                </IconButton>
              </Tooltip>
            )}
          </Stack>
        ),
      },
    ],
    [busyRow, canCancelVoucher, canEditVoucher, cancelVoucher, navigate, statusLabel, widths],
  )

  const visibleColumns = columns.filter((column) => !hidden.has(column.key))

  useEffect(() => {
    if (!groupBy) {
      setGroupRows(null)
      return
    }
    let cancelled = false
    setGroupLoading(true)
    void (async () => {
      try {
        const rows: Voucher[] = []
        for (let page = 1; page <= 100; page += 1) {
          const result = await accountsApi.vouchers({ ...filters, page, page_size: 100 })
          rows.push(...result.items)
          if (page >= result.pages) break
        }
        if (!cancelled) setGroupRows(rows)
      } catch (error) {
        if (!cancelled) setSnack({ severity: 'error', message: errorMessage(error) })
      } finally {
        if (!cancelled) setGroupLoading(false)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [groupBy, filters])

  const applyFilters = () => {
    if (dateFrom && dateTo && dateFrom > dateTo) {
      setDateError('To Date cannot be earlier than From Date.')
      setSnack({ severity: 'error', message: 'To Date cannot be earlier than From Date.' })
      return
    }
    setDateError('')
    setApplied({
      date_from: dateFrom || undefined,
      date_to: dateTo || undefined,
      voucher_type: draftType || undefined,
      voucher_status: draftStatus || undefined,
      head_id: draftHead || undefined,
      payment_mode: draftMode || undefined,
      search: searchInput.trim() || undefined,
      page: 1,
      page_size: Number(applied.page_size ?? 20),
      sort_by: applied.sort_by ?? 'date',
      sort_dir: applied.sort_dir ?? 'desc',
    })
    setLocalSort(null)
    void vouchers.refetch()
  }

  const resetFilters = () => {
    const from = ''
    const to = todayIso()
    setDateFrom(from)
    setDateTo(to)
    setDraftType('')
    setDraftStatus('')
    setDraftHead('')
    setDraftMode('')
    setSearchInput('')
    setDateError('')
    setApplied({
      date_from: from,
      date_to: to,
      page: 1,
      page_size: 20,
      sort_by: 'date',
      sort_dir: 'desc',
    })
    setGroupBy(null)
    setColumnSearch({})
    setLocalSort(null)
  }

  const sort = (column: GridColumn) => {
    if (column.key === 'actions') return
    if (column.serverSort) {
      const dir = applied.sort_by === column.serverSort && applied.sort_dir === 'asc' ? 'desc' : 'asc'
      setApplied((current) => ({ ...current, sort_by: column.serverSort, sort_dir: dir, page: 1 }))
      setLocalSort(null)
      return
    }
    const dir = localSort?.key === column.key && localSort.dir === 'asc' ? 'desc' : 'asc'
    setLocalSort({ key: column.key, dir })
  }

  const startResize = (column: GridColumn, event: React.MouseEvent<HTMLDivElement>) => {
    event.preventDefault()
    event.stopPropagation()
    const cell = event.currentTarget.closest('th')
    const rendered = cell?.getBoundingClientRect().width
    dragStart.current = {
      x: event.clientX,
      width: rendered && rendered > 0 ? rendered : widths[column.key] ?? column.width,
      key: column.key,
    }
    const move = (moveEvent: MouseEvent) => {
      const start = dragStart.current
      if (!start) return
      setWidths((current) => ({
        ...current,
        [start.key]: Math.max(90, start.width + moveEvent.clientX - start.x),
      }))
    }
    const stop = () => {
      dragStart.current = null
      document.removeEventListener('mousemove', move)
      document.removeEventListener('mouseup', stop)
    }
    document.addEventListener('mousemove', move)
    document.addEventListener('mouseup', stop)
  }

  const printVoucher = async (row: Voucher) => {
    setBusyRow(`print-${row.id}`)
    try {
      openBlob(await accountsApi.voucherPdf(row.id))
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    } finally {
      setBusyRow(null)
    }
  }

  const downloadVoucher = async (row: Voucher) => {
    setBusyRow(`pdf-${row.id}`)
    try {
      saveBlob(await accountsApi.voucherPdf(row.id), `${row.voucher_no.replace(/[^A-Za-z0-9._-]/g, '-')}.pdf`)
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    } finally {
      setBusyRow(null)
    }
  }

  const exportColumns: ReceiptColumn[] = visibleColumns
    .filter((column) => column.key !== 'actions')
    .map((column) => ({
      key: column.key === 'total_debit' ? 'amount' : column.key,
      label: column.key === 'total_debit' ? 'Amount (₹)' : column.header,
    }))

  const fetchAllForExport = async (): Promise<Voucher[]> => {
    const rows: Voucher[] = []
    let current = 1
    let pages = 1
    do {
      const result = await accountsApi.vouchers({ ...filters, page: current, page_size: 100 })
      rows.push(...result.items)
      pages = result.pages
      current += 1
    } while (current <= pages && current <= 100)
    return rows
  }

  const buildExportRows = (rows: Voucher[]): ReceiptRow[] => rows.map((row) => {
    const record: ReceiptRow = {}
    visibleColumns.filter((c) => c.key !== 'actions').forEach((column) => {
      const key = column.key === 'total_debit' ? 'amount' : column.key
      if (key === 'amount') record[key] = Number(row.total_debit || 0)
      else if (key === 'voucher_date') record[key] = shortDate(row.voucher_date)
      else if (key === 'payment_mode') record[key] = modeLabel(String(row.payment_mode || ''))
      else if (key === 'voucher_type') record[key] = String(row.voucher_type || '').replaceAll('_', ' ')
      else record[key] = String(column.value(row) ?? '—')
    })
    return record
  })

  const exportSubtitle = [
    dateFrom ? `From ${dateFrom}` : 'All past',
    `to ${dateTo || 'today'}`,
    draftType ? draftType.replaceAll('_', ' ') : '',
    draftStatus ? draftStatus.replaceAll('_', ' ') : '',
  ].filter(Boolean).join(' · ')

  const exportPdf = async () => {
    if (!canExportReport) return
    setExportingPdf(true)
    try {
      const rows = await fetchAllForExport()
      if (!rows.length) {
        setSnack({ severity: 'info', message: 'There are no vouchers to export for these filters.' })
        return
      }
      exportReceiptsPdf(buildExportRows(rows), exportColumns, { subtitle: exportSubtitle, orientation, title: 'Voucher Register', filename: 'vouchers' })
      setSnack({ severity: 'success', message: `Exported ${rows.length} vouchers to PDF.` })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    } finally {
      setExportingPdf(false)
    }
  }

  const exportExcel = async () => {
    if (!canExportReport) return
    setExporting(true)
    try {
      const rows = await fetchAllForExport()
      if (!rows.length) {
        setSnack({ severity: 'info', message: 'There are no vouchers to export for these filters.' })
        return
      }
      await exportReceiptsExcel(buildExportRows(rows), exportColumns, { subtitle: exportSubtitle, orientation, title: 'Voucher Register', filename: 'vouchers' })
      setSnack({ severity: 'success', message: `Exported ${rows.length} vouchers to Excel.` })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    } finally {
      setExporting(false)
    }
  }

  const sourceRows = useMemo(
    () => (groupBy ? groupRows ?? [] : vouchers.data?.items ?? []),
    [groupBy, groupRows, vouchers.data?.items],
  )
  const filteredRows = useMemo(() => {
    const rows = sourceRows.filter((row) =>
      Object.entries(columnSearch).every(([key, value]) => {
        if (!value) return true
        const column = columns.find((item) => item.key === key)
        return String(column?.value(row) ?? '')
          .toLowerCase()
          .includes(value.toLowerCase())
      }),
    )
    if (!localSort) return rows
    const column = columns.find((item) => item.key === localSort.key)
    if (!column) return rows
    return [...rows].sort((a, b) => {
      const left = column.value(a)
      const right = column.value(b)
      const result =
        typeof left === 'number' && typeof right === 'number'
          ? left - right
          : String(left ?? '').localeCompare(String(right ?? ''))
      return localSort.dir === 'asc' ? result : -result
    })
  }, [columns, columnSearch, localSort, sourceRows])

  const groups = useMemo(() => {
    if (!groupBy) return []
    const map = new Map<string, Voucher[]>()
    filteredRows.forEach((row) => {
      const key = String((row as unknown as Record<string, unknown>)[groupBy] ?? '—')
      map.set(key, [...(map.get(key) ?? []), row])
    })
    return Array.from(map.entries()).sort(([left], [right]) => left.localeCompare(right))
  }, [filteredRows, groupBy])

  const total = groupBy ? filteredRows.length : vouchers.data?.total ?? 0
  const displayedAmount = filteredRows.reduce((sum, row) => sum + row.total_debit, 0)
  const loading = vouchers.isLoading || (groupBy && groupLoading)

  const renderRow = (row: Voucher, grouped = false) => (
    <TableRow hover key={row.id}>
      {visibleColumns.map((column) => (
        <TableCell
          key={column.key}
          align={column.align ?? 'left'}
          sx={{ minWidth: column.width, width: column.width, maxWidth: column.width, overflow: 'hidden' }}
        >
          {grouped && column.key === 'voucher_no' ? (
            <Box sx={{ pl: 2 }}>{column.render(row)}</Box>
          ) : (
            column.render(row)
          )}
        </TableCell>
      ))}
    </TableRow>
  )

  return (
    <Box>
      <PageHeader
        title="Manage Vouchers"
        subtitle="Voucher register, filters, print, PDF/Excel export, cancellation and entry — all in one place."
        actions={
          <>
            <Button
              size="small"
              variant="outlined"
              startIcon={<RefreshCw size={15} />}
              onClick={() => void vouchers.refetch()}
              disabled={vouchers.isFetching}
            >
              Refresh
            </Button>
            {canCreateVoucher && (
              <Button
                size="small"
                variant="contained"
                startIcon={<Plus size={15} />}
                onClick={() => navigate('/dashboard/accounts/vouchers/entry')}
              >
                Voucher Entry
              </Button>
            )}
          </>
        }
      />

      <ErrorNote error={vouchers.error ?? config.error} />

      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5 }}>
          Search vouchers
        </Typography>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <IntelliDateField
            size="small"
            type="date"
            label="From Date"
            value={dateFrom}
            onChange={(event) => setDateFrom(event.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ width: 175 }}
          />
          <IntelliDateField
            size="small"
            type="date"
            label="To Date"
            value={dateTo}
            onChange={(event) => setDateTo(event.target.value)}
            InputLabelProps={{ shrink: true }}
            error={Boolean(dateError)}
            helperText={dateError}
            sx={{ width: 175 }}
          />
          <TextField
            select
            size="small"
            label="Transaction Type"
            value={draftType}
            onChange={(event) => setDraftType(event.target.value)}
            sx={{ minWidth: 180 }}
          >
            <MenuItem value="">All</MenuItem>
            {types.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Status"
            value={draftStatus}
            onChange={(event) => setDraftStatus(event.target.value)}
            sx={{ minWidth: 160 }}
          >
            <MenuItem value="">All</MenuItem>
            {statuses.map((option) => (
              <MenuItem key={option.value} value={option.value}>
                {option.label}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Head of Account"
            value={draftHead}
            onChange={(event) => setDraftHead(event.target.value)}
            sx={{ minWidth: 200 }}
          >
            <MenuItem value="">All heads</MenuItem>
            {(heads.data ?? []).map((head) => (
              <MenuItem key={head.id} value={head.id}>
                {head.name} ({head.code})
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Mode"
            value={draftMode}
            onChange={(event) => setDraftMode(event.target.value)}
            sx={{ minWidth: 150 }}
          >
            <MenuItem value="">All modes</MenuItem>
            {modes.map((mode) => (
              <MenuItem key={mode} value={mode}>
                {modeLabel(mode)}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            size="small"
            label="Search voucher no / party"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') applyFilters()
            }}
            sx={{ minWidth: 260, flex: 1 }}
          />
          <Button
            variant="contained"
            onClick={applyFilters}
            disabled={vouchers.isFetching}
            startIcon={vouchers.isFetching ? <CircularProgress size={14} color="inherit" /> : <Search size={15} />}
            sx={{ height: 40 }}
          >
            Show
          </Button>
          <ToggleButtonGroup
            size="small"
            exclusive
            value={orientation}
            onChange={(_e, v) => v && setOrientation(v)}
            aria-label="Export orientation"
            sx={{ height: 40 }}
          >
            <ToggleButton value="portrait">Portrait</ToggleButton>
            <ToggleButton value="landscape">Landscape</ToggleButton>
          </ToggleButtonGroup>
          <Tooltip title="Export only the filtered vouchers to Excel">
            <span>
              <Button
                variant="outlined"
                onClick={() => void exportExcel()}
                disabled={exporting || !canExportReport}
                startIcon={exporting ? <CircularProgress size={14} /> : <FileSpreadsheet size={15} />}
                sx={{ height: 40 }}
              >
                Excel Export
              </Button>
            </span>
          </Tooltip>
          <Tooltip title="Export only the filtered vouchers to a PDF register">
            <span>
              <Button
                variant="outlined"
                onClick={() => void exportPdf()}
                disabled={exportingPdf || !canExportReport}
                startIcon={exportingPdf ? <CircularProgress size={14} /> : <FileDown size={15} />}
                sx={{ height: 40 }}
              >
                PDF Register
              </Button>
            </span>
          </Tooltip>
          <Button variant="text" startIcon={<RotateCcw size={15} />} onClick={resetFilters} sx={{ height: 40 }}>
            Reset
          </Button>
        </Box>
        <Stack direction="row" spacing={1} sx={{ mt: 1.5, flexWrap: 'wrap', alignItems: 'center' }}>
          <Chip
            size="small"
            label="All past to present"
            color={!dateFrom && dateTo === todayIso() ? 'primary' : 'default'}
            onClick={() => { setDateFrom(''); setDateTo(todayIso()) }}
          />
          <Chip
            size="small"
            label="Today"
            color={dateFrom === todayIso() && dateTo === todayIso() ? 'primary' : 'default'}
            onClick={() => { setDateFrom(todayIso()); setDateTo(todayIso()) }}
          />
          <Chip
            size="small"
            label="This month"
            color={dateFrom === monthStartIso() && dateTo === todayIso() ? 'primary' : 'default'}
            onClick={() => { setDateFrom(monthStartIso()); setDateTo(todayIso()) }}
          />
          <Typography variant="caption" color="text.secondary" sx={{ ml: 1 }}>
            Set a date range, then click Show · Excel &amp; PDF use the visible columns above.
          </Typography>
        </Stack>
      </Paper>

      <Paper variant="outlined">
        <Box
          sx={{
            p: 1.5,
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            flexWrap: 'wrap',
            borderBottom: 1,
            borderColor: 'divider',
          }}
        >
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            {total} record{total === 1 ? '' : 's'}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {money(displayedAmount)} in view
          </Typography>
          <Box sx={{ flex: 1 }} />
          <Button
            size="small"
            startIcon={<Filter size={14} />}
            onClick={() => setShowColumnFilters((current) => !current)}
          >
            Column filters
          </Button>
          <Button size="small" startIcon={<Columns3 size={14} />} onClick={(event) => setColumnMenu(event.currentTarget)}>
            Columns
          </Button>
          <Chip size="small" variant="outlined" label="Drag a column header into the group bar" />
        </Box>

        <Box
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault()
            const key = event.dataTransfer.getData('text/voucher-column')
            if (key) setGroupBy(key)
          }}
          sx={{
            m: 1.5,
            p: 1.25,
            minHeight: 44,
            border: '1px dashed',
            borderColor: groupBy ? 'primary.main' : 'divider',
            borderRadius: 1,
            bgcolor: groupBy ? 'action.hover' : 'background.default',
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            flexWrap: 'wrap',
          }}
        >
          {groupBy ? (
            <>
              <Typography variant="caption" color="text.secondary">
                Grouped by
              </Typography>
              <Chip
                size="small"
                color="primary"
                label={columns.find((column) => column.key === groupBy)?.header ?? groupBy}
                onDelete={() => setGroupBy(null)}
                deleteIcon={<X size={13} />}
              />
              <Typography variant="caption" color="text.secondary">
                {groups.length} group{groups.length === 1 ? '' : 's'} · subtotals shown
              </Typography>
            </>
          ) : (
            <Typography variant="caption" color="text.secondary">
              Drag a column header and drop it here to group by that column.
            </Typography>
          )}
        </Box>

        <Menu anchorEl={columnMenu} open={Boolean(columnMenu)} onClose={() => setColumnMenu(null)}>
          {columns.map((column) => (
            <MenuItem key={column.key}>
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={!hidden.has(column.key)}
                    onChange={() =>
                      setHidden((current) => {
                        const next = new Set(current)
                        if (next.has(column.key)) next.delete(column.key)
                        else if (column.key !== 'actions') next.add(column.key)
                        return next
                      })
                    }
                  />
                }
                label={column.header}
              />
            </MenuItem>
          ))}
        </Menu>

        <TableContainer sx={{ maxWidth: '100%', overflowX: 'auto' }}>
          <Table size="small" sx={{ tableLayout: 'fixed', minWidth: 1800 }}>
            <colgroup>
              {visibleColumns.map((column) => (
                <col key={column.key} style={{ width: column.width }} />
              ))}
            </colgroup>
            <TableHead>
              <TableRow>
                {visibleColumns.map((column) => (
                  <TableCell
                    key={column.key}
                    draggable={column.key !== 'actions'}
                    onDragStart={(event) => event.dataTransfer.setData('text/voucher-column', column.key)}
                    align={column.align ?? 'left'}
                    sx={{ position: 'relative', fontWeight: 700, cursor: column.key === 'actions' ? 'default' : 'grab' }}
                  >
                    <Stack direction="row" spacing={0.5} alignItems="center" justifyContent={column.align === 'right' ? 'flex-end' : 'flex-start'}>
                      <GripVertical size={12} color="rgba(0,0,0,0.25)" />
                      <Box component="span" onClick={() => sort(column)} sx={{ cursor: 'pointer', whiteSpace: 'nowrap' }}>
                        {column.header}
                      </Box>
                      {(applied.sort_by === column.serverSort || localSort?.key === column.key) && (
                        applied.sort_dir === 'asc' || localSort?.dir === 'asc' ? (
                          <ArrowUpWideNarrow size={12} />
                        ) : (
                          <ArrowDownWideNarrow size={12} />
                        )
                      )}
                    </Stack>
                    <Box
                      onMouseDown={(event) => startResize(column, event)}
                      sx={{
                        position: 'absolute',
                        right: 0,
                        top: 0,
                        height: '100%',
                        width: 5,
                        cursor: 'col-resize',
                        '&:hover': { bgcolor: 'primary.light' },
                      }}
                    />
                  </TableCell>
                ))}
              </TableRow>
              {showColumnFilters && (
                <TableRow>
                  {visibleColumns.map((column) => (
                    <TableCell key={column.key} sx={{ p: 0.5 }}>
                      {column.key === 'actions' ? null : (
                        <TextField
                          size="small"
                          placeholder="Search…"
                          value={columnSearch[column.key] ?? ''}
                          onChange={(event) =>
                            setColumnSearch((current) => ({ ...current, [column.key]: event.target.value }))
                          }
                          inputProps={{ style: { fontSize: 11, padding: '4px 6px' } }}
                          fullWidth
                        />
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              )}
            </TableHead>
            <TableBody>
              {loading && !filteredRows.length &&
                Array.from({ length: 5 }).map((_, index) => (
                  <TableRow key={`skeleton-${index}`}>
                    {visibleColumns.map((column) => (
                      <TableCell key={column.key}>
                        <Skeleton variant="text" width="80%" />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}

              {!loading && !filteredRows.length && (
                <TableRow>
                  <TableCell colSpan={visibleColumns.length}>
                    <Alert severity="info">
                      No vouchers match the selected filters. Adjust the date range or clear the filters.
                    </Alert>
                  </TableCell>
                </TableRow>
              )}

              {groupBy
                ? groups.map(([key, rows]) => (
                    <React.Fragment key={`group-${key}`}>
                      <TableRow sx={{ bgcolor: 'action.hover' }}>
                        <TableCell colSpan={visibleColumns.length} sx={{ fontWeight: 700 }}>
                          <Stack direction="row" justifyContent="space-between">
                            <span>
                              {columns.find((column) => column.key === groupBy)?.header}: {key}
                            </span>
                            <span>{money(rows.reduce((sum, row) => sum + row.total_debit, 0))}</span>
                          </Stack>
                        </TableCell>
                      </TableRow>
                      {rows.map((row) => renderRow(row, true))}
                    </React.Fragment>
                  ))
                : filteredRows.map((row) => renderRow(row))}
            </TableBody>
          </Table>
        </TableContainer>

        {!groupBy && (
          <TablePagination
            component="div"
            count={total}
            page={Math.max(0, Number(applied.page ?? 1) - 1)}
            onPageChange={(_, next) => setApplied((current) => ({ ...current, page: next + 1 }))}
            rowsPerPage={Number(applied.page_size ?? 20)}
            onRowsPerPageChange={(event) =>
              setApplied((current) => ({ ...current, page: 1, page_size: Number(event.target.value) }))
            }
            rowsPerPageOptions={[10, 20, 50, 100]}
          />
        )}
      </Paper>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />

      <Dialog aria-labelledby="dialog-title-1" open={cancelTarget !== null} onClose={() => { if (!cancel.isPending) { setCancelTarget(null); setCancelError(null) } }} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-1">Cancel voucher {cancelTarget?.voucher_no}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Cancellation posts a reversal entry while retaining the original voucher.
          </Typography>
          {cancelError ? <Alert severity="error" sx={{ mb: 2 }}>{cancelError}</Alert> : null}
          <TextField
            label="Reason"
            multiline
            minRows={2}
            fullWidth
            required
            value={cancelReason}
            onChange={(event) => setCancelReason(event.target.value)}
            error={cancelTarget !== null && !cancelReason.trim()}
            helperText="Required. This is stored with the reversal."
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setCancelTarget(null); setCancelError(null) }} disabled={cancel.isPending}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            disabled={cancelTarget === null || !cancelReason.trim() || cancel.isPending}
            onClick={() => void confirmCancelVoucher()}
          >
            {cancel.isPending ? 'Confirming…' : 'Confirm Cancellation'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

function AttachmentIcon({ count }: { count: number }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}>
      <Paperclip size={15} color={count ? 'inherit' : 'rgba(0,0,0,0.25)'} />
      {count > 0 && (
        <Typography component="span" variant="caption">
          {count}
        </Typography>
      )}
    </Box>
  )
}

export default ManageVouchers
