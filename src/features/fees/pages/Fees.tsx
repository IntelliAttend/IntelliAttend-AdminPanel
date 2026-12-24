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
import apiClient from '@config/apiClient'
import { useAccountsList, useAccountsSettings } from '@features/accounts/hooks/useAccounts'
import {
  Alert,
  Box,
  Divider,
  Button,
  Card,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputAdornment,
  InputLabel,
  MenuItem,
  Select,
  Skeleton,
  Snackbar,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Typography,
} from '@mui/material'
import { Banknote, Lock, Receipt, Search, TrendingUp, Wallet } from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import { Can } from '@shared/components/Can'
import { Permission } from '@shared/lib/rbac'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import {
  useCancelReceipt,
  useCollectFee,
  useDues,
  useFeeLedger,
  useFeeStructures,
  useFeeCatalogue,
  useFeeInstalments,
  useFeeReceipts,
  useRequestFeeRefund,
  useFeeStudentDirectory,
  useAdmissionBatches,
  useFeeStudentTransactions,
} from '../hooks/useFees'
import PrintableReceipt, { type ReceiptPrintData } from '../components/PrintableReceipt'
import { TableSkeleton } from '@shared/components/CardSkeleton'
import CatalogueManager from '../components/CatalogueManager'
import StructureManager from '../components/StructureManager'
import FeeOperations from '../components/FeeOperations'
import RefundsAdjustmentsPanel from '../components/RefundsAdjustmentsPanel'
import FeeReportsPanel from '../components/FeeReportsPanel'
import SetupGuide from '../../structure/components/SetupGuide'

import { formatCurrency } from '@shared/utils/currency'
const money = (n: number | null | undefined) => formatCurrency(n)

