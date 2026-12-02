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
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  InputAdornment,
  InputLabel,
  MenuItem,
  Select,
  Snackbar,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import { Banknote, Receipt, Search, TrendingUp, Wallet } from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import { Can } from '@shared/components/Can'
import { Permission } from '@shared/lib/rbac'
import {
  useCollectFee,
  useDues,
  useFeeLedger,
  useFeeStructures,
  useRequestFeeRefund,
} from '../hooks/useFees'

const money = (n: number | null | undefined) =>
  (n ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })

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
  const [reason, setReason] = useState('')
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)

  const { data: dues = [], isLoading } = useDues()
  const { data: ledger, isLoading: ledgerLoading } = useFeeLedger(selected ?? undefined, academicYear || undefined)
  const { data: structures = [] } = useFeeStructures()
  const collect = useCollectFee()
  const requestRefund = useRequestFeeRefund()

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase()
    if (!term) return dues
    return dues.filter((d) => d.student_id.toLowerCase().includes(term))
  }, [dues, search])

  const totals = useMemo(
    () =>
      dues.reduce(
        (acc, d) => ({
          agreed: acc.agreed + d.agreed,
          paid: acc.paid + d.paid,
          due: acc.due + d.due,
        }),
        { agreed: 0, paid: 0, due: 0 },
      ),
    [dues],
  )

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
        academicYear: academicYear.trim() || undefined,
      })
      setCollectOpen(false)
      setAmount('')
      setPeriod('')
      setHeadId('')
      setReceivedFrom('')
      setSnack({ message: 'Receipt issued.', severity: 'success' })
    } catch (e: unknown) {
      setSnack({
        message:
          (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
          'Could not collect.',
        severity: 'error',
      })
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
      })
      setRefundOpen(false)
      setAmount('')
      setReason('')
      setSnack({ message: 'Refund requested.', severity: 'success' })
    } catch (e: unknown) {
      setSnack({
        message:
          (e as { response?: { data?: { detail?: string } } })?.response?.data?.detail ??
          'Could not request the refund.',
        severity: 'error',
      })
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

      <Reveal delay={40}>
        <Stack direction="row" spacing={2} sx={{ mb: 2, flexWrap: 'wrap' }}>
          <TextField
            label="Academic year"
            placeholder="2026-27"
            value={academicYear}
            onChange={(e) => setAcademicYear(e.target.value)}
            size="small"
            sx={{ minWidth: 180 }}
            helperText="Blank = current year"
          />
        </Stack>
      </Reveal>

      <Reveal delay={60}>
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

      <Reveal delay={100}>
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

      <Reveal delay={140}>
        <Card sx={{ mb: 3 }}>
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
                {isLoading && (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <Box sx={{ textAlign: 'center', py: 3 }}>
                        <CircularProgress size={22} />
                      </Box>
                    </TableCell>
                  </TableRow>
                )}
                {!isLoading && filtered.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                        Nobody owes anything.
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
        <Reveal delay={180}>
          <Card sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
              Ledger · {selected}
            </Typography>
            {ledgerLoading && <CircularProgress size={20} />}
            {ledger && (
              <>
                <Stack direction="row" spacing={2} sx={{ mb: 1, flexWrap: 'wrap' }}>
                  <Chip size="small" label={`Agreed ${money(ledger.totals.agreed)}`} />
                  <Chip size="small" color="success" label={`Paid ${money(ledger.totals.paid)}`} />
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
                          <TableCell align="right">{money(line.due)}</TableCell>
                        </TableRow>
                      ))}
                      {ledger.lines.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={5}>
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
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {ledger.receipts.map((r) => (
                            <TableRow key={r.id}>
                              <TableCell>
                                <Typography variant="body2" fontFamily="monospace">
                                  {r.number}
                                </Typography>
                              </TableCell>
                              <TableCell align="right">{money(r.amount)}</TableCell>
                              <TableCell>{r.mode}</TableCell>
                              <TableCell>{r.period_label ?? '—'}</TableCell>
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
                    {line.head_name ?? line.head_code ?? line.head_id} · Due {money(line.due)}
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
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCollectOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={doCollect} disabled={collect.isPending}>
            Issue receipt
          </Button>
        </DialogActions>
      </Dialog>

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
