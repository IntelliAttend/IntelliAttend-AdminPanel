/**
 * Fees - what students owe and what they have paid.
 *
 * Two views on one truth: the dues list (who owes, across the school) and a
 * student's ledger (what was agreed, what was paid, what is left). The
 * backend recomputes dues on every read, so the numbers here are never a
 * stale copy.
 */

import { useMemo, useState } from 'react'
import { useAuthStore } from '@features/auth/store/authStore'
import { useMeContext } from '@hooks/useMeContext'
import { useAccountsList, useAccountsSettings } from '@features/accounts/hooks/useAccounts'
import {
  Alert,
  Autocomplete,
  Box,
  Divider,
  Button,
  Card,
  Checkbox,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  IconButton,
  InputAdornment,
  InputLabel,
  MenuItem,
  Select,
  Skeleton,
  Snackbar,
  Stack,
  Step,
  StepLabel,
  Stepper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
  useTheme,
} from '@mui/material'
import { Banknote, Download, Info, Lock, Pencil, Search, TrendingUp, Wallet } from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import { PageHeader } from '@features/platform/ui'
import { buildReceiptText } from '../utils/receiptText'
import { printViaCounterAgent } from '@shared/services/counterPrint'
import { Can } from '@shared/components/Can'
import { Permission } from '@shared/lib/rbac'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import {
  useCollectFee,
  useFeeCollectionBoard,
  useFeeLedger,
  useFeeCatalogue,
  useFeeInstalments,
  useRequestFeeRefund,
  useFeeStudentTransactions,
} from '../hooks/useFees'
import PrintableReceipt, { type ReceiptPrintData } from '../components/PrintableReceipt'
import ProgressDial from '@shared/components/ProgressDial'
import SetupGuide from '../../structure/components/SetupGuide'

import { formatCurrency } from '@shared/utils/currency'
const money = (n: number | null | undefined) => formatCurrency(n)

/** Same header cell style as Admissions / Faculty Student Directory. */
const HEAD_CELL_SX = {
  fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled',
  textTransform: 'uppercase', letterSpacing: 0.7, py: 1.75, whiteSpace: 'nowrap',
} as const

/** Pinned Actions column while the detail columns scroll left/right. */
const STICKY_ACTIONS_SX = {
  position: 'sticky', right: 0, zIndex: 2,
  bgcolor: 'background.paper',
  boxShadow: '-8px 0 12px -10px rgba(0,0,0,0.35)',
} as const

