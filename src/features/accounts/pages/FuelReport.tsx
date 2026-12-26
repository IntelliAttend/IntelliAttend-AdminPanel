import React, { useEffect, useMemo, useRef, useState } from 'react'
import { IntelliDateField } from '@shared/components/IntelliDateField'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  IconButton,
  LinearProgress,
  MenuItem,
  Paper,
  Stack,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileSpreadsheet,
  Hand,
  Maximize,
  Printer,
  RefreshCw,
  Search,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import intelliAttendLogo from '@/assets/logo.png'
import { useMeContext } from '@hooks/useMeContext'
import { accountsApi, openBlob, saveBlob } from '../api'
import { useAccountsCapabilities, useFuelEntryConfig, useFuelReport, useFuelReportBranches } from '../hooks/useAccounts'
import { ErrorNote, PageHeader } from '../components/AccountsUi'
import type { FuelReportFilters, FuelReportGroup, FuelReportRow } from '../types'
import { downloadCsvReport } from '@shared/utils/csv'
import { money } from '../utils/format'

const today = () => new Date().toISOString().slice(0, 10)
const fyStart = () => {
  const now = new Date()
  const year = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1
  return `${year}-04-01`
}
const modeLabel = (mode: string) =>
  ({ CASH: 'Cash', BANK_TRANSFER: 'Bank Transfer', CHEQUE: 'Cheque', ONLINE: 'Online', UPI: 'UPI' }[mode] ?? mode)

