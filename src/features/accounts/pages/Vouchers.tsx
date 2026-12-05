import React, { useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Box,
  Button,
  CircularProgress,
  Divider,
  IconButton,
  Menu,
  MenuItem,
  Paper,
  Stack,
  TablePagination,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  ArrowDownWideNarrow,
  ArrowUpWideNarrow,
  Eye,
  FileDown,
  FileSpreadsheet,
  MoreHorizontal,
  Paperclip,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  XCircle,
} from 'lucide-react'
import ActionSnackbar, { type SnackbarMessage } from '@shared/components/ActionSnackbar'
import { useMeContext } from '@hooks/useMeContext'
import { accountsApi } from '../api'
import {
  useAccountHeads,
  useAccountsCapabilities,
  useAccountsSettings,
  useCancelVoucher,
  useVouchers,
} from '../hooks/useAccounts'
import {
  AccountsTable,
  ErrorNote,
  type Column,
  PageHeader,
  StatusChip,
} from '../components/AccountsUi'
import { money, shortDate } from '../utils/format'
import { downloadVoucherPdf, generateVoucherListPdf, openVoucherPdf } from '../utils/voucherPdf'
import { exportVouchersExcel } from '../utils/voucherExcel'
import { VOUCHER_TYPES } from '../types'
import type { Voucher, VoucherStatus } from '../types'

const STATUSES: VoucherStatus[] = ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'POSTED', 'CANCELLED']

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

const errorMessage = (error: unknown): string => {
  const err = error as {
    response?: { data?: { detail?: string | { error_code?: string; message?: string } } }
    message?: string
  }
  const detail = err.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (detail?.message) return detail.message
  if (detail?.error_code) return detail.error_code.replaceAll('_', ' ')
  return err.message ?? 'Something went wrong.'
}

interface FilterState {
  search: string
  voucher_type: string
  voucher_status: string
  head_id: string
  payment_mode: string
  date_from: string
  date_to: string
  sort_by: string
  sort_dir: 'asc' | 'desc'
}

