/**
 * Dedicated Receipts register — every fee transaction received, with filters,
 * column chooser, View (full receipt) and Excel/PDF exports in either orientation.
 */
import { useMemo, useState } from 'react'
import {
  Box, Button, Card, Checkbox, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, FormControl, FormControlLabel, InputAdornment, InputLabel,
  MenuItem, Select, Stack, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, TextField, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material'
import { Download, FileSpreadsheet, FileText, Search, SlidersHorizontal } from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import { TableSkeleton } from '@shared/components/CardSkeleton'
import { formatCurrency } from '@shared/utils/currency'
import { useAccountsList, useAccountsSettings } from '@features/accounts/hooks/useAccounts'
import { useAdmissionBatches, useFeeCatalogue, useFeeReceipts, useFeeStudentDirectory } from '../hooks/useFees'
import PrintableReceipt, { type ReceiptPrintData } from '../components/PrintableReceipt'
import {
  exportReceiptsExcel,
  exportReceiptsPdf,
  RECEIPT_COLUMNS,
  type Orientation,
  type ReceiptColumn,
  type ReceiptRow,
} from '../utils/receiptsExport'

const money = (n: number | null | undefined) => formatCurrency(n)
const today = () => new Date().toISOString().slice(0, 10)

export default function Receipts() {
  const [search, setSearch] = useState('')
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState(today())
  const [department, setDepartment] = useState('')
  const [classLevel, setClassLevel] = useState('')
  const [mode, setMode] = useState('')
  const [accountId, setAccountId] = useState('')
  const [headId, setHeadId] = useState('')
  const [academicYear, setAcademicYear] = useState('')
  const [cashier, setCashier] = useState('')
  const [includeCancelled, setIncludeCancelled] = useState(false)
  const [orientation, setOrientation] = useState<Orientation>('landscape')
  const [selectedKeys, setSelectedKeys] = useState<string[]>(RECEIPT_COLUMNS.filter((c) => c.default).map((c) => c.key))
  const [columnsOpen, setColumnsOpen] = useState(false)
  const [viewing, setViewing] = useState<ReceiptPrintData | null>(null)

  const { data: receipts = [], isLoading } = useFeeReceipts({
    dateFrom: dateFrom || undefined,
    dateTo: dateTo || undefined,
    mode: mode || undefined,
    accountId: accountId || undefined,
    headId: headId || undefined,
    academicYear: academicYear || undefined,
    receivedBy: cashier || undefined,
    includeCancelled,
    limit: 1000,
  })
  const { data: studentDirectory = {} } = useFeeStudentDirectory()
  const { data: catalogue = [] } = useFeeCatalogue()
  const { data: batches = [] } = useAdmissionBatches()
  const { data: accounts = [] } = useAccountsList()
  const { data: accountsSettings } = useAccountsSettings()

  const feeHeads = catalogue.flatMap((f) => f.heads.map((h) => ({ ...h, firm: f.name })))
  const paymentModes = useMemo(() => {
    const defs = (accountsSettings?.payment_mode_defs ?? []).filter((d) => d.enabled)
    if (defs.length) return defs.map((d) => ({ value: d.value, label: d.label || d.value }))
    return (accountsSettings?.payment_modes ?? ['CASH', 'CHEQUE', 'UPI']).map((v) => ({ value: v, label: v.replaceAll('_', ' ') }))
  }, [accountsSettings])

  const departments = Array.from(new Set(Object.values(studentDirectory).map((s) => s.department).filter(Boolean) as string[])).sort()
  const classes = Array.from(new Set(Object.values(studentDirectory).map((s) => s.class_level).filter(Boolean) as string[])).sort()
  const cashiers = Array.from(new Set(receipts.map((r) => r.cashier_name).filter(Boolean) as string[])).sort()
  const activeAccounts = accounts.filter((a) => a.is_active && ['CASH', 'BANK'].includes(a.account_type))
  const activeColumns = RECEIPT_COLUMNS.filter((c) => selectedKeys.includes(c.key))

  const headName = (id: string | null | undefined) =>
    feeHeads.find((h) => h.id === id)?.name || 'Unallocated / auto'
  const accountLabel = (id: string | null | undefined) => {
    const a = activeAccounts.find((x) => x.id === id)
    return a ? `${a.name}${a.bank_account_number ? ` · ${a.bank_account_number}` : ''}` : '—'
  }
  const modeLabel = (m: string) => paymentModes.find((x) => x.value.toLowerCase() === m.toLowerCase())?.label || m

  const rows: ReceiptRow[] = useMemo(() => receipts.map((r) => {
    const s = studentDirectory[r.student_id]
    const splits: Array<{ head_id: string; amount: number }> = r.split_allocations || []
    const paidBy = s?.father_name || r.received_from || '—'
    return {
      number: r.number,
      date: r.received_at ? new Date(r.received_at).toLocaleDateString('en-IN') : '—',
      admission_no: s?.admission_no || r.student_id,
      student_name: s?.name || r.student_id,
      class_level: s?.class_level || '—',
      section: s?.section || '—',
      department: s?.department || '—',
      fee_type: feeHeads.find((h) => h.id === r.head_id)?.firm || '—',
      fee_head: splits.length ? splits.map((x) => `${headName(x.head_id)}: ${money(x.amount)}`).join(' · ') : headName(r.head_id),
      academic_year: r.academic_year || r.period_label || '—',
      mode: modeLabel(r.mode),
      account: accountLabel(r.account_id),
      received_from: r.received_from || 'None',
      paid_by: paidBy,
      cashier: r.cashier_name || 'Admin',
      reference: r.reference || 'None',
      amount: Number(r.amount || 0),
      remarks: r.remarks?.trim() || 'None',
      status: r.cancelled_at ? 'Cancelled' : 'Active',
      _raw: r,
    } as ReceiptRow
  }), [receipts, studentDirectory, feeHeads, activeAccounts, paymentModes])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return rows.filter((r) => {
      if (department && r.department !== department) return false
      if (classLevel && r.class_level !== classLevel) return false
      if (!q) return true
      return [r.number, r.admission_no, r.student_name, r.paid_by, r.received_from, r.reference, r.cashier]
        .some((v) => String(v).toLowerCase().includes(q))
    })
  }, [rows, search, department, classLevel])

  const total = filtered.reduce((s, r) => s + Number(r.amount || 0), 0)
  const cashTotal = filtered.filter((r) => String(r.mode).toLowerCase() === 'cash').reduce((s, r) => s + Number(r.amount || 0), 0)
  const subtitle = [
    dateFrom ? `From ${dateFrom}` : 'All past',
    `to ${dateTo || 'today'}`,
    department,
    classLevel,
    mode ? modeLabel(mode) : '',
    accountId ? accountLabel(accountId) : '',
  ].filter(Boolean).join(' · ')

  const openView = (row: ReceiptRow) => {
    const r = row._raw as any
    const splits: Array<{ head: string; amount: number }> = (r.split_allocations || []).map((x: any) => ({ head: headName(x.head_id), amount: x.amount }))
    setViewing({
      number: r.number,
      student_id: r.student_id,
      amount: Number(r.amount),
      mode: modeLabel(r.mode),
      received_at: r.received_at || '',
      academic_year: r.academic_year,
      period_label: r.period_label,
      head_name: splits.length ? undefined : headName(r.head_id),
      splits: splits.length ? splits : undefined,
      account: accountLabel(r.account_id),
      received_from: r.received_from || undefined,
      received_by: r.received_by || undefined,
      collector_name: r.cashier_name || 'Admin',
      reference: r.reference || undefined,
      remarks: r.remarks || undefined,
      cancelled_at: r.cancelled_at || undefined,
    })
  }

  const exportData = filtered.map((r) => Object.fromEntries(activeColumns.map((c) => [c.key, r[c.key] ?? ''])))
  const clearFilters = () => {
    setSearch(''); setDateFrom(''); setDateTo(today()); setDepartment(''); setClassLevel('')
    setMode(''); setAccountId(''); setHeadId(''); setAcademicYear(''); setCashier(''); setIncludeCancelled(false)
  }

  return (
    <Stack spacing={2.5} sx={{ pb: 4 }}>
      <Reveal>
        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ md: 'flex-start' }} spacing={2}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 750, letterSpacing: '-0.025em' }}>Receipts</Typography>
            <Typography variant="body2" color="text.secondary">
              Every fee transaction received — filter by date, department, class, cashier, mode, account and fee type.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
            <ToggleButtonGroup size="small" exclusive value={orientation} onChange={(_e, v) => v && setOrientation(v)} aria-label="Print orientation">
              <ToggleButton value="portrait">Portrait</ToggleButton>
              <ToggleButton value="landscape">Landscape</ToggleButton>
            </ToggleButtonGroup>
            <Button size="small" variant="outlined" startIcon={<SlidersHorizontal size={15} />} onClick={() => setColumnsOpen(true)}>
              Columns ({activeColumns.length})
            </Button>
            <Button size="small" variant="outlined" startIcon={<FileSpreadsheet size={15} />} onClick={() => exportReceiptsExcel(exportData, activeColumns, { subtitle, orientation })}>
              Excel
            </Button>
            <Button size="small" variant="contained" startIcon={<FileText size={15} />} onClick={() => exportReceiptsPdf(exportData, activeColumns, { subtitle, orientation })}>
              PDF
            </Button>
          </Stack>
        </Stack>
      </Reveal>

      <Reveal delay={0.05}>
        <Card sx={{ p: 2 }}>
          <Stack spacing={1.5}>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
              <TextField
                size="small"
                fullWidth
                label="Search receipt / admission no / student / guardian"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                InputProps={{ startAdornment: <InputAdornment position="start"><Search size={16} /></InputAdornment> }}
              />
              <TextField size="small" type="date" label="From" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} InputLabelProps={{ shrink: true }} sx={{ minWidth: 160 }} />
              <TextField size="small" type="date" label="To" value={dateTo} onChange={(e) => setDateTo(e.target.value)} InputLabelProps={{ shrink: true }} sx={{ minWidth: 160 }} />
            </Stack>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
              <Chip size="small" label="All past to present" color={!dateFrom && dateTo === today() ? 'primary' : 'default'} onClick={() => { setDateFrom(''); setDateTo(today()) }} />
              <Chip size="small" label="Today" color={dateFrom === today() && dateTo === today() ? 'primary' : 'default'} onClick={() => { setDateFrom(today()); setDateTo(today()) }} />
              <Chip size="small" label="This month" onClick={() => { setDateFrom(`${today().slice(0, 7)}-01`); setDateTo(today()) }} />
              <FormControlLabel control={<Checkbox size="small" checked={includeCancelled} onChange={(e) => setIncludeCancelled(e.target.checked)} />} label="Include cancelled" sx={{ ml: 1 }} />
              <Button size="small" onClick={clearFilters} sx={{ ml: 'auto' }}>Clear filters</Button>
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>DEPARTMENT / CAMPUS</Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Chip size="small" label="All departments" color={!department ? 'primary' : 'default'} onClick={() => setDepartment('')} />
              {departments.map((d) => <Chip key={d} size="small" label={d} color={department === d ? 'primary' : 'default'} onClick={() => setDepartment(department === d ? '' : d)} />)}
            </Stack>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} flexWrap="wrap" useFlexGap>
              <FormControl size="small" sx={{ minWidth: 170 }}>
                <InputLabel>Class / Course</InputLabel>
                <Select label="Class / Course" value={classLevel} onChange={(e) => setClassLevel(e.target.value)}>
                  <MenuItem value="">All classes</MenuItem>
                  {classes.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 170 }}>
                <InputLabel>Cashier</InputLabel>
                <Select label="Cashier" value={cashier} onChange={(e) => setCashier(e.target.value)}>
                  <MenuItem value="">All cashiers</MenuItem>
                  {cashiers.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 160 }}>
                <InputLabel>Mode of transaction</InputLabel>
                <Select label="Mode of transaction" value={mode} onChange={(e) => setMode(e.target.value)}>
                  <MenuItem value="">All modes</MenuItem>
                  {paymentModes.map((m) => <MenuItem key={m.value} value={m.value}>{m.label}</MenuItem>)}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 200 }}>
                <InputLabel>Account</InputLabel>
                <Select label="Account" value={accountId} onChange={(e) => setAccountId(e.target.value)}>
                  <MenuItem value="">All accounts</MenuItem>
                  {activeAccounts.map((a) => <MenuItem key={a.id} value={a.id}>{a.name}{a.bank_account_number ? ` · ${a.bank_account_number}` : ''}</MenuItem>)}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 180 }}>
                <InputLabel>Fee type / head</InputLabel>
                <Select label="Fee type / head" value={headId} onChange={(e) => setHeadId(e.target.value)}>
                  <MenuItem value="">All fee types</MenuItem>
                  {feeHeads.map((h) => <MenuItem key={h.id} value={h.id}>{h.name} ({h.firm})</MenuItem>)}
                </Select>
              </FormControl>
              <FormControl size="small" sx={{ minWidth: 160 }}>
                <InputLabel>Academic batch</InputLabel>
                <Select label="Academic batch" value={academicYear} onChange={(e) => setAcademicYear(e.target.value)}>
                  <MenuItem value="">All years</MenuItem>
                  {batches.map((b) => <MenuItem key={b.id} value={`${b.admission_year}-${String(b.admission_year + 1).slice(-2)}`}>{b.admission_year}-{String(b.admission_year + 1).slice(-2)}</MenuItem>)}
                </Select>
              </FormControl>
            </Stack>
          </Stack>
        </Card>
      </Reveal>

      <Reveal delay={0.1}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          {[
            ['Total received', money(total), '#0d9488'],
            ['Receipts', String(filtered.length), 'text.primary'],
            ['Cash', money(cashTotal), 'text.primary'],
            ['Non-cash', money(total - cashTotal), 'text.primary'],
          ].map(([label, value, color]) => (
            <Card key={label} sx={{ flex: 1, p: 2 }}>
              <Typography variant="caption" color="text.secondary">{label}</Typography>
              <Typography variant="h6" sx={{ fontWeight: 700, color }}>{value}</Typography>
            </Card>
          ))}
        </Stack>
      </Reveal>

      <Reveal delay={0.15}>
        <Card>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider' }}>
            <Typography variant="body2" color="text.secondary">{subtitle} · {filtered.length} transaction(s)</Typography>
            <Stack direction="row" spacing={1}>
              <Button size="small" startIcon={<Download size={14} />} onClick={() => exportReceiptsExcel(exportData, activeColumns, { subtitle, orientation })}>Excel</Button>
              <Button size="small" startIcon={<Download size={14} />} onClick={() => exportReceiptsPdf(exportData, activeColumns, { subtitle, orientation })}>PDF</Button>
            </Stack>
          </Stack>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  {activeColumns.map((c) => <TableCell key={c.key} align={c.key === 'amount' ? 'right' : 'left'}>{c.label}</TableCell>)}
                  <TableCell align="right">View</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {isLoading && (
                  <TableRow>
                    <TableCell colSpan={activeColumns.length + 1} sx={{ p: 0 }}>
                      <TableSkeleton rows={5} columns={Math.min(activeColumns.length, 8)} />
                    </TableCell>
                  </TableRow>
                )}
                {!isLoading && filtered.length === 0 && <TableRow><TableCell colSpan={activeColumns.length + 1}>No receipts match these filters.</TableCell></TableRow>}
                {filtered.map((r, idx) => (
                  <TableRow key={`${r.number}-${idx}`} hover>
                    {activeColumns.map((c) => (
                      <TableCell key={c.key} align={c.key === 'amount' ? 'right' : 'left'} sx={c.key === 'amount' ? { fontWeight: 700, fontVariantNumeric: 'tabular-nums' } : undefined}>
                        {c.key === 'amount' ? money(Number(r.amount || 0)) : String(r[c.key] ?? '—')}
                      </TableCell>
                    ))}
                    <TableCell align="right"><Button size="small" variant="outlined" onClick={() => openView(r)}>View</Button></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Reveal>

      <Dialog open={columnsOpen} onClose={() => setColumnsOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Choose columns</DialogTitle>
        <DialogContent dividers>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>DEFAULT COLUMNS + ADD-ONS FOR TABLE, EXCEL &amp; PDF</Typography>
          <Stack sx={{ mt: 1 }}>
            {RECEIPT_COLUMNS.map((c) => (
              <FormControlLabel
                key={c.key}
                control={<Checkbox size="small" checked={selectedKeys.includes(c.key)} onChange={(e) => setSelectedKeys((prev) => e.target.checked ? [...prev, c.key] : prev.filter((k) => k !== c.key))} />}
                label={<>{c.label}{c.default ? <Typography component="span" variant="caption" color="text.secondary"> · default</Typography> : <Typography component="span" variant="caption" color="primary"> · add-on</Typography>}</>}
              />
            ))}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelectedKeys(RECEIPT_COLUMNS.filter((c) => c.default).map((c) => c.key))}>Reset defaults</Button>
          <Button onClick={() => setColumnsOpen(false)}>Done</Button>
        </DialogActions>
      </Dialog>

      <PrintableReceipt receipt={viewing} student={viewing ? studentDirectory[viewing.student_id] : undefined} onClose={() => setViewing(null)} />
    </Stack>
  )
}
