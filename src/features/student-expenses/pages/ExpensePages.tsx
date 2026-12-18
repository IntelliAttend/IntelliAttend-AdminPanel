import { useMemo, useState } from 'react'
import { IntelliDateField } from '@shared/components/IntelliDateField'
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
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
import { Ban, FileText, Plus, ReceiptText, Trash2 } from 'lucide-react'
import { studentExpensesApi, openBlob, saveBlob } from '../api'
import {
  useSeConfig,
  useSeCapabilities,
  useSeMutation,
  useSeTransactions,
  useDefaultDates,
} from '../hooks/useStudentExpenses'
import type { StudentExpenseTransaction, StudentOption } from '../types'
import {
  ConfirmDialog,
  DateRangeFields,
  EmptyState,
  ErrorAlert,
  ExportButtons,
  LoadingState,
  ModeSelect,
  RefreshButton,
  StudentSelect,
} from '../components/SeUi'
import {
  PageHeader,
  StatusChip,
} from '@features/accounts/components/AccountsUi'
import { money, shortDate, errorMessage, todayIso, idempotencyKey, TABLE_HEAD_SX } from '../utils/format'


const TYPE_META: Record<string, { entryTitle: string; viewTitle: string; subtitle: string }> = {
  CAFETERIA: { entryTitle: 'Cafeteria Entry', viewTitle: 'Cafeteria View', subtitle: 'Cafeteria / canteen sales debited to student wallets' },
  HOSTEL: { entryTitle: 'Hostel Expense Entry', viewTitle: 'Hostel Expense View', subtitle: 'Hostel charges debited to student wallets' },
  MESS: { entryTitle: 'Mess Expense Entry', viewTitle: 'Mess Expense View', subtitle: 'Mess charges debited to student wallets' },
}

interface LineDraft { item_id: string; item_name: string; quantity: string; rate: string; discount: string; tax: string }