const Vouchers: React.FC = () => {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { data: me } = useMeContext()
  const settings = useAccountsSettings()
  const heads = useAccountHeads()
  const { canCreateVoucher, canEditVoucher, canCancelVoucher, canExportReport, canView } =
    useAccountsCapabilities()
  const cancel = useCancelVoucher()

  const [filters, setFilters] = useState<FilterState>(() => ({
    search: searchParams.get('search') ?? '',
    voucher_type: searchParams.get('voucher_type') ?? '',
    voucher_status: searchParams.get('voucher_status') ?? '',
    head_id: searchParams.get('head_id') ?? '',
    payment_mode: searchParams.get('payment_mode') ?? '',
    date_from: searchParams.get('date_from') ?? '',
    date_to: searchParams.get('date_to') ?? '',
    sort_by: searchParams.get('sort_by') ?? 'date',
    sort_dir: (searchParams.get('sort_dir') as 'asc' | 'desc') || 'desc',
  }))
  const [page, setPage] = useState(() => {
    const value = Number(searchParams.get('page') ?? 1)
    return Number.isFinite(value) && value > 0 ? value : 1
  })
  const [pageSize, setPageSize] = useState(20)
  const [menu, setMenu] = useState<{ anchor: HTMLElement; row: Voucher } | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [exporting, setExporting] = useState<'pdf' | 'excel' | null>(null)
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)

  const query = useMemo(
    () => ({ ...filters, page, page_size: pageSize }),
    [filters, page, pageSize],
  )
  const vouchers = useVouchers(query)
  const items = vouchers.data?.items ?? []
  const total = vouchers.data?.total ?? 0
  const modes = settings.data?.payment_modes?.length
    ? settings.data.payment_modes
    : Object.keys(MODE_LABELS)

  const setFilter = <K extends keyof FilterState>(key: K, value: FilterState[K]) => {
    setFilters((current) => ({ ...current, [key]: value }))
    setPage(1)
  }

  const resetFilters = () => {
    setFilters({
      search: '',
      voucher_type: '',
      voucher_status: '',
      head_id: '',
      payment_mode: '',
      date_from: '',
      date_to: '',
      sort_by: 'date',
      sort_dir: 'desc',
    })
    setPage(1)
  }

  const fetchAll = async (): Promise<Voucher[]> => {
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

  const exportPdf = async () => {
    setExporting('pdf')
    try {
      const rows = await fetchAll()
      if (!rows.length) {
        setSnack({ severity: 'info', message: 'There are no vouchers to export for these filters.' })
        return
      }
      generateVoucherListPdf(
        rows,
        me?.institution,
        { ...filters },
        { count: rows.length, amount: rows.reduce((sum, row) => sum + row.total_debit, 0) },
      ).save(`Voucher_Register_${new Date().toISOString().slice(0, 10)}.pdf`)
      setSnack({ severity: 'success', message: `Exported ${rows.length} vouchers to PDF.` })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    } finally {
      setExporting(null)
    }
  }

  const exportExcel = async () => {
    setExporting('excel')
    try {
      const rows = await fetchAll()
      if (!rows.length) {
        setSnack({ severity: 'info', message: 'There are no vouchers to export for these filters.' })
        return
      }
      await exportVouchersExcel(rows, { ...filters })
      setSnack({ severity: 'success', message: `Exported ${rows.length} vouchers to Excel.` })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    } finally {
      setExporting(null)
    }
  }

  const printOrDownload = async (row: Voucher, mode: 'print' | 'download') => {
    setBusy(`${mode}-${row.id}`)
    try {
      const detail = await accountsApi.voucher(row.id)
      if (mode === 'print') openVoucherPdf(detail, me?.institution)
      else downloadVoucherPdf(detail, me?.institution)
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    } finally {
      setBusy(null)
    }
  }

  const cancelVoucher = async (row: Voucher) => {
    const reason = window.prompt(
      `Cancel voucher ${row.voucher_no} for ${money(row.total_debit)}?\n\n` +
        'A reversing ledger entry is posted and the original voucher is retained. Enter a reason:',
    )
    if (reason === null) return
    if (!reason.trim()) {
      setSnack({ severity: 'warning', message: 'A cancellation reason is required.' })
      return
    }
    setBusy(`cancel-${row.id}`)
    try {
      await cancel.mutateAsync({ id: row.id, reason: reason.trim() })
      setSnack({ severity: 'success', message: `Voucher ${row.voucher_no} cancelled with a reversal entry.` })
      await vouchers.refetch()
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    } finally {
      setBusy(null)
    }
  }

  const columns: Array<Column<Voucher>> = [
    {
      key: 'sno',
      header: 'S.No',
      align: 'center',
      render: (row) => (page - 1) * pageSize + items.findIndex((item) => item.id === row.id) + 1,
    },
    {
      key: 'no',
      header: 'Voucher No',
      render: (row) => (
        <Typography
          component="button"
          variant="body2"
          onClick={() => navigate(`/dashboard/accounts/vouchers/${row.id}`)}
          sx={{
            fontWeight: 700,
            border: 0,
            background: 'none',
            p: 0,
            cursor: 'pointer',
            color: 'primary.main',
            textAlign: 'left',
          }}
        >
          {row.voucher_no}
        </Typography>
      ),
    },
    { key: 'date', header: 'Date', render: (row) => shortDate(row.voucher_date) },
    { key: 'type', header: 'Type', render: (row) => row.voucher_type.replaceAll('_', ' ') },
    { key: 'party', header: 'Payment To', render: (row) => row.party_name || '—' },
    { key: 'head', header: 'Head', render: (row) => row.head_name || '—' },
    {
      key: 'account',
      header: 'Account',
      render: (row) =>
        row.account_name ? (
          <Box>
            <Typography variant="body2">{row.account_name}</Typography>
            {row.account_code && (
              <Typography variant="caption" color="text.secondary">
                {row.account_code}
              </Typography>
            )}
          </Box>
        ) : (
          '—'
        ),
    },
    { key: 'mode', header: 'Mode', render: (row) => modeLabel(row.payment_mode) },
    {
      key: 'amount',
      header: 'Amount',
      align: 'right',
      render: (row) => <strong>{money(row.total_debit)}</strong>,
    },
    {
      key: 'created',
      header: 'Created By',
      render: (row) => row.created_by_name || row.created_by || '—',
    },
    { key: 'status', header: 'Status', render: (row) => <StatusChip status={row.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <IconButton
          size="small"
          aria-label={`Actions for ${row.voucher_no}`}
          onClick={(event) => setMenu({ anchor: event.currentTarget, row })}
          disabled={busy === `print-${row.id}` || busy === `download-${row.id}` || busy === `cancel-${row.id}`}
        >
          {busy === `print-${row.id}` ||
          busy === `download-${row.id}` ||
          busy === `cancel-${row.id}` ? (
            <CircularProgress size={16} color="inherit" />
          ) : (
            <MoreHorizontal size={17} />
          )}
        </IconButton>
      ),
    },
  ]

  const activeFilterCount = Object.entries(filters).filter(([key, value]) => {
    if (key === 'sort_by') return value !== 'date'
    if (key === 'sort_dir') return value !== 'desc'
    return Boolean(value)
  }).length

  const editing = menu?.row && ['DRAFT', 'PENDING_APPROVAL'].includes(menu.row.status)

  return (
    <Box>
      <PageHeader
        title="Vouchers"
        subtitle="Payment, receipt, contra and journal vouchers with their head, ledger account and posting status."
        actions={
          <>
            <Button size="small" variant="outlined" onClick={() => navigate('/dashboard/accounts/vouchers/manage')}>
              Manage Vouchers
            </Button>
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
                New voucher
              </Button>
            )}
          </>
        }
      />
      <ErrorNote error={vouchers.error ?? settings.error ?? heads.error} />

      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1.5, flexWrap: 'wrap' }}>
          <Search size={16} />
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
            Search &amp; filters
          </Typography>
          {activeFilterCount > 0 && (
            <Button size="small" startIcon={<RotateCcw size={14} />} onClick={resetFilters}>
              Reset {activeFilterCount}
            </Button>
          )}
          <Box sx={{ flex: 1 }} />
          <Tooltip title="Export the filtered vouchers to a printable PDF register">
            <span>
              <Button
                size="small"
                variant="outlined"
                startIcon={exporting === 'pdf' ? <CircularProgress size={14} /> : <FileDown size={15} />}
                onClick={() => void exportPdf()}
                disabled={Boolean(exporting) || !(canExportReport || canView)}
              >
                Export PDF
              </Button>
            </span>
          </Tooltip>
          <Tooltip title="Export the filtered vouchers to Excel">
            <span>
              <Button
                size="small"
                variant="outlined"
                startIcon={
                  exporting === 'excel' ? <CircularProgress size={14} /> : <FileSpreadsheet size={15} />
                }
                onClick={() => void exportExcel()}
                disabled={Boolean(exporting) || !(canExportReport || canView)}
              >
                Export Excel
              </Button>
            </span>
          </Tooltip>
        </Stack>

        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <TextField
            size="small"
            label="Search"
            value={filters.search}
            onChange={(event) => setFilter('search', event.target.value)}
            placeholder="Voucher no, party, reference, narration"
            sx={{ minWidth: 260 }}
          />
          <TextField
            select
            size="small"
            label="Type"
            value={filters.voucher_type}
            onChange={(event) => setFilter('voucher_type', event.target.value)}
            sx={{ minWidth: 150 }}
          >
            <MenuItem value="">All types</MenuItem>
            {VOUCHER_TYPES.map((type) => (
              <MenuItem key={type} value={type}>
                {type.replaceAll('_', ' ')}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Status"
            value={filters.voucher_status}
            onChange={(event) => setFilter('voucher_status', event.target.value)}
            sx={{ minWidth: 160 }}
          >
            <MenuItem value="">All statuses</MenuItem>
            {STATUSES.map((status) => (
              <MenuItem key={status} value={status}>
                {status.replaceAll('_', ' ')}
              </MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Head of Account"
            value={filters.head_id}
            onChange={(event) => setFilter('head_id', event.target.value)}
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
            value={filters.payment_mode}
            onChange={(event) => setFilter('payment_mode', event.target.value)}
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
            type="date"
            label="From"
            InputLabelProps={{ shrink: true }}
            value={filters.date_from}
            onChange={(event) => setFilter('date_from', event.target.value)}
          />
          <TextField
            size="small"
            type="date"
            label="To"
            InputLabelProps={{ shrink: true }}
            value={filters.date_to}
            onChange={(event) => setFilter('date_to', event.target.value)}
          />
          <TextField
            select
            size="small"
            label="Sort by"
            value={filters.sort_by}
            onChange={(event) => setFilter('sort_by', event.target.value)}
            sx={{ minWidth: 140 }}
          >
            <MenuItem value="date">Date</MenuItem>
            <MenuItem value="amount">Amount</MenuItem>
            <MenuItem value="voucher_no">Voucher No</MenuItem>
          </TextField>
          <Button
            size="small"
            variant="outlined"
            startIcon={
              filters.sort_dir === 'asc' ? (
                <ArrowUpWideNarrow size={15} />
              ) : (
                <ArrowDownWideNarrow size={15} />
              )
            }
            onClick={() => setFilter('sort_dir', filters.sort_dir === 'asc' ? 'desc' : 'asc')}
            sx={{ height: 40 }}
          >
            {filters.sort_dir === 'asc' ? 'Ascending' : 'Descending'}
          </Button>
        </Box>
      </Paper>

      <Paper variant="outlined">
        <Box sx={{ p: 2, pb: 0 }}>
          <AccountsTable
            columns={columns}
            rows={items}
            rowKey={(row) => row.id}
            empty={
              vouchers.isLoading
                ? 'Loading vouchers…'
                : 'No vouchers match these filters. Create the first voucher entry.'
            }
          />
        </Box>
        <TablePagination
          component="div"
          count={total}
          page={Math.max(0, page - 1)}
          onPageChange={(_, next) => setPage(next + 1)}
          rowsPerPage={pageSize}
          onRowsPerPageChange={(event) => {
            setPageSize(Number(event.target.value))
            setPage(1)
          }}
          rowsPerPageOptions={[10, 20, 50, 100]}
        />
      </Paper>

      <Menu anchorEl={menu?.anchor ?? null} open={Boolean(menu)} onClose={() => setMenu(null)}>
        <MenuItem
          onClick={() => {
            if (menu) navigate(`/dashboard/accounts/vouchers/${menu.row.id}`)
            setMenu(null)
          }}
        >
          <Eye size={15} style={{ marginRight: 8 }} /> View
        </MenuItem>
        {canEditVoucher && editing && (
          <MenuItem
            onClick={() => {
              if (menu) navigate(`/dashboard/accounts/vouchers/${menu.row.id}/edit`)
              setMenu(null)
            }}
          >
            <Pencil size={15} style={{ marginRight: 8 }} /> Edit
          </MenuItem>
        )}
        <Divider />
        <MenuItem
          onClick={() => {
            if (menu) void printOrDownload(menu.row, 'print')
            setMenu(null)
          }}
        >
          <Printer size={15} style={{ marginRight: 8 }} /> Print voucher
        </MenuItem>
        <MenuItem
          onClick={() => {
            if (menu) void printOrDownload(menu.row, 'download')
            setMenu(null)
          }}
        >
          <FileDown size={15} style={{ marginRight: 8 }} /> Download PDF
        </MenuItem>
        <MenuItem
          disabled={!menu?.row.attachment_count}
          onClick={() => {
            if (menu) navigate(`/dashboard/accounts/vouchers/${menu.row.id}#attachments`)
            setMenu(null)
          }}
        >
          <Paperclip size={15} style={{ marginRight: 8 }} /> Attachments
          {Boolean(menu?.row.attachment_count) && (
            <Typography component="span" variant="caption" sx={{ ml: 1, color: 'text.secondary' }}>
              ({menu?.row.attachment_count})
            </Typography>
          )}
        </MenuItem>
        {canCancelVoucher && menu?.row.status !== 'CANCELLED' && <Divider />}
        {canCancelVoucher && menu?.row.status !== 'CANCELLED' && (
          <MenuItem
            sx={{ color: 'error.main' }}
            onClick={() => {
              if (menu) void cancelVoucher(menu.row)
              setMenu(null)
            }}
          >
            <XCircle size={15} style={{ marginRight: 8 }} /> Cancel voucher
          </MenuItem>
        )}
      </Menu>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}

export default Vouchers