export default function Fees() {
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<string | null>(null)
  const [academicYear, setAcademicYear] = useState('')
  const [collectOpen, setCollectOpen] = useState(false)
  const [refundOpen, setRefundOpen] = useState(false)
  const [amount, setAmount] = useState('')
  const [amountLocked, setAmountLocked] = useState(false)
  const [mode, setMode] = useState('CASH')
  const [period, setPeriod] = useState('')
  const [splits, setSplits] = useState<Record<string, number>>({})
  const [receivedFromOther, setReceivedFromOther] = useState(false)
  const [receivedFrom, setReceivedFrom] = useState('')
  const [accountId, setAccountId] = useState('')
  const [reference, setReference] = useState('')
  const [remarks, setRemarks] = useState('')
  const [reason, setReason] = useState('')
  const [refundReceiptId, setRefundReceiptId] = useState('')
  const [refundHeadId, setRefundHeadId] = useState('')
  const [instStudent, setInstStudent] = useState('')
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)
  const [tab, setTab] = useState(0)
  const [duesOffset, setDuesOffset] = useState(0)
  const [pageSize, setPageSize] = useState(200)
  const [collectStep, setCollectStep] = useState<0 | 1 | 2>(0)
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [paidHistoryOpen, setPaidHistoryOpen] = useState(false)
  const [historyYear, setHistoryYear] = useState('all')
  const [issuedReceipt, setIssuedReceipt] = useState<ReceiptPrintData | null>(null)

  const { data: duesResp, isLoading, isError: duesError, refetch: refetchDues } = useDues(pageSize, academicYear || undefined, duesOffset)
  const dues = duesResp?.students ?? []
  const duesTotal = duesResp?.total ?? 0
  const { data: ledger, isLoading: ledgerLoading, isError: ledgerError } = useFeeLedger(selected ?? undefined, academicYear || undefined)
  const { data: structures = [] } = useFeeStructures()
  const collect = useCollectFee()
  const requestRefund = useRequestFeeRefund()
  const cancelReceipt = useCancelReceipt()
  const { data: instalments = [], isLoading: instalmentsLoading } = useFeeInstalments(instStudent || undefined)
  const { data: refundReceipts = [] } = useFeeReceipts({ studentId: selected ?? undefined })
  const { data: catalogueFirms = [] } = useFeeCatalogue()
  const feeHeads = catalogueFirms.flatMap((f) => f.heads.map((h) => ({ ...h, firm: f.code })))
  const { data: studentDirectory = {} } = useFeeStudentDirectory()
  const { data: batches = [] } = useAdmissionBatches()
  const { data: transactions } = useFeeStudentTransactions(paidHistoryOpen || detailsOpen ? selected : undefined)
  const { data: selectedInstalments = [] } = useFeeInstalments(selected ?? undefined)
  const studentInfo = selected ? studentDirectory[selected] : undefined
  const selectedDueRow = dues.find((d) => d.student_id === selected)
  const payable = selectedDueRow?.due ?? 0
  const ledgerLines = ledger?.student_id === selected ? ledger.lines : []
  const collectedBy = useAuthStore((s) => s.user?.displayName || 'Admin')
  const todayLabel = useMemo(() => new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }), [])
  const studentLabel = (id: string) => {
    const s = studentDirectory[id]
    return s?.name ? `${s.name} · ${id}` : id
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
    if (defs.length) return defs.map((d) => ({ value: d.value, label: d.label || d.value }))
    return (accountsSettings?.payment_modes ?? ['CASH', 'CHEQUE', 'UPI']).map((v) => ({ value: v, label: v.replaceAll('_', ' ') }))
  }, [accountsSettings])
  const eligibleAccounts = accountsList.filter((a) => a.is_active && ['CASH', 'BANK'].includes(a.account_type))
  const selectedAccount = eligibleAccounts.length === 1 ? eligibleAccounts[0] : (eligibleAccounts.find((a) => a.id === accountId) ?? (eligibleAccounts.length > 1 ? eligibleAccounts.find((a) => a.id === accountsSettings?.default_bank_account_id) : undefined))
  const guardianName = studentInfo?.father_name || ''
  const enteredAmount = Number(amount) || 0
  const allocated = Object.values(splits).reduce((s, v) => s + (Number(v) || 0), 0)
  const remaining = Math.max(0, Math.round((enteredAmount - allocated) * 100) / 100)
  const isCashMode = mode === 'CASH'
  const splitEntries = Object.entries(splits).filter(([, v]) => Number(v) > 0)
  const activeBatch = batches.find((b) => b.is_active) ?? batches[0]
  const batchYear = (b: { admission_year: number } | undefined) => b ? `${b.admission_year}-${String(b.admission_year + 1).slice(-2)}` : undefined

  const resetCollect = () => {
    setCollectStep(0)
    setAmount('')
    setAmountLocked(false)
    setMode(paymentModes[0]?.value || 'CASH')
    setPeriod(activeBatch?.code || '')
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

  // UI-015: use server-side totals over all matching students. The dues array
  // is page-capped, so summing it locally undercounts beyond the page size.
  const totals = duesResp?.totals ?? { agreed: 0, paid: 0, due: 0 }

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
    if (Math.abs(allocated - value) > 0.01) {
      setSnack({ message: `Allocate the full ${money(value)} across fee head bookmarks (${money(allocated)} allocated).`, severity: 'error' })
      return
    }
    const batch = batches.find((b) => b.code === period)
    const year = batchYear(batch) || academicYear.trim() || selectedDueRow?.academic_year || undefined
    const backendMode: Record<string, string> = {
      CASH: 'cash', CHEQUE: 'cheque', UPI: 'upi', CARD: 'card', ONLINE: 'online', DD: 'dd',
      BANK_TRANSFER: 'transfer', NEFT: 'transfer', RTGS: 'transfer', TRANSFER: 'transfer', OTHER: 'cash',
    }
    const from = receivedFromOther ? receivedFrom.trim() : guardianName
    const splitAllocations = splitEntries.map(([hid, amt]) => ({ head_id: hid, amount: amt }))
    try {
      const res: any = await collect.mutateAsync({
        studentId: selected,
        amount: value,
        mode: backendMode[mode] || 'cash',
        headId: splitEntries.length === 1 ? splitEntries[0][0] : undefined,
        periodLabel: batch?.code || undefined,
        receivedFrom: from || undefined,
        reference: reference.trim() || undefined,
        remarks: remarks.trim() || undefined,
        academicYear: year,
        accountId: selectedAccount?.id,
        splitAllocations: splitAllocations,
      })
      setIssuedReceipt({
        number: res?.number || '',
        student_id: selected,
        amount: value,
        mode: paymentModes.find((m) => m.value === mode)?.label || mode,
        received_at: res?.received_at || new Date().toISOString(),
        academic_year: year,
        period_label: batch?.name || undefined,
        head_name: splitEntries.length === 1 ? headName(splitEntries[0][0]) : undefined,
        splits: splitEntries.map(([hid, amt]) => ({ head: headName(hid), amount: amt, head_id: hid })),
        split_allocations: splitEntries.map(([hid, amt]) => ({ head_id: hid, amount: amt })),
        account: selectedAccount ? `${selectedAccount.name}${selectedAccount.bank_name ? ` · ${selectedAccount.bank_name}` : ''}${selectedAccount.bank_account_number ? ` · ${selectedAccount.bank_account_number}` : ''}` : undefined,
        received_from: from || undefined,
        received_by: res?.received_by || undefined,
        collector_name: collectedBy,
        reference: reference.trim() || undefined,
        remarks: remarks.trim() || undefined,
      })
      setCollectOpen(false)
      resetCollect()
      let whatsappNote = ''
      try {
        const notify = await apiClient.post(`/api/v1/fees/receipts/${res?.id}/notify-whatsapp`)
        whatsappNote = notify.data?.delivery_status === 'accepted' ? ' · WhatsApp sent' : ' · WhatsApp not sent'
      } catch {
        whatsappNote = ' · WhatsApp not sent'
      }
      setSnack({ message: `Receipt issued.${whatsappNote}`, severity: 'success' })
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

  return (
    <Box sx={{ p: 3, maxWidth: 1400, mx: 'auto' }}>
      <Reveal>
        <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>
          Fees
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Dues are recomputed by the server on every read, for one academic year at a time.
        </Typography>
      </Reveal>

      <SetupGuide
        required={['campus', 'course']}
        contextLine="Fee structures belong to a course (and its intake batch). Create the campus and course first, then configure fees here — admissions cannot agree a fee until a structure exists."
      />

      <Card sx={{ mb: 2 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto">
          <Tab label="Dues & Ledger" />
          <Tab label="Catalogue" />
          <Tab label="Structures" />
          <Tab label="Operations" />
          <Tab label="Refunds & Adjustments" />
          <Tab label="Reports & Coverage" />
          <Tab label="Instalments" />
        </Tabs>
      </Card>

      {tab === 0 && (<>
      <Reveal delay={0.04}>
        <Stack direction="row" spacing={2} sx={{ mb: 2, flexWrap: 'wrap' }}>
          <TextField
            label="Academic year"
            placeholder="2026-27"
            value={academicYear}
            onChange={(e) => { setAcademicYear(e.target.value); setDuesOffset(0) }}
            size="small"
            sx={{ minWidth: 180 }}
            helperText="Blank = current year"
          />
        </Stack>
      </Reveal>

      <Reveal delay={0.06}>
        <Stack direction="row" spacing={2} sx={{ mb: 2, flexWrap: 'wrap' }}>
          <Card sx={{ flex: '1 1 180px', p: 2 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Wallet size={18} color="#0d9488" />
              <Typography variant="caption" color="text.secondary">
                Agreed
              </Typography>
            </Stack>
            <Typography variant="h6" fontWeight={700}>
              {money(totals.agreed)}
            </Typography>
          </Card>
          <Card sx={{ flex: '1 1 180px', p: 2 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Banknote size={18} color="#10b981" />
              <Typography variant="caption" color="text.secondary">
                Collected
              </Typography>
            </Stack>
            <Typography variant="h6" fontWeight={700} color="success.main">
              {money(totals.paid)}
            </Typography>
          </Card>
          <Card sx={{ flex: '1 1 180px', p: 2 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <TrendingUp size={18} color="#ef4444" />
              <Typography variant="caption" color="text.secondary">
                Outstanding
              </Typography>
            </Stack>
            <Typography variant="h6" fontWeight={700} color="error.main">
              {money(totals.due)}
            </Typography>
          </Card>
        </Stack>
      </Reveal>

      <Reveal delay={0.1}>
        <TextField
          size="small"
          placeholder="Search by student name or id"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          sx={{ mb: 2, minWidth: 300 }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Search size={16} />
              </InputAdornment>
            ),
          }}
        />
      </Reveal>

      <Reveal delay={0.14}>
        <Card sx={{ mb: 3 }}>
          <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider' }}>
            <Typography variant="body2" color="text.secondary">Total: {duesTotal} · Showing {dues.length}</Typography>
            <Stack direction="row" spacing={1} alignItems="center">
              <TextField select size="small" label="Page size" value={pageSize} onChange={(e) => { setPageSize(Number(e.target.value)); setDuesOffset(0) }} sx={{ width: 110 }}>
                {[50,100,200,500].map(n => <MenuItem key={n} value={n}>{n}</MenuItem>)}
              </TextField>
              <Button size="small" disabled={duesOffset <= 0} onClick={() => setDuesOffset(Math.max(0, duesOffset - pageSize))}>Prev</Button>
              <Button size="small" disabled={duesOffset + pageSize >= duesTotal} onClick={() => setDuesOffset(duesOffset + pageSize)}>Next</Button>
            </Stack>
          </Stack>
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Admission / Student ID</TableCell>
                  <TableCell>Student name</TableCell>
                  <TableCell>Academic year</TableCell>
                  <TableCell align="right">Agreed</TableCell>
                  <TableCell align="right">Paid</TableCell>
                  <TableCell align="right">Due</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {isLoading && Array.from({ length: 6 }).map((_, i) => (
                  <TableRow key={`sk-${i}`}>
                    <TableCell colSpan={7}><Skeleton variant="text" height={28} /></TableCell>
                  </TableRow>
                ))}
                {!isLoading && duesError && (
                  <TableRow>
                    <TableCell colSpan={7}>
                      <Stack spacing={1} alignItems="center" sx={{ py: 3 }}>
                        <Typography variant="body2" color="error">Failed to load dues. Check permissions or try again.</Typography>
                        <Button size="small" variant="outlined" onClick={() => refetchDues()}>Retry</Button>
                      </Stack>
                    </TableCell>
                  </TableRow>
                )}
                {!isLoading && !duesError && filtered.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7}>
                      <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                        {search.trim() ? 'No matching students.' : 'Nobody owes anything.'}
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
                {filtered.map((row) => (
                  <TableRow key={row.student_id} hover selected={selected === row.student_id}>
                    <TableCell>
                      <Typography variant="body2" fontFamily="monospace">
                        {row.student_id}
                      </Typography>
                    </TableCell>
                    <TableCell>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {studentDirectory[row.student_id]?.name || '—'}
                      </Typography>
                    </TableCell>
                    <TableCell>{row.academic_year ?? '—'}</TableCell>
                    <TableCell align="right">{money(row.agreed)}</TableCell>
                    <TableCell align="right">{money(row.paid)}</TableCell>
                    <TableCell align="right">
                      <Typography
                        variant="body2"
                        fontWeight={row.due > 0 ? 700 : 400}
                        color={row.due > 0 ? 'error.main' : 'text.primary'}
                      >
                        {money(row.due)}
                      </Typography>
                    </TableCell>
                    <TableCell align="right">
                      <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                        <Can permission={Permission.FEE_COLLECT}>
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<Receipt size={14} />}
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
                          onClick={() => { setSelected(row.student_id); setPaidHistoryOpen(true) }}
                        >
                          Paid details
                        </Button>
                        <Can permission={Permission.REFUND_SUBMIT}>
                          <Button
                            size="small"
                            variant="text"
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

      {/* the ledger for the selected student */}
      {selected && (
        <Reveal delay={0.18}>
          <Card sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
              Ledger -� {selected}
            </Typography>
            {ledgerLoading && <Skeleton variant="text" width={220} height={32} />}
            {ledgerError && <Typography color="error">Failed to load ledger.</Typography>}
            {ledger && !ledgerError && (
              <>
                <Stack direction="row" spacing={2} sx={{ mb: 1, flexWrap: 'wrap' }}>
                  <Chip size="small" label={`Agreed ${money(ledger.totals.agreed)}`} />
                  <Chip size="small" color="success" label={`Paid ${money(ledger.totals.paid)}`} />
                  <Chip size="small" color="warning" label={`Refunded ${money(ledger.totals.refunded)}`} />
                  <Chip
                    size="small"
                    color={ledger.totals.due > 0 ? 'error' : 'default'}
                    label={`Due ${money(ledger.totals.due)}`}
                  />
                </Stack>
                <TableContainer>
                  <Table size="small">
                    <TableHead>
                      <TableRow>
                        <TableCell>Head</TableCell>
                        <TableCell align="right">Agreed</TableCell>
                        <TableCell align="right">Paid</TableCell>
                        <TableCell align="right">Adjusted</TableCell>
                        <TableCell align="right">Refunded</TableCell>
                        <TableCell align="right">Due</TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {ledger.lines.map((line) => (
                        <TableRow key={line.head_id}>
                          <TableCell>{line.head_name ?? line.head_code ?? line.head_id}</TableCell>
                          <TableCell align="right">{money(line.agreed)}</TableCell>
                          <TableCell align="right">{money(line.paid)}</TableCell>
                          <TableCell align="right">{money(line.adjusted)}</TableCell>
                          <TableCell align="right">{money(line.refunded)}</TableCell>
                          <TableCell align="right">{money(line.due)}</TableCell>
                        </TableRow>
                      ))}
                      {ledger.lines.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={6}>
                            <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                              No fee structure agreed for this student yet.
                            </Typography>
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>
                {ledger.receipts.length > 0 && (
                  <>
                    <Typography variant="subtitle2" sx={{ mt: 2, mb: 0.5 }}>
                      Receipts
                    </Typography>
                    <TableContainer>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell>Number</TableCell>
                            <TableCell align="right">Amount</TableCell>
                            <TableCell>Mode</TableCell>
                            <TableCell>Period</TableCell>
                            <TableCell>Received</TableCell>
                            <TableCell align="right">Action</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {/* UI-042: newest first, independent of server order */}
                          {[...ledger.receipts]
                            .sort((a, b) =>
                              String(b.received_at ?? '').localeCompare(String(a.received_at ?? '')),
                            )
                            .map((r) => (
                            <TableRow key={r.id}>
                              <TableCell>
                                <Typography variant="body2" fontFamily="monospace">{r.number}</Typography>
                              </TableCell>
                              <TableCell align="right">{money(r.amount)}</TableCell>
                              <TableCell>{r.mode}</TableCell>
                              <TableCell>{r.period_label ?? '���'}</TableCell>
                              <TableCell>{r.received_at ? new Date(r.received_at).toLocaleDateString() : '���'}</TableCell>
                              <TableCell align="right">
                                <Can permission={Permission.FEE_MANAGE}>
                                  <Button
                                    size="small"
                                    color="warning"
                                    disabled={cancelReceipt.isPending}
                                    onClick={async () => {
                                      try {
                                        await cancelReceipt.mutateAsync({ receiptId: r.id })
                                        setSnack({ message: 'Receipt cancelled.', severity: 'success' })
                                      } catch (e: any) {
                                        setSnack({ message: apiErrorDetail(e, 'Cancel failed'), severity: 'error' })
                                      }
                                    }}
                                  >
                                    Cancel
                                  </Button>
                                </Can>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </TableContainer>
                  </>
                )}
                {structures.length > 0 && (
                  <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                    {structures.length} fee structure(s) configured.
                  </Typography>
                )}
              </>
            )}
          </Card>
        </Reveal>
      )}

      </>)}
      {tab === 1 && <CatalogueManager />}
      {tab === 2 && <StructureManager />}
      {tab === 3 && <FeeOperations />}
      {tab === 4 && <RefundsAdjustmentsPanel />}
      {tab === 5 && <FeeReportsPanel />}

      {/* step-by-step fee collection */}
      <Dialog open={collectOpen} onClose={() => setCollectOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700 }}>Collect fee</Typography>
            <Stack direction="row" spacing={1} sx={{ mt: 0.5 }}>
              {['Student', 'Payment', 'Confirm'].map((label, i) => (
                <Chip key={label} size="small" label={`${i + 1}. ${label}`} color={collectStep === i ? 'primary' : 'default'} variant={collectStep === i ? 'filled' : 'outlined'} />
              ))}
            </Stack>
          </Box>
          <Chip size="small" icon={<Lock size={13} />} label={`Date ${todayLabel} · locked`} sx={{ fontWeight: 600 }} />
        </DialogTitle>
        <DialogContent dividers>
          {collectStep === 0 && (
            <Stack spacing={2} sx={{ pt: 1 }}>
              <Chip size="small" icon={<Lock size={13} />} label="Student locked for this collection" sx={{ alignSelf: 'flex-start', fontWeight: 600 }} />
              <Box sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', bgcolor: 'action.hover' }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 1.5 }}>
                  {studentInfo?.name || selected}
                </Typography>
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 1.5 }}>
                  {[
                    ['Admission No', studentInfo?.admission_no || selected],
                    ['Academic year', selectedDueRow?.academic_year || '—'],
                    ['Course / Class', studentInfo?.class_level || '—'],
                    ['Section', studentInfo?.section || '—'],
                    ['Guardian / Father', guardianName || '—'],
                    ['Total fees (agreed)', money(selectedDueRow?.agreed ?? ledger?.totals.agreed)],
                    ['Already paid', money(selectedDueRow?.paid ?? ledger?.totals.paid)],
                    ['Payable now', money(payable)],
                  ].map(([k, v]) => (
                    <Box key={k}>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{k}</Typography>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: k === 'Payable now' ? '#0d9488' : undefined }}>{v}</Typography>
                    </Box>
                  ))}
                </Box>
              </Box>
            </Stack>
          )}

          {collectStep === 1 && (
            <Stack spacing={2} sx={{ pt: 1 }}>
              <Typography variant="body2" color="text.secondary">
                <strong>{studentInfo?.name || selected}</strong> · Academic year {selectedDueRow?.academic_year || '—'} · Payable {money(payable)}
              </Typography>

              <Box sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: '#0d9488', bgcolor: 'rgba(13,148,136,0.04)' }}>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'flex-end' }}>
                  {amountLocked ? (
                    <Box sx={{ flex: 1 }}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Lock size={16} color="#0d9488" />
                        <Typography variant="caption" sx={{ fontWeight: 700, color: '#0d9488' }}>AMOUNT LOCKED</Typography>
                      </Stack>
                      <Typography sx={{ fontSize: '1.75rem', fontWeight: 750, color: '#0d9488', fontVariantNumeric: 'tabular-nums' }}>
                        {money(enteredAmount)}
                      </Typography>
                    </Box>
                  ) : (
                    <TextField
                      label="Amount (₹)"
                      type="number"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      size="small"
                      required
                      sx={{ flex: 1 }}
                      inputProps={{ min: 1, max: payable > 0 ? payable : undefined, step: '0.01' }}
                      helperText={payable > 0 ? `Enter up to ${money(payable)} — cannot exceed the total payable amount.` : 'No current-year dues; arrears entry allowed.'}
                      error={payable > 0 && enteredAmount > payable}
                    />
                  )}
                  <Button
                    variant={amountLocked ? 'text' : 'contained'}
                    disabled={!amountLocked && (enteredAmount <= 0 || (payable > 0 && enteredAmount > payable + 0.01))}
                    onClick={() => setAmountLocked((v) => !v)}
                    sx={{ whiteSpace: 'nowrap' }}
                  >
                    {amountLocked ? 'Change amount' : 'Lock amount'}
                  </Button>
                </Stack>
              </Box>

              <Box sx={{ p: 1.5, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>ACADEMIC BATCH</Typography>
                {batches.length <= 1 ? (
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.5 }}>
                    <Lock size={14} color="#0d9488" />
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {activeBatch ? `${batchYear(activeBatch)} · ${activeBatch.name}` : selectedDueRow?.academic_year || '—'}
                    </Typography>
                  </Stack>
                ) : (
                  <FormControl size="small" fullWidth sx={{ mt: 1 }}>
                    <Select value={period} onChange={(e) => setPeriod(e.target.value)}>
                      {batches.map((b) => <MenuItem key={b.id} value={b.code}>{batchYear(b)} · {b.name}</MenuItem>)}
                    </Select>
                  </FormControl>
                )}
              </Box>

              {amountLocked && enteredAmount > 0 && (
                <Box>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
                    <Typography variant="caption" sx={{ fontWeight: 700 }}>FEE HEAD BOOKMARKS · SPLIT {money(enteredAmount)}</Typography>
                    <Stack direction="row" spacing={1}>
                      <Button size="small" onClick={() => setDetailsOpen(true)}>Fee details</Button>
                      <Button size="small" onClick={() => setPaidHistoryOpen(true)}>Paid details</Button>
                    </Stack>
                  </Stack>
                  <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1, mb: 1.5 }}>
                    {ledgerLines.map((line) => {
                      const used = splits[line.head_id] || 0
                      const free = Math.max(0, Math.min(line.due, enteredAmount - allocated))
                      return (
                        <Button
                          key={line.head_id}
                          size="small"
                          variant={used > 0 ? 'contained' : 'outlined'}
                          disabled={line.due <= used || remaining <= 0}
                          onClick={() => {
                            const add = Math.max(0, Math.min(line.due - used, enteredAmount - allocated))
                            setSplits((prev) => ({ ...prev, [line.head_id]: Math.round(((prev[line.head_id] || 0) + add) * 100) / 100 }))
                          }}
                          sx={{ textTransform: 'none', borderRadius: 2 }}
                        >
                          {line.head_name ?? line.head_code ?? line.head_id} · Due {money(line.due)}{used > 0 ? ` · Used ${money(used)}` : ''}
                        </Button>
                      )
                    })}
                  </Stack>
                  {selectedInstalments.length > 0 && (
                    <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1, mb: 1.5 }}>
                      {selectedInstalments.map((inst) => (
                        <Chip
                          key={inst.id}
                          size="small"
                          variant="outlined"
                          label={`Term ${inst.sequence} · ${headName(inst.head_id)} · ${money(inst.amount)}`}
                          onClick={() => inst.head_id && setSplits((prev) => ({
                            ...prev,
                            [inst.head_id!]: Math.round(((prev[inst.head_id!] || 0) + Math.max(0, Math.min(inst.amount, enteredAmount - allocated))) * 100) / 100,
                          }))}
                        />
                      ))}
                    </Stack>
                  )}
                  {splitEntries.length > 0 && (
                    <Table size="small" sx={{ mb: 1 }}>
                      <TableHead><TableRow>
                        <TableCell>Fee head</TableCell><TableCell align="right">Allocated amount (₹)</TableCell><TableCell align="right">Action</TableCell>
                      </TableRow></TableHead>
                      <TableBody>
                        {splitEntries.map(([hid, val]) => (
                          <TableRow key={hid}>
                            <TableCell sx={{ fontWeight: 600 }}>{headName(hid)}</TableCell>
                            <TableCell align="right" sx={{ width: 190 }}>
                              <TextField
                                type="number"
                                size="small"
                                value={val}
                                inputProps={{ min: 0, max: val + remaining, step: '0.01' }}
                                onChange={(e) => setSplits((prev) => ({ ...prev, [hid]: Math.max(0, Math.min(Number(e.target.value) || 0, val + remaining)) }))}
                              />
                            </TableCell>
                            <TableCell align="right">
                              <Button size="small" color="error" onClick={() => setSplits((prev) => { const next = { ...prev }; delete next[hid]; return next })}>Remove</Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                  <Stack direction="row" spacing={2} alignItems="center" sx={{ flexWrap: 'wrap', gap: 1 }}>
                    <Typography variant="body2" sx={{ fontWeight: 700, color: remaining > 0 ? 'warning.main' : '#0d9488' }}>
                      Allocated {money(allocated)} · {remaining > 0 ? `${money(remaining)} remaining` : 'Full amount allocated'}
                    </Typography>
                    {remaining > 0 && splitEntries.length > 0 && (
                      <Button size="small" variant="outlined" onClick={() => {
                        const [first] = splitEntries[0]
                        setSplits((prev) => ({ ...prev, [first]: Math.round((prev[first] + remaining) * 100) / 100 }))
                      }}>Assign remaining</Button>
                    )}
                  </Stack>
                  {splitEntries.length > 1 && (
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                      Split is shown on the receipt preview; ledger posting currently stores one head per receipt.
                    </Typography>
                  )}
                </Box>
              )}

              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <FormControl size="small" fullWidth>
                  <InputLabel>Received from</InputLabel>
                  <Select label="Received from" value={receivedFromOther || !guardianName ? 'other' : 'guardian'} onChange={(e) => setReceivedFromOther(e.target.value === 'other')}>
                    {guardianName ? <MenuItem value="guardian">{guardianName} (Guardian)</MenuItem> : null}
                    <MenuItem value="other">Other</MenuItem>
                  </Select>
                </FormControl>
                <FormControl size="small" fullWidth>
                  <InputLabel>Mode of payment</InputLabel>
                  <Select label="Mode of payment" value={mode} onChange={(e) => setMode(e.target.value)}>
                    {paymentModes.map((m) => <MenuItem key={m.value} value={m.value}>{m.label}</MenuItem>)}
                  </Select>
                </FormControl>
              </Stack>
              {receivedFromOther && (
                <TextField label="Received from (other)" value={receivedFrom} onChange={(e) => setReceivedFrom(e.target.value)} size="small" fullWidth placeholder="Enter payer name" />
              )}

              {!isCashMode && (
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

              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField label="Reference (optional)" value={reference} onChange={(e) => setReference(e.target.value)} size="small" fullWidth placeholder="Cheque/UTR/txn ref" />
                <TextField label="Remarks (optional)" value={remarks} onChange={(e) => setRemarks(e.target.value)} size="small" fullWidth />
              </Stack>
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
                ['Academic batch', batches.find((b) => b.code === period)?.name || selectedDueRow?.academic_year || 'Current batch'],
                ['Mode', paymentModes.find((m) => m.value === mode)?.label || mode],
                ['Institutional account', !isCashMode ? (selectedAccount ? `${selectedAccount.name}${selectedAccount.bank_account_number ? ` · ${selectedAccount.bank_account_number}` : ''}` : 'Not configured') : '—'],
                ['Collected by', collectedBy || 'Authenticated staff'],
                ['Date', `${todayLabel} (locked)`],
                ['Payable after payment', money(Math.max(0, payable - enteredAmount))],
                ['Remarks', remarks.trim() || 'None'],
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
            <Button variant="contained" disabled={!selected} onClick={() => setCollectStep(1)}>Continue to payment</Button>
          )}
          {collectStep === 1 && (
            <Button
              variant="contained"
              disabled={!amountLocked || enteredAmount <= 0 || (payable > 0 && enteredAmount > payable + 0.01) || Math.abs(allocated - enteredAmount) > 0.01 || (!isCashMode && (!selectedAccount || eligibleAccounts.length === 0)) || (receivedFromOther && !receivedFrom.trim())}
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

          <TextField label="Remarks" value={remarks} onChange={(e) => setRemarks(e.target.value)} size="small" fullWidth multiline minRows={2} sx={{ mt: 2 }} />
        </DialogContent>
        <DialogActions><Button onClick={() => setDetailsOpen(false)}>Done</Button></DialogActions>
      </Dialog>

      {/* previously paid details: this year + prior years */}
      <Dialog open={paidHistoryOpen} onClose={() => setPaidHistoryOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Paid details · {studentLabel(selected ?? '')}</DialogTitle>
        <DialogContent dividers>
          <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: 'wrap' }}>
            <Chip size="small" label="All years" color={historyYear === 'all' ? 'primary' : 'default'} onClick={() => setHistoryYear('all')} />
            {historyYears.map((y) => (
              <Chip key={y} size="small" label={y} color={historyYear === y ? 'primary' : 'default'} onClick={() => setHistoryYear(y)} />
            ))}
            <Chip size="small" variant="outlined" label={`Total ${money(historyTotal)}`} sx={{ ml: 'auto', fontWeight: 700 }} />
          </Stack>
          {historyRows.length === 0 ? (
            <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>No receipts recorded for this student.</Typography>
          ) : (
            <Table size="small">
              <TableHead><TableRow>
                <TableCell>Receipt</TableCell><TableCell>Date</TableCell><TableCell>Batch</TableCell>
                <TableCell>Fee head</TableCell><TableCell>Mode</TableCell><TableCell align="right">Amount</TableCell>
                <TableCell>Remarks</TableCell><TableCell>View</TableCell>
              </TableRow></TableHead>
              <TableBody>
                {historyRows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell sx={{ fontFamily: 'monospace' }}>{r.number}</TableCell>
                    <TableCell>{r.received_at ? new Date(r.received_at).toLocaleDateString('en-IN') : '—'}</TableCell>
                    <TableCell>{r.academic_year || r.period_label || '—'}</TableCell>
                    <TableCell>{headName((r as any).head_id)}</TableCell>
                    <TableCell>{r.mode}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700 }}>{money(r.amount)}</TableCell>
                    <TableCell>{r.remarks?.trim() || 'None'}</TableCell>
                    <TableCell>
                      <Button size="small" variant="outlined" onClick={() => {
                        setIssuedReceipt({
                          number: r.number, student_id: r.student_id, amount: r.amount,
                          mode: paymentModes.find((m) => m.value.toLowerCase() === r.mode.toLowerCase())?.label || r.mode,
                          received_at: r.received_at || '', academic_year: r.academic_year, period_label: r.period_label,
                          head_name: headName((r as any).head_id), received_from: (r as any).received_from,
                          received_by: (r as any).received_by, collector_name: collectedBy,
                          reference: r.reference, remarks: r.remarks,
                          splits: (r as any).split_allocations?.length
                            ? (r as any).split_allocations.map((s: any) => ({ head: headName(s.head_id), amount: s.amount, head_id: s.head_id }))
                            : undefined,
                        })
                        setPaidHistoryOpen(false)
                      }}>View</Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </DialogContent>
        <DialogActions><Button onClick={() => setPaidHistoryOpen(false)}>Close</Button></DialogActions>
      </Dialog>

      <PrintableReceipt receipt={issuedReceipt} student={issuedReceipt ? studentDirectory[issuedReceipt.student_id] : undefined} onClose={() => setIssuedReceipt(null)} />

      {tab === 6 && (
        <Card sx={{ p: 2, mb: 2 }}>
          <Typography fontWeight={700} sx={{ mb: 1 }}>Instalment schedule</Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 2 }}>
            <TextField size="small" label="Student ID" value={instStudent} onChange={(e) => setInstStudent(e.target.value)} sx={{ minWidth: 280 }} />
          </Stack>
          {!instStudent && <Typography color="text.secondary" variant="body2">Enter a student ID to view its dated instalments.</Typography>}
          {instStudent && instalmentsLoading && <TableSkeleton rows={4} columns={5} />}
          {instStudent && !instalmentsLoading && instalments.length === 0 && (
            <Typography color="text.secondary" variant="body2">No instalments for the current academic year.</Typography>
          )}
          {instalments.length > 0 && (
            <Table size="small">
              <TableHead><TableRow>
                <TableCell>#</TableCell><TableCell>Head</TableCell><TableCell>Due date</TableCell>
                <TableCell align="right">Amount</TableCell><TableCell>Currency</TableCell>
              </TableRow></TableHead>
              <TableBody>
                {instalments.map((inst) => (
                  <TableRow key={inst.id}>
                    <TableCell>{inst.sequence}</TableCell>
                    <TableCell>{inst.head_name ?? inst.head_code ?? inst.head_id ?? '-'}</TableCell>
                    <TableCell>{inst.due_date ? new Date(inst.due_date).toLocaleDateString() : '-'}</TableCell>
                    <TableCell align="right">{formatCurrency(inst.amount, inst.currency_code ?? 'INR')}</TableCell>
                    <TableCell>{inst.currency_code ?? 'INR'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      )}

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
