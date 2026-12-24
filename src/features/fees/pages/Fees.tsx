/**
 * Fees - what students owe and what they have paid.
 *
 * Two views on one truth: the dues list (who owes, across the school) and a
 * student's ledger (what was agreed, what was paid, what is left). The
 * backend recomputes dues on every read, so the numbers here are never a
 * stale copy.
 */

import { useMemo, useState } from 'react'
import {
  Alert,
  Box,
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
import { Banknote, CreditCard, Receipt, Search, TrendingUp, Wallet } from 'lucide-react'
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
  useFeeCashboxSummary,
  useRequestFeeRefund,
} from '../hooks/useFees'
import CatalogueManager from '../components/CatalogueManager'
import StructureManager from '../components/StructureManager'
import FeeOperations from '../components/FeeOperations'
import ReceiptsPanel from '../components/ReceiptsPanel'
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
  const [mode, setMode] = useState('cash')
  const [period, setPeriod] = useState('')
  const [headId, setHeadId] = useState('')
  const [receivedFrom, setReceivedFrom] = useState('')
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
  const { data: cashbox, isLoading: cashboxLoading } = useFeeCashboxSummary()
  const { data: catalogueFirms = [] } = useFeeCatalogue()
  const feeHeads = catalogueFirms.flatMap((f) => f.heads.map((h) => ({ ...h, firm: f.code })))

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return dues
    return dues.filter((d) => d.student_id.toLowerCase().includes(term))
  }, [dues, search])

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
    try {
      await collect.mutateAsync({
        studentId: selected,
        amount: value,
        mode,
        headId: headId || undefined,
        periodLabel: period.trim() || undefined,
        receivedFrom: receivedFrom.trim() || undefined,
        reference: reference.trim() || undefined,
        remarks: remarks.trim() || undefined,
        academicYear: academicYear.trim() || undefined,
      })
      setCollectOpen(false)
      setAmount('')
      setPeriod('')
      setHeadId('')
      setReceivedFrom('')
      setReference('')
      setRemarks('')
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
          <Tab label="Receipts" />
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

      <Reveal delay={0.08}>
        <Stack direction="row" spacing={2} sx={{ mb: 2, flexWrap: 'wrap' }}>
          <Card sx={{ flex: '1 1 180px', p: 2 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Banknote size={18} color="#10b981" />
              <Typography variant="caption" color="text.secondary">
                Total Cash Collected (Available)
              </Typography>
            </Stack>
            {cashboxLoading ? (
              <Skeleton width={110} height={30} />
            ) : (
              <Typography variant="h6" fontWeight={700} color="success.main">
                {money(cashbox?.cash_available ?? 0)}
              </Typography>
            )}
          </Card>
          <Card sx={{ flex: '1 1 180px', p: 2 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <CreditCard size={18} color="#0d9488" />
              <Typography variant="caption" color="text.secondary">
                Total UPI / Bank Collected (Available)
              </Typography>
            </Stack>
            {cashboxLoading ? (
              <Skeleton width={110} height={30} />
            ) : (
              <Typography variant="h6" fontWeight={700} color="primary.main">
                {money(cashbox?.upi_bank_available ?? 0)}
              </Typography>
            )}
          </Card>
          <Card sx={{ flex: '1 1 180px', p: 2 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Wallet size={18} color="#f59e0b" />
              <Typography variant="caption" color="text.secondary">
                Total Spent (Vouchers)
              </Typography>
            </Stack>
            {cashboxLoading ? (
              <Skeleton width={110} height={30} />
            ) : (
              <Typography variant="h6" fontWeight={700} color="warning.main">
                {money(cashbox?.total_spent ?? 0)}
              </Typography>
            )}
          </Card>
        </Stack>
      </Reveal>

      <Reveal delay={0.1}>
        <TextField
          size="small"
          placeholder="Search by student id"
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
            <Typography variant="body2" color="text.secondary">Total: {duesTotal} -� Showing {dues.length}</Typography>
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
                  <TableCell>Student</TableCell>
                  <TableCell>Year</TableCell>
                  <TableCell align="right">Agreed</TableCell>
                  <TableCell align="right">Paid</TableCell>
                  <TableCell align="right">Due</TableCell>
                  <TableCell align="right">Actions</TableCell>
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
                    <TableCell>{row.academic_year ?? '���'}</TableCell>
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
                              setAmount('')
                              setMode('cash')
                              setPeriod('')
                              setHeadId('')
                              setReceivedFrom('')
                              setCollectOpen(true)
                            }}
                          >
                            Collect
                          </Button>
                        </Can>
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
      {tab === 4 && <ReceiptsPanel />}
      {tab === 5 && <RefundsAdjustmentsPanel />}
      {tab === 6 && <FeeReportsPanel />}

      {/* collect */}
      <Dialog open={collectOpen} onClose={() => setCollectOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Collect fee</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Typography variant="body2" color="text.secondary">
              Student: <Box component="span" sx={{ fontFamily: 'monospace' }}>{selected}</Box>
            </Typography>
            <TextField
              label="Amount"
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              size="small"
              required
              inputProps={{ min: 0, step: '0.01' }}
            />
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <FormControl size="small" fullWidth>
                <InputLabel>Mode</InputLabel>
                <Select label="Mode" value={mode} onChange={(e) => setMode(e.target.value)}>
                  {['cash', 'cheque', 'online', 'transfer', 'upi'].map((m) => (
                    <MenuItem key={m} value={m}>
                      {m}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
              <TextField
                label="Period"
                value={period}
                onChange={(e) => setPeriod(e.target.value)}
                size="small"
                placeholder="e.g. 2026-27 Term 1"
                fullWidth
              />
            </Stack>
            <FormControl size="small" fullWidth>
              <InputLabel>Fee head (optional)</InputLabel>
              <Select label="Fee head (optional)" value={headId} onChange={(e) => setHeadId(e.target.value)}>
                <MenuItem value="">Unallocated / auto</MenuItem>
                {(ledger?.student_id === selected ? ledger.lines : []).map((line) => (
                  <MenuItem key={line.head_id} value={line.head_id}>
                    {line.head_name ?? line.head_code ?? line.head_id} -� Due {money(line.due)}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              label="Received from (optional)"
              value={receivedFrom}
              onChange={(e) => setReceivedFrom(e.target.value)}
              size="small"
              placeholder="Parent / guardian / student"
            />
            <TextField
              label="Reference (optional)"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              size="small"
              placeholder="Cheque/UTR/txn ref"
            />
            <TextField
              label="Remarks (optional)"
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              size="small"
              multiline
              minRows={2}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCollectOpen(false)}>Close</Button>
          <Button variant="contained" onClick={doCollect} disabled={collect.isPending}>
            Issue receipt
          </Button>
        </DialogActions>
      </Dialog>

      {tab === 7 && (
        <Card sx={{ p: 2, mb: 2 }}>
          <Typography fontWeight={700} sx={{ mb: 1 }}>Instalment schedule</Typography>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 2 }}>
            <TextField size="small" label="Student ID" value={instStudent} onChange={(e) => setInstStudent(e.target.value)} sx={{ minWidth: 280 }} />
          </Stack>
          {!instStudent && <Typography color="text.secondary" variant="body2">Enter a student ID to view its dated instalments.</Typography>}
          {instStudent && instalmentsLoading && <Typography variant="body2">Loading...</Typography>}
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
