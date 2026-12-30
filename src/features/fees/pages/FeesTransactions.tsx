/** Fee transactions — dedicated date-ranged view of every fee receipt. */
import { useMemo, useState } from 'react'
import { alpha, Box, Button, Card, IconButton, InputAdornment, MenuItem, Popover, Skeleton, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography, useTheme } from '@mui/material'
import { CalendarDays, Printer, Search } from 'lucide-react'
import { DayPicker, type DateRange } from 'react-day-picker'
import 'react-day-picker/dist/style.css'
import { Reveal } from '@shared/components/Reveal'
import { PageHeader } from '@features/platform/ui'
import { useMeContext } from '@hooks/useMeContext'
import { formatCurrency } from '@shared/utils/currency'
import { useAdmissionBatches, useCollectionRows, useFeeStudentDirectory } from '../hooks/useFees'
import PrintableReceipt, { type ReceiptPrintData } from '../components/PrintableReceipt'
import SetupGuide from '../../structure/components/SetupGuide'

const money = (n: number | null | undefined) => formatCurrency(n)

/** Same header cell style as Admissions / the main fee table. */
const HEAD_CELL_SX = {
  fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled',
  textTransform: 'uppercase', letterSpacing: 0.7, py: 1.75, whiteSpace: 'nowrap',
} as const