export default function Fees() {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const headerBg = isDark ? alpha('#fff', 0.025) : '#f8fafc'
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [academicYear, setAcademicYear] = useState('')
  const [collectOpen, setCollectOpen] = useState(false)
  const [refundOpen, setRefundOpen] = useState(false)
  const [amount, setAmount] = useState('')
  const [editingAmount, setEditingAmount] = useState(false)
  const [editingHeadId, setEditingHeadId] = useState<string | null>(null)
  const [mode, setMode] = useState('')
  const [splits, setSplits] = useState<Record<string, number>>({})
  const [receivedFromOther, setReceivedFromOther] = useState(false)
  const [receivedFrom, setReceivedFrom] = useState('')
  const [accountId, setAccountId] = useState('')
  const [reference, setReference] = useState('')
  const [remarks, setRemarks] = useState('')
  const [reason, setReason] = useState('')
  const [refundReceiptId, setRefundReceiptId] = useState('')
  const [refundHeadId, setRefundHeadId] = useState('')
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)
  const [range, setRange] = useState<DateRange | undefined>()
  const [calendarAnchor, setCalendarAnchor] = useState<HTMLElement | null>(null)
  const [txFilters, setTxFilters] = useState<{ years: string[]; cashiers: string[]; payers: string[]; classes: string[]; sections: string[] }>({
    years: [], cashiers: [], payers: [], classes: [], sections: [],
  })
  const [duesOffset, setDuesOffset] = useState(0)
  const [pageSize, setPageSize] = useState(200)
  const [collectStep, setCollectStep] = useState<0 | 1 | 2>(0)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [paidHistoryOpen, setPaidHistoryOpen] = useState(false)
  const [historyYear, setHistoryYear] = useState('all')
  const [issuedReceipt, setIssuedReceipt] = useState<ReceiptPrintData | null>(null)

  const {
    data: board,
    isLoading,
    isError: duesError,
    refetch: refetchDues,
  } = useFeeCollectionBoard(academicYear || undefined, pageSize, duesOffset)
  const yearOptions = board?.year_options ?? []
  const effectiveYear = academicYear || yearOptions[0] || ''
  const dues = board?.students ?? []
  const duesTotal = board?.total ?? 0
  const totals = board?.totals ?? { agreed: 0, paid: 0, due: 0 }
  const studentDirectory = board?.student_context ?? {}
  const allReceipts = board?.receipts ?? []
  const refundReceipts = selected ? allReceipts.filter((r) => r.student_id === selected) : allReceipts
  const selectedDueRow = dues.find((d) => d.student_id === selected)
  const { data: ledger } = useFeeLedger(selected ?? undefined, selectedDueRow?.academic_year || effectiveYear || undefined)
  const collect = useCollectFee()
  const requestRefund = useRequestFeeRefund()
  const { data: catalogueFirms = [] } = useFeeCatalogue()
  const feeHeads = catalogueFirms.flatMap((f) => f.heads.map((h) => ({ ...h, firm: f.code })))
  const { data: meContext } = useMeContext()
  const { data: transactions } = useFeeStudentTransactions(detailsOpen ? (selected ?? undefined) : undefined)
  const { data: selectedInstalments = [] } = useFeeInstalments(selected ?? undefined)
  const studentInfo = selected ? studentDirectory[selected] : undefined
  const payable = selectedDueRow?.due ?? 0
  const ledgerLines = ledger?.student_id === selected ? ledger.lines : []
  const collectedBy = useAuthStore((s) => s.user?.displayName || s.user?.email || '')
  const todayLabel = useMemo(() => new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }), [])
  const studentLabel = (id: string) => {
    const s = studentDirectory[id]
    const label = s?.admission_no || id
    return s?.name ? `${s.name} · ${label}` : label
  }
  const historyYears = Array.from(new Set(refundReceipts.map((r) => r.academic_year).filter(Boolean) as string[])).sort().reverse()
  const historyRows = refundReceipts.filter((r) => historyYear === 'all' || r.academic_year === historyYear)
  const historyTotal = historyRows.reduce((sum, r) => sum + Number(r.amount || 0), 0)
  const headName = (id: string | null | undefined) => feeHeads.find((h) => h.id === id)?.name || ledgerLines.find((l) => l.head_id === id)?.head_name || 'Unallocated / auto'
  const adjustments = transactions?.adjustments ?? []
  const { data: accountsSettings } = useAccountsSettings()
  const { data: accountsList = [] } = useAccountsList()
  const paymentModes = useMemo(() => {
    const defs = (accountsSettings?.payment_mode_defs ?? []).filter((d) => d.enabled)
    if (defs.length) return defs.map((d) => ({ value: d.value, label: d.label || d.value.replaceAll('_', ' ') }))
    return (accountsSettings?.payment_modes ?? []).map((v) => ({ value: v, label: v.replaceAll('_', ' ') }))
  }, [accountsSettings])
  const eligibleAccounts = accountsList.filter((a) => a.is_active && ['CASH', 'BANK'].includes(a.account_type))
  const selectedAccount = eligibleAccounts.length === 1 ? eligibleAccounts[0] : (eligibleAccounts.find((a) => a.id === accountId) ?? (eligibleAccounts.length > 1 ? eligibleAccounts.find((a) => a.id === accountsSettings?.default_bank_account_id) : undefined))
  const guardianName = studentInfo?.father_name || studentInfo?.guardian_name || ''
  const guardianPhone = studentInfo?.guardian_phone || studentInfo?.phone || ''
  const enteredAmount = Number(amount) || 0
  const allocated = Object.values(splits).reduce((s, v) => s + (Number(v) || 0), 0)
  const remaining = Math.max(0, Math.round((enteredAmount - allocated) * 100) / 100)
  const isCashMode = mode === 'CASH'
  const requiresReference = Boolean(mode) && !isCashMode
  const splitEntries = Object.entries(splits)
  const positiveSplits = splitEntries.filter(([, v]) => Number(v) > 0)
  const sortedLedgerLines = [...ledgerLines].sort((a, b) => {
    const nameA = a.head_name ?? a.head_code ?? ''
    const nameB = b.head_name ?? b.head_code ?? ''
    const ta = nameA.match(/Term\s+(\d+)/i)
    const tb = nameB.match(/Term\s+(\d+)/i)
    if (ta && tb) return Number(ta[1]) - Number(tb[1])
    if (ta) return -1
    if (tb) return 1
    return nameA.localeCompare(nameB, undefined, { sensitivity: 'base' })
  })
  const distributeRemaining = (prev: Record<string, number>, skipHeadId?: string) => {
    const next = { ...prev }
    let left = Math.max(0, Math.round((enteredAmount - Object.values(next).reduce((s, v) => s + (Number(v) || 0), 0)) * 100) / 100)
    if (left <= 0.001) return next
    for (const line of sortedLedgerLines) {
      if (left <= 0.001) break
      if (line.head_id === skipHeadId || !(line.head_id in next)) continue
      const add = Math.min(Math.max(0, line.due - next[line.head_id]), left)
      next[line.head_id] = Math.round((next[line.head_id] + add) * 100) / 100
      left = Math.round((left - add) * 100) / 100
    }
    for (const line of sortedLedgerLines) {
      if (left <= 0.001) break
      if (line.head_id === skipHeadId || line.head_id in next || line.due <= 0) continue
      const add = Math.min(line.due, left)
      next[line.head_id] = Math.round(add * 100) / 100
      left = Math.round((left - add) * 100) / 100
    }
    return next
  }
  const activeBatch = batches.find((b) => b.is_active) ?? batches[0]
  const toUtcIso = (d: Date, endOfDay: boolean) => {
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate(), endOfDay ? 23 : 0, endOfDay ? 59 : 0, endOfDay ? 59 : 0, endOfDay ? 999 : 0)
    return day.toISOString().replace('Z', '+00:00')
  }
  const dateFrom = range?.from ? toUtcIso(range.from, false) : undefined
  const dateTo = range?.to ? toUtcIso(range.to, true) : (range?.from ? toUtcIso(range.from, true) : undefined)
  const { data: rangeRows = [], isLoading: rangeLoading } = useCollectionRows(dateFrom, dateTo)
  const unique = (values: Array<string | null | undefined>) => Array.from(new Set(values.filter((v): v is string => Boolean(v && v.trim())))).sort((a, b) => a.localeCompare(b))
  const filterOptions = useMemo(() => ({
    years: unique(rangeRows.map((r) => r.academic_year)),
    cashiers: unique(rangeRows.map((r) => r.received_by)),
    payers: unique(rangeRows.map((r) => r.received_from)),
    classes: unique(Object.values(studentDirectory).map((s) => s.class_level)),
    sections: unique(Object.values(studentDirectory).map((s) => s.section)),
  }), [rangeRows, studentDirectory])
  const txRows = rangeRows.filter((r) => {
    const info = studentDirectory[r.student_id]
    return (!txFilters.years.length || txFilters.years.includes(r.academic_year || ''))
      && (!txFilters.cashiers.length || txFilters.cashiers.includes(r.received_by || ''))
      && (!txFilters.payers.length || txFilters.payers.includes(r.received_from || ''))
      && (!txFilters.classes.length || txFilters.classes.includes(info?.class_level || ''))
      && (!txFilters.sections.length || txFilters.sections.includes(info?.section || ''))
  })
  const txTotal = txRows.reduce((sum, r) => sum + Number(r.amount || 0), 0)
  const anyTxFilter = Object.values(txFilters).some((v) => v.length > 0)
  const rangeLabel = range?.from
    ? `${range.from.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}${range.to && range.to.getTime() !== range.from.getTime() ? ` – ${range.to.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}` : ''}`
    : ''

  const resetCollect = () => {
    setCollectStep(0)
    setAmount('')
    setMode(paymentModes[0]?.value || '')
    setEditingAmount(false)
    setEditingHeadId(null)
    setSplits({})
    setReceivedFromOther(false)
    setReceivedFrom('')
    setAccountId(accountsSettings?.default_bank_account_id || '')
    setReference('')
    setRemarks('')
  }

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return dues
    return dues.filter((d) => d.student_id.toLowerCase().includes(term) || (studentDirectory[d.student_id]?.name || '').toLowerCase().includes(term))
  }, [dues, search, studentDirectory])

  const doCollect = async () => {
    if (!selected) return
    const value = Number(amount)
    if (!value || value <= 0) {
      setSnack({ message: 'Enter an amount.', severity: 'error' })
      return
    }
    if (payable > 0 && value > payable + 0.01) {
      setSnack({ message: `Amount cannot exceed payable ${money(payable)}.`, severity: 'error' })
      return
    }
    if (remaining > 0.01) {
      setSnack({ message: `Allocate the full ${money(value)} across fee head bookmarks first (${money(remaining)} left).`, severity: 'error' })
      return
    }
    const year = academicYear || selectedDueRow?.academic_year || effectiveYear || undefined
    const backendMode: Record<string, string> = {
      CASH: 'cash', CHEQUE: 'cheque', UPI: 'upi', CARD: 'card', ONLINE: 'online', DD: 'dd',
      BANK_TRANSFER: 'transfer', NEFT: 'transfer', RTGS: 'transfer', TRANSFER: 'transfer', OTHER: 'cash',
    }
    const from = receivedFromOther ? receivedFrom.trim() : guardianName
    try {
      const res: any = await collect.mutateAsync({
        studentId: selected,
        amount: value,
        mode: backendMode[mode] || 'cash',
        headId: positiveSplits.length === 1 ? positiveSplits[0][0] : undefined,
        periodLabel: undefined,
        receivedFrom: from || undefined,
        reference: reference.trim() || undefined,
        remarks: remarks.trim() || undefined,
        academicYear: year,
      })
      setIssuedReceipt({
        number: res?.number || '',
        student_id: selected,
        amount: value,
        mode: paymentModes.find((m) => m.value === mode)?.label || mode,
        received_at: res?.received_at || new Date().toISOString(),
        academic_year: year,
        period_label: undefined,
        head_name: positiveSplits.length === 1 ? headName(positiveSplits[0][0]) : undefined,
        splits: positiveSplits.map(([hid, amt]) => ({ head: headName(hid), amount: amt })),
        account: selectedAccount ? `${selectedAccount.name}${selectedAccount.bank_name ? ` · ${selectedAccount.bank_name}` : ''}${selectedAccount.bank_account_number ? ` · ${selectedAccount.bank_account_number}` : ''}` : undefined,
        received_from: from || undefined,
        received_by: res?.received_by || collectedBy || undefined,
        due_after: Math.max(0, payable - value),
        reference: reference.trim() || undefined,
        remarks: remarks.trim() || undefined,
      })
      setCollectOpen(false)
      resetCollect()
      setSnack({ message: 'Receipt issued.', severity: 'success' })
    } catch (e: unknown) {
      setSnack({ message: apiErrorDetail(e, 'Could not collect.'), severity: 'error' })
    }
  }

  const doRefund = async () => {
    if (!selected) return
    const value = Number(amount)
    if (!value || value <= 0) {
      setSnack({ message: 'Enter an amount.', severity: 'error' })
      return
    }
    try {
      await requestRefund.mutateAsync({
        studentId: selected,
        amount: value,
        reason: reason.trim() || undefined,
        receiptId: refundReceiptId || undefined,
        headId: refundHeadId || undefined,
      })
      setRefundOpen(false)
      setAmount('')
      setReason('')
      setRefundReceiptId('')
      setRefundHeadId('')
      setSnack({ message: 'Refund requested.', severity: 'success' })
    } catch (e: unknown) {
      setSnack({ message: apiErrorDetail(e, 'Could not request the refund.'), severity: 'error' })
    }
  }

  const printReceiptDirect = async (r: any) => {
    const text = buildReceiptText({
      number: r.number, student_id: r.student_id, amount: r.amount, mode: r.mode,
      received_at: r.received_at, academic_year: r.academic_year, period_label: r.period_label,
      received_from: r.received_from,
      received_by: r.received_by, reference: r.reference,
      splits: [{ head: headName(r.head_id), amount: Number(r.amount || 0) }],
    }, studentDirectory[r.student_id], meContext?.institution ?? undefined)
    const ok = await printViaCounterAgent(text, `${r.number}:${r.amount}`)
    setSnack(ok
      ? { message: `Receipt ${r.number} printed.`, severity: 'success' }
      : { message: 'Counter print agent is offline — use the info icon to preview and print.', severity: 'error' })
  }

  return (
    <Box sx={{ p: 3, maxWidth: 1400, mx: 'auto', display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
      <Reveal>
        <PageHeader
          title="Fees"
          subtitle="All students with their agreed, paid and due amounts for one academic year."
          breadcrumb="Academic / Fees"
          actions={
            <Stack direction="row" spacing={1}>
              <TextField
                select
                size="small"
                value={effectiveYear}
                onChange={(e) => { setAcademicYear(e.target.value); setDuesOffset(0) }}
                sx={{ minWidth: { xs: '100%', sm: 170 } }}
                slotProps={{ input: { sx: { borderRadius: 2, fontSize: '0.85rem' } }, select: { displayEmpty: true } }}
              >
                {yearOptions.length === 0 && <MenuItem value="">All Years</MenuItem>}
                {yearOptions.map((y) => <MenuItem key={y} value={y}>{y}</MenuItem>)}
              </TextField>
            </Stack>
          }
        />
      </Reveal>

      <SetupGuide
        required={['campus', 'course']}
        contextLine="Fee structures belong to a course (and its intake batch). Create the campus and course first, then configure fees here — admissions cannot agree a fee until a structure exists."
      />

      {range?.from && (
        <Reveal delay={0.03}>
          <Card sx={{ mb: 2, p: 2, maxHeight: 520, display: 'flex', flexDirection: 'column' }}>
            <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
              <Typography fontWeight={700}>Fee transactions · {rangeLabel}</Typography>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <Typography variant="body2" color="text.secondary">{txRows.length} receipts · {money(txTotal)}</Typography>
                {anyTxFilter && <Button size="small" onClick={() => setTxFilters({ years: [], cashiers: [], payers: [], classes: [], sections: [] })}>Clear filters</Button>}
              </Stack>
            </Stack>
            <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: 'wrap' }}>
              {([
                ['years', 'Academic year', filterOptions.years],
                ['cashiers', 'Cashier / collected by', filterOptions.cashiers],
                ['payers', 'Paid by', filterOptions.payers],
                ['classes', 'Class', filterOptions.classes],
                ['sections', 'Section', filterOptions.sections],
              ] as const).map(([key, label, options]) => (
                <Autocomplete
                  key={key}
                  multiple
                  size="small"
                  limitTags={2}
                  options={options as string[]}
                  value={txFilters[key]}
                  onChange={(_, value) => setTxFilters((prev) => ({ ...prev, [key]: value }))}
                  renderInput={(params) => <TextField {...params} label={label} sx={{ minWidth: 180 }} />}
                  sx={{ flex: '1 1 180px' }}
                />
              ))}
            </Stack>
            {rangeLoading ? (
              <Skeleton variant="text" height={28} />
            ) : txRows.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                {anyTxFilter ? 'No transactions match these filters.' : 'No fee transactions for this range.'}
              </Typography>
            ) : (
              <TableContainer sx={{ overflowY: 'auto', flex: 1 }}>
                <Table size="small" stickyHeader>
                  <TableHead><TableRow>
                    <TableCell>Receipt</TableCell><TableCell>Student</TableCell><TableCell>Class / Sec</TableCell>
                    <TableCell>Academic year</TableCell><TableCell>Date & time</TableCell>
                    <TableCell>Mode</TableCell><TableCell>Reference</TableCell><TableCell>Cashier</TableCell>
                    <TableCell>Paid by</TableCell><TableCell align="right">Amount</TableCell>
                  </TableRow></TableHead>
                  <TableBody>
                    {txRows.map((r) => {
                      const info = studentDirectory[r.student_id]
                      return (
                        <TableRow key={r.id}>
                          <TableCell>{r.number}</TableCell>
                          <TableCell>{studentLabel(r.student_id)}</TableCell>
                          <TableCell>{[info?.class_level, info?.section && `Sec ${info.section}`].filter(Boolean).join(' / ') || '—'}</TableCell>
                          <TableCell>{r.academic_year || '—'}</TableCell>
                          <TableCell>{r.received_at ? new Date(r.received_at).toLocaleString('en-IN') : '—'}</TableCell>
                          <TableCell>{r.mode}</TableCell>
                          <TableCell>{r.reference || '—'}</TableCell>
                          <TableCell>{r.received_by || '—'}</TableCell>
                          <TableCell>{r.received_from || '—'}</TableCell>
                          <TableCell align="right">{money(Number(r.amount || 0))}</TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Card>
        </Reveal>
      )}

      <Reveal delay={0.06}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
          {([
            ['Agreed', money(totals.agreed), '#0d9488', <Wallet size={18} key="w" />],
            ['Collected', money(totals.paid), '#10b981', <Banknote size={18} key="b" />],
            ['Outstanding', money(totals.due), '#ef4444', <TrendingUp size={18} key="t" />],
          ] as const).map(([label, value, color, icon]) => (
            <Card key={label} sx={{
              px: 2, py: 1.25, borderRadius: 2.5, border: '1px solid', borderColor: border,
              bgcolor: headerBg, display: 'flex', alignItems: 'center', gap: 1.5,
              flex: { xs: 1, sm: 'none' }, boxShadow: 'none',
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
              '&:hover': {
                transform: 'translateY(-2px)', borderColor: alpha(color, 0.35),
                boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.4)' : `0 4px 14px ${alpha(color, 0.08)}`,
              },
            }}>
              <Box sx={{ width: 36, height: 36, borderRadius: 2, bgcolor: alpha(color, 0.12), color, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {icon}
              </Box>
              <Box>
                <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 600 }}>
                  {label}
                </Typography>
                <Typography sx={{ fontWeight: 800, fontSize: '1.05rem', color, lineHeight: 1.1 }}>
                  {value}
                </Typography>
              </Box>
            </Card>
          ))}
        </Box>
      </Reveal>

      <Reveal delay={0.1}>
        <Card sx={{ p: 1.75, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, mb: 2 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
            <TextField
              size="small"
              placeholder="Search by student name or id"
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
              Total: {duesTotal} · Showing {dues.length}
            </Typography>
            <TextField select size="small" value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setDuesOffset(0) }} sx={{ minWidth: 110 }} slotProps={{ input: { sx: { borderRadius: 2, fontSize: '0.85rem' } } }}>
              {[50,100,200,500].map(n => <MenuItem key={n} value={n}>Page size {n}</MenuItem>)}
            </TextField>
            <Button size="small" disabled={duesOffset <= 0} onClick={() => setDuesOffset(Math.max(0, duesOffset - pageSize))}>Prev</Button>
            <Button size="small" disabled={duesOffset + pageSize >= duesTotal} onClick={() => setDuesOffset(Math.max(0, duesOffset + pageSize))}>Next</Button>
          </Box>
        </Card>
      </Reveal>

      <Reveal delay={0.14} style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden', flex: 1, display: 'flex', flexDirection: 'column' }}>
          <TableContainer
            sx={{
              flex: 1, overflowX: 'auto',
              '& .MuiTableCell-head': { position: 'sticky', top: 0, zIndex: 1, backgroundColor: headerBg },
            }}
          >
            <Table size="small" sx={{
              minWidth: 900, tableLayout: 'fixed',
              '& .MuiTableCell-root': { px: 1 },
              '& .MuiTableCell-body': { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
            }}>
              <colgroup>
                <col style={{ width: 120 }} /><col style={{ width: 190 }} /><col style={{ width: 110 }} />
                <col style={{ width: 220 }} /><col style={{ width: 260 }} />
              </colgroup>
              <TableHead sx={{ bgcolor: headerBg }}>
                <TableRow>
                  <TableCell sx={HEAD_CELL_SX}>Admission No</TableCell>
                  <TableCell sx={HEAD_CELL_SX}>Student name</TableCell>
                  <TableCell sx={HEAD_CELL_SX}>Academic year</TableCell>
                  <TableCell sx={HEAD_CELL_SX}>Amount paid</TableCell>
                  <TableCell sx={{ ...HEAD_CELL_SX, ...STICKY_ACTIONS_SX, bgcolor: headerBg, zIndex: 3 }} align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {isLoading && Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={`sk-${i}`}>
                    <TableCell colSpan={6}><Skeleton variant="text" height={28} /></TableCell>
                  </TableRow>
                ))}
                {!isLoading && duesError && (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <Stack spacing={1} alignItems="center" sx={{ py: 3 }}>
                        <Typography variant="body2" color="error">Failed to load dues. Check permissions or try again.</Typography>
                        <Button size="small" variant="outlined" onClick={() => refetchDues()}>Retry</Button>
                      </Stack>
                    </TableCell>
                  </TableRow>
                )}
                {!isLoading && !duesError && filtered.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                        {search.trim() ? 'No matching students.' : 'No students found.'}
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
                {filtered.map((row) => (
                  <TableRow key={row.student_id} hover selected={selected === row.student_id}>
                    <TableCell>
                      <Typography variant="body2" fontFamily="monospace">
                        {studentDirectory[row.student_id]?.admission_no || row.student_id}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {studentDirectory[row.student_id]?.name || '—'}
                      </Typography>
                    </TableCell>
                    <TableCell>{row.academic_year ?? '—'}</TableCell>
                    <TableCell>
                      <ProgressDial
                        value={Number(row.paid)} max={Number(row.agreed)} label={money(row.paid)}
                        hint={Number(row.due) > 0 ? `Due ${money(row.due)}` : 'Fully paid'}
                      />
                    </TableCell>
                    <TableCell align="right" sx={STICKY_ACTIONS_SX}>
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end" sx={{ flexWrap: 'nowrap' }}>
                        <Can permission={Permission.FEE_COLLECT}>
                          <Button
                            size="small"
                            variant="text"
                            sx={{ whiteSpace: 'nowrap', px: 0.75 }}
                            onClick={() => {
                              setSelected(row.student_id)
                              resetCollect()
                              setCollectOpen(true)
                            }}
                          >
                            Collect
                          </Button>
                        </Can>
                        <Button
                          size="small"
                          variant="text"
                          sx={{ whiteSpace: 'nowrap', px: 0.75 }}
                          onClick={() => { setSelected(row.student_id); setPaidHistoryOpen(true) }}
                        >
                          Details
                        </Button>
                        <Can permission={Permission.REFUND_SUBMIT}>
                          <Button
                            size="small"
                            variant="text"
                            sx={{ whiteSpace: 'nowrap', px: 0.75 }}
                            onClick={() => {
                              setSelected(row.student_id)
                              setRefundOpen(true)
                            }}
                          >
                            Refund
                          </Button>
                        </Can>
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Reveal>

      {/* step-by-step fee collection */}
      <Dialog open={collectOpen} onClose={() => setCollectOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ pb: 1 }}>
          <Typography variant="h6" component="span" sx={{ fontWeight: 700 }}>Collect fee</Typography>
          <Stepper activeStep={collectStep} alternativeLabel sx={{ mt: 1 }}>
            {['Student', 'Payment', 'Confirm'].map((label) => (
              <Step key={label}>
                <StepLabel>{label}</StepLabel>
              </Step>
            ))}
          </Stepper>
        </DialogTitle>
        <DialogContent dividers>
          {collectStep === 0 && (
            <Stack spacing={2} sx={{ pt: 1 }}>
              <Box sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'action.hover' }}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} justifyContent="space-between" alignItems={{ sm: 'flex-start' }}>
                  <Box>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', letterSpacing: 0.6, textTransform: 'uppercase' }}>
                      Admission No
                    </Typography>
                    <Typography sx={{ fontFamily: 'monospace', fontSize: '1.5rem', fontWeight: 800, color: 'primary.main', lineHeight: 1.2 }}>
                      {studentInfo?.admission_no || selected}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1, letterSpacing: 0.6, textTransform: 'uppercase' }}>
                      Student name
                    </Typography>
                    <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.3 }}>
                      {studentInfo?.name || selected}
                    </Typography>
                  </Box>
                  <Box sx={{ textAlign: { xs: 'left', sm: 'right' }, flexShrink: 0 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', letterSpacing: 0.6, textTransform: 'uppercase' }}>
                      Academic year
                    </Typography>
                    <Typography sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'text.primary', lineHeight: 1.3 }}>
                      {selectedDueRow?.academic_year || '—'}
                    </Typography>
                  </Box>
                </Stack>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 1.25, mt: 1.5 }}>
                  {[
                    ['Course / Class', studentInfo?.class_level || studentInfo?.section?.split('-')[0] || '—'],
                    ['Section', studentInfo?.section || '—'],
                    ['Guardian / Father', guardianName || '—'],
                    ['Guardian phone', guardianPhone || '—'],
                  ].map(([k, v]) => (
                    <Box key={k}>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{k}</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>{v}</Typography>
                    </Box>
                  ))}
                </Box>
                <Box sx={{ mt: 1.5, pt: 1.5, borderTop: 1, borderColor: 'divider', display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 1.25 }}>
                  {[
                    ['Total fees (agreed)', money(selectedDueRow?.agreed ?? ledger?.totals.agreed)],
                    ['Already paid', money(selectedDueRow?.paid ?? ledger?.totals.paid)],
                  ].map(([k, v]) => (
                    <Box key={k}>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{k}</Typography>
                      <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{v}</Typography>
                    </Box>
                  ))}
                  <Box>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>Payable now</Typography>
                    <Typography sx={{ fontSize: '1.5rem', fontWeight: 800, color: '#0d9488', lineHeight: 1.2 }}>
                      {money(payable)}
                    </Typography>
                  </Box>
                </Box>
              </Box>
            </Stack>
          )}

          {collectStep === 1 && (
            <Stack spacing={2} sx={{ pt: 1 }}>
              <Box sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'action.hover' }}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} justifyContent="space-between" alignItems={{ sm: 'flex-start' }}>
                  <Box>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', letterSpacing: 0.6, textTransform: 'uppercase' }}>
                      Student name
                    </Typography>
                    <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.3 }}>
                      {studentInfo?.name || selected}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1, letterSpacing: 0.6, textTransform: 'uppercase' }}>
                      Payable now
                    </Typography>
                    <Typography sx={{ fontSize: '1.5rem', fontWeight: 800, color: '#0d9488', lineHeight: 1.2 }}>
                      {money(payable)}
                    </Typography>
                  </Box>
                  <Box sx={{ textAlign: { xs: 'left', sm: 'right' }, flexShrink: 0 }}>
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', letterSpacing: 0.6, textTransform: 'uppercase' }}>
                      Academic year
                    </Typography>
                    <Typography sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'text.primary', lineHeight: 1.3 }}>
                      {selectedDueRow?.academic_year || '—'}
                    </Typography>
                  </Box>
                </Stack>
              </Box>

              <Box sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: '#0d9488', bgcolor: 'rgba(13,148,136,0.04)' }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, letterSpacing: 0.6, textTransform: 'uppercase' }}>
                  Amount (₹) *
                </Typography>
                <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
                  {editingAmount || enteredAmount <= 0 ? (
                    <TextField
                      type="number"
                      value={amount}
                      onChange={(e) => { setAmount(e.target.value); setEditingAmount(true) }}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); setEditingAmount(false) } }}
                      size="small"
                      required
                      autoFocus
                      sx={{ flex: 1, mt: 0.5 }}
                      inputProps={{ min: 1, max: payable > 0 ? payable : undefined, step: '0.01' }}
                      error={payable > 0 && enteredAmount > payable}
                    />
                  ) : (
                    <Typography sx={{ fontSize: '2rem', fontWeight: 800, color: '#0d9488', lineHeight: 1.2, mt: 0.5, fontVariantNumeric: 'tabular-nums' }}>
                      {money(enteredAmount)}
                    </Typography>
                  )}
                  {!editingAmount && enteredAmount > 0 && (
                    <IconButton aria-label="Edit amount" onClick={() => setEditingAmount(true)}>
                      <Pencil size={18} color="#0d9488" />
                    </IconButton>
                  )}
                </Stack>
              </Box>

              {!editingAmount && enteredAmount > 0 && (
                <Box>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1.5 }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>SELECT FEE HEADS · SPLIT {money(enteredAmount)}</Typography>
                    <Stack direction="row" spacing={1}>
                      <Button size="small" onClick={() => setDetailsOpen(true)}>Fee details</Button>
                      <Button size="small" onClick={() => setPaidHistoryOpen(true)}>Details</Button>
                    </Stack>
                  </Stack>
                  <Table sx={{ '& .MuiTableCell-root': { py: 1.5, fontSize: '0.95rem' }, '& .MuiTableCell-head': { fontWeight: 700, color: 'text.secondary' } }}>
                    <TableHead><TableRow>
                      <TableCell padding="checkbox" />
                      <TableCell>Fee head</TableCell>
                      <TableCell align="right">Due</TableCell>
                      <TableCell align="right">Amount</TableCell>
                      <TableCell padding="checkbox" />
                    </TableRow></TableHead>
                    <TableBody>
                      {sortedLedgerLines.map((line) => {
                        const checked = line.head_id in splits
                        const val = splits[line.head_id] ?? 0
                        const due = line.due ?? 0
                        const max = Math.min(due, val + remaining)
                        return (
                          <TableRow key={line.head_id} hover>
                            <TableCell padding="checkbox">
                              <Checkbox
                                checked={checked}
                                disabled={due <= 0 && !checked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setSplits((prev) => ({ ...prev, [line.head_id]: 0 }))
                                    setEditingHeadId(line.head_id)
                                  } else {
                                    if (editingHeadId === line.head_id) setEditingHeadId(null)
                                    setSplits((prev) => {
                                      const next = { ...prev }
                                      delete next[line.head_id]
                                      return distributeRemaining(next)
                                    })
                                  }
                                }}
                              />
                            </TableCell>
                            <TableCell sx={{ fontWeight: checked ? 700 : 400 }}>
                              {line.head_name ?? line.head_code ?? line.head_id}
                            </TableCell>
                            <TableCell align="right">{money(due)}</TableCell>
                            <TableCell align="right" sx={{ width: 180 }}>
                              {!checked ? '—' : editingHeadId === line.head_id ? (
                                <TextField
                                  type="number"
                                  autoFocus
                                  value={val}
                                  inputProps={{ min: 0, max, step: '0.01', style: { fontSize: '1rem', fontWeight: 700, textAlign: 'right' } }}
                                  onChange={(e) => setSplits((prev) => ({ ...prev, [line.head_id]: Math.max(0, Math.min(Number(e.target.value) || 0, max)) }))}
                                  onBlur={() => { setSplits((prev) => distributeRemaining(prev, line.head_id)); setEditingHeadId(null) }}
                                  onKeyDown={(e) => { if (e.key === 'Enter') { e.currentTarget.blur() } }}
                                />
                              ) : money(val)}
                            </TableCell>
                            <TableCell padding="checkbox">
                              {checked && editingHeadId !== line.head_id && (
                                <IconButton
                                  aria-label={`Edit ${line.head_name ?? line.head_id} amount`}
                                  onClick={() => setEditingHeadId(line.head_id)}
                                >
                                  <Pencil size={18} color="#0d9488" />
                                </IconButton>
                              )}
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </Box>
              )}

              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <FormControl size="small" fullWidth>
                  <InputLabel>Received from</InputLabel>
                  <Select label="Received from" value={receivedFromOther || !guardianName ? 'other' : 'guardian'} onChange={(e) => setReceivedFromOther(e.target.value === 'other')}>
                    {Boolean(guardianName) && <MenuItem value="guardian">{guardianName} (Guardian)</MenuItem>}
                    <MenuItem value="other">Other</MenuItem>
                  </Select>
                </FormControl>
                <FormControl size="small" fullWidth error={paymentModes.length === 0}>
                  <InputLabel>Mode of payment</InputLabel>
                  <Select label="Mode of payment" value={mode} onChange={(e) => setMode(e.target.value)}>
                    {paymentModes.map((m) => <MenuItem key={m.value} value={m.value}>{m.label}</MenuItem>)}
                  </Select>
                </FormControl>
              </Stack>
              {paymentModes.length === 0 && (
                <Alert severity="warning">No payment modes configured for this institution.</Alert>
              )}

              {receivedFromOther && (
                <TextField
                  label="Name of person *"
                  value={receivedFrom}
                  onChange={(e) => setReceivedFrom(e.target.value)}
                  size="small"
                  fullWidth
                  required
                  error={!receivedFrom.trim()}
                  inputProps={{ maxLength: 80 }}
                  helperText="Enter the name of the person paying."
                />
              )}

              <TextField
                label={requiresReference ? 'Reference / UTR *' : 'Reference / UTR (optional)'}
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                size="small"
                fullWidth
                required={requiresReference}
                error={requiresReference && !reference.trim()}
                inputProps={{ maxLength: 60 }}
                helperText={requiresReference && !reference.trim() ? 'Reference / UTR / transaction number is required.' : undefined}
                placeholder="Cheque / UTR / transaction number"
              />

              <TextField
                label="Notes (optional)"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                size="small"
                fullWidth
                inputProps={{ maxLength: 200 }}
                helperText={`${remarks.length}/200`}
              />

              {mode && !isCashMode && (
                <Box sx={{ p: 1.5, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mb: 1 }}>INSTITUTIONAL ACCOUNT · {mode.replaceAll('_', ' ')}</Typography>
                  {eligibleAccounts.length === 0 ? (
                    <Alert severity="warning">No institutional account configured. Add one under Accounts → Accounts to record {mode.replaceAll('_', ' ')} payments.</Alert>
                  ) : eligibleAccounts.length === 1 ? (
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Lock size={14} color="#0d9488" />
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {eligibleAccounts[0].name}{eligibleAccounts[0].bank_name ? ` · ${eligibleAccounts[0].bank_name}` : ''}{eligibleAccounts[0].bank_account_number ? ` · ${eligibleAccounts[0].bank_account_number}` : ''}
                      </Typography>
                    </Stack>
                  ) : (
                    <FormControl size="small" fullWidth>
                      <InputLabel>Account</InputLabel>
                      <Select label="Account" value={selectedAccount?.id || ''} onChange={(e) => setAccountId(e.target.value)}>
                        {eligibleAccounts.map((a) => (
                          <MenuItem key={a.id} value={a.id}>
                            {a.name}{a.bank_name ? ` · ${a.bank_name}` : ''}{a.bank_account_number ? ` · ${a.bank_account_number}` : ''}
                          </MenuItem>
                        ))}
                      </Select>
                    </FormControl>
                  )}
                </Box>
              )}
            </Stack>
          )}
          {collectStep === 2 && (
            <Stack spacing={1.5} sx={{ pt: 1 }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>FINAL RECEIPT AMOUNT</Typography>
              <Typography sx={{ fontSize: '2rem', fontWeight: 750, color: '#0d9488', letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums' }}>
                {money(enteredAmount)}
              </Typography>
              {splitEntries.length > 0 && (
                <Table size="small">
                  <TableHead><TableRow><TableCell>Fee head</TableCell><TableCell align="right">Amount</TableCell></TableRow></TableHead>
                  <TableBody>
                    {splitEntries.map(([hid, val]) => (
                      <TableRow key={hid}>
                        <TableCell>{headName(hid)}</TableCell>
                        <TableCell align="right" sx={{ fontWeight: 700 }}>{money(val)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
              <Divider />
              {[
                ['Student', studentLabel(selected ?? '')],
                ['Academic year', selectedDueRow?.academic_year || '—'],
                ['Guardian / Father', guardianName || receivedFrom || '—'],
                ['Received from', receivedFromOther ? receivedFrom || '—' : guardianName || '—'],
                ['Course / Section', [studentInfo?.class_level, studentInfo?.section && `Sec ${studentInfo.section}`].filter(Boolean).join(' / ') || '—'],
                ['Academic batch', selectedDueRow?.academic_year || effectiveYear || 'Current batch'],
                ['Mode', paymentModes.find((m) => m.value === mode)?.label || mode],
                ['Institutional account', !isCashMode ? (selectedAccount ? `${selectedAccount.name}${selectedAccount.bank_account_number ? ` · ${selectedAccount.bank_account_number}` : ''}` : 'Not configured') : '—'],
                ['Collected by', collectedBy || 'Authenticated staff'],
                ['Date', `${todayLabel} (locked)`],
                ['Reference / UTR', reference.trim() || '—'],
                ['Payable after payment', money(Math.max(0, payable - enteredAmount))],
                ['Notes', remarks || '—'],
              ].map(([k, v]) => (
                <Box key={k} sx={{ display: 'grid', gridTemplateColumns: '190px 1fr', gap: 2 }}>
                  <Typography variant="body2" color="text.secondary">{k}</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{v}</Typography>
                </Box>
              ))}
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCollectOpen(false)}>Close</Button>
          {collectStep > 0 && <Button onClick={() => setCollectStep((s) => (s - 1) as 0 | 1 | 2)}>Back</Button>}
          {collectStep === 0 && (
            <Button variant="contained" disabled={!selected} onClick={() => { setEditingAmount(true); setCollectStep(1) }}>Continue to payment</Button>
          )}
          {collectStep === 1 && (
            <Button
              variant="contained"
              disabled={
                enteredAmount <= 0 ||
                (payable > 0 && enteredAmount > payable + 0.01) ||
                remaining > 0.01 ||
                !mode ||
                (receivedFromOther && !receivedFrom.trim()) ||
                (requiresReference && !reference.trim()) ||
                (mode !== '' && !isCashMode && (!selectedAccount || eligibleAccounts.length === 0))
              }
              onClick={() => setCollectStep(2)}
            >
              Review receipt
            </Button>
          )}
          {collectStep === 2 && (
            <Button variant="contained" onClick={doCollect} disabled={collect.isPending}>Confirm &amp; issue receipt</Button>
          )}
        </DialogActions>
      </Dialog>

      {/* fee breakdown */}
      <Dialog open={detailsOpen} onClose={() => setDetailsOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Fee details · {studentLabel(selected ?? '')}</DialogTitle>
        <DialogContent dividers>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>FEE HEADS &amp; TERMS</Typography>
          <Table size="small" sx={{ mt: 1 }}>
            <TableHead><TableRow>
              <TableCell>Fee head / Term</TableCell>
              <TableCell align="right">Actual amount</TableCell>
              <TableCell align="right">Concession / Extra</TableCell>
              <TableCell align="right">Paid</TableCell>
              <TableCell align="right">Balance to pay</TableCell>
            </TableRow></TableHead>
            <TableBody>
              {ledgerLines.map((line) => (
                <TableRow key={line.head_id}>
                  <TableCell sx={{ fontWeight: 600 }}>{line.head_name ?? line.head_code ?? line.head_id}</TableCell>
                  <TableCell align="right">{money(line.agreed)}</TableCell>
                  <TableCell align="right">{money(line.adjusted || 0)}</TableCell>
                  <TableCell align="right">{money(line.paid)}</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, color: '#0d9488' }}>{money(line.due)}</TableCell>
                </TableRow>
              ))}
              <TableRow sx={{ bgcolor: 'action.hover' }}>
                <TableCell sx={{ fontWeight: 700 }}>Total payable</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>{money(ledger?.totals.agreed)}</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>{money(ledger?.totals.adjusted || 0)}</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>{money(ledger?.totals.paid)}</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, color: '#0d9488' }}>{money(payable)}</TableCell>
              </TableRow>
            </TableBody>
          </Table>

          {selectedInstalments.length > 0 && (
            <Box sx={{ mt: 2 }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>TERM BOOKMARKS (INSTALMENTS)</Typography>
              <Table size="small" sx={{ mt: 1 }}>
                <TableHead><TableRow>
                  <TableCell>Term</TableCell><TableCell>Fee head</TableCell><TableCell>Due date</TableCell>
                  <TableCell align="right">Amount</TableCell>
                </TableRow></TableHead>
                <TableBody>
                  {selectedInstalments.map((inst) => (
                    <TableRow key={inst.id}>
                      <TableCell>Term {inst.sequence}</TableCell>
                      <TableCell>{headName(inst.head_id)}</TableCell>
                      <TableCell>{inst.due_date ? new Date(inst.due_date).toLocaleDateString('en-IN') : '—'}</TableCell>
                      <TableCell align="right">{money(inst.amount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Box>
          )}

          {adjustments.length > 0 && (
            <Box sx={{ mt: 2 }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>CONCESSIONS / EXTRA CHARGES</Typography>
              {adjustments.map((a: any) => (
                <Typography key={a.id} variant="body2" sx={{ mt: 0.5 }}>
                  {a.kind} · {money(a.amount)} · {a.reason || '—'}
                </Typography>
              ))}
            </Box>
          )}

          <TextField label="Notes" value={remarks} onChange={(e) => setRemarks(e.target.value)} size="small" fullWidth multiline minRows={2} inputProps={{ maxLength: 200 }} helperText={`${remarks.length}/200`} sx={{ mt: 2 }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setAmount(String(payable)); setDetailsOpen(false) }}>Pay full fee</Button>
          <Button onClick={() => setDetailsOpen(false)}>Done</Button>
        </DialogActions>
      </Dialog>

      {/* transaction details: this year + prior years */}
      <Dialog
        open={paidHistoryOpen}
        onClose={() => setPaidHistoryOpen(false)}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { borderRadius: 2.5, border: '1px solid', borderColor: border, boxShadow: 'none' } }}
      >
        <DialogTitle sx={{ fontWeight: 700, bgcolor: headerBg }}>Details · {studentLabel(selected ?? '')}</DialogTitle>
        <DialogContent dividers>
          <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: 'wrap', alignItems: 'center' }}>
            <Chip
              size="small" label="All years"
              onClick={() => setHistoryYear('all')}
              sx={{ borderRadius: 2, bgcolor: historyYear === 'all' ? '#0d9488' : headerBg, color: historyYear === 'all' ? '#fff' : 'text.primary', fontWeight: 600 }}
            />
            {historyYears.map((y) => (
              <Chip
                key={y} size="small" label={y}
                onClick={() => setHistoryYear(y)}
                sx={{ borderRadius: 2, bgcolor: historyYear === y ? '#0d9488' : headerBg, color: historyYear === y ? '#fff' : 'text.primary', fontWeight: 600 }}
              />
            ))}
            <Chip size="small" variant="outlined" label={`Total ${money(historyTotal)}`} sx={{ ml: 'auto', borderRadius: 2, borderColor: border, fontWeight: 700 }} />
          </Stack>
          {historyRows.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>No receipts recorded for this student.</Typography>
          ) : (
            <TableContainer sx={{ overflowX: 'auto' }}>
              <Table size="small" sx={{
                minWidth: 1060, tableLayout: 'fixed',
                '& .MuiTableCell-root': { px: 1 },
                '& .MuiTableCell-body': { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' },
              }}>
                <colgroup>
                  <col style={{ width: 150 }} /><col style={{ width: 135 }} /><col style={{ width: 130 }} />
                  <col style={{ width: 140 }} /><col style={{ width: 120 }} /><col style={{ width: 225 }} />
                  <col style={{ width: 160 }} />
                </colgroup>
                <TableHead sx={{ bgcolor: headerBg }}>
                  <TableRow>
                    <TableCell sx={HEAD_CELL_SX}>Receipt</TableCell>
                    <TableCell sx={HEAD_CELL_SX} align="right">Amount</TableCell>
                    <TableCell sx={HEAD_CELL_SX}>Mode</TableCell>
                    <TableCell sx={HEAD_CELL_SX}>Date</TableCell>
                    <TableCell sx={HEAD_CELL_SX}>Batch</TableCell>
                    <TableCell sx={HEAD_CELL_SX}>Fee head</TableCell>
                    <TableCell sx={{ ...HEAD_CELL_SX, ...STICKY_ACTIONS_SX, bgcolor: headerBg, zIndex: 3 }} align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {historyRows.map((r) => (
                    <TableRow key={r.id} hover>
                      <TableCell sx={{ fontFamily: 'monospace' }}>{r.number}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700 }}>{money(r.amount)}</TableCell>
                      <TableCell>{r.mode}</TableCell>
                      <TableCell>{r.received_at ? new Date(r.received_at).toLocaleDateString('en-IN') : '—'}</TableCell>
                      <TableCell>{r.academic_year || r.period_label || '—'}</TableCell>
                      <TableCell>{headName((r as any).head_id)}</TableCell>
                      <TableCell align="right" sx={STICKY_ACTIONS_SX}>
                        <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                          <Tooltip title="View transaction details">
                            <IconButton size="small" onClick={() => {
                              setIssuedReceipt({
                                number: r.number, student_id: r.student_id, amount: r.amount, mode: r.mode,
                                received_at: r.received_at || '', academic_year: r.academic_year, period_label: r.period_label,
                                head_name: headName((r as any).head_id), remarks: r.remarks,
                                received_from: r.received_from, received_by: r.received_by, reference: r.reference,
                                splits: [{ head: headName((r as any).head_id), amount: Number(r.amount || 0) }],
                              })
                              setPaidHistoryOpen(false)
                            }}>
                              <Info size={16} />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Print receipt">
                            <IconButton size="small" onClick={() => void printReceiptDirect(r)}>
                              <Download size={16} />
                            </IconButton>
                          </Tooltip>
                        </Stack>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 2, pb: 1.5 }}><Button onClick={() => setPaidHistoryOpen(false)}>Close</Button></DialogActions>
      </Dialog>

      <PrintableReceipt receipt={issuedReceipt} student={issuedReceipt ? studentDirectory[issuedReceipt.student_id] : undefined} institution={meContext?.institution ?? undefined} onClose={() => setIssuedReceipt(null)} />

      {/* refund */}
      <Dialog open={refundOpen} onClose={() => setRefundOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Request a refund</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              {selected}
            </Typography>
            <TextField
              label="Amount"
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              size="small"
              required
            />
            <TextField
              select
              label="Receipt (optional)"
              value={refundReceiptId}
              onChange={(e) => setRefundReceiptId(e.target.value)}
              size="small"
            >
              <MenuItem value="">No specific receipt</MenuItem>
              {refundReceipts.map((r) => (
                <MenuItem key={r.id} value={r.id}>{r.number} - {formatCurrency(r.amount, r.currency_code ?? 'INR')}</MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Fee head (optional)"
              value={refundHeadId}
              onChange={(e) => setRefundHeadId(e.target.value)}
              size="small"
            >
              <MenuItem value="">No specific head</MenuItem>
              {feeHeads.map((h) => (
                <MenuItem key={h.id} value={h.id}>{h.firm} / {h.code} - {h.name}</MenuItem>
              ))}
            </TextField>
            <TextField
              label="Reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              size="small"
              multiline
              minRows={2}
            />
            <Typography variant="caption" color="text.secondary">
              A refund needs approval before it is paid out.
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRefundOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={doRefund} disabled={requestRefund.isPending}>
            Request refund
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={4000}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        {snack ? (
          <Alert severity={snack.severity} onClose={() => setSnack(null)} variant="filled">
            {snack.message}
          </Alert>
        ) : undefined}
      </Snackbar>
    </Box>
  )
}