function GroupTable({ rows, label }: { rows: FuelReportGroup[]; label: string }) {
  return (
    <Box sx={{ overflowX: 'auto' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
        <thead>
          <tr style={{ background: '#f1f5f9' }}>
            {['Group', 'Transactions', 'Qty (L)', 'Total', 'Avg/L', 'Cash', 'Bank'].map((h) => (
              <th key={h} style={{ border: '1px solid #dbe3ef', padding: '8px', textAlign: h === 'Group' ? 'left' : 'right' }}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={7} style={{ padding: 16, textAlign: 'center', color: '#64748b' }}>No {label.toLowerCase()} data for the selected filters.</td></tr>
          ) : rows.map((row) => (
            <tr key={row.key}>
              <td style={{ border: '1px solid #dbe3ef', padding: '8px' }}>{row.label}</td>
              <td style={{ border: '1px solid #dbe3ef', padding: '8px', textAlign: 'right' }}>{row.count}</td>
              <td style={{ border: '1px solid #dbe3ef', padding: '8px', textAlign: 'right' }}>{row.quantity.toFixed(2)}</td>
              <td style={{ border: '1px solid #dbe3ef', padding: '8px', textAlign: 'right' }}>₹ {money(row.total)}</td>
              <td style={{ border: '1px solid #dbe3ef', padding: '8px', textAlign: 'right' }}>₹ {money(row.avg_cost_per_litre)}</td>
              <td style={{ border: '1px solid #dbe3ef', padding: '8px', textAlign: 'right' }}>₹ {money(row.cash_total)}</td>
              <td style={{ border: '1px solid #dbe3ef', padding: '8px', textAlign: 'right' }}>₹ {money(row.bank_total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Box>
  )
}

const FuelReport: React.FC = () => {
  const { canExportFuel } = useAccountsCapabilities()
  const { data: me } = useMeContext()
  const config = useFuelEntryConfig()
  const branches = useFuelReportBranches()
  const [form, setForm] = useState<FuelReportFilters>({
    branch: 'current',
    head_id: '',
    account_id: '',
    date_from: fyStart(),
    date_to: today(),
    vehicle_id: '',
    fuel_type: '',
    fuel_station: '',
    driver: '',
    limit: 5000,
  })
  const [applied, setApplied] = useState<FuelReportFilters | null>(null)
  const [validation, setValidation] = useState<string | null>(null)
  const [tab, setTab] = useState(0)
  const [zoom, setZoom] = useState(100)
  const [page, setPage] = useState(1)
  const [fit, setFit] = useState<'custom' | 'width' | 'page'>('width')
  const [pan, setPan] = useState(false)
  const [find, setFind] = useState('')
  const [findHits, setFindHits] = useState(0)
  const [exporting, setExporting] = useState(false)
  const report = useFuelReport(applied)
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const paperRef = useRef<HTMLDivElement | null>(null)
  const drag = useRef<{ x: number; y: number; left: number; top: number } | null>(null)

  useEffect(() => {
    if (branches.data?.default_branch && form.branch === 'current') {
      setForm((current) => ({ ...current, branch: branches.data!.default_branch }))
    }
  }, [branches.data, form.branch])

  useEffect(() => {
    if (config.data?.financial_year_start && !applied) {
      setForm((current) => ({
        ...current,
        date_from: current.date_from || config.data!.financial_year_start || fyStart(),
        date_to: current.date_to || today(),
      }))
    }
  }, [config.data, applied])

  const heads = config.data?.heads ?? []
  const accounts = useMemo(() => {
    const all = config.data?.accounts ?? []
    if (!form.head_id) return all
    return all.filter((account) => account.head_id === form.head_id)
  }, [config.data?.accounts, form.head_id])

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
    setPage(1)
    setApplied({ ...form })
  }

  const onRefresh = () => {
    if (applied) void report.refetch()
    else onShow()
  }

  const pageHeight = 1122 // approx A4 pixels at 96dpi
  const totalPages = useMemo(() => {
    const rows = report.data?.rows.length ?? 0
    const rowsPerPage = 18
    return Math.max(1, Math.ceil(rows / rowsPerPage) + 1)
  }, [report.data?.rows.length])

  useEffect(() => { if (page > totalPages) setPage(totalPages) }, [page, totalPages])

  useEffect(() => {
    if (fit === 'width' && viewportRef.current) {
      const width = viewportRef.current.clientWidth - 48
      setZoom(Math.max(50, Math.min(180, Math.round((width / 900) * 100))))
    }
    if (fit === 'page' && viewportRef.current) {
      const widthScale = (viewportRef.current.clientWidth - 48) / 900
      const heightScale = (viewportRef.current.clientHeight - 48) / pageHeight
      setZoom(Math.max(40, Math.min(160, Math.round(Math.min(widthScale, heightScale) * 100))))
    }
  }, [fit, report.data, totalPages])

  useEffect(() => {
    if (!find.trim() || !paperRef.current) { setFindHits(0); return }
    const text = paperRef.current.innerText.toLowerCase()
    const needle = find.toLowerCase()
    let count = 0
    let index = 0
    while (needle && (index = text.indexOf(needle, index)) !== -1) { count += 1; index += needle.length }
    setFindHits(count)
    if (count > 0) {
      const first = paperRef.current.querySelector(`[data-find-match="true"]`)
      first?.scrollIntoView({ block: 'center' })
    }
  }, [find, report.data])

  const mark = (value: string | number | null | undefined) => {
    const text = value === null || value === undefined || value === '' ? '—' : String(value)
    if (!find.trim()) return text
    const lower = text.toLowerCase()
    const needle = find.toLowerCase()
    const idx = lower.indexOf(needle)
    if (idx < 0) return text
    return (
      <>
        {text.slice(0, idx)}
        <mark data-find-match="true" style={{ background: '#fde68a', padding: 0 }}>{text.slice(idx, idx + needle.length)}</mark>
        {text.slice(idx + needle.length)}
      </>
    )
  }

  const scrollToPage = (next: number) => {
    const target = Math.max(1, Math.min(totalPages, next))
    setPage(target)
    const node = paperRef.current?.querySelector(`[data-report-page="${target}"]`)
    node?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const onExportExcel = async () => {
    if (!applied) { setValidation('Generate the report before exporting.'); return }
    setExporting(true)
    try {
      const blob = await accountsApi.fuelReportExcel(applied)
      saveBlob(blob, `Fuel_Report_${form.date_from || 'from'}_${form.date_to || 'to'}.xlsx`)
    } catch (err) {
      setValidation(err instanceof Error ? err.message : 'Excel export failed.')
    } finally {
      setExporting(false)
    }
  }

  const onPrint = async () => {
    if (!applied) { setValidation('Generate the report before printing.'); return }
    try {
      openBlob(await accountsApi.fuelReportPdf(applied))
    } catch (err) {
      setValidation(err instanceof Error ? err.message : 'Print failed.')
    }
  }

  const onSavePdf = async () => {
    if (!applied) { setValidation('Generate the report before exporting.'); return }
    try {
      const blob = await accountsApi.fuelReportPdf(applied)
      saveBlob(blob, `Fuel_Report_${form.date_from || 'from'}_${form.date_to || 'to'}.pdf`)
    } catch (err) {
      setValidation(err instanceof Error ? err.message : 'PDF export failed.')
    }
  }

  const onExportCsv = () => {
    if (!data?.rows?.length) { setValidation('Generate the report before exporting.'); return }
    const meta = data.meta
    downloadCsvReport({
      filename: `Fuel_Report_${form.date_from || 'from'}_${form.date_to || 'to'}.csv`,
      title: 'Fuel Report',
      institution: me?.institution?.name ?? undefined,
      period: `${meta.date_from || 'Beginning'} to ${meta.date_to || 'Today'}`,
      generatedAt: new Date().toLocaleString(),
      generatedBy: undefined,
      filters: [
        ['Branch', meta.branch || ''],
        ['Head of Account', meta.head || ''],
        ['Account', meta.account || ''],
        ...(meta.vehicle ? [['Vehicle', meta.vehicle]] as Array<[string, string]> : []),
        ...(meta.fuel_type ? [['Fuel Type', meta.fuel_type]] as Array<[string, string]> : []),
      ],
      summary: [
        ['Transactions', data.summary.count],
        ['Total Quantity (L)', data.summary.total_quantity],
        ['Total Amount', data.summary.total_amount],
      ],
      columns: ['Voucher No','Date','Vehicle No','Vehicle','Fuel Type','Quantity (L)','Reading','Distance','Debit Account','Credit Account','Amount','Payment Mode','Branch','Remarks','Status'],
      rows: data.rows.map((r) => [r.voucher_no, r.date, r.vehicle_no ?? '', r.vehicle_name ?? '', r.fuel_type ?? '', r.quantity ?? 0, r.reading ?? 0, r.distance ?? 0, r.debit_account ?? '', r.credit_account ?? '', r.cost ?? 0, r.payment_mode ?? '', r.branch ?? '', r.remarks ?? '', r.status ?? '']),
      totals: ['TOTAL','','','','',data.summary.total_quantity,'','','','',data.summary.total_amount,'','','',''],
    })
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

  const data = report.data
  const rows = data?.rows ?? []

  return (
    <Box>
      <PageHeader
        title="Fuel Report"
        subtitle="Database-driven fuel expense reporting from posted fuel vouchers."
        actions={(
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" startIcon={<RefreshCw size={16} />} onClick={onRefresh}>Refresh</Button>
            <Button variant="contained" color="success" startIcon={<FileSpreadsheet size={16} />} disabled={!canExportFuel || exporting || !applied} onClick={() => void onExportExcel()}>
              {exporting ? 'Exporting…' : 'Excel Export'}
            </Button>
            <Button variant="outlined" startIcon={<Download size={16} />} disabled={!canExportFuel || !data?.rows?.length} onClick={onExportCsv}>
              CSV
            </Button>
          </Stack>
        )}
      />

      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: 'column', lg: 'row' }} spacing={1.5} alignItems={{ lg: 'flex-end' }} useFlexGap flexWrap="wrap">
          <TextField select label="Branch" value={form.branch} onChange={(e) => setForm({ ...form, branch: e.target.value })} sx={{ minWidth: 220 }}>
            {(branches.data?.branches ?? [{ value: 'current', label: 'Current Branch' }]).map((branch) => (
              <MenuItem key={branch.value} value={branch.value}>{branch.label}</MenuItem>
            ))}
            <MenuItem value="all">All Branches</MenuItem>
          </TextField>
          <TextField select label="Head of Account" value={form.head_id} onChange={(e) => setForm({ ...form, head_id: e.target.value, account_id: '' })} sx={{ minWidth: 220 }}>
            <MenuItem value="">All</MenuItem>
            {heads.map((head) => <MenuItem key={head.id} value={head.id}>{head.name}</MenuItem>)}
          </TextField>
          <TextField select label="Account" value={form.account_id} onChange={(e) => setForm({ ...form, account_id: e.target.value })} sx={{ minWidth: 240 }}>
            <MenuItem value="">All Accounts</MenuItem>
            {accounts.map((account) => <MenuItem key={account.id} value={account.id}>{account.name}</MenuItem>)}
          </TextField>
          <IntelliDateField label="From Date" type="date" value={form.date_from} onChange={(e) => setForm({ ...form, date_from: e.target.value })} InputLabelProps={{ shrink: true }} sx={{ minWidth: 170 }} />
          <IntelliDateField label="To Date" type="date" value={form.date_to} onChange={(e) => setForm({ ...form, date_to: e.target.value })} InputLabelProps={{ shrink: true }} sx={{ minWidth: 170 }} />
          <TextField select label="Vehicle" value={form.vehicle_id ?? ''} onChange={(e) => setForm({ ...form, vehicle_id: e.target.value })} sx={{ minWidth: 210 }}>
            <MenuItem value="">All Vehicles</MenuItem>
            {(config.data?.vehicles ?? []).map((vehicle) => (
              <MenuItem key={vehicle.id} value={vehicle.id}>{vehicle.vehicle_number} — {vehicle.vehicle_name}</MenuItem>
            ))}
          </TextField>
          <TextField select label="Fuel Type" value={form.fuel_type ?? ''} onChange={(e) => setForm({ ...form, fuel_type: e.target.value })} sx={{ minWidth: 150 }}>
            <MenuItem value="">All Types</MenuItem>
            {(config.data?.fuel_types ?? []).map((type) => (
              <MenuItem key={type} value={type}>{type}</MenuItem>
            ))}
          </TextField>
          <TextField label="Fuel Station" value={form.fuel_station ?? ''} onChange={(e) => setForm({ ...form, fuel_station: e.target.value })} sx={{ minWidth: 170 }} />
          <TextField label="Driver" value={form.driver ?? ''} onChange={(e) => setForm({ ...form, driver: e.target.value })} sx={{ minWidth: 150 }} />
          <Button variant="contained" onClick={onShow} sx={{ minWidth: 120, height: 40 }}>SHOW</Button>
        </Stack>
        {validation && <Alert severity="warning" sx={{ mt: 2 }}>{validation}</Alert>}
        {config.isError && <ErrorNote error={config.error} />}
        {branches.isError && <ErrorNote error={branches.error} />}
      </Paper>
      <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
        <Box sx={{ px: 2, py: 1, bgcolor: '#1f4ea8', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap' }}>
          <Typography fontWeight={700}>Fuel Report Viewer</Typography>
          <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap" useFlexGap>
            <Tooltip title="Print report"><span><IconButton aria-label="Print report" size="small" sx={{ color: 'white' }} onClick={onPrint} disabled={!data}><Printer size={16} /></IconButton></span></Tooltip>
            <Tooltip title="Save / Download PDF"><span><IconButton aria-label="Save / Download PDF" size="small" sx={{ color: 'white' }} onClick={onSavePdf} disabled={!data}><Download size={16} /></IconButton></span></Tooltip>
            <Tooltip title="Refresh"><IconButton aria-label="Refresh" size="small" sx={{ color: 'white' }} onClick={onRefresh}><RefreshCw size={16} /></IconButton></Tooltip>
            <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(255,255,255,0.25)', mx: 0.5 }} />
            <Tooltip title="Previous page"><span><IconButton aria-label="Previous page" size="small" sx={{ color: 'white' }} onClick={() => scrollToPage(page - 1)} disabled={page <= 1}><ChevronLeft size={16} /></IconButton></span></Tooltip>
            <Typography variant="body2" sx={{ minWidth: 92, textAlign: 'center' }}>Page {page} / {totalPages}</Typography>
            <Tooltip title="Next page"><span><IconButton aria-label="Next page" size="small" sx={{ color: 'white' }} onClick={() => scrollToPage(page + 1)} disabled={page >= totalPages}><ChevronRight size={16} /></IconButton></span></Tooltip>
            <Divider orientation="vertical" flexItem sx={{ borderColor: 'rgba(255,255,255,0.25)', mx: 0.5 }} />
            <Tooltip title="Zoom out"><IconButton aria-label="Zoom out" size="small" sx={{ color: 'white' }} onClick={() => { setFit('custom'); setZoom((z) => Math.max(40, z - 10)) }}><ZoomOut size={16} /></IconButton></Tooltip>
            <Typography variant="body2" sx={{ minWidth: 52, textAlign: 'center' }}>{zoom}%</Typography>
            <Tooltip title="Zoom in"><IconButton aria-label="Zoom in" size="small" sx={{ color: 'white' }} onClick={() => { setFit('custom'); setZoom((z) => Math.min(220, z + 10)) }}><ZoomIn size={16} /></IconButton></Tooltip>
            <Tooltip title="Fit to width"><IconButton aria-label="Fit to width" size="small" sx={{ color: fit === 'width' ? '#fde68a' : 'white' }} onClick={() => setFit('width')}><Maximize size={16} /></IconButton></Tooltip>
            <Tooltip title="Fit to page"><IconButton aria-label="Fit to page" size="small" sx={{ color: fit === 'page' ? '#fde68a' : 'white' }} onClick={() => setFit('page')}><Maximize size={15} style={{ transform: 'rotate(90deg)' }} /></IconButton></Tooltip>
            <Tooltip title="Hand / pan tool"><IconButton aria-label="Hand / pan tool" size="small" sx={{ color: pan ? '#fde68a' : 'white' }} onClick={() => setPan((v) => !v)}><Hand size={16} /></IconButton></Tooltip>
            <TextField
              size="small"
              placeholder="Find in report"
              value={find}
              onChange={(e) => setFind(e.target.value)}
              InputProps={{ startAdornment: <Search size={14} style={{ marginRight: 6, opacity: 0.8 }} /> }}
              sx={{ minWidth: 180, '& .MuiOutlinedInput-root': { bgcolor: 'rgba(255,255,255,0.14)', color: 'white', height: 34 }, '& fieldset': { borderColor: 'rgba(255,255,255,0.3)' }, '& input::placeholder': { color: 'rgba(255,255,255,0.75)' } }}
            />
            {find && <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.9)' }}>{findHits} match(es)</Typography>}
          </Stack>
        </Box>
        {report.isFetching && <LinearProgress />}

        <Box
          ref={viewportRef}
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          onMouseLeave={onMouseUp}
          sx={{
            bgcolor: '#dbe4f0',
            minHeight: 680,
            maxHeight: '78vh',
            overflow: 'auto',
            p: 3,
            cursor: pan ? (drag.current ? 'grabbing' : 'grab') : 'default',
            userSelect: pan ? 'none' : 'auto',
          }}
        >
          {!applied && (
            <Box sx={{ minHeight: 500, display: 'grid', placeItems: 'center' }}>
              <Paper sx={{ p: 4, maxWidth: 520, textAlign: 'center' }}>
                <Typography variant="h6" fontWeight={700} gutterBottom>Generate a fuel report</Typography>
                <Typography color="text.secondary">Select branch, account filters and date range, then click SHOW to load real fuel transactions from the database.</Typography>
              </Paper>
            </Box>
          )}

          {applied && report.isLoading && (
            <Box sx={{ minHeight: 500, display: 'grid', placeItems: 'center' }}>
              <Stack spacing={2} alignItems="center"><CircularProgress /><Typography color="text.secondary">Generating fuel report…</Typography></Stack>
            </Box>
          )}

          {applied && report.isError && <ErrorNote error={report.error} />}

          {applied && !report.isLoading && data && rows.length === 0 && (
            <Box sx={{ minHeight: 500, display: 'grid', placeItems: 'center' }}>
              <Paper sx={{ p: 4, maxWidth: 560, textAlign: 'center' }}>
                <Typography variant="h6" fontWeight={700} gutterBottom>No fuel transactions found</Typography>
                <Typography color="text.secondary">There are no posted fuel transactions for the selected branch, head/account, and date range. Try widening the filters.</Typography>
              </Paper>
            </Box>
          )}
          {applied && !report.isLoading && data && rows.length > 0 && (
            <Box sx={{ display: 'flex', justifyContent: 'center' }}>
              <Box ref={paperRef} sx={{ width: 900 * (zoom / 100), transformOrigin: 'top center' }}>
                <Paper
                  elevation={3}
                  sx={{ width: 900, minHeight: pageHeight, mx: 'auto', p: 4, bgcolor: 'white', color: '#0f172a', transform: `scale(${zoom / 100})`, transformOrigin: 'top left', mb: `${Math.max(0, (zoom / 100 - 1) * pageHeight)}px` }}
                >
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
                      </Box>
                    </Box>
                    <Box sx={{ textAlign: 'right' }}>
                      <Typography sx={{ fontSize: 22, fontWeight: 800, color: '#1e3a8a', letterSpacing: 0.5 }}>FUEL REPORT</Typography>
                      <Typography sx={{ fontSize: 11, color: '#475569' }}>{data.meta.date_from ?? '—'} to {data.meta.date_to ?? '—'}</Typography>
                      <Typography sx={{ fontSize: 11, color: '#475569' }}>Generated: {new Date(data.meta.generated_at).toLocaleString()} by {data.meta.generated_by}</Typography>
                    </Box>
                  </Box>
                  <Box sx={{ height: 2, bgcolor: '#1e3a8a', mb: 2 }} />

                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 1, mb: 2, fontSize: 12 }}>
                    {[
                      ['Branch', data.meta.branch],
                      ['Head of Account', data.meta.head],
                      ['Account', data.meta.account],
                      ['Period', `${data.meta.date_from ?? '—'} to ${data.meta.date_to ?? '—'}`],
                    ].map(([label, value]) => (
                      <Box key={label} sx={{ border: '1.5px solid #1e3a8a', p: 1, bgcolor: '#f8fafc' }}>
                        <Typography sx={{ fontSize: 10, color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>{label}</Typography>
                        <Typography sx={{ fontSize: 12, fontWeight: 600 }}>{mark(value)}</Typography>
                      </Box>
                    ))}
                  </Box>

                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 1, mb: 2 }}>
                    {[
                      ['Transactions', data.summary.count],
                      ['Total Quantity', `${data.summary.total_quantity.toFixed(2)} L`],
                      ['Total Expenses', `₹ ${money(data.summary.total_amount)}`],
                      ['Avg Cost / L', `₹ ${money(data.summary.avg_cost_per_litre)}`],
                      ['Avg Mileage', `${(data.summary.average_mileage ?? 0).toFixed(2)} km/L`],
                      ['Cash Total', `₹ ${money(data.summary.cash_total)}`],
                      ['Bank Total', `₹ ${money(data.summary.bank_total)}`],
                    ].map(([label, value]) => (
                      <Box key={String(label)} sx={{ border: '1.5px solid #1e3a8a', p: 1, bgcolor: '#dfeaf6' }}>
                        <Typography sx={{ fontSize: 9, color: '#475569', fontWeight: 700, textTransform: 'uppercase' }}>{label}</Typography>
                        <Typography sx={{ fontSize: 13, fontWeight: 800, color: '#1e3a8a' }}>{value}</Typography>
                      </Box>
                    ))}
                  </Box>

                  {data.truncated && <Alert severity="warning" sx={{ mb: 2 }}>Showing the first {rows.length} transactions. Narrow the date range for a smaller report.</Alert>}

                  <Typography sx={{ fontSize: 14, fontWeight: 800, color: '#1e3a8a', mb: 1 }}>Transaction Details</Typography>
                  <Box sx={{ overflowX: 'auto' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 10.5 }}>
                      <thead>
                        <tr style={{ background: '#dfeaf6', color: '#1e3a8a' }}>
                          {['Voucher No', 'Date', 'Vehicle No', 'Fuel Type', 'Qty', 'Reading', 'Debit Account', 'Credit Account', 'Amount', 'Mode', 'Remarks'].map((h) => (
                            <th key={h} style={{ border: '1px solid #b6c8dc', padding: '7px 5px', fontWeight: 800, textAlign: ['Qty', 'Reading', 'Amount'].includes(h) ? 'right' : 'left' }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((row: FuelReportRow, index: number) => (
                          <tr key={row.id} data-report-page={Math.floor(index / 18) + 1} style={{ background: index % 2 === 0 ? '#ffffff' : '#f8fafc' }}>
                            <td style={{ border: '1px solid #dbe3ef', padding: '6px 5px', color: '#0f766e' }}>{mark(row.voucher_no)}</td>
                            <td style={{ border: '1px solid #dbe3ef', padding: '6px 5px' }}>{mark(row.date)}</td>
                            <td style={{ border: '1px solid #dbe3ef', padding: '6px 5px' }}>{mark(row.vehicle_no ?? 'N/A')}</td>
                            <td style={{ border: '1px solid #dbe3ef', padding: '6px 5px' }}>{mark(row.fuel_type ?? 'N/A')}</td>
                            <td style={{ border: '1px solid #dbe3ef', padding: '6px 5px', textAlign: 'right' }}>{row.quantity.toFixed(2)}</td>
                            <td style={{ border: '1px solid #dbe3ef', padding: '6px 5px', textAlign: 'right' }}>{row.reading.toFixed(2)}</td>
                            <td style={{ border: '1px solid #dbe3ef', padding: '6px 5px' }}>{mark(row.debit_account ?? '—')}</td>
                            <td style={{ border: '1px solid #dbe3ef', padding: '6px 5px' }}>{mark(row.credit_account ?? '—')}</td>
                            <td style={{ border: '1px solid #dbe3ef', padding: '6px 5px', textAlign: 'right', fontWeight: 700 }}>₹ {money(row.cost)}</td>
                            <td style={{ border: '1px solid #dbe3ef', padding: '6px 5px' }}>{mark(modeLabel(row.payment_mode))}</td>
                            <td style={{ border: '1px solid #dbe3ef', padding: '6px 5px' }}>{mark(row.remarks ?? '')}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr style={{ background: '#e8eef8', fontWeight: 700 }}>
                          <td colSpan={4} style={{ border: '1px solid #cbd5e1', padding: '7px 5px' }}>TOTAL ({data.summary.count} transactions)</td>
                          <td style={{ border: '1px solid #cbd5e1', padding: '7px 5px', textAlign: 'right' }}>{data.summary.total_quantity.toFixed(2)}</td>
                          <td style={{ border: '1px solid #cbd5e1', padding: '7px 5px' }} />
                          <td colSpan={2} style={{ border: '1px solid #cbd5e1', padding: '7px 5px' }}>Cash ₹ {money(data.summary.cash_total)} | Bank ₹ {money(data.summary.bank_total)}</td>
                          <td style={{ border: '1px solid #cbd5e1', padding: '7px 5px', textAlign: 'right' }}>₹ {money(data.summary.total_amount)}</td>
                          <td colSpan={2} style={{ border: '1px solid #cbd5e1', padding: '7px 5px' }}>Avg/L ₹ {money(data.summary.avg_cost_per_litre)}</td>
                        </tr>
                      </tfoot>
                    </table>
                  </Box>

                  <Box sx={{ mt: 3, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
                    <Box sx={{ border: '1px solid #dbe3ef', p: 1.5 }}>
                      <Typography sx={{ fontSize: 12, fontWeight: 800, mb: 1, color: '#1e3a8a' }}>Report Summary</Typography>
                      {[
                        ['Total Fuel Transactions', String(data.summary.count)],
                        ['Total Fuel Quantity', `${data.summary.total_quantity.toFixed(2)} L`],
                        ['Total Fuel Expenses', `₹ ${money(data.summary.total_amount)}`],
                        ['Average Fuel Cost Per Unit', `₹ ${money(data.summary.avg_cost_per_litre)}`],
                        ['Average Mileage', `${(data.summary.average_mileage ?? 0).toFixed(2)} km/L`],
                        ['Cash Payments Total', `₹ ${money(data.summary.cash_total)}`],
                        ['Bank Payments Total', `₹ ${money(data.summary.bank_total)}`],
                      ].map(([k, v]) => (
                        <Box key={k} sx={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, py: 0.35, borderBottom: '1px dashed #e2e8f0' }}>
                          <span>{k}</span><strong>{v}</strong>
                        </Box>
                      ))}
                    </Box>
                    <Box sx={{ border: '1px solid #dbe3ef', p: 1.5 }}>
                      <Typography sx={{ fontSize: 12, fontWeight: 800, mb: 1, color: '#1e3a8a' }}>Authorization</Typography>
                      <Typography sx={{ fontSize: 11, color: '#475569', mb: 5 }}>This report is generated from posted Fuel Entry voucher transactions and ledger-linked payment records.</Typography>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 6, fontSize: 11 }}>
                        <Box sx={{ borderTop: '1px solid #334155', pt: 0.5, width: '40%' }}>Prepared By</Box>
                        <Box sx={{ borderTop: '1px solid #334155', pt: 0.5, width: '40%', textAlign: 'right' }}>Authorized Signatory</Box>
                      </Box>
                    </Box>
                  </Box>

                  <Box sx={{ mt: 3, pt: 1.25, borderTop: '2px solid #1e3a8a' }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                      <Typography sx={{ fontSize: 13, fontWeight: 800, color: '#1e3a8a' }}>TOTAL ({data.summary.count} transactions) · Qty {data.summary.total_quantity.toFixed(2)} L · Amount ₹ {money(data.summary.total_amount)}</Typography>
                      <Typography sx={{ fontSize: 11, fontWeight: 700, color: '#1e3a8a' }}>powered by <Box component="span" sx={{ color: '#0f766e' }}>IntelliAttend</Box></Typography>
                    </Box>
                  </Box>
                </Paper>
              </Box>
            </Box>
          )}
        </Box>
      </Paper>

      {applied && data && rows.length > 0 && (
        <Paper variant="outlined" sx={{ mt: 2, p: 2 }}>
          <Typography variant="h6" fontWeight={700} gutterBottom>Advanced Fuel Reports</Typography>
          <Tabs value={tab} onChange={(_, value: number) => setTab(value)} variant="scrollable" scrollButtons="auto" sx={{ mb: 2 }}>
            {['Branch-wise', 'Account-wise', 'Date-wise', 'Monthly', 'Vehicle-wise', 'Fuel Station', 'Driver', 'Payment Mode', 'Fuel Consumption'].map((label) => (
              <Tab key={label} label={label} />
            ))}
          </Tabs>
          {tab === 0 && <GroupTable rows={data.branch_wise} label="Branch-wise" />}
          {tab === 1 && <GroupTable rows={data.account_wise} label="Account-wise" />}
          {tab === 2 && <GroupTable rows={data.date_wise} label="Date-wise" />}
          {tab === 3 && <GroupTable rows={data.monthly} label="Monthly" />}
          {tab === 4 && <GroupTable rows={data.vehicle_wise} label="Vehicle-wise" />}
          {tab === 5 && <GroupTable rows={data.station_wise ?? []} label="Fuel station" />}
          {tab === 6 && <GroupTable rows={data.driver_wise ?? []} label="Driver" />}
          {tab === 7 && <GroupTable rows={data.payment_mode_wise} label="Payment mode" />}
          {tab === 8 && (
            <Box sx={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                <thead>
                  <tr style={{ background: '#f1f5f9' }}>
                    {['Vehicle Number', 'Fuel Quantity', 'Previous Reading', 'Current Reading', 'Distance Travelled', 'Fuel Consumption', 'Fuel Cost'].map((h) => (
                      <th key={h} style={{ border: '1px solid #dbe3ef', padding: '8px', textAlign: h === 'Vehicle Number' ? 'left' : 'right' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.consumption.length === 0 ? (
                    <tr><td colSpan={7} style={{ padding: 16, textAlign: 'center', color: '#64748b' }}>No consumption rows. Fuel efficiency needs linked vehicle, quantity &gt; 0, and current reading greater than previous reading.</td></tr>
                  ) : data.consumption.map((row, index) => (
                    <tr key={`${row.vehicle_no}-${index}`}>
                      <td style={{ border: '1px solid #dbe3ef', padding: '8px' }}>{row.vehicle_no}</td>
                      <td style={{ border: '1px solid #dbe3ef', padding: '8px', textAlign: 'right' }}>{row.quantity.toFixed(2)}</td>
                      <td style={{ border: '1px solid #dbe3ef', padding: '8px', textAlign: 'right' }}>{row.previous_reading.toFixed(2)}</td>
                      <td style={{ border: '1px solid #dbe3ef', padding: '8px', textAlign: 'right' }}>{row.reading.toFixed(2)}</td>
                      <td style={{ border: '1px solid #dbe3ef', padding: '8px', textAlign: 'right' }}>{row.distance.toFixed(2)}</td>
                      <td style={{ border: '1px solid #dbe3ef', padding: '8px', textAlign: 'right' }}>{row.consumption == null ? 'N/A' : `${row.consumption.toFixed(2)} km/L`}</td>
                      <td style={{ border: '1px solid #dbe3ef', padding: '8px', textAlign: 'right' }}>₹ {money(row.cost)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Box>
          )}
        </Paper>
      )}
    </Box>
  )
}

export default FuelReport