function TxnEntry({ txnType }: { txnType: string }) {
  const caps = useSeCapabilities()
  const config = useSeConfig()
  const meta = TYPE_META[txnType]
  const [student, setStudent] = useState<StudentOption | null>(null)
  const [manualName, setManualName] = useState('')
  const [txnDate, setTxnDate] = useState(todayIso())
  const [paymentMode, setPaymentMode] = useState('CASH')
  const [paymentStatus, setPaymentStatus] = useState('PAID')
  const [hostelId, setHostelId] = useState('')
  const [blockName, setBlockName] = useState('')
  const [roomNumber, setRoomNumber] = useState('')
  const [bedNumber, setBedNumber] = useState('')
  const [narration, setNarration] = useState('')
  const [lines, setLines] = useState<LineDraft[]>([{ item_id: '', item_name: txnType === 'CAFETERIA' ? '' : meta.entryTitle.replace(' Entry', ''), quantity: '1', rate: '', discount: '0', tax: '0' }])
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState<StudentExpenseTransaction | null>(null)
  const createMut = useSeMutation(async (body: Record<string, unknown>) => studentExpensesApi.createTransaction(body))

  const cafeteriaItems = config.data?.cafeteria_items ?? []
  const categories = (config.data?.categories ?? []).filter((c) => c.kind === txnType && c.is_active !== false)
  const [categoryCode, setCategoryCode] = useState('')

  const lineAmount = (l: LineDraft) => {
    const amt = Number(l.quantity || 0) * Number(l.rate || 0) - Number(l.discount || 0) + Number(l.tax || 0)
    return Math.max(0, Math.round(amt * 100) / 100)
  }
  const total = lines.reduce((sum, l) => sum + lineAmount(l), 0)

  const updateLine = (index: number, patch: Partial<LineDraft>) =>
    setLines((prev) => prev.map((l, i) => (i === index ? { ...l, ...patch } : l)))
  const addLine = () => setLines((prev) => [...prev, { item_id: '', item_name: '', quantity: '1', rate: '', discount: '0', tax: '0' }])
  const removeLine = (index: number) => setLines((prev) => prev.filter((_, i) => i !== index))

  const pickItem = (index: number, itemId: string) => {
    const item = cafeteriaItems.find((i) => i.id === itemId)
    if (!item) { updateLine(index, { item_id: '', item_name: '' }); return }
    updateLine(index, { item_id: item.id, item_name: item.name, rate: String(item.selling_price ?? item.purchase_price ?? 0) })
  }

  const save = async (openReceipt: boolean) => {
    setError(null)
    if (!student && !manualName.trim()) { setError('Select a student or enter the student name.'); return }
    if (lines.some((l) => !l.item_name.trim() || Number(l.quantity) <= 0 || Number(l.rate) < 0)) {
      setError('Each line needs an item name, quantity above zero and a valid rate.')
      return
    }
    if (total <= 0) { setError('Total amount must be above zero.'); return }
    setSaving(true)
    try {
      const created = await createMut.mutateAsync({
        student_id: student?.student_id ?? undefined,
        admission_no: student?.admission_no ?? undefined,
        student_name: student?.name ?? manualName.trim(),
        transaction_type: txnType,
        category_code: categoryCode || categories[0]?.code || 'GENERAL',
        category_name: categories.find((c) => c.code === (categoryCode || categories[0]?.code))?.name,
        txn_date: txnDate,
        payment_mode: paymentMode,
        payment_status: paymentStatus,
        hostel_id: hostelId || undefined,
        block_name: blockName || undefined,
        room_number: roomNumber || undefined,
        bed_number: bedNumber || undefined,
        narration: narration || undefined,
        items: lines.map((l) => ({
          item_id: l.item_id || undefined,
          item_name: l.item_name.trim(),
          quantity: Number(l.quantity),
          rate: Number(l.rate),
          discount: Number(l.discount || 0),
          tax: Number(l.tax || 0),
        })),
        idempotency_key: idempotencyKey(txnType),
      })
      setSaved(created)
      if (openReceipt) {
        try { openBlob(await studentExpensesApi.transactionReceiptPdf(created.id)) } catch { /* best effort */ }
      }
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  const reset = () => {
    setStudent(null); setManualName(''); setAmountReset(); setNarration('')
    setLines([{ item_id: '', item_name: '', quantity: '1', rate: '', discount: '0', tax: '0' }])
    setSaved(null)
  }
  const setAmountReset = () => { setBlockName(''); setRoomNumber(''); setBedNumber(''); setHostelId('') }

  return (
    <Box>
      <PageHeader title={meta.entryTitle} subtitle={meta.subtitle} />
      <ErrorAlert message={error} />
      {saved ? (
        <Paper variant="outlined" sx={{ p: 3 }}>
          <Typography variant="h6" fontWeight={800} sx={{ mb: 1 }}>Transaction Saved</Typography>
          <Typography variant="body2" sx={{ mb: 2 }}>
            {saved.transaction_no} · {saved.student_name} · {money(saved.amount)} · {saved.status}
          </Typography>
          <Stack direction="row" spacing={1.5} flexWrap="wrap">
            <Button variant="outlined" startIcon={<FileText size={15} />} onClick={() => void studentExpensesApi.transactionReceiptPdf(saved.id).then(openBlob)}>
              Receipt PDF
            </Button>
            <Button variant="contained" onClick={reset}>New Entry</Button>
            <Button onClick={() => { window.location.href = `/dashboard/student-expenses/${txnType.toLowerCase()}-expenses`.replace('cafeteria-expenses', 'cafeteria') }}>View Register</Button>
          </Stack>
        </Paper>
      ) : (
        <Paper variant="outlined" sx={{ p: 2.5 }}>
          <Grid container spacing={2}>
            <Grid size={{xs: 12, md: 6}}><StudentSelect value={student} options={config.data?.students ?? []} onChange={setStudent} /></Grid>
            {!student && (
              <Grid size={{xs: 12, md: 6}}><TextField label="Student Name (if not in list)" size="small" fullWidth value={manualName} onChange={(e) => setManualName(e.target.value)} /></Grid>
            )}
            <Grid size={{xs: 12, sm: 6, md: 3}}>
              <IntelliDateField label="Date" type="date" size="small" fullWidth value={txnDate} onChange={(e) => setTxnDate(e.target.value)} InputLabelProps={{ shrink: true }} />
            </Grid>
            <Grid size={{xs: 12, sm: 6, md: 3}}>
              <TextField select label="Category" size="small" fullWidth value={categoryCode} onChange={(e) => setCategoryCode(e.target.value)}>
                <MenuItem value="">General</MenuItem>
                {categories.map((c) => <MenuItem key={c.id} value={c.code}>{c.name}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid size={{xs: 12, sm: 6, md: 3}}><ModeSelect value={paymentMode} options={config.data?.payment_modes ?? []} onChange={setPaymentMode} /></Grid>
            <Grid size={{xs: 12, sm: 6, md: 3}}>
              <TextField select label="Payment Status" size="small" fullWidth value={paymentStatus} onChange={(e) => setPaymentStatus(e.target.value)}>
                <MenuItem value="PAID">Paid</MenuItem>
                <MenuItem value="PENDING">Pending (Credit)</MenuItem>
              </TextField>
            </Grid>
            {txnType !== 'CAFETERIA' && (
              <>
                <Grid size={{xs: 12, sm: 6, md: 3}}>
                  <TextField select label="Hostel" size="small" fullWidth value={hostelId} onChange={(e) => setHostelId(e.target.value)}>
                    <MenuItem value="">Not applicable</MenuItem>
                    {(config.data?.hostels ?? []).map((h) => <MenuItem key={h.id} value={h.id}>{h.name}</MenuItem>)}
                  </TextField>
                </Grid>
                <Grid size={{xs: 12, sm: 6, md: 3}}><TextField label="Block" size="small" fullWidth value={blockName} onChange={(e) => setBlockName(e.target.value)} /></Grid>
                <Grid size={{xs: 12, sm: 6, md: 3}}><TextField label="Room No" size="small" fullWidth value={roomNumber} onChange={(e) => setRoomNumber(e.target.value)} /></Grid>
                <Grid size={{xs: 12, sm: 6, md: 3}}><TextField label="Bed No" size="small" fullWidth value={bedNumber} onChange={(e) => setBedNumber(e.target.value)} /></Grid>
              </>
            )}
          </Grid>

          <Typography fontWeight={700} sx={{ mt: 3, mb: 1 }}>Items</Typography>
          <TableContainer>
            <Table size="small" sx={TABLE_HEAD_SX}>
              <TableHead>
                <TableRow>
                  <TableCell sx={{ minWidth: 260 }}>Item</TableCell>
                  <TableCell>Quantity</TableCell>
                  <TableCell>Rate</TableCell>
                  <TableCell>Discount</TableCell>
                  <TableCell>Tax</TableCell>
                  <TableCell align="right">Amount</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {lines.map((line, index) => (
                  <TableRow key={index}>
                    <TableCell>
                      {txnType === 'CAFETERIA' && cafeteriaItems.length > 0 ? (
                        <Stack direction="row" spacing={1}>
                          <TextField select label="Item" size="small" value={line.item_id} onChange={(e) => pickItem(index, e.target.value)} sx={{ minWidth: 200 }}>
                            <MenuItem value="">Custom item…</MenuItem>
                            {cafeteriaItems.map((item) => (
                              <MenuItem key={item.id} value={item.id}>{item.name}{item.selling_price != null ? ` — ${money(item.selling_price)}` : ''}</MenuItem>
                            ))}
                          </TextField>
                          <TextField label="Item Name" size="small" value={line.item_name} onChange={(e) => updateLine(index, { item_name: e.target.value })} sx={{ minWidth: 160 }} />
                        </Stack>
                      ) : (
                        <TextField label="Item / Description" size="small" fullWidth value={line.item_name} onChange={(e) => updateLine(index, { item_name: e.target.value })} />
                      )}
                    </TableCell>
                    <TableCell><TextField type="number" size="small" value={line.quantity} onChange={(e) => updateLine(index, { quantity: e.target.value })} sx={{ width: 90 }} inputProps={{ min: 0, step: '0.01' }} /></TableCell>
                    <TableCell><TextField type="number" size="small" value={line.rate} onChange={(e) => updateLine(index, { rate: e.target.value })} sx={{ width: 110 }} inputProps={{ min: 0, step: '0.01' }} /></TableCell>
                    <TableCell><TextField type="number" size="small" value={line.discount} onChange={(e) => updateLine(index, { discount: e.target.value })} sx={{ width: 100 }} inputProps={{ min: 0, step: '0.01' }} /></TableCell>
                    <TableCell><TextField type="number" size="small" value={line.tax} onChange={(e) => updateLine(index, { tax: e.target.value })} sx={{ width: 100 }} inputProps={{ min: 0, step: '0.01' }} /></TableCell>
                    <TableCell align="right">{money(lineAmount(line))}</TableCell>
                    <TableCell>
                      <IconButton size="small" color="error" disabled={lines.length === 1} onClick={() => removeLine(index)}><Trash2 size={15} /></IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 1.5 }}>
            <Button startIcon={<Plus size={15} />} onClick={addLine}>Add Item</Button>
            <Typography fontWeight={800}>Total: {money(total)}</Typography>
          </Stack>

          <TextField label="Narration" size="small" fullWidth multiline minRows={2} value={narration} onChange={(e) => setNarration(e.target.value)} sx={{ mt: 2 }} />

          <Stack direction="row" spacing={1.5} justifyContent="flex-end" sx={{ mt: 2.5 }}>
            <Button onClick={() => void save(false)} disabled={saving || !caps.canManage}>Save {saving ? '…' : ''}</Button>
            <Button variant="contained" onClick={() => void save(true)} disabled={saving || !caps.canManage}>
              Save &amp; Print Receipt
            </Button>
          </Stack>
          {!caps.canManage && <Typography variant="caption" color="text.secondary">You need the Student Expenses manage capability to save entries.</Typography>}
        </Paper>
      )}
    </Box>
  )
}

function TxnView({ txnType }: { txnType: string }) {
  const caps = useSeCapabilities()
  const config = useSeConfig()
  const meta = TYPE_META[txnType]
  const { from, to, setFrom, setTo } = useDefaultDates()
  const [studentId, setStudentId] = useState('')
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(25)
  const [viewRow, setViewRow] = useState<StudentExpenseTransaction | null>(null)
  const [cancelRow, setCancelRow] = useState<StudentExpenseTransaction | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const filters = useMemo(
    () => ({ document_type: txnType, date_from: from, date_to: to, student_id: studentId || undefined, search, status_filter: statusFilter || undefined, page: page + 1, page_size: pageSize }),
    [txnType, from, to, studentId, search, statusFilter, page, pageSize],
  )
  const { data, isLoading, isFetching, error, refetch } = useSeTransactions(filters)
  const cancelMut = useSeMutation(async (body: { id: string; reason?: string }) => studentExpensesApi.cancelTransaction(body.id, body.reason))

  const doCancel = async () => {
    if (!cancelRow) return
    setActionError(null)
    try {
      await cancelMut.mutateAsync({ id: cancelRow.id })
      setCancelRow(null)
    } catch (e) {
      setActionError(errorMessage(e))
      setCancelRow(null)
    }
  }

  return (
    <Box>
      <PageHeader
        title={meta.viewTitle}
        subtitle={meta.subtitle}
        actions={
          <Stack direction="row" spacing={1} alignItems="center">
            <ExportButtons
              canExport={caps.canExportReports}
              onExcel={async () => saveBlob(await studentExpensesApi.exportTransactions('excel', filters), `${txnType.toLowerCase()}-expenses.xlsx`)}
              onPdf={async () => saveBlob(await studentExpensesApi.exportTransactions('pdf', filters), `${txnType.toLowerCase()}-expenses.pdf`)}
              onPrint={async () => openBlob(await studentExpensesApi.exportTransactions('pdf', filters))}
            />
            <RefreshButton onRefresh={() => void refetch()} busy={isFetching} />
          </Stack>
        }
      />
      <ErrorAlert message={actionError ?? (error ? errorMessage(error) : null)} />
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} flexWrap="wrap">
          <DateRangeFields from={from} to={to} onFrom={(v) => { setFrom(v); setPage(0) }} onTo={(v) => { setTo(v); setPage(0) }} />
          <TextField select label="Student" size="small" value={studentId} onChange={(e) => { setStudentId(e.target.value); setPage(0) }} sx={{ minWidth: 260 }}>
            <MenuItem value="">All Students</MenuItem>
            {(config.data?.students ?? []).map((s) => (
              <MenuItem key={s.student_id} value={s.student_id}>{s.name}{s.admission_no ? ` (${s.admission_no})` : ''}</MenuItem>
            ))}
          </TextField>
          <TextField label="Search" size="small" placeholder="Txn no / student" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0) }} sx={{ minWidth: 200 }} />
          <TextField select label="Status" size="small" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(0) }} sx={{ minWidth: 140 }}>
            <MenuItem value="">All</MenuItem>
            <MenuItem value="POSTED">Posted</MenuItem>
            <MenuItem value="CANCELLED">Cancelled</MenuItem>
          </TextField>
        </Stack>
      </Paper>

      {isLoading ? <LoadingState /> : (data?.items.length ?? 0) === 0 ? (
        <EmptyState message={`No ${txnType.toLowerCase()} expenses found for the selected period.`} />
      ) : (
        <Paper variant="outlined">
          <TableContainer>
            <Table size="small" sx={TABLE_HEAD_SX}>
              <TableHead>
                <TableRow>
                  <TableCell>Transaction No</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell>Student</TableCell>
                  <TableCell>Admission No</TableCell>
                  <TableCell>Category</TableCell>
                  {txnType !== 'CAFETERIA' && <TableCell>Hostel / Room</TableCell>}
                  <TableCell align="right">Amount</TableCell>
                  <TableCell>Payment</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(data?.items ?? []).map((t) => (
                  <TableRow key={t.id} hover>
                    <TableCell>{t.transaction_no}</TableCell>
                    <TableCell>{shortDate(t.txn_date)}</TableCell>
                    <TableCell>{t.student_name}</TableCell>
                    <TableCell>{t.admission_no ?? '—'}</TableCell>
                    <TableCell>{t.category_name}</TableCell>
                    {txnType !== 'CAFETERIA' && <TableCell>{[t.hostel_name, t.room_number ? `Room ${t.room_number}` : null, t.bed_number ? `Bed ${t.bed_number}` : null].filter(Boolean).join(' · ') || '—'}</TableCell>}
                    <TableCell align="right">{money(t.amount)}</TableCell>
                    <TableCell>{t.payment_mode} ({t.payment_status})</TableCell>
                    <TableCell><StatusChip status={t.status} /></TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.25}>
                        <Tooltip title="View"><IconButton aria-label="View" size="small" onClick={() => setViewRow(t)}><ReceiptText size={15} /></IconButton></Tooltip>
                        <Tooltip title="Receipt PDF"><IconButton aria-label="Receipt PDF" size="small" onClick={() => void studentExpensesApi.transactionReceiptPdf(t.id).then(openBlob)}><FileText size={15} /></IconButton></Tooltip>
                        {caps.canManage && t.status === 'POSTED' && (
                          <Tooltip title="Cancel"><IconButton aria-label="Cancel" size="small" color="error" onClick={() => setCancelRow(t)}><Ban size={15} /></IconButton></Tooltip>
                        )}
                      </Stack>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination component="div" count={data?.total ?? 0} page={page} rowsPerPage={pageSize}
            onPageChange={(_, p) => setPage(p)} onRowsPerPageChange={(e) => { setPageSize(Number(e.target.value)); setPage(0) }}
            rowsPerPageOptions={[10, 25, 50, 100]} />
          <Typography variant="body2" sx={{ px: 2, pb: 1.5 }}>Filtered total: <strong>{money(data?.total_amount ?? 0)}</strong></Typography>
        </Paper>
      )}

      {viewRow && (
        <Dialog aria-labelledby="dialog-title-1" open onClose={() => setViewRow(null)} maxWidth="md" fullWidth>
          <DialogTitle id="dialog-title-1">{viewRow.transaction_no} — {viewRow.student_name}</DialogTitle>
          <DialogContent dividers>
            <Typography variant="body2" sx={{ mb: 1.5 }}>
              {shortDate(viewRow.txn_date)} · {viewRow.category_name} · {viewRow.payment_mode} ({viewRow.payment_status}) · <StatusChip status={viewRow.status} />
            </Typography>
            <Table size="small" sx={TABLE_HEAD_SX}>
              <TableHead><TableRow><TableCell>Item</TableCell><TableCell>Qty</TableCell><TableCell>Rate</TableCell><TableCell>Discount</TableCell><TableCell>Tax</TableCell><TableCell align="right">Amount</TableCell></TableRow></TableHead>
              <TableBody>
                {viewRow.items.map((line, i) => (
                  <TableRow key={line.id ?? i}>
                    <TableCell>{line.item_name}</TableCell>
                    <TableCell>{line.quantity}</TableCell>
                    <TableCell>{money(line.rate)}</TableCell>
                    <TableCell>{money(line.discount ?? 0)}</TableCell>
                    <TableCell>{money(line.tax ?? 0)}</TableCell>
                    <TableCell align="right">{money(line.amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Typography fontWeight={800} sx={{ mt: 1.5, textAlign: 'right' }}>Total: {money(viewRow.amount)}</Typography>
            {viewRow.narration && <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{viewRow.narration}</Typography>}
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setViewRow(null)}>Close</Button>
            <Button variant="contained" startIcon={<FileText size={15} />} onClick={() => void studentExpensesApi.transactionReceiptPdf(viewRow.id).then(openBlob)}>Receipt PDF</Button>
          </DialogActions>
        </Dialog>
      )}
      <ConfirmDialog
        open={Boolean(cancelRow)}
        title={`Cancel ${txnType} Transaction`}
        message={cancelRow ? <>Cancel <strong>{cancelRow.transaction_no}</strong> ({money(cancelRow.amount)})? Wallet and Accounts voucher will be reversed.</> : null}
        confirmLabel="Cancel Transaction"
        danger
        busy={cancelMut.isPending}
        onConfirm={doCancel}
        onClose={() => setCancelRow(null)}
      />
    </Box>
  )
}

export function CafeteriaEntry() { return <TxnEntry txnType="CAFETERIA" /> }
export function CafeteriaView() { return <TxnView txnType="CAFETERIA" /> }
export function HostelEntry() { return <TxnEntry txnType="HOSTEL" /> }
export function HostelView() { return <TxnView txnType="HOSTEL" /> }
export function MessEntry() { return <TxnEntry txnType="MESS" /> }
export function MessView() { return <TxnView txnType="MESS" /> }
