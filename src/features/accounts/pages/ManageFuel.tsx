import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { IntelliDateField } from '@shared/components/IntelliDateField'
import { useNavigate } from 'react-router-dom'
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
  Grid,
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
  Tooltip,
  Typography,
} from '@mui/material'
import {
  ArrowDownWideNarrow,
  ArrowUpWideNarrow,
  Columns3,
  Eye,
  FileSpreadsheet,
  FileText,
  Filter,
  GripVertical,
  Pencil,
  Printer,
  RotateCcw,
  Search,
  X,
  XCircle,
} from 'lucide-react'
import ActionSnackbar, { type SnackbarMessage } from '@shared/components/ActionSnackbar'
import { accountsApi, openBlob, saveBlob } from '../api'
import {
  useAccountsCapabilities,
  useCancelFuelEntryVoucher,
  useFuelEntryConfig,
  useFuelEntryList,
  useFuelEntrySummary,
} from '../hooks/useAccounts'
import { ErrorNote, PageHeader, StatCard, StatusChip } from '../components/AccountsUi'
import { money, shortDate } from '../utils/format'
import type { Voucher } from '../types'

type ColumnKey =
  | 'voucher_no' | 'voucher_date' | 'fuel_quantity' | 'fuel_reading'
  | 'debit_account_name' | 'credit_account_name' | 'total_debit'
  | 'description' | 'status' | 'actions'

interface GridColumn {
  key: ColumnKey
  header: string
  width: number
  render: (row: Voucher) => React.ReactNode
  value: (row: Voucher) => string | number | null | undefined
  align?: 'left' | 'right'
  serverSort?: string
}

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