export default function FeesTransactions() {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const headerBg = isDark ? alpha('#fff', 0.025) : '#f8fafc'

  const [range, setRange] = useState<DateRange | undefined>()
  const [calendarAnchor, setCalendarAnchor] = useState<HTMLElement | null>(null)
  const [search, setSearch] = useState('')
  const [academicYear, setAcademicYear] = useState('')
  const [filters, setFilters] = useState<{ payers: string; cashiers: string; classes: string; sections: string }>({
    payers: '', cashiers: '', classes: '', sections: '',
  })
  const [issuedReceipt, setIssuedReceipt] = useState<ReceiptPrintData | null>(null)

  const toUtcIso = (d: Date, endOfDay: boolean) => {
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate(), endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0, endOfDay ? 999 : 0)
    return day.toISOString().replace('Z', '+00:00')
  }
  const dateFrom = range?.from ? toUtcIso(range.from, false) : undefined
  const dateTo = range?.to ? toUtcIso(range.to, true) : (range?.from ? toUtcIso(range.from, true) : undefined)
  const { data: rows = [], isLoading } = useCollectionRows(dateFrom, dateTo)
  const { data: studentDirectory = {} } = useFeeStudentDirectory()
  const { data: batches = [] } = useAdmissionBatches()
  const { data: meContext } = useMeContext()

  const unique = (values: Array<string | null | undefined>) =>
    Array.from(new Set(values.filter((v): v is string => Boolean(v && v.trim())))).sort((a, b) => a.localeCompare(b))
  const batchYear = (b: { admission_year: number }) => `${b.admission_year}-${String(b.admission_year + 1).slice(-2)}`
  const yearOptions = useMemo(() => unique([
    ...batches.map(batchYear), ...rows.map((r) => r.academic_year),
  ]).reverse(), [batches, rows])
  const filterOptions = useMemo(() => ({
    payers: unique(rows.map((r) => r.received_from)),
    cashiers: unique(rows.map((r) => r.received_by)),
    classes: unique(Object.values(studentDirectory).map((s) => s.class_level)),
    sections: unique(Object.values(studentDirectory).map((s) => s.section)),
  }), [rows, studentDirectory])
  const visibleRows = rows.filter((r) => {
    const info = studentDirectory[r.student_id]
    const term = search.trim().toLowerCase()
    const matchesSearch = !term || r.number.toLowerCase().includes(term)
      || r.student_id.toLowerCase().includes(term)
      || (info?.name || '').toLowerCase().includes(term)
      || (info?.admission_no || '').toLowerCase().includes(term)
      || (r.received_from || '').toLowerCase().includes(term)
    return matchesSearch
      && (!academicYear || r.academic_year === academicYear)
      && (!filters.payers || r.received_from === filters.payers)
      && (!filters.cashiers || r.received_by === filters.cashiers)
      && (!filters.classes || info?.class_level === filters.classes)
      && (!filters.sections || info?.section === filters.sections)
  })
  const total = visibleRows.reduce((sum, r) => sum + Number(r.amount || 0), 0)
  const anyFilter = Boolean(academicYear || search.trim() || Object.values(filters).some(Boolean) || range?.from)
  const rangeLabel = range?.from
    ? `${range.from.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}${range.to && range.to.getTime() !== range.from.getTime() ? ` – ${range.to.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}` : ''}`
    : ''

  return (
    <Box sx={{ p: 3, maxWidth: 1400, mx: 'auto', display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
      <Reveal>
        <PageHeader
          title="Fee transactions"
          subtitle={rangeLabel ? `Receipts for ${rangeLabel}.` : 'Every fee receipt, with date range and payer/cashier filters.'}
          breadcrumb="Academic / Fees / Transactions"
          actions={
            <Stack direction="row" spacing={1}>
              <TextField
                select size="small" value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                sx={{ minWidth: { xs: '100%', sm: 170 } }}
                slotProps={{ input: { sx: { borderRadius: 2, fontSize: '0.85rem' } }, select: { displayEmpty: true } }}
              >
                <MenuItem value="">All Years</MenuItem>
                {yearOptions.map((y) => <MenuItem key={y} value={y}>{y}</MenuItem>)}
              </TextField>
              <IconButton
                aria-label="Select transaction date range"
                onClick={(e) => setCalendarAnchor(e.currentTarget)}
                sx={{ border: 1, borderColor: border, borderRadius: 2 }}
              >
                <CalendarDays size={18} />
              </IconButton>
            </Stack>
          }
        />
      </Reveal>

      <Popover
        open={Boolean(calendarAnchor)}
        anchorEl={calendarAnchor}
        onClose={() => setCalendarAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <Box sx={{ p: 2, width: 320 }}>
          <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: 'wrap' }}>
            <Button size="small" variant="outlined" onClick={() => { const t = new Date(); setRange({ from: t, to: t }) }}>Today</Button>
            <Button size="small" variant="outlined" onClick={() => { const y = new Date(); y.setDate(y.getDate() - 1); setRange({ from: y, to: y }) }}>Yesterday</Button>
            <Button size="small" variant="outlined" onClick={() => { const t = new Date(); const s = new Date(); s.setDate(s.getDate() - 6); setRange({ from: s, to: t }) }}>Last 7 days</Button>
            <Button size="small" onClick={() => setRange(undefined)}>Clear</Button>
          </Stack>
          <DayPicker mode="range" selected={range} onSelect={setRange} showOutsideDays numberOfMonths={1} />
        </Box>
      </Popover>

      <SetupGuide
        required={['campus', 'course']}
        contextLine="Fee structures belong to a course (and its intake batch). Create the campus and course first, then configure fees here — admissions cannot agree a fee until a structure exists."
      />

      <Reveal delay={0.04}>
        <Card sx={{ p: 1.75, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, mb: 2 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
            <TextField
              size="small"
              placeholder="Search by student, admission no or receipt..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ flexGrow: 1, minWidth: { xs: '100%', sm: 280 } }}
              slotProps={{
                input: {
                  startAdornment: <InputAdornment position="start"><Search size={16} color={theme.palette.text.disabled} /></InputAdornment>,
                  sx: { borderRadius: 2, fontSize: '0.85rem' },
                },
              }}
            />
            <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
              {visibleRows.length} receipts · {money(total)}
            </Typography>
            {([
              ['payers', 'All Paid by', filterOptions.payers],
              ['cashiers', 'All Collected by', filterOptions.cashiers],
              ['classes', 'All Classes', filterOptions.classes],
              ['sections', 'All Sections', filterOptions.sections],
            ] as const).map(([key, allLabel, options]) => (
              <TextField
                key={key}
                select size="small" value={filters[key]}
                onChange={(e) => setFilters((prev) => ({ ...prev, [key]: e.target.value }))}
                sx={{ minWidth: { xs: '100%', sm: 165 } }}
                slotProps={{ input: { sx: { borderRadius: 2, fontSize: '0.85rem' } }, select: { displayEmpty: true } }}
              >
                <MenuItem value="">{allLabel}</MenuItem>
                {(options as string[]).map((opt) => <MenuItem key={opt} value={opt}>{opt}</MenuItem>)}
              </TextField>
            ))}
            {anyFilter && <Button size="small" onClick={() => { setSearch(''); setAcademicYear(''); setRange(undefined); setFilters({ payers: '', cashiers: '', classes: '', sections: '' }) }}>Clear filters</Button>}
          </Box>
        </Card>
      </Reveal>

      <Reveal delay={0.08} style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden', flex: 1, display: 'flex', flexDirection: 'column' }}>
          <TableContainer
            sx={{
              flex: 1, overflowX: 'auto',
              '& .MuiTableCell-head': { position: 'sticky', top: 0, zIndex: 1, backgroundColor: headerBg },
            }}
          >
            <Table size="small" sx={{
              minWidth: 1465, tableLayout: 'fixed',
              '& .MuiTableCell-root': { px: 1 },
              '& .MuiTableCell-body': { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
            }}>
              <colgroup>
                <col style={{ width: 110 }} /><col style={{ width: 105 }} /><col style={{ width: 175 }} />
                <col style={{ width: 125 }} /><col style={{ width: 100 }} /><col style={{ width: 150 }} />
                <col style={{ width: 80 }} /><col style={{ width: 105 }} /><col style={{ width: 130 }} />
                <col style={{ width: 140 }} /><col style={{ width: 115 }} /><col style={{ width: 130 }} />
              </colgroup>
              <TableHead sx={{ bgcolor: headerBg }}>
                <TableRow>
                  <TableCell sx={HEAD_CELL_SX}>Receipt</TableCell>
                  <TableCell sx={HEAD_CELL_SX}>Admission No</TableCell>
                  <TableCell sx={HEAD_CELL_SX}>Student name</TableCell>
                  <TableCell sx={HEAD_CELL_SX}>Class / Sec</TableCell>
                  <TableCell sx={HEAD_CELL_SX}>Academic year</TableCell>
                  <TableCell sx={HEAD_CELL_SX}>Date & time</TableCell>
                  <TableCell sx={HEAD_CELL_SX}>Mode</TableCell>
                  <TableCell sx={HEAD_CELL_SX}>Reference</TableCell>
                  <TableCell sx={HEAD_CELL_SX}>Collected by</TableCell>
                  <TableCell sx={HEAD_CELL_SX}>Paid by</TableCell>
                  <TableCell sx={HEAD_CELL_SX} align="right">Amount</TableCell>
                  <TableCell sx={HEAD_CELL_SX} align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {isLoading && Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={`sk-${i}`}>
                    <TableCell colSpan={12}><Skeleton variant="text" height={28} /></TableCell>
                  </TableRow>
                ))}
                {!isLoading && visibleRows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={12}>
                      <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                        {anyFilter ? 'No transactions match these filters.' : 'No fee transactions yet.'}
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
                {visibleRows.map((r) => {
                  const info = studentDirectory[r.student_id]
                  return (
                    <TableRow key={r.id} hover>
                      <TableCell>{r.number}</TableCell>
                      <TableCell>
                        <Typography variant="body2" fontFamily="monospace">
                          {info?.admission_no || r.student_id}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                          {info?.name || '—'}
                        </Typography>
                      </TableCell>
                      <TableCell>{[info?.class_level, info?.section && `Sec ${info.section}`].filter(Boolean).join(' / ') || '—'}</TableCell>
                      <TableCell>{r.academic_year || '—'}</TableCell>
                      <TableCell>{r.received_at ? new Date(r.received_at).toLocaleString('en-IN') : '—'}</TableCell>
                      <TableCell>{r.mode}</TableCell>
                      <TableCell>{r.reference || '—'}</TableCell>
                      <TableCell>{r.received_by || '—'}</TableCell>
                      <TableCell>{r.received_from || '—'}</TableCell>
                      <TableCell align="right">
                        <Typography variant="body2" fontWeight={700} color="success.main">
                          {money(Number(r.amount || 0))}
                        </Typography>
                      </TableCell>
                      <TableCell align="right">
                        <Button
                          size="small"
                          variant="text"
                          sx={{ whiteSpace: 'nowrap', px: 0.75 }}
                          startIcon={<Printer size={14} />}
                          onClick={() => setIssuedReceipt({
                            number: r.number, student_id: r.student_id, amount: Number(r.amount || 0),
                            mode: r.mode, received_at: r.received_at, academic_year: r.academic_year,
                            reference: r.reference, received_from: r.received_from, received_by: r.received_by,
                          })}
                        >
                          Print
                        </Button>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Reveal>

      <PrintableReceipt
        receipt={issuedReceipt}
        student={issuedReceipt ? studentDirectory[issuedReceipt.student_id] : undefined}
        institution={meContext?.institution ?? undefined}
        onClose={() => setIssuedReceipt(null)}
      />
    </Box>
  )
}
