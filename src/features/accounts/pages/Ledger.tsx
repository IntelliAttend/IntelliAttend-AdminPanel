import React, { useEffect, useMemo, useRef, useState } from 'react'
import { IntelliDateField } from '@shared/components/IntelliDateField'
import { useNavigate } from 'react-router-dom'
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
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
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Eye,
  Hand,
  Maximize,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import ActionSnackbar, { type SnackbarMessage } from '@shared/components/ActionSnackbar'
import { useMeContext } from '@hooks/useMeContext'
import intelliAttendLogo from '@/assets/logo.png'
import { accountsApi, openBlob, saveBlob } from '../api'
import {
  useAccountHeads,
  useAccountsCapabilities,
  useAccountsList,
  useLedgerBranches,
  useLedgerReport,
  useLedgerTransaction,
} from '../hooks/useAccounts'
import { ErrorNote, PageHeader, StatusChip } from '../components/AccountsUi'
import { downloadCsvReport } from '@shared/utils/csv'
import { money, shortDate } from '../utils/format'
import type { LedgerReportFilters, LedgerReportRow } from '../types'

const todayIso = () => {
  const now = new Date()
  return `${now.getFullYear()}-${`${now.getMonth() + 1}`.padStart(2, '0')}-${`${now.getDate()}`.padStart(2, '0')}`
}

