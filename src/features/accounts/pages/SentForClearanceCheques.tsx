import React, { useEffect, useMemo, useRef, useState } from 'react'
import { IntelliDateField } from '@shared/components/IntelliDateField'
import {
  Alert,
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
  CheckCircle2,
  FileSpreadsheet,
  Filter,
  GripVertical,
  History,
  Printer,
  RotateCcw,
  Search,
  Undo2,
  X,
} from 'lucide-react'
import ActionSnackbar, { type SnackbarMessage } from '@shared/components/ActionSnackbar'
import { accountsApi, openBlob, saveBlob } from '../api'
import {
  useAccountsCapabilities,
  useChequeFirms,
  useChequeReturnReasons,
  useClearanceHistory,
  useGenerateChequeReceipts,
  useReturnCheques,
  useSentForClearanceCheques,
} from '../hooks/useAccounts'
import { ErrorNote, PageHeader } from '../components/AccountsUi'
import { money, shortDate } from '../utils/format'
import type { ChequeSentFilters, ClearanceResult, SentCheque } from '../types'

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
  | 'bank_name'
  | 'amount'
  | 'narration'
  | 'firm'
  | 'cheque_reason'

interface GridColumn {
  key: ColumnKey
  header: string
  width: number
  align?: 'left' | 'right' | 'center'
  value: (row: SentCheque) => string | number | null
  render: (row: SentCheque) => React.ReactNode
}

const COLUMNS: GridColumn[] = [
  { key: 'admission_no', header: 'Admission No', width: 120, value: (r) => r.admission_no ?? '', render: (r) => r.admission_no || 'N/A' },
  { key: 'student_name', header: 'Student Name', width: 160, value: (r) => r.student_name ?? '', render: (r) => r.student_name || 'N/A' },
  { key: 'ack_no', header: 'Ack.No', width: 115, value: (r) => r.ack_no ?? '', render: (r) => r.ack_no || 'N/A' },
  { key: 'ack_date', header: 'Ack.Date', width: 100, value: (r) => r.ack_date ?? '', render: (r) => shortDate(r.ack_date) },
  { key: 'cheque_no', header: 'Cheque No', width: 105, value: (r) => r.cheque_no, render: (r) => <strong>{r.cheque_no}</strong> },
  { key: 'cheque_date', header: 'Cheque Date', width: 105, value: (r) => r.cheque_date, render: (r) => shortDate(r.cheque_date) },
  { key: 'bank_name', header: 'Bank Name', width: 145, value: (r) => r.bank_name, render: (r) => r.bank_name },
  { key: 'amount', header: 'Amount', width: 120, align: 'right', value: (r) => r.amount, render: (r) => money(r.amount) },
  { key: 'narration', header: 'Narration', width: 180, value: (r) => r.narration ?? '', render: (r) => r.narration || '—' },
  { key: 'firm', header: 'Firm', width: 130, value: (r) => r.firm ?? '', render: (r) => r.firm || 'Unassigned' },
  { key: 'cheque_reason', header: 'Cheque Reason', width: 160, value: (r) => r.cheque_reason ?? '', render: (r) => r.cheque_reason || '—' },
]

const SORTABLE: Record<string, string> = {
  admission_no: 'admission_no',
  student_name: 'student_name',
  ack_no: 'ack_no',
  ack_date: 'ack_date',
  cheque_no: 'cheque_no',
  cheque_date: 'cheque_date',
  bank_name: 'bank_name',
  amount: 'amount',
  narration: 'narration',
  firm: 'firm',
  cheque_reason: 'cheque_reason',
}

