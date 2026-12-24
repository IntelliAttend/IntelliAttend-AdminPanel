/**
 * Receipts & Payments — dedicated two-panel income/expense statement.
 * Green = money in, red = money out, with dated filters and Excel/PDF exports.
 */
import { useEffect, useMemo, useState } from 'react'
import {
  Box, Button, Card, Chip, Divider, FormControl, InputLabel, MenuItem, Select,
  Skeleton, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material'
import { FileSpreadsheet, FileText, Search } from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import { CardSkeleton, TableSkeleton } from '@shared/components/CardSkeleton'
import { formatCurrency } from '@shared/utils/currency'
import { accountsApi } from '../api'
import { useAccountsCapabilities, useAccountsList, useAccountsSettings } from '../hooks/useAccounts'
import { useFeeCatalogue, useFeeReceipts, useFeeStudentDirectory } from '@features/fees/hooks/useFees'
import {
  exportReceiptsPaymentsExcel,
  exportReceiptsPaymentsPdf,
  type ReportData,
  type ReportLine,
  type ReportTxn,
} from '../utils/receiptsPaymentsExport'

const money = (n: number) => formatCurrency(n)
const todayIso = () => new Date().toISOString().slice(0, 10)
const monthStartIso = () => `${todayIso().slice(0, 7)}-01`

export default function ReceiptsPayments() {
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState(todayIso())
  const [department, setDepartment] = useState('')
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('landscape')
  const [appliedFrom, setAppliedFrom] = useState('')
  const [appliedTo, setAppliedTo] = useState(todayIso())
  const [appliedDepartment, setAppliedDepartment] = useState('')
  const [busy, setBusy] = useState(false)

  const { data: feeReceipts = [], isLoading: feeLoading } = useFeeReceipts({
    dateFrom: appliedFrom || undefined,
    dateTo: appliedTo || undefined,
    limit: 1000,
  })
  const { data: studentDirectory = {} } = useFeeStudentDirectory()
  const { data: catalogue = [] } = useFeeCatalogue()
  const { data: accounts = [] } = useAccountsList()
  const { data: accountsSettings } = useAccountsSettings()
  const { canExportReport } = useAccountsCapabilities()

  const feeHeads = catalogue.flatMap((f) => f.heads.map((h) => ({ ...h, firm: f.name })))
  const headName = (id: string | null | undefined) => feeHeads.find((h) => h.id === id)?.name || 'General Fee'
  const accountLabel = (id: string | null | undefined) => {
    const a = accounts.find((x) => x.id === id)
    return a ? `${a.name}${a.bank_account_number ? ` · ${a.bank_account_number}` : ''}` : '—'
  }
  const modeOptions = (accountsSettings?.payment_mode_defs ?? []).filter((d: any) => d.enabled)
  const modeLabel = (m: string) => modeOptions.find((d: any) => d.value.toLowerCase() === m.toLowerCase())?.label || m.replaceAll('_', ' ')

  const [vouchers, setVouchers] = useState<any[]>([])
  const [vouchersLoaded, setVouchersLoaded] = useState(false)
  const initialLoading = feeLoading || !vouchersLoaded

  const loadVouchers = async () => {
    const all: any[] = []
    let page = 1
    let pages = 1
    do {
      const res = await accountsApi.vouchers({
        date_from: appliedFrom || undefined,
        date_to: appliedTo || undefined,
        page,
        page_size: 100,
      })
      all.push(...res.items)
      pages = res.pages
      page += 1
    } while (page <= pages && page <= 50)
    return all
  }

  useEffect(() => {
    void loadVouchers().then((rows) => { setVouchers(rows); setVouchersLoaded(true) })
  }, [appliedFrom, appliedTo])

  const buildReport = (list: any[]): ReportData => {
    const receipts: ReportLine[] = []
    const payments: ReportLine[] = []
    const transactions: ReportTxn[] = []
    const receiptMap = new Map<string, number>()
    const paymentMap = new Map<string, number>()

    feeReceipts.forEach((r: any) => {
      const s = studentDirectory[r.student_id]
      if (appliedDepartment && (s?.department || '—') !== appliedDepartment) return
      const splits = r.split_allocations?.length
        ? r.split_allocations.map((x: any) => ({ head: headName(x.head_id), amount: Number(x.amount || 0) }))
        : []
      const parts = splits.length ? splits : [{ head: headName(r.head_id), amount: Number(r.amount || 0) }]
      parts.forEach((p: { head: string; amount: number }) => {
        receiptMap.set(p.head, (receiptMap.get(p.head) || 0) + p.amount)
      })
      transactions.push({
        date: r.received_at ? new Date(r.received_at).toLocaleDateString('en-IN') : '—',
        source: 'Fee Receipt',
        kind: 'RECEIPT',
        particular: parts.length === 1 ? parts[0].head : parts.map((p: any) => `${p.head} ${money(p.amount)}`).join(' · '),
        party: s?.father_name || r.received_from || s?.name || r.student_id,
        collected_by: r.cashier_name || 'Admin',
        mode: modeLabel(r.mode || 'cash'),
        account: accountLabel(r.account_id),
        amount: Number(r.amount || 0),
      })
    })

    list.forEach((v) => {
      if (v.voucher_type === 'PAYMENT') {
        const key = v.head_name || v.description || 'Payment'
        paymentMap.set(key, (paymentMap.get(key) || 0) + Number(v.total_debit || 0))
      } else if (v.voucher_type === 'RECEIPT' && !appliedDepartment) {
        const key = v.head_name || v.description || 'Receipt'
        receiptMap.set(key, (receiptMap.get(key) || 0) + Number(v.total_debit || 0))
      }
      if (appliedDepartment && v.voucher_type === 'RECEIPT') return
      transactions.push({
        date: String(v.voucher_date || '').slice(0, 10),
        source: `Voucher ${v.voucher_no}`,
        kind: v.voucher_type === 'PAYMENT' ? 'PAYMENT' : 'RECEIPT',
        particular: v.head_name || v.description || v.voucher_type,
        party: v.party_name || v.payee_type_name || '—',
        collected_by: v.created_by_name || (v.created_by && !/^(usr_|[0-9a-f-]{20,}$)/i.test(v.created_by) ? v.created_by : 'Admin'),
        mode: modeLabel(v.payment_mode || 'CASH'),
        account: v.bank_account_name || v.debit_account_name || '—',
        amount: Number(v.total_debit || 0),
      })
    })

    receiptMap.forEach((amount, particular) => receipts.push({ particular, amount }))
    paymentMap.forEach((amount, particular) => payments.push({ particular, amount }))
    receipts.sort((a, b) => b.amount - a.amount)
    payments.sort((a, b) => b.amount - a.amount)
    transactions.sort((a, b) => a.date.localeCompare(b.date))
    const totalIncome = receipts.reduce((s, r) => s + r.amount, 0)
    const totalExpense = payments.reduce((s, r) => s + r.amount, 0)
    const active = accounts.filter((a) => a.is_active && ['CASH', 'BANK'].includes(a.account_type))
    const cashInHand = active.filter((a) => a.account_type === 'CASH').reduce((s, a) => s + Number(a.balance ?? a.opening_balance ?? 0), 0)
    const cashAtBank = active.filter((a) => a.account_type === 'BANK').reduce((s, a) => s + Number(a.balance ?? a.opening_balance ?? 0), 0)
    return {
      fromDate: appliedFrom,
      toDate: appliedTo,
      receipts,
      payments,
      totalIncome,
      totalExpense,
      netBalance: totalIncome - totalExpense,
      cashInHand,
      cashAtBank,
      transactions,
    }
  }

  const report = useMemo(
    () => buildReport(vouchers),
    [feeReceipts, vouchers, studentDirectory, feeHeads, accounts, accountsSettings, appliedFrom, appliedTo, appliedDepartment],
  )

  const apply = () => { setAppliedFrom(dateFrom); setAppliedTo(dateTo); setAppliedDepartment(department) }
  const doExport = async (format: 'excel' | 'pdf') => {
    if (!canExportReport) return
    setBusy(true)
    try {
      const data = buildReport(await loadVouchers())
      if (format === 'excel') await exportReceiptsPaymentsExcel(data, orientation)
      else exportReceiptsPaymentsPdf(data, orientation)
    } finally {
      setBusy(false)
    }
  }

  const departments = Array.from(new Set(Object.values(studentDirectory).map((s) => s.department).filter(Boolean) as string[])).sort()

  // Load vouchers whenever applied filters change.
  useMemo(() => { void loadVouchers().then(setVouchers) }, [appliedFrom, appliedTo])

  return (
    <Stack spacing={2.5} sx={{ pb: 4 }}>
      <Reveal>
        <Stack direction={{ xs: 'column', md: 'row' }} justifyContent="space-between" alignItems={{ md: 'flex-start' }} spacing={2}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 750, letterSpacing: '-0.025em' }}>Receipts &amp; Payments</Typography>
            <Typography variant="body2" color="text.secondary">
              Income and spend side by side — dated collections, payments, receiver details and cash position.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
            <ToggleButtonGroup size="small" exclusive value={orientation} onChange={(_e, v) => v && setOrientation(v)} aria-label="Export orientation">
              <ToggleButton value="portrait">Portrait</ToggleButton>
              <ToggleButton value="landscape">Landscape</ToggleButton>
            </ToggleButtonGroup>
            <Button size="small" variant="outlined" startIcon={<FileSpreadsheet size={15} />} onClick={() => void doExport('excel')} disabled={busy || !canExportReport}>Excel</Button>
            <Button size="small" variant="contained" startIcon={<FileText size={15} />} onClick={() => void doExport('pdf')} disabled={busy || !canExportReport}>PDF</Button>
          </Stack>
        </Stack>
      </Reveal>

      <Reveal delay={0.05}>
        <Card sx={{ p: 2 }}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }} flexWrap="wrap" useFlexGap>
            <TextField size="small" type="date" label="From Date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} InputLabelProps={{ shrink: true }} sx={{ width: 175 }} />
            <TextField size="small" type="date" label="To Date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} InputLabelProps={{ shrink: true }} sx={{ width: 175 }} />
            <FormControl size="small" sx={{ width: 210 }}>
              <InputLabel>Department / Branch</InputLabel>
              <Select label="Department / Branch" value={department} onChange={(e) => setDepartment(e.target.value)}>
                <MenuItem value="">All departments</MenuItem>
                {departments.map((d) => <MenuItem key={d} value={d}>{d}</MenuItem>)}
              </Select>
            </FormControl>
            <Button size="small" variant="contained" startIcon={<Search size={15} />} onClick={apply}>Show</Button>
            <Stack direction="row" spacing={1}>
              <Chip size="small" label="All past to present" color={!dateFrom && dateTo === todayIso() ? 'primary' : 'default'} onClick={() => { setDateFrom(''); setDateTo(todayIso()); apply() }} />
              <Chip size="small" label="Today" onClick={() => { setDateFrom(todayIso()); setDateTo(todayIso()); apply() }} />
              <Chip size="small" label="This month" onClick={() => { setDateFrom(monthStartIso()); setDateTo(todayIso()); apply() }} />
            </Stack>
          </Stack>
        </Card>
      </Reveal>

      <Reveal delay={0.1}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
          {[
            ['Total Incomes', money(report.totalIncome), '#059669', '#ECFDF5'],
            ['Total Expenses', money(report.totalExpense), '#dc2626', '#FEF2F2'],
            ['Net Balance', money(report.netBalance), report.netBalance >= 0 ? '#0d9488' : '#dc2626', '#F0FDFA'],
            ['Cash in Hand', money(report.cashInHand), '#0f172a', '#F8FAFC'],
            ['Cash at Bank', money(report.cashAtBank), '#0f172a', '#F8FAFC'],
          ].map(([label, value, color, bg]) => (
            <Card key={label} sx={{ flex: 1, p: 2, bgcolor: bg }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>{label}</Typography>
              {initialLoading ? (
                <Skeleton variant="text" sx={{ height: 32, width: '70%' }} />
              ) : (
                <Typography variant="h6" sx={{ fontWeight: 750, color, fontVariantNumeric: 'tabular-nums' }}>{value}</Typography>
              )}
            </Card>
          ))}
        </Stack>
      </Reveal>

      <Reveal delay={0.15}>
        <Stack direction={{ xs: 'column', lg: 'row' }} spacing={2}>
          {[
            { title: 'RECEIPTS / INCOME', lines: report.receipts, total: report.totalIncome, color: '#059669', bg: '#ECFDF5', totalLabel: 'Total Incomes' },
            { title: 'PAYMENTS / EXPENSE', lines: report.payments, total: report.totalExpense, color: '#dc2626', bg: '#FEF2F2', totalLabel: 'Total Expenses' },
          ].map((panel) => (
            <Card key={panel.title} sx={{ flex: 1, borderTop: `4px solid ${panel.color}` }}>
              <Box sx={{ px: 2, py: 1.5, bgcolor: panel.bg }}>
                <Typography sx={{ fontWeight: 750, color: panel.color, letterSpacing: '0.04em' }}>{panel.title}</Typography>
              </Box>
              <TableContainer>
                <Table size="small">
                  <TableHead><TableRow>
                    <TableCell sx={{ fontWeight: 700 }}>Particulars</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>Amount (₹)</TableCell>
                  </TableRow></TableHead>
                  <TableBody>
                    {initialLoading ? (
                      <TableRow><TableCell colSpan={2} sx={{ p: 2 }}><CardSkeleton rows={3} /></TableCell></TableRow>
                    ) : panel.lines.length === 0 && <TableRow><TableCell colSpan={2}>None in this period.</TableCell></TableRow>}
                    {panel.lines.map((l) => (
                      <TableRow key={l.particular}>
                        <TableCell>{l.particular}</TableCell>
                        <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 600 }}>{money(l.amount)}</TableCell>
                      </TableRow>
                    ))}
                    <TableRow sx={{ bgcolor: panel.bg }}>
                      <TableCell sx={{ fontWeight: 750, color: panel.color }}>{panel.totalLabel}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 750, color: panel.color, fontVariantNumeric: 'tabular-nums' }}>{money(panel.total)}</TableCell>
                    </TableRow>
                  </TableBody>
                </Table>
              </TableContainer>
              {panel.title.startsWith('PAYMENTS') && (
                <Box sx={{ px: 2, py: 1.5, borderTop: 1, borderColor: 'divider' }}>
                  <Stack direction="row" justifyContent="space-between"><Typography variant="body2">Cash in Hand</Typography><Typography variant="body2" sx={{ fontWeight: 700 }}>{money(report.cashInHand)}</Typography></Stack>
                  <Stack direction="row" justifyContent="space-between"><Typography variant="body2">Cash at Bank</Typography><Typography variant="body2" sx={{ fontWeight: 700 }}>{money(report.cashAtBank)}</Typography></Stack>
                  <Divider sx={{ my: 1 }} />
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>Net Balance</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 750, color: report.netBalance >= 0 ? '#059669' : '#dc2626' }}>{money(report.netBalance)}</Typography>
                  </Stack>
                </Box>
              )}
            </Card>
          ))}
        </Stack>
      </Reveal>

      <Reveal delay={0.2}>
        <Card>
          <Box sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider' }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Transaction details · From {appliedFrom || 'Beginning'} to {appliedTo || 'Today'}
            </Typography>
          </Box>
          <TableContainer>
            <Table size="small">
              <TableHead><TableRow>
                <TableCell>Date</TableCell><TableCell>Source</TableCell><TableCell>Type</TableCell>
                <TableCell>Particulars</TableCell><TableCell>Received From / Paid To</TableCell>
                <TableCell>Collected By</TableCell><TableCell>Mode</TableCell><TableCell>Account</TableCell>
                <TableCell align="right">Amount</TableCell>
              </TableRow></TableHead>
              <TableBody>
                {initialLoading ? (
                  <TableRow><TableCell colSpan={9} sx={{ p: 0 }}><TableSkeleton rows={5} columns={8} /></TableCell></TableRow>
                ) : report.transactions.length === 0 && <TableRow><TableCell colSpan={9}>No transactions in this period.</TableCell></TableRow>}
                {report.transactions.map((t, i) => (
                  <TableRow key={`${t.source}-${t.date}-${i}`} hover>
                    <TableCell>{t.date}</TableCell><TableCell>{t.source}</TableCell>
                    <TableCell sx={{ color: t.kind === 'RECEIPT' ? '#059669' : '#dc2626', fontWeight: 700 }}>{t.kind}</TableCell>
                    <TableCell>{t.particular}</TableCell><TableCell>{t.party}</TableCell>
                    <TableCell>{t.collected_by}</TableCell><TableCell>{t.mode}</TableCell><TableCell>{t.account}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700, color: t.kind === 'RECEIPT' ? '#059669' : '#dc2626', fontVariantNumeric: 'tabular-nums' }}>
                      {money(t.amount)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      </Reveal>
    </Stack>
  )
}
