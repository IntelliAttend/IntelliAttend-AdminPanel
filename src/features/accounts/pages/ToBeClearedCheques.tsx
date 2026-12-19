import React, { useEffect, useMemo, useRef, useState } from 'react'
import { IntelliDateField } from '@shared/components/IntelliDateField'
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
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
  FileSpreadsheet,
  Filter,
  GripVertical,
  History,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Send,
  X,
} from 'lucide-react'
import ActionSnackbar, { type SnackbarMessage } from '@shared/components/ActionSnackbar'
import { accountsApi, openBlob, saveBlob } from '../api'
import {
  useAccountsCapabilities,
  useChequeFirms,
  useChequeStudents,
  useClearanceHistory,
  useReceiveCheque,
  useSendChequesForClearance,
  useToBeClearedCheques,
  useUpdateChequeStatus,
} from '../hooks/useAccounts'
import { ErrorNote, PageHeader, StatusChip } from '../components/AccountsUi'
import { money, shortDate } from '../utils/format'
import type { ChequeFilters, PendingCheque } from '../types'

const todayIso = () => {
  const now = new Date()
  return `${now.getFullYear()}-${`${now.getMonth() + 1}`.padStart(2, '0')}-${`${now.getDate()}`.padStart(2, '0')}`
}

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

type ColumnKey =
  | 'admission_no'
  | 'student_name'
  | 'ack_no'
  | 'ack_date'
  | 'cheque_no'
  | 'cheque_date'
  | 'clearance_date'
  | 'bank_name'
  | 'amount'
  | 'narration'
  | 'firm'
  | 'status'

interface GridColumn {
  key: ColumnKey
  header: string
  width: number
  align?: 'left' | 'right' | 'center'
  value: (row: PendingCheque) => string | number | null
  render: (row: PendingCheque) => React.ReactNode
}

const COLUMNS: GridColumn[] = [
  { key: 'admission_no', header: 'Admission No', width: 130, value: (r) => r.admission_no ?? '', render: (r) => r.admission_no || 'N/A' },
  { key: 'student_name', header: 'Student Name', width: 180, value: (r) => r.student_name ?? '', render: (r) => r.student_name || 'N/A' },
  { key: 'ack_no', header: 'Ack.No', width: 120, value: (r) => r.ack_no ?? '', render: (r) => r.ack_no || 'N/A' },
  { key: 'ack_date', header: 'Ack.Date', width: 105, value: (r) => r.ack_date ?? '', render: (r) => shortDate(r.ack_date) },
  { key: 'cheque_no', header: 'Cheque No', width: 110, value: (r) => r.cheque_no, render: (r) => <strong>{r.cheque_no}</strong> },
  { key: 'cheque_date', header: 'Cheque Date', width: 110, value: (r) => r.cheque_date, render: (r) => shortDate(r.cheque_date) },
  { key: 'clearance_date', header: 'Clearance Date', width: 115, value: (r) => r.clearance_date ?? '', render: (r) => shortDate(r.clearance_date) },
  { key: 'bank_name', header: 'Bank Name', width: 150, value: (r) => r.bank_name, render: (r) => r.bank_name },
  { key: 'amount', header: 'Amount', width: 125, align: 'right', value: (r) => r.amount, render: (r) => money(r.amount) },
  { key: 'narration', header: 'Narration', width: 200, value: (r) => r.narration ?? '', render: (r) => r.narration || '—' },
  { key: 'firm', header: 'Firm', width: 140, value: (r) => r.firm ?? '', render: (r) => r.firm || 'Unassigned' },
  { key: 'status', header: 'Status', width: 140, value: (r) => r.status, render: (r) => <StatusChip status={r.status} /> },
]

const SORTABLE: Record<string, string> = {
  admission_no: 'admission_no',
  student_name: 'student_name',
  ack_no: 'ack_no',
  ack_date: 'ack_date',
  cheque_no: 'cheque_no',
  cheque_date: 'cheque_date',
  clearance_date: 'clearance_date',
  bank_name: 'bank_name',
  amount: 'amount',
  narration: 'narration',
  firm: 'firm',
  status: 'status',
}