const fyStartIso = () => {
  const now = new Date()
  const year = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1
  return `${year}-04-01`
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

const balanceSuffix = (nature: string | null | undefined, natural: number) => {
  if (natural >= 0) return nature === 'CREDIT' ? 'Cr' : 'Dr'
  return nature === 'CREDIT' ? 'Dr' : 'Cr'
}

const balanceText = (value: number, nature: string | null | undefined) => {
  const natural = nature === 'CREDIT' ? -value : value
  return `${money(Math.abs(natural))} ${balanceSuffix(nature, natural)}`
}

interface LedgerColumn {
  key: string
  header: string
  width: number
  align?: 'left' | 'right'
  sortable?: string
  value: (row: LedgerReportRow) => string | number
  render: (row: LedgerReportRow) => React.ReactNode
}

const Ledger: React.FC = () => {
  const navigate = useNavigate()
  const caps = useAccountsCapabilities()
  const { data: me } = useMeContext()
  const branches = useLedgerBranches()
  const heads = useAccountHeads()
  const [form, setForm] = useState<LedgerReportFilters>({
    branch: 'all',
    head_id: '',
    account_id: '',
    date_from: fyStartIso(),
    date_to: todayIso(),
  })
  const [applied, setApplied] = useState<LedgerReportFilters | null>(null)
  const [searchInput, setSearchInput] = useState('')
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState('date')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc')
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(50)
  const [validation, setValidation] = useState<string | null>(null)
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)
  const [zoom, setZoom] = useState(100)
  const [fit, setFit] = useState<'custom' | 'width' | 'page'>('width')
  const [pan, setPan] = useState(false)
  const [find, setFind] = useState('')
  const [widths, setWidths] = useState<Record<string, number>>({})
  const [traceId, setTraceId] = useState<string | null>(null)
  const trace = useLedgerTransaction(traceId)
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null)

  const accounts = useAccountsList(form.head_id || undefined)

  const filters = useMemo<LedgerReportFilters | null>(
    () => (applied ? { ...applied, search: search || undefined, sort_by: sortBy, sort_dir: sortDir, page: page + 1, page_size: pageSize } : null),
    [applied, search, sortBy, sortDir, page, pageSize],
  )
  const report = useLedgerReport(filters)
  const data = report.data

  useEffect(() => {
    if (branches.data?.default_branch) {
      setForm((current) => ({ ...current, branch: current.branch === 'all' ? branches.data!.default_branch : current.branch }))
    }
  }, [branches.data])

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 400)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  useEffect(() => { setPage(0) }, [applied, search, sortBy, sortDir])

  useEffect(() => {
    if (fit === 'width' && viewportRef.current) {
      const width = viewportRef.current.clientWidth - 48
      setZoom(Math.max(50, Math.min(150, Math.round((width / 1150) * 100))))
    }
    if (fit === 'page' && viewportRef.current) {
      const widthScale = (viewportRef.current.clientWidth - 48) / 1150
      const heightScale = (viewportRef.current.clientHeight - 48) / 640
      setZoom(Math.max(40, Math.min(150, Math.round(Math.min(widthScale, heightScale) * 100))))
    }
  }, [fit, data])

  const onShow = () => {
    if (!form.date_from || !form.date_to) {
      setValidation('From Date and To Date are required.')
      return
    }
    if (form.date_to < form.date_from) {
      setValidation('To Date cannot be earlier than From Date.')
      return
    }
    setValidation(null)
    setApplied({ ...form })
  }

  const onReset = () => {
    setForm({ branch: branches.data?.default_branch ?? 'all', head_id: '', account_id: '', date_from: fyStartIso(), date_to: todayIso() })
    setSearchInput('')
    setSearch('')
    setSortBy('date')
    setSortDir('asc')
    setApplied(null)
  }

  const onExportExcel = async () => {
    if (!applied) {
      setValidation('Generate the report before exporting.')
      return
    }
    try {
      const blob = await accountsApi.ledgerExport('excel', { ...applied, search: search || undefined, sort_by: sortBy, sort_dir: sortDir })
      saveBlob(blob, `Ledger_Report_${applied.date_from || 'from'}_${applied.date_to || 'to'}.xlsx`)
      setSnack({ severity: 'success', message: 'Ledger exported to Excel.' })
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const onExportCsv = () => {
    if (!data?.items?.length) { setValidation('Generate the report before exporting.'); return }
    const meta = data.meta
    const period = `${meta.date_from || 'Beginning'} to ${meta.date_to || 'Today'}`
    downloadCsvReport({
      filename: `Ledger_Report_${applied?.date_from || 'from'}_${applied?.date_to || 'to'}.csv`,
      title: 'Ledger Report',
      institution: me?.institution?.name ?? undefined,
      period,
      generatedAt: new Date().toLocaleString(),
      generatedBy: meta.generated_by || undefined,
      filters: [
        ['Branch', meta.branch || ''],
        ['Head of Account', meta.head || ''],
        ['Account', meta.account || ''],
        ...(applied?.search ? [['Search', applied.search]] as Array<[string,string]> : []),
      ],
      summary: [
        ['Opening Balance', data.opening_balance],
        ['Total Debit', data.total_debit],
        ['Total Credit', data.total_credit],
        ['Closing Balance', data.closing_balance],
        ['Entries', data.total],
      ],
      columns: ['Date', 'Voucher No', 'Transaction Type', 'Reference No', 'Particulars', 'Narration', 'Payment To', 'Branch', 'Head of Account', 'Account', 'Debit', 'Credit', 'Running Balance', 'Status'],
      rows: data.items.map((r) => [r.date, r.voucher_no, r.transaction_type, r.reference_no ?? '', r.particulars, r.narration ?? '', r.party_name ?? '', r.branch ?? '', r.head, r.account, r.debit, r.credit, r.running_signed, r.voucher_status]),
      totals: ['TOTAL', '', '', '', '', '', '', '', '', '', data.total_debit, data.total_credit, data.closing_balance, ''],
    })
    setSnack({ severity: 'success', message: 'Ledger exported to CSV.' })
  }

  const onPrint = async () => {
    if (!applied) {
      setValidation('Generate the report before printing.')
      return
    }
    try {
      openBlob(await accountsApi.ledgerPrint({ ...applied, search: search || undefined, sort_by: sortBy, sort_dir: sortDir }))
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const columns: LedgerColumn[] = [
    { key: 'date', header: 'Date', width: 105, sortable: 'date', value: (r) => r.date, render: (r) => shortDate(r.date) },
    {
      key: 'voucher_no',
      header: 'Voucher No',
      width: 130,
      sortable: 'voucher_no',
      value: (r) => r.voucher_no,
      render: (r) => (
        <Button size="small" sx={{ textTransform: 'none', minWidth: 0, p: 0, color: '#0f766e' }} onClick={() => navigate(`/dashboard/accounts/vouchers/${r.voucher_id}`)}>
          {r.voucher_no}
        </Button>
      ),
    },
    { key: 'transaction_type', header: 'Transaction Type', width: 125, value: (r) => r.transaction_type, render: (r) => r.transaction_type.replaceAll('_', ' ') },
    { key: 'reference_no', header: 'Reference No', width: 130, value: (r) => r.reference_no ?? '', render: (r) => r.reference_no || '—' },
    { key: 'particulars', header: 'Particulars', width: 230, sortable: 'particulars', value: (r) => r.particulars, render: (r) => r.particulars },
    { key: 'debit', header: 'Debit', width: 115, align: 'right', sortable: 'debit', value: (r) => r.debit, render: (r) => (r.debit ? money(r.debit) : '—') },
    { key: 'credit', header: 'Credit', width: 115, align: 'right', sortable: 'credit', value: (r) => r.credit, render: (r) => (r.credit ? money(r.credit) : '—') },
    {
      key: 'balance',
      header: 'Balance',
      width: 130,
      align: 'right',
      value: (r) => r.running_natural,
      render: (r) => (
        <strong>{money(Math.abs(r.running_natural))} {balanceSuffix(r.nature, r.running_natural)}</strong>
      ),
    },
  ]

  const mark = (text: string) => {
    if (!find.trim()) return text
    const index = text.toLowerCase().indexOf(find.trim().toLowerCase())
    if (index < 0) return text
    const needle = find.trim()
    return (
      <>
        {text.slice(0, index)}
        <mark style={{ background: '#fde68a', padding: 0 }}>{text.slice(index, index + needle.length)}</mark>
        {text.slice(index + needle.length)}
      </>
    )
  }

  const findHits = useMemo(() => {
    if (!find.trim() || !data) return 0
    const needle = find.trim().toLowerCase()
    return data.items.reduce((count, row) => {
      const haystack = columns.map((column) => String(column.value(row) ?? '')).join(' ').toLowerCase()
      let hits = 0
      let index = 0
      while ((index = haystack.indexOf(needle, index)) !== -1) { hits += 1; index += needle.length }
      return count + hits
    }, 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [find, data])

  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / pageSize))

  const resizeStart = useRef<{ key: string; width: number; x: number } | null>(null)
  const startResize = (key: string, fallback: number, event: React.MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    resizeStart.current = { key, width: widths[key] ?? fallback, x: event.clientX }
    const move = (moveEvent: MouseEvent) => {
      if (!resizeStart.current) return
      const delta = moveEvent.clientX - resizeStart.current.x
      setWidths((current) => ({ ...current, [resizeStart.current!.key]: Math.max(80, resizeStart.current!.width + delta) }))
    }
    const stop = () => {
      resizeStart.current = null
      document.removeEventListener('mousemove', move)
      document.removeEventListener('mouseup', stop)
    }
    document.addEventListener('mousemove', move)
    document.addEventListener('mouseup', stop)
  }

  const onMouseDown = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!pan || !viewportRef.current) return
    drag.current = { x: event.clientX, y: event.clientY, left: viewportRef.current.scrollLeft, top: viewportRef.current.scrollTop }
  }
  const onMouseMove = (event: React.MouseEvent<HTMLDivElement>) => {
    if (!drag.current || !viewportRef.current) return
    viewportRef.current.scrollLeft = drag.current.left - (event.clientX - drag.current.x)
    viewportRef.current.scrollTop = drag.current.top - (event.clientY - drag.current.y)
  }
  const onMouseUp = () => { drag.current = null }

  return (
    <Box>
      <PageHeader
        title="Ledger Report"
        subtitle="Every posted financial transaction, reconciled from the append-only ledger."
        actions={(
          <Button variant="outlined" startIcon={<RefreshCw size={15} />} onClick={() => (applied ? void report.refetch() : onShow())}>
            Refresh
          </Button>
        )}
      />

      <Paper variant="outlined" sx={{ p: 1.5, mb: 1.5 }}>
        <Stack direction={{ xs: 'column', lg: 'row' }} spacing={1.25} alignItems={{ lg: 'center' }} useFlexGap flexWrap="wrap">
          <TextField select label="Branch" size="small" value={form.branch} onChange={(event) => setForm({ ...form, branch: event.target.value })} sx={{ width: 190 }}>
            {(branches.data?.branches ?? [{ value: 'current', label: 'Current Branch' }]).map((branch) => (
              <MenuItem key={branch.value} value={branch.value}>{branch.label}</MenuItem>
            ))}
            <MenuItem value="all">All Branches</MenuItem>
          </TextField>
          <Autocomplete
            size="small"
            options={heads.data ?? []}
            value={(heads.data ?? []).find((head) => head.id === form.head_id) ?? null}
            onChange={(_, value) => setForm({ ...form, head_id: value?.id ?? '', account_id: '' })}
            getOptionLabel={(option) => option.name}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            renderInput={(params) => <TextField {...params} label="Head" />}
            sx={{ width: 220 }}
          />
          <Autocomplete
            size="small"
            options={accounts.data ?? []}
            value={(accounts.data ?? []).find((account) => account.id === form.account_id) ?? null}
            onChange={(_, value) => setForm({ ...form, account_id: value?.id ?? '' })}
            getOptionLabel={(option) => `${option.code} — ${option.name}`}
            isOptionEqualToValue={(option, value) => option.id === value.id}
            renderInput={(params) => <TextField {...params} label="Account" />}
            sx={{ width: 260 }}
          />
          <IntelliDateField label="From Date" type="date" size="small" InputLabelProps={{ shrink: true }} value={form.date_from} onChange={(event) => setForm({ ...form, date_from: event.target.value })} sx={{ width: 165 }} />
          <IntelliDateField label="To Date" type="date" size="small" InputLabelProps={{ shrink: true }} value={form.date_to} onChange={(event) => setForm({ ...form, date_to: event.target.value })} sx={{ width: 165 }} />
          <Button variant="contained" onClick={onShow} sx={{ minWidth: 100 }}>Show</Button>
          <Button variant="outlined" color="success" startIcon={<Download size={15} />} disabled={!caps.canExportReport} onClick={() => void onExportExcel()}>
            Excel Export
          </Button>
          <Button variant="outlined" startIcon={<Download size={15} />} disabled={!caps.canExportReport || !data?.items?.length} onClick={onExportCsv}>
            CSV
          </Button>
          <Button variant="text" startIcon={<RotateCcw size={15} />} onClick={onReset}>Reset</Button>
        </Stack>
        {validation && <Alert severity="warning" sx={{ mt: 1.5 }}>{validation}</Alert>}
        <ErrorNote error={branches.error ?? heads.error ?? accounts.error} />
      </Paper>

      <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
        <Box sx={{ px: 2, py: 1, bgcolor: '#1f4ea8', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
          <Typography fontWeight={700}>Ledger Viewer</Typography>
          <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap" useFlexGap>
            <Tooltip title="Print report"><span><IconButton aria-label="Print report" size="small" sx={{ color: 'white' }} onClick={() => void onPrint()} disabled={!data}><Printer size={16} /></IconButton></span></Tooltip>
            <Tooltip title="Export to Excel"><span><IconButton aria-label="Export to Excel" size="small" sx={{ color: 'white' }} onClick={() => void onExportExcel()} disabled={!data}><Download size={16} /></IconButton></span></Tooltip>
            <Tooltip title="Refresh"><IconButton aria-label="Refresh" size="small" sx={{ color: 'white' }} onClick={() => (applied ? void report.refetch() : onShow())}><RefreshCw size={16} /></IconButton></Tooltip>
            <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(255,255,255,0.25)', mx: 0.5 }} />
            <Tooltip title="Previous page"><span><IconButton aria-label="Previous page" size="small" sx={{ color: 'white' }} onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page <= 0}><ChevronLeft size={16} /></IconButton></span></Tooltip>
            <Typography variant="body2" sx={{ minWidth: 92, textAlign: 'center' }}>Page {page + 1} / {totalPages}</Typography>
            <Tooltip title="Next page"><span><IconButton aria-label="Next page" size="small" sx={{ color: 'white' }} onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))} disabled={page >= totalPages - 1}><ChevronRight size={16} /></IconButton></span></Tooltip>
            <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(255,255,255,0.25)', mx: 0.5 }} />
            <Tooltip title="Zoom out"><IconButton aria-label="Zoom out" size="small" sx={{ color: 'white' }} onClick={() => { setFit('custom'); setZoom((z) => Math.max(40, z - 10)) }}><ZoomOut size={16} /></IconButton></Tooltip>
            <Typography variant="body2" sx={{ minWidth: 52, textAlign: 'center' }}>{zoom}%</Typography>
            <Tooltip title="Zoom in"><IconButton aria-label="Zoom in" size="small" sx={{ color: 'white' }} onClick={() => { setFit('custom'); setZoom((z) => Math.min(200, z + 10)) }}><ZoomIn size={16} /></IconButton></Tooltip>
            <Tooltip title="Fit to width"><IconButton aria-label="Fit to width" size="small" sx={{ color: fit === 'width' ? '#fde68a' : 'white' }} onClick={() => setFit('width')}><Maximize size={16} /></IconButton></Tooltip>
            <Tooltip title="Fit to page"><IconButton aria-label="Fit to page" size="small" sx={{ color: fit === 'page' ? '#fde68a' : 'white' }} onClick={() => setFit('page')}><Maximize size={15} style={{ transform: 'rotate(90deg)' }} /></IconButton></Tooltip>
            <Tooltip title="Hand / pan tool"><IconButton aria-label="Hand / pan tool" size="small" sx={{ color: pan ? '#fde68a' : 'white' }} onClick={() => setPan((v) => !v)}><Hand size={16} /></IconButton></Tooltip>
            <TextField
              size="small"
              placeholder="Find"
              value={find}
              onChange={(event) => setFind(event.target.value)}
              InputProps={{ startAdornment: <Search size={14} style={{ marginRight: 6, opacity: 0.8 }} /> }}
              sx={{ minWidth: 160, '& .MuiOutlinedInput-root': { bgcolor: 'rgba(255,255,255,0.14)', color: 'white', height: 34 }, '& fieldset': { borderColor: 'rgba(255,255,255,0.3)' }, '& input::placeholder': { color: 'rgba(255,255,255,0.75)' } }}
            />
            {find && <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.9)' }}>{findHits} match(es)</Typography>}
          </Stack>
        </Box>
        {report.isFetching && <Box sx={{ height: 3 }}><Box sx={{ height: 3, bgcolor: 'primary.main', animation: 'ledger-loading 1.2s infinite', '@keyframes ledger-loading': { '0%': { width: '0%' }, '100%': { width: '100%' } } }} /></Box>}

        <Box
          ref={viewportRef}
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          onMouseLeave={onMouseUp}
          sx={{ bgcolor: '#dbe4f0', minHeight: 520, maxHeight: '72vh', overflow: 'auto', p: 2, cursor: pan ? (drag.current ? 'grabbing' : 'grab') : 'default', userSelect: pan ? 'none' : 'auto' }}
        >
          {!applied && (
            <Box sx={{ minHeight: 420, display: 'grid', placeItems: 'center' }}>
              <Paper sx={{ p: 4, maxWidth: 520, textAlign: 'center' }}>
                <Typography variant="h6" fontWeight={700} gutterBottom>Generate a ledger report</Typography>
                <Typography color="text.secondary">Select a branch, head, account and date range, then click Show to load real posted transactions.</Typography>
              </Paper>
            </Box>
          )}

          {applied && report.isLoading && (
            <Box sx={{ minHeight: 420, display: 'grid', placeItems: 'center' }}>
              <Stack spacing={2} alignItems="center"><CircularProgress /><Typography color="text.secondary">Loading ledger…</Typography></Stack>
            </Box>
          )}

          {applied && report.isError && <ErrorNote error={report.error} />}

          {applied && !report.isLoading && !report.isError && data && (
            <Box sx={{ zoom: zoom / 100, width: 1150, mx: 'auto' }}>
              <Paper elevation={3} sx={{ p: 0, bgcolor: 'white', color: '#0f172a', border: '2px solid #0f766e', position: 'relative', overflow: 'hidden' }}>
                <Box sx={{ border: '4px solid #c6d93d', m: 0.5, p: 2.5, position: 'relative' }}>
                  <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none', opacity: 0.05 }}>
                    <img src={intelliAttendLogo} alt="" style={{ width: 320, filter: 'grayscale(100%)' }} />
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2, pb: 1.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Box component="img" src={intelliAttendLogo} alt="IntelliAttend" sx={{ width: 40, height: 40, objectFit: 'contain' }} />
                      <Box sx={{ width: 2, alignSelf: 'stretch', bgcolor: '#1e3a8a', minHeight: 56 }} />
                      <Box>
                        {me?.institution?.logo_url ? (
                          <Box component="img" src={me.institution.logo_url} alt="Institution logo" sx={{ width: 40, height: 40, objectFit: 'contain', mb: 0.5 }} />
                        ) : null}
                        <Typography sx={{ fontSize: 28, fontWeight: 800, color: '#1e3a8a', lineHeight: 1.1 }}>{data.meta.institution_name}</Typography>
                        <Typography sx={{ fontSize: 12, color: '#475569', mt: 0.5 }}>{data.meta.account} · {data.meta.branch}</Typography>
                        <Typography sx={{ fontSize: 11, color: '#475569' }}>{data.meta.head}</Typography>
                      </Box>
                    </Box>
                    <Box sx={{ textAlign: 'right' }}>
                      <Typography sx={{ fontSize: 22, fontWeight: 800, color: '#1e3a8a', letterSpacing: 0.5 }}>LEDGER REPORT</Typography>
                      <Typography sx={{ fontSize: 11, color: '#475569' }}>{data.meta.date_from ?? 'Beginning'} to {data.meta.date_to ?? 'Today'}</Typography>
                      <Typography sx={{ fontSize: 11, color: '#475569' }}>Generated: {new Date(data.meta.generated_at).toLocaleString()} by {data.meta.generated_by}</Typography>
                    </Box>
                  </Box>
                  <Box sx={{ height: 2, bgcolor: '#1e3a8a', mb: 2 }} />

                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1.25, mb: 2 }}>
                    {[
                      ['Opening Balance', balanceText(data.opening_balance, data.meta.nature)],
                      ['Total Debit', money(data.total_debit)],
                      ['Total Credit', money(data.total_credit)],
                      ['Closing Balance', balanceText(data.closing_balance, data.meta.nature)],
                    ].map(([label, value]) => (
                      <Box key={label} sx={{ border: '1.5px solid #1e3a8a', p: 1.25, bgcolor: '#dfeaf6' }}>
                        <Typography sx={{ fontSize: 9, color: '#475569', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.4 }}>{label}</Typography>
                        <Typography sx={{ fontSize: 15, fontWeight: 800, color: '#1e3a8a', mt: 0.25 }}>{value}</Typography>
                      </Box>
                    ))}
                  </Box>

                  <TableContainer sx={{ overflowX: 'auto' }}>
                    <Table size="small" sx={{ minWidth: columns.reduce((sum, column) => sum + (widths[column.key] ?? column.width), 0), border: '1px solid #b6c8dc' }}>
                      <TableHead>
                        <TableRow>
                          {columns.map((column) => (
                            <TableCell
                              key={column.key}
                              align={column.align ?? 'left'}
                              onClick={() => {
                                if (!column.sortable) return
                                if (sortBy === column.sortable) setSortDir((current) => (current === 'asc' ? 'desc' : 'asc'))
                                else { setSortBy(column.sortable); setSortDir('asc') }
                              }}
                              sx={{ width: widths[column.key] ?? column.width, minWidth: widths[column.key] ?? column.width, bgcolor: '#dfeaf6', fontWeight: 800, fontSize: 11, color: '#1e3a8a', cursor: column.sortable ? 'pointer' : 'default', position: 'relative', userSelect: 'none', border: '1px solid #b6c8dc' }}
                            >
                              {column.header}
                              {sortBy === column.sortable && (sortDir === 'asc' ? ' ▲' : ' ▼')}
                              <Box onMouseDown={(event) => startResize(column.key, column.width, event)} sx={{ position: 'absolute', right: 0, top: 0, height: '100%', width: 5, cursor: 'col-resize', '&:hover': { bgcolor: 'primary.light' } }} />
                            </TableCell>
                          ))}
                          <TableCell sx={{ width: 60, minWidth: 60, bgcolor: '#dfeaf6', fontWeight: 800, fontSize: 11, color: '#1e3a8a', border: '1px solid #b6c8dc' }}>View</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {data.items.length === 0 ? (
                          <TableRow>
                            <TableCell colSpan={columns.length + 1} sx={{ border: '1px solid #d7e3ef' }}>
                              <Alert severity="info">No posted ledger entries match these filters. Widen the date range or reset the filters.</Alert>
                            </TableCell>
                          </TableRow>
                        ) : data.items.map((row) => (
                          <TableRow key={row.id} hover>
                            {columns.map((column) => {
                              const isVoucher = column.key === 'voucher_no'
                              const isBalance = column.key === 'running'
                              return (
                                <TableCell key={column.key} align={column.align ?? 'left'} sx={{ fontSize: 11.5, border: '1px solid #d7e3ef', color: isVoucher ? '#0f766e' : '#0f172a', fontWeight: isVoucher || isBalance ? 700 : 400 }}>
                                  {typeof column.render(row) === 'string' ? mark(String(column.render(row))) : column.render(row)}
                                </TableCell>
                              )
                            })}
                            <TableCell sx={{ border: '1px solid #d7e3ef' }}>
                              <Tooltip title="Transaction details">
                                <IconButton aria-label="Transaction details" size="small" onClick={() => setTraceId(row.id)}><Eye size={14} /></IconButton>
                              </Tooltip>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>

                  <Box sx={{ mt: 2, pt: 1.25, borderTop: '2px solid #1e3a8a', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 2 }}>
                    <Typography sx={{ fontSize: 13, fontWeight: 800, color: '#1e3a8a' }}>
                      Closing Balance: {balanceText(data.closing_balance, data.meta.nature)}
                    </Typography>
                    <Typography sx={{ fontSize: 13, fontWeight: 800, color: '#1e3a8a' }}>
                      Total Debit {money(data.total_debit)} &nbsp;&nbsp; Total Credit {money(data.total_credit)}
                    </Typography>
                  </Box>
                  <Box sx={{ mt: 1.25, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                    <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'flex-end' }}>
                      <Box sx={{ width: 140, height: 14, borderBottom: '4px solid #0f766e', borderRadius: '0 0 0 18px' }} />
                      <Box sx={{ width: 140, height: 14, borderBottom: '4px solid #c6d93d', borderRadius: '0 0 0 18px' }} />
                    </Box>
                    <Typography sx={{ fontSize: 11, fontWeight: 700, color: '#1e3a8a' }}>
                      powered by <Box component="span" sx={{ color: '#0f766e' }}>IntelliAttend</Box>
                    </Typography>
                  </Box>
                </Box>
              </Paper>
            </Box>
          )}
        </Box>

        <TablePagination
          component="div"
          count={data?.total ?? 0}
          page={page}
          onPageChange={(_, next) => setPage(next)}
          rowsPerPage={pageSize}
          onRowsPerPageChange={(event) => { setPageSize(Number(event.target.value)); setPage(0) }}
          rowsPerPageOptions={[25, 50, 100, 200]}
          labelDisplayedRows={({ from, to, count }) => `${from}–${to} of ${count}`}
        />
      </Paper>

      <Dialog aria-labelledby="dialog-title-1" open={Boolean(traceId)} onClose={() => setTraceId(null)} maxWidth="md" fullWidth>
        <DialogTitle id="dialog-title-1">Transaction details</DialogTitle>
        <DialogContent>
          {trace.isLoading ? (
            <Box sx={{ py: 4, textAlign: 'center' }}><CircularProgress size={26} /></Box>
          ) : trace.data ? (
            <Stack spacing={2}>
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1 }}>
                {[
                  ['Voucher', trace.data.voucher.voucher_no],
                  ['Date', shortDate(trace.data.voucher.voucher_date)],
                  ['Type', trace.data.voucher.voucher_type.replaceAll('_', ' ')],
                  ['Branch', trace.data.voucher.branch ?? data?.meta.branch ?? 'Current'],
                  ['Payee Type', trace.data.voucher.payee_type_name ?? 'N/A'],
                  ['Party', trace.data.voucher.party_name ?? 'N/A'],
                  ['Created by', trace.data.voucher.created_by ?? 'N/A'],
                ].map(([label, value]) => (
                  <Box key={label} sx={{ border: '1px solid #e2e8f0', p: 1 }}>
                    <Typography variant="caption" color="text.secondary">{label}</Typography>
                    <Typography variant="body2" fontWeight={600}>{value}</Typography>
                  </Box>
                ))}
              </Box>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                <StatusChip status={trace.data.voucher.status} />
                <Typography variant="body2" color="text.secondary">{trace.data.voucher.description ?? 'No description'}</Typography>
              </Box>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Account</TableCell>
                    <TableCell align="right">Debit</TableCell>
                    <TableCell align="right">Credit</TableCell>
                    <TableCell>Narration</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {trace.data.lines.map((line) => (
                    <TableRow key={line.id}>
                      <TableCell>{line.account}</TableCell>
                      <TableCell align="right">{line.debit ? money(line.debit) : '—'}</TableCell>
                      <TableCell align="right">{line.credit ? money(line.credit) : '—'}</TableCell>
                      <TableCell>{line.narration ?? '—'}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <Button variant="outlined" onClick={() => navigate(`/dashboard/accounts/vouchers/${trace.data!.voucher.id}`)}>
                Open voucher
              </Button>
            </Stack>
          ) : (
            <ErrorNote error={trace.error} />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTraceId(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}

export default Ledger