const ManageFuel: React.FC = () => {
  const navigate = useNavigate()
  const config = useFuelEntryConfig()
  const caps = useAccountsCapabilities()
  const cancel = useCancelFuelEntryVoucher()

  const [dateFrom, setDateFrom] = useState(monthStartIso())
  const [dateTo, setDateTo] = useState(todayIso())
  const [voucherNo, setVoucherNo] = useState('')
  const [debitAccountId, setDebitAccountId] = useState('')
  const [creditAccountId, setCreditAccountId] = useState('')
  const [paymentMode, setPaymentMode] = useState('')
  const [vehicleNumber, setVehicleNumber] = useState('')
  const [amountMin, setAmountMin] = useState('')
  const [amountMax, setAmountMax] = useState('')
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
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)
  const [cancelTarget, setCancelTarget] = useState<Voucher | null>(null)
  const [cancelReason, setCancelReason] = useState('')
  const [busyRow, setBusyRow] = useState('')
  const [exporting, setExporting] = useState(false)

  const [hidden, setHidden] = useState<Set<ColumnKey>>(new Set())
  const [widths, setWidths] = useState<Record<string, number>>({})
  const [columnMenu, setColumnMenu] = useState<HTMLElement | null>(null)
  const [showColumnFilters, setShowColumnFilters] = useState(false)
  const [columnSearch, setColumnSearch] = useState<Record<string, string>>({})
  const [groupBy, setGroupBy] = useState<string | null>(null)
  const [groupRows, setGroupRows] = useState<Voucher[] | null>(null)
  const [groupLoading, setGroupLoading] = useState(false)
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [localSort, setLocalSort] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(null)
  const dragStart = useRef<{ x: number; width: number; key: string } | null>(null)

  const filters = useMemo(() => ({ ...applied }), [applied])
  const list = useFuelEntryList(filters)
  const summary = useFuelEntrySummary(filters)
  const accounts = useMemo(() => config.data?.accounts ?? [], [config.data?.accounts])
  const paymentModes = useMemo(() => config.data?.payment_modes ?? [], [config.data?.payment_modes])

  const doCancel = async () => {
    if (!cancelTarget) return
    setBusyRow(cancelTarget.id)
    try {
      await cancel.mutateAsync({ id: cancelTarget.id, reason: cancelReason.trim() || 'Cancelled by user' })
      setSnack({ severity: 'success', message: `${cancelTarget.voucher_no} cancelled and ledger reversed.` })
      setCancelTarget(null)
      setCancelReason('')
      await list.refetch()
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    } finally {
      setBusyRow('')
    }
  }

  const columns: GridColumn[] = useMemo(
    () => [
      {
        key: 'voucher_no',
        header: 'Voucher No',
        width: widths.voucher_no ?? 130,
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
        width: widths.voucher_date ?? 110,
        value: (row) => row.voucher_date,
        render: (row) => shortDate(row.voucher_date),
        serverSort: 'date',
      },
      {
        key: 'fuel_quantity',
        header: 'Fuel Qty',
        width: widths.fuel_quantity ?? 100,
        value: (row) => Number(row.fuel_quantity ?? 0),
        render: (row) => `${Number(row.fuel_quantity ?? 0).toFixed(2)} L`,
        align: 'right',
        serverSort: 'fuel_quantity',
      },
      {
        key: 'fuel_reading',
        header: 'Reading',
        width: widths.fuel_reading ?? 100,
        value: (row) => Number(row.fuel_reading ?? 0),
        render: (row) => (row.fuel_reading === null || row.fuel_reading === undefined ? '—' : Number(row.fuel_reading).toFixed(2)),
        align: 'right',
        serverSort: 'reading',
      },
      {
        key: 'debit_account_name',
        header: 'Debit Account',
        width: widths.debit_account_name ?? 200,
        value: (row) => row.debit_account_name,
        render: (row) => row.debit_account_name ?? '—',
      },
      {
        key: 'credit_account_name',
        header: 'Credit Account',
        width: widths.credit_account_name ?? 200,
        value: (row) => row.credit_account_name,
        render: (row) => row.credit_account_name ?? '—',
      },
      {
        key: 'total_debit',
        header: 'Amount',
        width: widths.total_debit ?? 120,
        value: (row) => row.total_debit,
        render: (row) => money(row.total_debit),
        align: 'right',
        serverSort: 'amount',
      },
      {
        key: 'description',
        header: 'Remarks',
        width: widths.description ?? 220,
        value: (row) => row.description,
        render: (row) => row.description ?? '—',
      },
      {
        key: 'status',
        header: 'Status',
        width: widths.status ?? 110,
        value: (row) => row.status,
        render: (row) => <StatusChip status={row.status} />,
        serverSort: 'status',
      },
      {
        key: 'actions',
        header: 'Actions',
        width: widths.actions ?? 180,
        value: () => '',
        render: (row) => (
          <Stack direction="row" spacing={0.5}>
            <Tooltip title="View voucher details">
              <IconButton size="small" aria-label={`View ${row.voucher_no}`} onClick={() => navigate(`/dashboard/accounts/vouchers/${row.id}`)}>
                <Eye size={15} />
              </IconButton>
            </Tooltip>
            {caps.canEditFuel && ['DRAFT', 'PENDING_APPROVAL'].includes(row.status) && (
              <Tooltip title="Edit fuel entry">
                <IconButton
                  size="small"
                  aria-label={`Edit ${row.voucher_no}`}
                  onClick={() => navigate(`/dashboard/accounts/fuel-entry?edit=${row.id}`)}
                >
                  <Pencil size={15} />
                </IconButton>
              </Tooltip>
            )}
            {caps.canPrintFuel && (
              <Tooltip title="Print fuel voucher">
                <IconButton
                  size="small"
                  aria-label={`Print ${row.voucher_no}`}
                  disabled={busyRow === row.id}
                  onClick={async () => {
                    setBusyRow(row.id)
                    try {
                      openBlob(await accountsApi.fuelEntryVoucherPdf(row.id))
                    } catch (error) {
                      setSnack({ severity: 'error', message: errorMessage(error) })
                    } finally {
                      setBusyRow('')
                    }
                  }}
                >
                  <Printer size={15} />
                </IconButton>
              </Tooltip>
            )}
            {caps.canCancelFuel && row.status !== 'CANCELLED' && (
              <Tooltip title="Cancel / void voucher">
                <IconButton size="small" aria-label={`Cancel ${row.voucher_no}`} onClick={() => setCancelTarget(row)}>
                  <XCircle size={15} />
                </IconButton>
              </Tooltip>
            )}
          </Stack>
        ),
      },
    ],
    [busyRow, caps.canCancelFuel, caps.canEditFuel, caps.canPrintFuel, navigate, widths],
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
          const result = await accountsApi.fuelEntryList({ ...filters, page, page_size: 100 })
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
    return () => { cancelled = true }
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
      voucher_no: voucherNo.trim() || undefined,
      debit_account_id: debitAccountId || undefined,
      credit_account_id: creditAccountId || undefined,
      payment_mode: paymentMode || undefined,
      vehicle_number: vehicleNumber.trim() || undefined,
      amount_min: amountMin || undefined,
      amount_max: amountMax || undefined,
      search: searchInput.trim() || undefined,
      page: 1,
      page_size: Number(applied.page_size ?? 20),
      sort_by: applied.sort_by ?? 'date',
      sort_dir: applied.sort_dir ?? 'desc',
    })
    setLocalSort(null)
    void list.refetch()
  }

  const resetFilters = () => {
    const from = monthStartIso()
    const to = todayIso()
    setDateFrom(from)
    setDateTo(to)
    setVoucherNo('')
    setDebitAccountId('')
    setCreditAccountId('')
    setPaymentMode('')
    setVehicleNumber('')
    setAmountMin('')
    setAmountMax('')
    setSearchInput('')
    setDateError('')
    setApplied({ date_from: from, date_to: to, page: 1, page_size: 20, sort_by: 'date', sort_dir: 'desc' })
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

  const exportReport = async (format: 'excel' | 'pdf') => {
    if (format === 'excel' && !caps.canExportFuel) return
    setExporting(true)
    try {
      const blob = await accountsApi.fuelEntryExport(format, filters)
      if (format === 'excel') {
        saveBlob(blob, `Manage_Fuel_${todayIso()}.xlsx`)
        setSnack({ severity: 'success', message: 'Filtered fuel transactions exported to Excel.' })
      } else {
        openBlob(blob)
      }
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    } finally {
      setExporting(false)
    }
  }

  const sourceRows = useMemo(
    () => (groupBy ? groupRows ?? [] : list.data?.items ?? []),
    [groupBy, groupRows, list.data?.items],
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

  const groupTotals = useCallback(
    (rows: Voucher[]) => ({
      count: rows.length,
      quantity: rows.reduce((sum, row) => sum + Number(row.fuel_quantity ?? 0), 0),
      amount: rows.reduce((sum, row) => sum + row.total_debit, 0),
    }),
    [],
  )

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

  const total = groupBy ? filteredRows.length : list.data?.total ?? 0
  const loading = list.isLoading || (groupBy && groupLoading)
  const summaryData = summary.data

  return (
    <Box>
      <PageHeader
        title="Manage Fuel"
        subtitle="Search, group, review and export every fuel transaction posted through Fuel Entry."
        actions={
          <>
            <Button size="small" variant="outlined" onClick={() => navigate('/dashboard/accounts/fuel-management/manage-fuel/masters')}>
              Fuel Masters
            </Button>
            <Button size="small" variant="outlined" onClick={() => navigate('/dashboard/accounts/fuel-entry')}>
              Fuel Entry
            </Button>
            {caps.canPrintFuel && (
              <Button
                size="small"
                variant="outlined"
                startIcon={<FileText size={15} />}
                disabled={exporting}
                onClick={() => void exportReport('pdf')}
              >
                PDF Report
              </Button>
            )}
          </>
        }
      />

      <ErrorNote error={list.error ?? config.error ?? summary.error} />

      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard label="Total Fuel Transactions" value={summaryData?.count ?? 0} caption="In selected period" color="primary.main" />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard
            label="Total Fuel Quantity"
            value={`${(summaryData?.total_quantity ?? 0).toFixed(2)} L`}
            caption="Fuel purchased"
          />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard label="Total Fuel Expenses" value={money(summaryData?.total_amount ?? 0)} color="error.main" />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard label="Average Fuel Cost Per Unit" value={money(summaryData?.avg_cost_per_litre ?? 0)} caption="Per litre" />
        </Grid>
      </Grid>

      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <IntelliDateField
            size="small"
            type="date"
            label="From Date"
            value={dateFrom}
            onChange={(event) => setDateFrom(event.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ width: 165 }}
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
            sx={{ width: 165 }}
          />
          <Button
            variant="contained"
            onClick={applyFilters}
            disabled={list.isFetching}
            startIcon={list.isFetching ? <CircularProgress size={14} color="inherit" /> : <Search size={15} />}
            sx={{ height: 40 }}
          >
            SHOW
          </Button>
          <Tooltip title="Export only the filtered fuel transactions to Excel">
            <span>
              <Button
                variant="outlined"
                onClick={() => void exportReport('excel')}
                disabled={exporting || !caps.canExportFuel}
                startIcon={exporting ? <CircularProgress size={14} /> : <FileSpreadsheet size={15} />}
                sx={{ height: 40 }}
              >
                Excel Export
              </Button>
            </span>
          </Tooltip>
        </Box>

        <Typography variant="subtitle2" sx={{ fontWeight: 700, mt: 2, mb: 1 }}>
          Advanced filters
        </Typography>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <TextField size="small" label="Voucher Number" value={voucherNo} onChange={(event) => setVoucherNo(event.target.value)} sx={{ width: 170 }} />
          <TextField
            select
            size="small"
            label="Debit Account"
            value={debitAccountId}
            onChange={(event) => setDebitAccountId(event.target.value)}
            sx={{ minWidth: 190 }}
          >
            <MenuItem value="">All</MenuItem>
            {accounts.filter((row) => row.category === 'EXPENSE').map((row) => (
              <MenuItem key={row.id} value={row.id}>{row.name} ({row.code})</MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Credit Account"
            value={creditAccountId}
            onChange={(event) => setCreditAccountId(event.target.value)}
            sx={{ minWidth: 190 }}
          >
            <MenuItem value="">All</MenuItem>
            {accounts.filter((row) => ['CASH', 'BANK'].includes(row.account_type)).map((row) => (
              <MenuItem key={row.id} value={row.id}>{row.name} ({row.code})</MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Payment Mode"
            value={paymentMode}
            onChange={(event) => setPaymentMode(event.target.value)}
            sx={{ minWidth: 170 }}
          >
            <MenuItem value="">All</MenuItem>
            {paymentModes.map((mode) => (
              <MenuItem key={mode} value={mode}>{MODE_LABELS[mode] ?? mode.replaceAll('_', ' ')}</MenuItem>
            ))}
          </TextField>
          <TextField size="small" label="Vehicle Number" value={vehicleNumber} onChange={(event) => setVehicleNumber(event.target.value)} sx={{ width: 170 }} />
          <TextField size="small" type="number" label="Amount Min" value={amountMin} onChange={(event) => setAmountMin(event.target.value)} inputProps={{ min: 0, step: '0.01' }} sx={{ width: 140 }} />
          <TextField size="small" type="number" label="Amount Max" value={amountMax} onChange={(event) => setAmountMax(event.target.value)} inputProps={{ min: 0, step: '0.01' }} sx={{ width: 140 }} />
          <TextField
            size="small"
            label="Search voucher / party"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            onKeyDown={(event) => { if (event.key === 'Enter') applyFilters() }}
            sx={{ minWidth: 230, flex: 1 }}
          />
          <Button variant="text" startIcon={<RotateCcw size={15} />} onClick={resetFilters} sx={{ height: 40 }}>
            Reset Filters
          </Button>
        </Box>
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
            {money(filteredRows.reduce((sum, row) => sum + row.total_debit, 0))} in view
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
        </Box>

        <Box
          data-testid="fuel-group-dropzone"
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault()
            const key = event.dataTransfer.getData('text/fuel-column')
            if (key) {
              setGroupBy(key)
              setCollapsed(new Set())
            }
          }}
          sx={{
            m: 1.5,
            p: 1.25,
            minHeight: 44,
            borderRadius: 1,
            bgcolor: groupBy ? 'primary.dark' : 'primary.main',
            color: 'common.white',
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            flexWrap: 'wrap',
          }}
        >
          {groupBy ? (
            <>
              <Typography variant="caption" sx={{ color: 'common.white', opacity: 0.85 }}>
                Grouped by
              </Typography>
              <Chip
                size="small"
                color="primary"
                label={columns.find((column) => column.key === groupBy)?.header ?? groupBy}
                onDelete={() => setGroupBy(null)}
                deleteIcon={<X size={13} />}
              />
              <Typography variant="caption" sx={{ color: 'common.white', opacity: 0.85 }}>
                {groups.length} group{groups.length === 1 ? '' : 's'} · count, litres and amount shown
              </Typography>
            </>
          ) : (
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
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
          <Table size="small" sx={{ tableLayout: 'fixed', minWidth: 1550 }}>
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
                    onDragStart={(event) => event.dataTransfer.setData('text/fuel-column', column.key)}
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
                      <TableCell key={column.key}><Skeleton variant="text" width="80%" /></TableCell>
                    ))}
                  </TableRow>
                ))}

              {!loading && !filteredRows.length && (
                <TableRow>
                  <TableCell colSpan={visibleColumns.length}>
                    <Alert severity="info">
                      No fuel transactions match the selected filters. Adjust the date range or reset the filters.
                    </Alert>
                  </TableCell>
                </TableRow>
              )}

              {groupBy
                ? groups.map(([key, rows]) => {
                    const totals = groupTotals(rows)
                    const isCollapsed = collapsed.has(key)
                    return (
                      <React.Fragment key={`group-${key}`}>
                        <TableRow
                          sx={{ bgcolor: 'action.hover', cursor: 'pointer' }}
                          onClick={() =>
                            setCollapsed((current) => {
                              const next = new Set(current)
                              if (next.has(key)) next.delete(key)
                              else next.add(key)
                              return next
                            })
                          }
                        >
                          <TableCell colSpan={visibleColumns.length} sx={{ fontWeight: 700 }}>
                            <Stack direction="row" justifyContent="space-between" gap={2} flexWrap="wrap">
                              <span>
                                {isCollapsed ? '▸' : '▾'} {columns.find((column) => column.key === groupBy)?.header}: {key}
                              </span>
                              <Typography variant="caption" color="text.secondary">
                                {totals.count} transaction{totals.count === 1 ? '' : 's'} · {totals.quantity.toFixed(2)} L · {money(totals.amount)}
                              </Typography>
                            </Stack>
                          </TableCell>
                        </TableRow>
                        {!isCollapsed && rows.map((row) => renderRow(row, true))}
                      </React.Fragment>
                    )
                  })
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

      <Dialog aria-labelledby="dialog-title-1" open={Boolean(cancelTarget)} onClose={() => setCancelTarget(null)} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-1">Cancel {cancelTarget?.voucher_no}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Cancelling reverses the ledger entries and voids the linked fuel entry. The transaction history is kept.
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
          <Button color="error" variant="contained" disabled={Boolean(busyRow)} onClick={() => void doCancel()}>
            Cancel voucher
          </Button>
        </DialogActions>
      </Dialog>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}

export default ManageFuel
