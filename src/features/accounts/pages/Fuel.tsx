import React, { useEffect, useMemo, useState } from 'react'
import { IntelliDateField } from '@shared/components/IntelliDateField'
import { useNavigate } from 'react-router-dom'
import {
  Box,
  Button,
  IconButton,
  MenuItem,
  Paper,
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
import { Eye, FilePlus2, FileSpreadsheet, Printer, RotateCcw, Search } from 'lucide-react'
import ActionSnackbar, { type SnackbarMessage } from '@shared/components/ActionSnackbar'
import { accountsApi, openBlob, saveBlob } from '../api'
import {
  useAccountsCapabilities,
  useFuelEntryConfig,
  useFuelEntryList,
} from '../hooks/useAccounts'
import { ErrorNote, PageHeader, StatusChip } from '../components/AccountsUi'
import { money, shortDate } from '../utils/format'
import type { Voucher } from '../types'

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

interface RegisterFilters {
  date_from: string
  date_to: string
  vehicle_id: string
  fuel_type: string
}

const SORTABLE: Record<string, string> = {
  date: 'voucher_date',
  quantity: 'fuel_quantity',
  amount: 'total_debit',
  voucher_no: 'voucher_no',
}

const Fuel: React.FC = () => {
  const navigate = useNavigate()
  const caps = useAccountsCapabilities()
  const config = useFuelEntryConfig()
  const [draft, setDraft] = useState<RegisterFilters>({
    date_from: monthStartIso(),
    date_to: todayIso(),
    vehicle_id: '',
    fuel_type: '',
  })
  const [applied, setApplied] = useState<RegisterFilters>({ ...draft })
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('voucher_date')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(20)
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 400)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const filters = useMemo(
    () => ({
      ...applied,
      search: search || undefined,
      sort_by: sortBy,
      sort_dir: sortDir,
      page: page + 1,
      page_size: pageSize,
    }),
    [applied, search, sortBy, sortDir, page, pageSize],
  )
  const list = useFuelEntryList(filters)
  const rows = list.data?.items ?? []

  const onShow = () => {
    if (!draft.date_from || !draft.date_to) {
      setSnack({ severity: 'warning', message: 'From and To dates are required.' })
      return
    }
    if (draft.date_to < draft.date_from) {
      setSnack({ severity: 'warning', message: 'To Date cannot be earlier than From Date.' })
      return
    }
    setPage(0)
    setApplied({ ...draft })
  }

  const onReset = () => {
    const next = { date_from: monthStartIso(), date_to: todayIso(), vehicle_id: '', fuel_type: '' }
    setDraft(next)
    setApplied(next)
    setSearchInput('')
    setSearch('')
    setSortBy('voucher_date')
    setSortDir('desc')
    setPage(0)
  }

  const onSort = (key: string) => {
    const serverKey = SORTABLE[key]
    if (!serverKey) return
    if (sortBy === serverKey) setSortDir((current) => (current === 'asc' ? 'desc' : 'asc'))
    else {
      setSortBy(serverKey)
      setSortDir('asc')
    }
    setPage(0)
  }

  const onExport = async (format: 'excel' | 'pdf') => {
    try {
      const blob = await accountsApi.fuelEntryExport(format, filters)
      if (format === 'excel') {
        saveBlob(blob, `Fuel_Register_${applied.date_from}_${applied.date_to}.xlsx`)
        setSnack({ severity: 'success', message: 'Fuel register exported to Excel.' })
      } else {
        openBlob(blob)
      }
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const columns: Array<{ key: string; header: string; align?: 'left' | 'right'; width?: number; render: (row: Voucher, index: number) => React.ReactNode }> = [
    { key: 'sno', header: 'S.No', width: 55, render: (_, index) => page * pageSize + index + 1 },
    { key: 'date', header: 'Date', width: 100, render: (row) => shortDate(row.voucher_date) },
    { key: 'vehicle_number', header: 'Vehicle Number', width: 120, render: (row) => row.fuel?.vehicle_number ?? row.vehicle_number ?? 'N/A' },
    { key: 'vehicle_name', header: 'Vehicle Name', width: 140, render: (row) => row.fuel?.vehicle_name ?? row.vehicle_name ?? 'N/A' },
    { key: 'fuel_type', header: 'Fuel Type', width: 95, render: (row) => row.fuel?.fuel_type ?? row.fuel_type ?? 'N/A' },
    { key: 'fuel_station', header: 'Fuel Station', width: 130, render: (row) => row.fuel?.fuel_station ?? '—' },
    { key: 'quantity', header: 'Quantity (L)', align: 'right', width: 100, render: (row) => (row.fuel?.quantity_litres ?? row.fuel_quantity ?? 0).toFixed(2) },
    { key: 'rate', header: 'Rate / L', align: 'right', width: 95, render: (row) => money(row.fuel?.rate_per_litre ?? row.fuel_rate ?? 0) },
    { key: 'total', header: 'Total Amount', align: 'right', width: 115, render: (row) => money(row.total_debit) },
    { key: 'odometer', header: 'Odometer', align: 'right', width: 95, render: (row) => (row.fuel?.current_reading ?? row.fuel_reading ?? 0).toFixed(2) },
    { key: 'driver', header: 'Driver Name', width: 120, render: (row) => row.fuel?.driver_name ?? row.driver_name ?? '—' },
    { key: 'mode', header: 'Payment Mode', width: 105, render: (row) => row.payment_mode.replaceAll('_', ' ') },
    { key: 'remarks', header: 'Remarks', width: 160, render: (row) => row.description ?? row.remarks ?? '—' },
    { key: 'entered_by', header: 'Entered By', width: 120, render: (row) => row.created_by_name ?? row.created_by ?? 'System' },
    {
      key: 'status', header: 'Status', width: 100,
      render: (row) => <StatusChip status={row.status} />,
    },
    {
      key: 'actions', header: '', width: 55,
      render: (row) => (
        <Tooltip title="View transaction">
          <IconButton size="small" aria-label={`View ${row.voucher_no}`} onClick={() => navigate(`/dashboard/accounts/vouchers/${row.id}`)}>
            <Eye size={15} />
          </IconButton>
        </Tooltip>
      ),
    },
  ]

  return (
    <Box>
      <PageHeader
        title="Fuel Register"
        subtitle="Every posted fuel transaction, from the same voucher-backed records as Fuel Entry."
        actions={(
          <Stack direction="row" spacing={1}>
            {caps.canCreateFuel && (
              <Button variant="contained" size="small" startIcon={<FilePlus2 size={15} />} onClick={() => navigate('/dashboard/accounts/fuel-entry')}>
                Fuel Entry
              </Button>
            )}
            <Button variant="outlined" size="small" startIcon={<Printer size={15} />} disabled={!caps.canExportFuel} onClick={() => void onExport('pdf')}>Print</Button>
            <Button variant="outlined" size="small" color="success" startIcon={<FileSpreadsheet size={15} />} disabled={!caps.canExportFuel} onClick={() => void onExport('excel')}>
              Excel
            </Button>
          </Stack>
        )}
      />

      <Paper variant="outlined" sx={{ p: 1.5, mb: 1.5 }}>
        <Stack direction={{ xs: 'column', lg: 'row' }} spacing={1.25} alignItems={{ lg: 'center' }} useFlexGap flexWrap="wrap">
          <IntelliDateField label="From Date" type="date" size="small" InputLabelProps={{ shrink: true }} value={draft.date_from} onChange={(event) => setDraft({ ...draft, date_from: event.target.value })} sx={{ width: 165 }} />
          <IntelliDateField label="To Date" type="date" size="small" InputLabelProps={{ shrink: true }} value={draft.date_to} onChange={(event) => setDraft({ ...draft, date_to: event.target.value })} sx={{ width: 165 }} />
          <TextField select label="Vehicle" size="small" value={draft.vehicle_id} onChange={(event) => setDraft({ ...draft, vehicle_id: event.target.value })} sx={{ width: 220 }}>
            <MenuItem value="">All vehicles</MenuItem>
            {(config.data?.vehicles ?? []).map((vehicle) => (
              <MenuItem key={vehicle.id} value={vehicle.id}>{vehicle.vehicle_number} — {vehicle.vehicle_name}</MenuItem>
            ))}
          </TextField>
          <TextField select label="Fuel Type" size="small" value={draft.fuel_type} onChange={(event) => setDraft({ ...draft, fuel_type: event.target.value })} sx={{ width: 150 }}>
            <MenuItem value="">All types</MenuItem>
            {(config.data?.fuel_types ?? []).map((type) => (
              <MenuItem key={type} value={type}>{type}</MenuItem>
            ))}
          </TextField>
          <Button variant="contained" onClick={onShow} sx={{ minWidth: 100 }}>Show</Button>
          <Button variant="text" startIcon={<RotateCcw size={15} />} onClick={onReset}>Reset</Button>
          <Box sx={{ flex: 1 }} />
          <TextField
            size="small"
            placeholder="Search voucher, vehicle, station, driver…"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            InputProps={{ startAdornment: <Search size={15} style={{ marginRight: 6 }} /> }}
            sx={{ width: 320 }}
          />
        </Stack>
        <ErrorNote error={config.error ?? list.error} />
      </Paper>

      <Paper variant="outlined">
        <TableContainer sx={{ maxHeight: '66vh', overflow: 'auto' }}>
          <Table size="small" stickyHeader sx={{ minWidth: 1700 }}>
            <TableHead>
              <TableRow>
                {columns.map((column) => (
                  <TableCell
                    key={column.key}
                    align={column.align ?? 'left'}
                    onClick={() => onSort(column.key)}
                    sx={{
                      width: column.width,
                      minWidth: column.width,
                      bgcolor: '#e8eef8',
                      fontWeight: 700,
                      fontSize: 11.5,
                      whiteSpace: 'nowrap',
                      cursor: SORTABLE[column.key] ? 'pointer' : 'default',
                      userSelect: 'none',
                    }}
                  >
                    {column.header}
                    {SORTABLE[column.key] === sortBy && (sortDir === 'asc' ? ' ▲' : ' ▼')}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {list.isLoading && rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={columns.length}><Typography variant="body2" color="text.secondary">Loading fuel transactions…</Typography></TableCell>
                </TableRow>
              )}
              {!list.isLoading && rows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={columns.length}><Typography variant="body2" color="text.secondary">No fuel transactions match the selected filters.</Typography></TableCell>
                </TableRow>
              )}
              {rows.map((row, index) => (
                <TableRow key={row.id} hover>
                  {columns.map((column) => (
                    <TableCell key={column.key} align={column.align ?? 'left'} sx={{ fontSize: 12 }}>
                      {column.render(row, index)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination
          component="div"
          count={list.data?.total ?? 0}
          page={page}
          onPageChange={(_, next) => setPage(next)}
          rowsPerPage={pageSize}
          onRowsPerPageChange={(event) => { setPageSize(Number(event.target.value)); setPage(0) }}
          rowsPerPageOptions={[10, 20, 50, 100]}
          labelDisplayedRows={({ from, to, count }) => `${from}–${to} of ${count}`}
        />
      </Paper>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}

export default Fuel