const NEXT_STATUSES: Record<string, string[]> = {
  RECEIVED: ['PENDING_CLEARANCE', 'SENT_FOR_CLEARANCE', 'ON_HOLD', 'CANCELLED'],
  PENDING_CLEARANCE: ['SENT_FOR_CLEARANCE', 'ON_HOLD', 'CANCELLED'],
  TO_BE_CLEARED: ['SENT_FOR_CLEARANCE', 'ON_HOLD', 'CANCELLED'],
  SENT_FOR_CLEARANCE: ['CLEARED', 'BOUNCED', 'ON_HOLD'],
  ON_HOLD: ['PENDING_CLEARANCE', 'SENT_FOR_CLEARANCE', 'CANCELLED'],
  CLEARED: [],
  BOUNCED: [],
  CANCELLED: [],
}

interface StudentOption {
  student_id: string
  admission_no: string
  name: string
}

const ToBeClearedCheques: React.FC = () => {
  const caps = useAccountsCapabilities()
  const firms = useChequeFirms()

  const [asOnDraft, setAsOnDraft] = useState(todayIso())
  const [firmDraft, setFirmDraft] = useState('')
  const [applied, setApplied] = useState<ChequeFilters>({ as_on: todayIso(), firm_id: '' })
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('cheque_date')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(25)
  const [showColumnFilters, setShowColumnFilters] = useState(false)
  const [columnSearch, setColumnSearch] = useState<Partial<Record<ColumnKey, string>>>({})
  const [groupBy, setGroupBy] = useState<ColumnKey | null>(null)
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set())
  const [widths, setWidths] = useState<Record<string, number>>(
    () => Object.fromEntries(COLUMNS.map((column) => [column.key, column.width])),
  )
  const [selected, setSelected] = useState<Map<string, PendingCheque>>(new Map())
  const [clearanceDate, setClearanceDate] = useState(todayIso())
  const [clearanceRemarks, setClearanceRemarks] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)

  const [receiveOpen, setReceiveOpen] = useState(false)
  const [studentSearch, setStudentSearch] = useState('')
  const [receiveForm, setReceiveForm] = useState({
    student: null as StudentOption | null,
    firm_id: '',
    cheque_no: '',
    bank_name: '',
    cheque_date: todayIso(),
    amount: '',
    ack_no: '',
    narration: '',
  })

  const [statusCheque, setStatusCheque] = useState<PendingCheque | null>(null)
  const [statusForm, setStatusForm] = useState({
    status: '',
    date: todayIso(),
    reference: '',
    reason: '',
  })

  const [historyOpen, setHistoryOpen] = useState(false)

  const students = useChequeStudents(studentSearch)
  const receive = useReceiveCheque()
  const send = useSendChequesForClearance()
  const updateStatus = useUpdateChequeStatus()
  const history = useClearanceHistory(
    { page: 1, page_size: 50, firm_id: applied.firm_id || undefined },
    historyOpen,
  )

  const filters = useMemo<ChequeFilters>(
    () => ({
      as_on: applied.as_on,
      firm_id: applied.firm_id,
      search: search || undefined,
      sort_by: sortBy,
      sort_dir: sortDir,
      page: page + 1,
      page_size: pageSize,
    }),
    [applied, search, sortBy, sortDir, page, pageSize],
  )
  const list = useToBeClearedCheques(filters)
  const loading = list.isFetching

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 400)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const visibleColumns = COLUMNS
  const filteredRows = useMemo(
    () =>
      (list.data?.items ?? []).filter((row) =>
        visibleColumns.every((column) => {
          const term = (columnSearch[column.key] ?? '').trim().toLowerCase()
          if (!term) return true
          return String(column.value(row) ?? '').toLowerCase().includes(term)
        }),
      ),
    [list.data?.items, columnSearch, visibleColumns],
  )

  const groups = useMemo(() => {
    if (!groupBy) return []
    const column = COLUMNS.find((item) => item.key === groupBy)
    if (!column) return []
    const grouped = new Map<string, PendingCheque[]>()
    filteredRows.forEach((row) => {
      const key = String(column.value(row) || 'Unassigned')
      grouped.set(key, [...(grouped.get(key) ?? []), row])
    })
    return [...grouped.entries()].sort(([a], [b]) => a.localeCompare(b))
  }, [filteredRows, groupBy])

  const selectedRows = [...selected.values()]
  const selectedTotal = selectedRows.reduce((sum, row) => sum + row.amount, 0)
  const pageIds = filteredRows.map((row) => row.id)
  const allSelected = pageIds.length > 0 && pageIds.every((id) => selected.has(id))
  const someSelected = pageIds.some((id) => selected.has(id)) && !allSelected

  const toggleAll = () => {
    setSelected((current) => {
      const next = new Map(current)
      if (allSelected) pageIds.forEach((id) => next.delete(id))
      else filteredRows.forEach((row) => next.set(row.id, row))
      return next
    })
  }

  const toggleRow = (row: PendingCheque) => {
    setSelected((current) => {
      const next = new Map(current)
      if (next.has(row.id)) next.delete(row.id)
      else next.set(row.id, row)
      return next
    })
  }

  const onShow = () => {
    if (!asOnDraft) {
      setSnack({ severity: 'warning', message: 'As On Date is required.' })
      return
    }
    setPage(0)
    setApplied({ as_on: asOnDraft, firm_id: firmDraft })
  }

  const onReset = () => {
    const now = todayIso()
    setAsOnDraft(now)
    setFirmDraft('')
    setSearchInput('')
    setSearch('')
    setColumnSearch({})
    setSortBy('cheque_date')
    setSortDir('desc')
    setPage(0)
    setGroupBy(null)
    setApplied({ as_on: now, firm_id: '' })
  }

  const onSort = (key: ColumnKey) => {
    if (!SORTABLE[key]) return
    if (sortBy === key) setSortDir((current) => (current === 'asc' ? 'desc' : 'asc'))
    else {
      setSortBy(key)
      setSortDir('asc')
    }
    setPage(0)
  }

  const onExportExcel = async () => {
    try {
      const blob = await accountsApi.exportCheques('excel', { ...applied, search: search || undefined, sort_by: sortBy, sort_dir: sortDir })
      saveBlob(blob, `To_Be_Cleared_Cheques_${applied.as_on}.xlsx`)
      setSnack({ severity: 'success', message: 'Filtered cheques exported to Excel.' })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const onPrint = async () => {
    try {
      const blob = await accountsApi.printCheques({ ...applied, search: search || undefined, sort_by: sortBy, sort_dir: sortDir })
      openBlob(blob)
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const submitForClearance = async () => {
    try {
      const result = await send.mutateAsync({
        cheque_ids: selectedRows.map((row) => row.id),
        sent_on: clearanceDate,
        remarks: clearanceRemarks.trim() || undefined,
      })
      setConfirmOpen(false)
      setSelected(new Map())
      setClearanceRemarks('')
      setSnack({
        severity: 'success',
        message: `${result.updated} cheque(s) sent for clearance on ${result.sent_on}. Total ${money(result.total_amount)}.`,
      })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const submitReceive = async () => {
    try {
      const created = await receive.mutateAsync({
        student_id: receiveForm.student?.student_id,
        firm_id: receiveForm.firm_id || undefined,
        cheque_no: receiveForm.cheque_no,
        bank_name: receiveForm.bank_name,
        cheque_date: receiveForm.cheque_date,
        amount: Number(receiveForm.amount || 0),
        acknowledgement_number: receiveForm.ack_no || undefined,
        narration: receiveForm.narration || undefined,
        party_name: receiveForm.student?.name,
      })
      setReceiveOpen(false)
      setReceiveForm({ student: null, firm_id: '', cheque_no: '', bank_name: '', cheque_date: todayIso(), amount: '', ack_no: '', narration: '' })
      setSnack({ severity: 'success', message: `Cheque ${created.cheque_no} received (Ack ${created.ack_no}).` })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const submitStatus = async () => {
    if (!statusCheque || !statusForm.status) return
    try {
      await updateStatus.mutateAsync({
        id: statusCheque.id,
        body: {
          status: statusForm.status,
          deposit_date: statusForm.status === 'SENT_FOR_CLEARANCE' ? statusForm.date : undefined,
          clearance_date: ['CLEARED', 'BOUNCED'].includes(statusForm.status) ? statusForm.date : undefined,
          transaction_reference: statusForm.reference || undefined,
          reason: statusForm.reason || undefined,
        },
      })
      setSnack({ severity: 'success', message: `Cheque ${statusCheque.cheque_no} updated to ${statusForm.status.replaceAll('_', ' ')}.` })
      setStatusCheque(null)
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  // ── column resizing ──────────────────────────────────────────────────
  const resizeStart = useRef<{ key: string; width: number; x: number } | null>(null)
  const startResize = (key: string, event: React.MouseEvent) => {
    event.preventDefault()
    resizeStart.current = { key, width: widths[key] ?? 120, x: event.clientX }
    const move = (moveEvent: MouseEvent) => {
      if (!resizeStart.current) return
      const delta = moveEvent.clientX - resizeStart.current.x
      setWidths((current) => ({
        ...current,
        [resizeStart.current!.key]: Math.max(90, resizeStart.current!.width + delta),
      }))
    }
    const stop = () => {
      resizeStart.current = null
      document.removeEventListener('mousemove', move)
      document.removeEventListener('mouseup', stop)
    }
    document.addEventListener('mousemove', move)
    document.addEventListener('mouseup', stop)
  }

  const summary = list.data?.summary

  return (
    <Box>
      <PageHeader
        title="To Be Cleared Cheques"
        subtitle="Student fee cheques received but not yet cleared by the bank."
        actions={(
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" startIcon={<History size={16} />} onClick={() => setHistoryOpen(true)}>
              Clearance History
            </Button>
            {caps.canSubmitCheque && (
              <Button variant="contained" startIcon={<Plus size={16} />} onClick={() => setReceiveOpen(true)}>
                Receive Cheque
              </Button>
            )}
          </Stack>
        )}
      />

      <Paper variant="outlined" sx={{ p: 1.5, mb: 1.5 }}>
        <Stack direction={{ xs: 'column', lg: 'row' }} spacing={1.25} alignItems={{ lg: 'center' }} useFlexGap flexWrap="wrap">
          <IntelliDateField
            label="As On Date"
            type="date"
            size="small"
            value={asOnDraft}
            onChange={(event) => setAsOnDraft(event.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ width: 180 }}
          />
          <TextField
            select
            label="Firm"
            size="small"
            value={firmDraft}
            onChange={(event) => setFirmDraft(event.target.value)}
            sx={{ width: 240 }}
          >
            <MenuItem value="">All</MenuItem>
            {(firms.data ?? []).map((firm) => (
              <MenuItem key={firm.id} value={firm.id}>{firm.name}</MenuItem>
            ))}
          </TextField>
          <Button variant="contained" onClick={onShow} sx={{ minWidth: 100 }}>Show</Button>
          <Button variant="outlined" startIcon={<Printer size={15} />} onClick={() => void onPrint()}>Print</Button>
          <Button
            variant="outlined"
            color="success"
            startIcon={<FileSpreadsheet size={15} />}
            disabled={!caps.canExportCheque}
            onClick={() => void onExportExcel()}
          >
            Excel Export
          </Button>
          <Button variant="text" startIcon={<RotateCcw size={15} />} onClick={onReset}>Reset</Button>
          <Box sx={{ flex: 1 }} />
          <TextField
            size="small"
            placeholder="Search cheque / student / admission / bank…"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            InputProps={{ startAdornment: <Search size={15} style={{ marginRight: 6 }} /> }}
            sx={{ width: 320 }}
          />
        </Stack>
        {summary && (
          <Stack direction="row" spacing={2} useFlexGap flexWrap="wrap" sx={{ mt: 1.25, fontSize: 12, color: 'text.secondary' }}>
            <span><strong>{summary.pending_count}</strong> pending · {money(summary.pending_amount)}</span>
            <span>Submitted: <strong>{summary.submitted_count}</strong> · {money(summary.submitted_amount)}</span>
            <span>Cleared: <strong>{summary.cleared_count}</strong> · {money(summary.cleared_amount)}</span>
            <span>Bounced: <strong>{summary.bounced_count}</strong> · {money(summary.bounced_amount)}</span>
          </Stack>
        )}
        <ErrorNote error={list.error ?? firms.error} />
      </Paper>

      <Paper variant="outlined" sx={{ mb: 1.5 }}>
        <Box
          onDragOver={(event) => event.preventDefault()}
          onDrop={(event) => {
            event.preventDefault()
            const key = event.dataTransfer.getData('text/plain') as ColumnKey
            if (COLUMNS.some((column) => column.key === key)) setGroupBy(key)
          }}
          sx={{ m: 1.5, border: '1px dashed #94a3b8', bgcolor: '#eef4fb', color: '#475569', px: 2, py: 1, fontSize: 13, display: 'flex', alignItems: 'center', gap: 1 }}
        >
          <GripVertical size={15} />
          {groupBy ? (
            <>
              Grouped by <strong>{COLUMNS.find((column) => column.key === groupBy)?.header}</strong>
              <IconButton size="small" onClick={() => setGroupBy(null)}><X size={14} /></IconButton>
            </>
          ) : (
            'Drag a column header and drop it here to group by that column'
          )}
        </Box>

        <Stack direction="row" spacing={1} justifyContent="flex-end" sx={{ px: 1.5, pb: 1 }}>
          <Button size="small" startIcon={<Filter size={14} />} onClick={() => setShowColumnFilters((current) => !current)}>
            Column filters
          </Button>
        </Stack>

        <TableContainer sx={{ maxHeight: '62vh', overflow: 'auto' }}>
          <Table size="small" stickyHeader sx={{ minWidth: Object.values(widths).reduce((sum, width) => sum + width, 0) + 50 }}>
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox" sx={{ width: 44, bgcolor: '#e8eef8' }}>
                  <Checkbox
                    size="small"
                    checked={allSelected}
                    indeterminate={someSelected}
                    onChange={toggleAll}
                  />
                </TableCell>
                {visibleColumns.map((column) => (
                  <TableCell
                    key={column.key}
                    align={column.align ?? 'left'}
                    draggable
                    onDragStart={(event) => event.dataTransfer.setData('text/plain', column.key)}
                    onClick={() => onSort(column.key)}
                    sx={{
                      width: widths[column.key],
                      minWidth: widths[column.key],
                      bgcolor: '#e8eef8',
                      fontWeight: 700,
                      cursor: SORTABLE[column.key] ? 'pointer' : 'grab',
                      position: 'relative',
                      userSelect: 'none',
                    }}
                  >
                    {column.header}
                    {sortBy === column.key && (sortDir === 'asc' ? ' ▲' : ' ▼')}
                    <Box
                      onMouseDown={(event) => startResize(column.key, event)}
                      onClick={(event) => event.stopPropagation()}
                      sx={{ position: 'absolute', right: 0, top: 0, height: '100%', width: 5, cursor: 'col-resize', '&:hover': { bgcolor: 'primary.light' } }}
                    />
                  </TableCell>
                ))}
                <TableCell sx={{ width: 90, minWidth: 90, bgcolor: '#e8eef8', fontWeight: 700 }}>Actions</TableCell>
              </TableRow>
              {showColumnFilters && (
                <TableRow>
                  <TableCell sx={{ p: 0.5, bgcolor: '#f8fafc' }} />
                  {visibleColumns.map((column) => (
                    <TableCell key={column.key} sx={{ p: 0.5, bgcolor: '#f8fafc' }}>
                      <TextField
                        size="small"
                        placeholder="Filter…"
                        value={columnSearch[column.key] ?? ''}
                        onChange={(event) =>
                          setColumnSearch((current) => ({ ...current, [column.key]: event.target.value }))
                        }
                        inputProps={{ style: { fontSize: 11, padding: '4px 6px' } }}
                        fullWidth
                      />
                    </TableCell>
                  ))}
                  <TableCell sx={{ p: 0.5, bgcolor: '#f8fafc' }} />
                </TableRow>
              )}
            </TableHead>
            <TableBody>
              {loading && filteredRows.length === 0 &&
                Array.from({ length: 6 }).map((_, index) => (
                  <TableRow key={`skeleton-${index}`}>
                    <TableCell padding="checkbox"><Skeleton variant="text" /></TableCell>
                    {visibleColumns.map((column) => (
                      <TableCell key={column.key}><Skeleton variant="text" width="80%" /></TableCell>
                    ))}
                    <TableCell><Skeleton variant="text" width="60%" /></TableCell>
                  </TableRow>
                ))}

              {!loading && filteredRows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={visibleColumns.length + 2}>
                    <Alert severity="info">
                      No cheques pending clearance for the selected date and firm. Adjust the filters or reset them.
                    </Alert>
                  </TableCell>
                </TableRow>
              )}

              {(groupBy ? groups : [['', filteredRows] as [string, PendingCheque[]]]).map(([groupKey, groupRows]) => {
                const isCollapsed = collapsed.has(groupKey)
                return (
                  <React.Fragment key={`group-${groupKey || 'all'}`}>
                    {groupBy && (
                      <TableRow
                        sx={{ bgcolor: 'action.hover', cursor: 'pointer' }}
                        onClick={() =>
                          setCollapsed((current) => {
                            const next = new Set(current)
                            if (next.has(groupKey)) next.delete(groupKey)
                            else next.add(groupKey)
                            return next
                          })
                        }
                      >
                        <TableCell colSpan={visibleColumns.length + 2} sx={{ fontWeight: 700 }}>
                          {isCollapsed ? '▸' : '▾'} {groupKey} · {groupRows.length} cheque(s) · {money(groupRows.reduce((sum, row) => sum + row.amount, 0))}
                        </TableCell>
                      </TableRow>
                    )}
                    {!isCollapsed && groupRows.map((row) => (
                      <TableRow key={row.id} hover selected={selected.has(row.id)}>
                        <TableCell padding="checkbox">
                          <Checkbox size="small" checked={selected.has(row.id)} onChange={() => toggleRow(row)} />
                        </TableCell>
                        {visibleColumns.map((column) => (
                          <TableCell key={column.key} align={column.align ?? 'left'}>
                            {column.render(row)}
                          </TableCell>
                        ))}
                        <TableCell>
                          {caps.canReconcileCheque && (
                            <Tooltip title="Update status">
                              <span>
                                <IconButton aria-label="Update status"
                                  size="small"
                                  onClick={() => {
                                    setStatusCheque(row)
                                    setStatusForm({ status: '', date: todayIso(), reference: '', reason: '' })
                                  }}
                                >
                                  <History size={14} />
                                </IconButton>
                              </span>
                            </Tooltip>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </React.Fragment>
                )
              })}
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
          rowsPerPageOptions={[10, 25, 50, 100]}
          labelDisplayedRows={({ from, to, count }) => `${from}–${to} of ${count}`}
        />
      </Paper>

      <Paper variant="outlined" sx={{ p: 1.5 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }}>
          <IntelliDateField
            label="Send for Clearance On"
            type="date"
            size="small"
            value={clearanceDate}
            onChange={(event) => setClearanceDate(event.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ width: 200 }}
          />
          <Button
            variant="contained"
            startIcon={<Send size={15} />}
            disabled={selectedRows.length === 0 || !caps.canSubmitCheque || send.isPending}
            onClick={() => setConfirmOpen(true)}
          >
            Send for Clearance
          </Button>
          <Typography variant="body2" color="text.secondary">
            {selectedRows.length} cheque(s) selected · {money(selectedTotal)}
          </Typography>
        </Stack>
      </Paper>

      {/* ── confirmation ─────────────────────────────────────────────── */}
      <Dialog aria-labelledby="dialog-title-1" open={confirmOpen} onClose={() => setConfirmOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle id="dialog-title-1">Send {selectedRows.length} cheque(s) for clearance?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 1.5 }}>
            The selected cheques will be marked SENT FOR CLEARANCE on <strong>{clearanceDate}</strong>. This does not mark them as cleared.
          </Typography>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', border: '1px solid #e2e8f0', p: 1.5, mb: 2 }}>
            <span>Selected cheques</span><strong>{selectedRows.length}</strong>
          </Box>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', border: '1px solid #e2e8f0', p: 1.5, mb: 2 }}>
            <span>Total amount</span><strong>{money(selectedTotal)}</strong>
          </Box>
          <TextField
            label="Remarks (optional)"
            size="small"
            fullWidth
            multiline
            minRows={2}
            value={clearanceRemarks}
            onChange={(event) => setClearanceRemarks(event.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={send.isPending} onClick={() => void submitForClearance()}>
            {send.isPending ? 'Submitting…' : 'Confirm'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── receive cheque ──────────────────────────────────────────── */}
      <Dialog aria-labelledby="dialog-title-2" open={receiveOpen} onClose={() => setReceiveOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-2">Receive Cheque</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Autocomplete
              options={students.data ?? []}
              value={receiveForm.student}
              onChange={(_, value) => setReceiveForm((current) => ({ ...current, student: value }))}
              onInputChange={(_, value) => setStudentSearch(value)}
              getOptionLabel={(option) => `${option.admission_no} — ${option.name}`}
              isOptionEqualToValue={(option, value) => option.student_id === value.student_id}
              loading={students.isFetching}
              renderInput={(params) => (
                <TextField {...params} label="Student (admission no or name)" required InputProps={{ ...params.InputProps, endAdornment: (<>{students.isFetching ? <CircularProgress size={16} /> : null}{params.InputProps.endAdornment}</>) }} />
              )}
            />
            <TextField select label="Firm" value={receiveForm.firm_id} onChange={(event) => setReceiveForm((current) => ({ ...current, firm_id: event.target.value }))}>
              <MenuItem value="">Unassigned</MenuItem>
              {(firms.data ?? []).map((firm) => (
                <MenuItem key={firm.id} value={firm.id}>{firm.name}</MenuItem>
              ))}
            </TextField>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label="Cheque No"
                value={receiveForm.cheque_no}
                onChange={(event) => setReceiveForm((current) => ({ ...current, cheque_no: event.target.value }))}
                required
                fullWidth
                InputLabelProps={{ shrink: undefined }}
                sx={{ minWidth: 0, '& .MuiInputBase-input': { lineHeight: 1.6 } }}
              />
              <TextField
                label="Bank Name"
                value={receiveForm.bank_name}
                onChange={(event) => setReceiveForm((current) => ({ ...current, bank_name: event.target.value }))}
                required
                fullWidth
                sx={{ minWidth: 0 }}
              />
            </Stack>
            <Stack direction="row" spacing={2}>
              <IntelliDateField label="Cheque Date" type="date" InputLabelProps={{ shrink: true }} value={receiveForm.cheque_date} onChange={(event) => setReceiveForm((current) => ({ ...current, cheque_date: event.target.value }))} fullWidth />
              <TextField label="Amount" type="number" value={receiveForm.amount} onChange={(event) => setReceiveForm((current) => ({ ...current, amount: event.target.value }))} required fullWidth />
            </Stack>
            <TextField label="Acknowledgement No (auto if blank)" value={receiveForm.ack_no} onChange={(event) => setReceiveForm((current) => ({ ...current, ack_no: event.target.value }))} />
            <TextField label="Narration" multiline minRows={2} value={receiveForm.narration} onChange={(event) => setReceiveForm((current) => ({ ...current, narration: event.target.value }))} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReceiveOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={receive.isPending} onClick={() => void submitReceive()}>
            {receive.isPending ? 'Saving…' : 'Receive'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── update status ──────────────────────────────────────────── */}
      <Dialog aria-labelledby="dialog-title-3" open={Boolean(statusCheque)} onClose={() => setStatusCheque(null)} maxWidth="xs" fullWidth>
        <DialogTitle id="dialog-title-3">Cheque {statusCheque?.cheque_no}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField select label="New status" value={statusForm.status} onChange={(event) => setStatusForm((current) => ({ ...current, status: event.target.value }))}>
              <MenuItem value="">Select…</MenuItem>
              {(NEXT_STATUSES[statusCheque?.status ?? ''] ?? []).map((state) => (
                <MenuItem key={state} value={state}>{state.replaceAll('_', ' ')}</MenuItem>
              ))}
            </TextField>
            <IntelliDateField
              label={['CLEARED', 'BOUNCED'].includes(statusForm.status) ? 'Clearance date' : 'Deposit date'}
              type="date"
              InputLabelProps={{ shrink: true }}
              value={statusForm.date}
              onChange={(event) => setStatusForm((current) => ({ ...current, date: event.target.value }))}
            />
            {['CLEARED', 'BOUNCED'].includes(statusForm.status) && (
              <TextField label="Transaction reference" value={statusForm.reference} onChange={(event) => setStatusForm((current) => ({ ...current, reference: event.target.value }))} />
            )}
            <TextField label="Reason / remarks" value={statusForm.reason} onChange={(event) => setStatusForm((current) => ({ ...current, reason: event.target.value }))} />
            {NEXT_STATUSES[statusCheque?.status ?? '']?.length === 0 && (
              <Alert severity="info">This cheque is in a terminal state and cannot be changed.</Alert>
            )}
            <Typography variant="caption" color="text.secondary">Every change is written to the cheque history and audit trail.</Typography>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setStatusCheque(null)}>Cancel</Button>
          <Button variant="contained" disabled={!statusForm.status || updateStatus.isPending} onClick={() => void submitStatus()}>
            {updateStatus.isPending ? 'Saving…' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── clearance history ───────────────────────────────────────── */}
      <Dialog aria-labelledby="dialog-title-4" open={historyOpen} onClose={() => setHistoryOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle id="dialog-title-4">Cheque Clearance History</DialogTitle>
        <DialogContent>
          {history.isLoading ? (
            <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress size={26} /></Box>
          ) : (history.data?.items.length ?? 0) === 0 ? (
            <Alert severity="info">No clearance history yet.</Alert>
          ) : (
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>When</TableCell>
                  <TableCell>Cheque</TableCell>
                  <TableCell>Student</TableCell>
                  <TableCell>Firm</TableCell>
                  <TableCell>From → To</TableCell>
                  <TableCell>Submitted On</TableCell>
                  <TableCell>By</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {history.data?.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{new Date(item.occurred_at).toLocaleString()}</TableCell>
                    <TableCell>{item.cheque_no} · {money(item.amount)}</TableCell>
                    <TableCell>{item.student_name ?? 'N/A'}</TableCell>
                    <TableCell>{item.firm ?? 'Unassigned'}</TableCell>
                    <TableCell>{item.from_status?.replaceAll('_', ' ') ?? '—'} → {item.to_status.replaceAll('_', ' ')}</TableCell>
                    <TableCell>{shortDate(item.submission_date)}</TableCell>
                    <TableCell>{item.actor_id ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHistoryOpen(false)}>Close</Button>
        </DialogActions>
      </Dialog>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}

export default ToBeClearedCheques