const SentForClearanceCheques: React.FC = () => {
  const caps = useAccountsCapabilities()
  const firms = useChequeFirms()
  const reasons = useChequeReturnReasons()

  const [asOnDraft, setAsOnDraft] = useState(todayIso())
  const [firmDraft, setFirmDraft] = useState('')
  const [bankDraft, setBankDraft] = useState('')
  const [applied, setApplied] = useState<ChequeSentFilters>({ as_on: todayIso(), firm_id: '' })
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('sent_for_clearance_date')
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
  const [selected, setSelected] = useState<Map<string, SentCheque>>(new Map())
  const [clearedOn, setClearedOn] = useState(todayIso())
  const [receiptConfirmOpen, setReceiptConfirmOpen] = useState(false)
  const [receiptRemarks, setReceiptRemarks] = useState('')
  const [receiptResult, setReceiptResult] = useState<ClearanceResult | null>(null)
  const [returnConfirmOpen, setReturnConfirmOpen] = useState(false)
  const [returnReason, setReturnReason] = useState('')
  const [returnRemarks, setReturnRemarks] = useState('')
  const [historyCheque, setHistoryCheque] = useState<SentCheque | null>(null)
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)

  const generate = useGenerateChequeReceipts()
  const ret = useReturnCheques()
  // Backend still enforces accounts:cheque:clear; reconcile holders keep the
  // actions reachable when a freshly-added capability is not in the store yet.
  const canProcessCheques = caps.canClearCheque || caps.canReconcileCheque
  const rowHistory = useClearanceHistory(
    { cheque_id: historyCheque?.id, page: 1, page_size: 50 },
    Boolean(historyCheque),
  )

  const filters = useMemo<ChequeSentFilters>(
    () => ({
      as_on: applied.as_on,
      firm_id: applied.firm_id,
      bank_name: applied.bank_name || undefined,
      search: search || undefined,
      sort_by: sortBy,
      sort_dir: sortDir,
      page: page + 1,
      page_size: pageSize,
    }),
    [applied, search, sortBy, sortDir, page, pageSize],
  )
  const list = useSentForClearanceCheques(filters)
  const loading = list.isFetching

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 400)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const filteredRows = useMemo(
    () =>
      (list.data?.items ?? []).filter((row) =>
        COLUMNS.every((column) => {
          const term = (columnSearch[column.key] ?? '').trim().toLowerCase()
          if (!term) return true
          return String(column.value(row) ?? '').toLowerCase().includes(term)
        }),
      ),
    [list.data?.items, columnSearch],
  )

  const groups = useMemo(() => {
    if (!groupBy) return []
    const column = COLUMNS.find((item) => item.key === groupBy)
    if (!column) return []
    const grouped = new Map<string, SentCheque[]>()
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

  const toggleRow = (row: SentCheque) => {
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
    setApplied({ as_on: asOnDraft, firm_id: firmDraft, bank_name: bankDraft })
  }

  const onReset = () => {
    const now = todayIso()
    setAsOnDraft(now)
    setFirmDraft('')
    setBankDraft('')
    setSearchInput('')
    setSearch('')
    setColumnSearch({})
    setSortBy('sent_for_clearance_date')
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

  const onPrint = async () => {
    try {
      const blob = await accountsApi.printCheques({ ...applied, search: search || undefined, sort_by: sortBy, sort_dir: sortDir, scope: 'sent' })
      openBlob(blob)
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const onExportExcel = async () => {
    try {
      const blob = await accountsApi.exportCheques('excel', { ...applied, search: search || undefined, sort_by: sortBy, sort_dir: sortDir, scope: 'sent' })
      saveBlob(blob, `Sent_For_Clearance_${applied.as_on}.xlsx`)
      setSnack({ severity: 'success', message: 'Sent for clearance cheques exported to Excel.' })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const submitReceipts = async () => {
    try {
      const result = await generate.mutateAsync({
        cheque_ids: selectedRows.map((row) => row.id),
        cleared_on: clearedOn,
        remarks: receiptRemarks.trim() || undefined,
      })
      setReceiptConfirmOpen(false)
      setReceiptRemarks('')
      setSelected(new Map())
      setReceiptResult(result)
      setSnack({ severity: 'success', message: `${result.updated} cheque(s) cleared. ${result.receipts.length} receipt(s) generated.` })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const submitReturns = async () => {
    if (!returnReason) {
      setSnack({ severity: 'warning', message: 'Select a return reason.' })
      return
    }
    if (returnReason === 'Other' && !returnRemarks.trim()) {
      setSnack({ severity: 'warning', message: 'Describe the return reason for "Other".' })
      return
    }
    try {
      const result = await ret.mutateAsync({
        cheque_ids: selectedRows.map((row) => row.id),
        returned_on: clearedOn,
        return_reason: returnReason,
        remarks: returnRemarks.trim() || undefined,
      })
      setReturnConfirmOpen(false)
      setReturnReason('')
      setReturnRemarks('')
      setSelected(new Map())
      setSnack({ severity: 'success', message: `${result.updated} cheque(s) returned (${result.return_reason}). Outstanding fees restored.` })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const printReceipt = async (receiptId: string) => {
    try {
      openBlob(await accountsApi.chequeReceiptPdf(receiptId))
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const downloadReceipt = async (receiptId: string) => {
    try {
      saveBlob(await accountsApi.chequeReceiptPdf(receiptId), `Fee_Receipt_${receiptId}.pdf`)
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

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
        title="Sent for Clearance Cheques"
        subtitle="Cheques submitted to the bank and awaiting their final cleared or returned status."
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
            sx={{ width: 175 }}
          />
          <TextField
            select
            label="Firm"
            size="small"
            value={firmDraft}
            onChange={(event) => setFirmDraft(event.target.value)}
            sx={{ width: 220 }}
          >
            <MenuItem value="">All</MenuItem>
            {(firms.data ?? []).map((firm) => (
              <MenuItem key={firm.id} value={firm.id}>{firm.name}</MenuItem>
            ))}
          </TextField>
          <TextField
            select
            label="Bank"
            size="small"
            value={bankDraft}
            onChange={(event) => setBankDraft(event.target.value)}
            sx={{ width: 200 }}
          >
            <MenuItem value="">All Banks</MenuItem>
            {(list.data?.bank_wise ?? []).map((bank) => (
              <MenuItem key={bank.bank} value={bank.bank}>{bank.bank}</MenuItem>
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
            placeholder="Search admission / student / cheque no…"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            InputProps={{ startAdornment: <Search size={15} style={{ marginRight: 6 }} /> }}
            sx={{ width: 300 }}
          />
        </Stack>
        {summary && (
          <Stack direction="row" spacing={2} useFlexGap flexWrap="wrap" sx={{ mt: 1.25, fontSize: 12, color: 'text.secondary' }}>
            <span><strong>{summary.awaiting_count}</strong> awaiting clearance · {money(summary.awaiting_amount)}</span>
            <span>Cleared: <strong>{summary.cleared_count}</strong> · {money(summary.cleared_amount)}</span>
            <span>Bounced: <strong>{summary.bounced_count}</strong> · {money(summary.bounced_amount)}</span>
            <span>On hold: <strong>{summary.on_hold_count}</strong></span>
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
          <Table size="small" stickyHeader sx={{ minWidth: Object.values(widths).reduce((sum, width) => sum + width, 0) + 130 }}>
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox" sx={{ width: 44, bgcolor: '#e8eef8' }}>
                  <Checkbox size="small" checked={allSelected} indeterminate={someSelected} onChange={toggleAll} />
                </TableCell>
                {COLUMNS.map((column) => (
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
                <TableCell sx={{ width: 70, minWidth: 70, bgcolor: '#e8eef8', fontWeight: 700 }}>Actions</TableCell>
              </TableRow>
              {showColumnFilters && (
                <TableRow>
                  <TableCell sx={{ p: 0.5, bgcolor: '#f8fafc' }} />
                  {COLUMNS.map((column) => (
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
                    {COLUMNS.map((column) => (
                      <TableCell key={column.key}><Skeleton variant="text" width="80%" /></TableCell>
                    ))}
                    <TableCell><Skeleton variant="text" width="60%" /></TableCell>
                  </TableRow>
                ))}

              {!loading && filteredRows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={COLUMNS.length + 2}>
                    <Alert severity="info">
                      No cheques awaiting clearance for the selected date and firm. Submit cheques from To Be Cleared Cheques first.
                    </Alert>
                  </TableCell>
                </TableRow>
              )}

              {(groupBy ? groups : [['', filteredRows] as [string, SentCheque[]]]).map(([groupKey, groupRows]) => {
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
                        <TableCell colSpan={COLUMNS.length + 2} sx={{ fontWeight: 700 }}>
                          {isCollapsed ? '▸' : '▾'} {groupKey} · {groupRows.length} cheque(s) · {money(groupRows.reduce((sum, row) => sum + row.amount, 0))}
                        </TableCell>
                      </TableRow>
                    )}
                    {!isCollapsed && groupRows.map((row) => (
                      <TableRow key={row.id} hover selected={selected.has(row.id)}>
                        <TableCell padding="checkbox">
                          <Checkbox size="small" checked={selected.has(row.id)} onChange={() => toggleRow(row)} />
                        </TableCell>
                        {COLUMNS.map((column) => (
                          <TableCell key={column.key} align={column.align ?? 'left'}>
                            {column.render(row)}
                          </TableCell>
                        ))}
                        <TableCell>
                          <Tooltip title="Cheque history">
                            <IconButton aria-label="Cheque history" size="small" onClick={() => setHistoryCheque(row)}>
                              <History size={14} />
                            </IconButton>
                          </Tooltip>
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
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }} useFlexGap flexWrap="wrap">
          <IntelliDateField
            label="Cleared/Returned On"
            type="date"
            size="small"
            value={clearedOn}
            onChange={(event) => setClearedOn(event.target.value)}
            InputLabelProps={{ shrink: true }}
            sx={{ width: 200 }}
          />
          <Button
            variant="contained"
            color="success"
            startIcon={<CheckCircle2 size={15} />}
            disabled={selectedRows.length === 0 || !canProcessCheques || generate.isPending}
            onClick={() => setReceiptConfirmOpen(true)}
          >
            Generate Receipt
          </Button>
          <Button
            variant="contained"
            color="error"
            startIcon={<Undo2 size={15} />}
            disabled={selectedRows.length === 0 || !canProcessCheques || ret.isPending}
            onClick={() => setReturnConfirmOpen(true)}
          >
            Cheques Returned
          </Button>
          <Typography variant="body2" color="text.secondary">
            {selectedRows.length} cheque(s) selected · {money(selectedTotal)}
          </Typography>
        </Stack>
      </Paper>

      {/* ── generate receipt confirmation ─────────────────────────── */}
      <Dialog aria-labelledby="dialog-title-1" open={receiptConfirmOpen} onClose={() => setReceiptConfirmOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-1">Generate receipt for {selectedRows.length} cleared cheque(s)?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 1.5 }}>
            The bank has confirmed clearance on <strong>{clearedOn}</strong>. Each cheque receives exactly one fee receipt; cheques already receipted reuse their receipt.
          </Typography>
          <Table size="small" sx={{ mb: 2 }}>
            <TableHead>
              <TableRow>
                <TableCell>Student</TableCell>
                <TableCell>Cheque No</TableCell>
                <TableCell align="right">Amount</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {selectedRows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{row.student_name ?? 'N/A'}</TableCell>
                  <TableCell>{row.cheque_no}</TableCell>
                  <TableCell align="right">{money(row.amount)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Box sx={{ display: 'flex', justifyContent: 'space-between', border: '1px solid #e2e8f0', p: 1.5 }}>
            <span>Total amount</span><strong>{money(selectedTotal)}</strong>
          </Box>
          <TextField
            label="Remarks (optional)"
            size="small"
            fullWidth
            sx={{ mt: 2 }}
            value={receiptRemarks}
            onChange={(event) => setReceiptRemarks(event.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReceiptConfirmOpen(false)}>Cancel</Button>
          <Button variant="contained" color="success" disabled={generate.isPending} onClick={() => void submitReceipts()}>
            {generate.isPending ? 'Generating…' : 'Confirm & Generate'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── generated receipts preview ────────────────────────────── */}
      <Dialog aria-labelledby="dialog-title-2" open={Boolean(receiptResult)} onClose={() => setReceiptResult(null)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-2">Generated Receipts</DialogTitle>
        <DialogContent>
          <Alert severity="success" sx={{ mb: 2 }}>
            {receiptResult?.receipts.length} receipt(s) generated for {money(receiptResult?.total_amount)} on {receiptResult?.cleared_on}.
          </Alert>
          <Stack spacing={1}>
            {receiptResult?.receipts.map((receipt) => (
              <Box key={receipt.id} sx={{ display: 'flex', alignItems: 'center', gap: 1, border: '1px solid #e2e8f0', p: 1 }}>
                <Box sx={{ flex: 1 }}>
                  <Typography fontWeight={700}>{receipt.number}</Typography>
                  <Typography variant="caption" color="text.secondary">{receipt.cheque_no} · {money(receipt.amount)}</Typography>
                </Box>
                <Button size="small" startIcon={<Printer size={13} />} onClick={() => void printReceipt(receipt.id)}>Print</Button>
                <Button size="small" startIcon={<FileSpreadsheet size={13} />} onClick={() => void downloadReceipt(receipt.id)}>PDF</Button>
              </Box>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReceiptResult(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* ── cheques returned ──────────────────────────────────────── */}
      <Dialog aria-labelledby="dialog-title-3" open={returnConfirmOpen} onClose={() => setReturnConfirmOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-3">Return {selectedRows.length} cheque(s)?</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mb: 2 }}>
            Returned cheques keep their record, their fee receipt is cancelled and the ledger voucher reversed, so the student's outstanding fee is restored.
          </Alert>
          <Table size="small" sx={{ mb: 2 }}>
            <TableHead>
              <TableRow>
                <TableCell>Student</TableCell>
                <TableCell>Cheque No</TableCell>
                <TableCell align="right">Amount</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {selectedRows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{row.student_name ?? 'N/A'}</TableCell>
                  <TableCell>{row.cheque_no}</TableCell>
                  <TableCell align="right">{money(row.amount)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Stack spacing={2}>
            <TextField select label="Return reason" value={returnReason} onChange={(event) => setReturnReason(event.target.value)} required>
              <MenuItem value="">Select…</MenuItem>
              {(reasons.data?.reasons ?? []).map((reason) => (
                <MenuItem key={reason} value={reason}>{reason}</MenuItem>
              ))}
            </TextField>
            <TextField
              label={returnReason === 'Other' ? 'Description (required)' : 'Additional remarks'}
              multiline
              minRows={2}
              value={returnRemarks}
              onChange={(event) => setReturnRemarks(event.target.value)}
            />
            <Box sx={{ display: 'flex', justifyContent: 'space-between', border: '1px solid #e2e8f0', p: 1.5 }}>
              <span>Total amount</span><strong>{money(selectedTotal)}</strong>
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReturnConfirmOpen(false)}>Cancel</Button>
          <Button variant="contained" color="error" disabled={ret.isPending} onClick={() => void submitReturns()}>
            {ret.isPending ? 'Processing…' : 'Confirm Return'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── per-cheque history ────────────────────────────────────── */}
      <Dialog aria-labelledby="dialog-title-4" open={Boolean(historyCheque)} onClose={() => setHistoryCheque(null)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-4">Cheque {historyCheque?.cheque_no} history</DialogTitle>
        <DialogContent>
          {rowHistory.isLoading ? (
            <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress size={26} /></Box>
          ) : (rowHistory.data?.items.length ?? 0) === 0 ? (
            <Alert severity="info">No history recorded.</Alert>
          ) : (
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>When</TableCell>
                  <TableCell>From → To</TableCell>
                  <TableCell>Submitted On</TableCell>
                  <TableCell>Return Reason</TableCell>
                  <TableCell>By</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rowHistory.data?.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{new Date(item.occurred_at).toLocaleString()}</TableCell>
                    <TableCell>{item.from_status?.replaceAll('_', ' ') ?? '—'} → {item.to_status.replaceAll('_', ' ')}</TableCell>
                    <TableCell>{shortDate(item.submission_date)}</TableCell>
                    <TableCell>{item.reason ?? '—'}</TableCell>
                    <TableCell>{item.actor_id ?? '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHistoryCheque(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}

export default SentForClearanceCheques
