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
import { Ban, FileText, Pencil, Plus, ReceiptText } from 'lucide-react'
import { studentExpensesApi, openBlob, saveBlob } from '../api'
import { useSeConfig, useSeCapabilities, useSeDeposits, useSeMutation , useDefaultDates } from '../hooks/useStudentExpenses'
import type { StudentDeposit, StudentOption } from '../types'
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


export default function DepositsPage() {
  const caps = useSeCapabilities()
  const config = useSeConfig()
  const { from, to, setFrom, setTo } = useDefaultDates()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [paymentMode, setPaymentMode] = useState('')
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(25)
  const [entryOpen, setEntryOpen] = useState(false)
  const [viewRow, setViewRow] = useState<StudentDeposit | null>(null)
  const [cancelRow, setCancelRow] = useState<StudentDeposit | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const filters = useMemo(
    () => ({ date_from: from, date_to: to, search, status_filter: statusFilter || undefined, payment_mode: paymentMode || undefined, page: page + 1, page_size: pageSize }),
    [from, to, search, statusFilter, paymentMode, page, pageSize],
  )
  const { data, isLoading, isFetching, error, refetch } = useSeDeposits(filters)
  const cancelMut = useSeMutation(async (body: { id: string; reason?: string }) => studentExpensesApi.cancelDeposit(body.id, body.reason))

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

  const downloadReceipt = async (id: string) => {
    setActionError(null)
    try { openBlob(await studentExpensesApi.depositReceiptPdf(id)) }
    catch (e) { setActionError(errorMessage(e)) }
  }

  return (
    <Box>
      <PageHeader
        title="Deposit Entry & Receipts"
        subtitle="Student deposits credited to the wallet with receipt printing"
        actions={
          <Stack direction="row" spacing={1} alignItems="center">
            <ExportButtons
              canExport={caps.canExportReports}
              onExcel={async () => saveBlob(await studentExpensesApi.exportDeposits('excel', filters), 'student-deposits.xlsx')}
              onPdf={async () => saveBlob(await studentExpensesApi.exportDeposits('pdf', filters), 'student-deposits.pdf')}
              onPrint={async () => openBlob(await studentExpensesApi.exportDeposits('pdf', filters))}
            />
            <RefreshButton onRefresh={() => void refetch()} busy={isFetching} />
            {caps.canDeposit && (
              <Button variant="contained" startIcon={<Plus size={16} />} onClick={() => setEntryOpen(true)}>New Deposit</Button>
            )}
          </Stack>
        }
      />
      <ErrorAlert message={actionError ?? (error ? errorMessage(error) : null)} />
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} flexWrap="wrap">
          <DateRangeFields from={from} to={to} onFrom={(v) => { setFrom(v); setPage(0) }} onTo={(v) => { setTo(v); setPage(0) }} />
          <TextField label="Search" size="small" placeholder="Receipt / student / admission no" value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0) }} sx={{ minWidth: 240 }} />
          <TextField select label="Status" size="small" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(0) }} sx={{ minWidth: 140 }}>
            <MenuItem value="">All</MenuItem>
            <MenuItem value="POSTED">Posted</MenuItem>
            <MenuItem value="CANCELLED">Cancelled</MenuItem>
          </TextField>
          <TextField select label="Payment Mode" size="small" value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} sx={{ minWidth: 160 }}>
            <MenuItem value="">All</MenuItem>
            {(config.data?.payment_modes ?? []).map((m) => <MenuItem key={m} value={m}>{m}</MenuItem>)}
          </TextField>
        </Stack>
      </Paper>

      {isLoading ? <LoadingState /> : (data?.items.length ?? 0) === 0 ? (
        <EmptyState message="No deposits found for the selected period." />
      ) : (
        <Paper variant="outlined">
          <TableContainer>
            <Table size="small" sx={TABLE_HEAD_SX}>
              <TableHead>
                <TableRow>
                  <TableCell>Receipt No</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell>Student</TableCell>
                  <TableCell>Admission No</TableCell>
                  <TableCell>Category</TableCell>
                  <TableCell>Type</TableCell>
                  <TableCell align="right">Amount</TableCell>
                  <TableCell>Mode</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(data?.items ?? []).map((d) => (
                  <TableRow key={d.id} hover>
                    <TableCell>{d.receipt_number}</TableCell>
                    <TableCell>{shortDate(d.payment_date)}</TableCell>
                    <TableCell>{d.student_name}</TableCell>
                    <TableCell>{d.admission_no ?? '—'}</TableCell>
                    <TableCell>{d.category_name}</TableCell>
                    <TableCell>{d.deposit_type.replaceAll('_', ' ')}</TableCell>
                    <TableCell align="right">{money(d.amount)}</TableCell>
                    <TableCell>{d.payment_mode}</TableCell>
                    <TableCell><StatusChip status={d.status} /></TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.25}>
                        <Tooltip title="View"><IconButton aria-label="View" size="small" onClick={() => setViewRow(d)}><ReceiptText size={15} /></IconButton></Tooltip>
                        <Tooltip title="Receipt PDF"><IconButton aria-label="Receipt PDF" size="small" onClick={() => void downloadReceipt(d.id)}><FileText size={15} /></IconButton></Tooltip>
                        {caps.canDeposit && d.status === 'POSTED' && (
                          <Tooltip title="Cancel deposit"><IconButton aria-label="Cancel deposit" size="small" color="error" onClick={() => setCancelRow(d)}><Ban size={15} /></IconButton></Tooltip>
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

      {entryOpen && (
        <DepositEntryDialog
          onClose={() => setEntryOpen(false)}
          students={config.data?.students ?? []}
          categories={(config.data?.categories ?? []).filter((c) => c.kind === 'DEPOSIT' && c.is_active !== false)}
          paymentModes={config.data?.payment_modes ?? []}
        />
      )}
      {viewRow && <DepositViewDialog row={viewRow} onClose={() => setViewRow(null)} onReceipt={() => void downloadReceipt(viewRow.id)} />}
      <ConfirmDialog
        open={Boolean(cancelRow)}
        title="Cancel Deposit"
        message={cancelRow ? <>Cancel deposit <strong>{cancelRow.receipt_number}</strong> for {money(cancelRow.amount)}? The wallet and Accounts voucher will be reversed.</> : null}
        confirmLabel="Cancel Deposit"
        danger
        busy={cancelMut.isPending}
        onConfirm={doCancel}
        onClose={() => setCancelRow(null)}
      />
    </Box>
  )
}

function DepositEntryDialog({
  onClose, students, categories, paymentModes,
}: {
  onClose: () => void
  students: StudentOption[]
  categories: Array<{ id: string; code: string; name: string; is_refundable?: boolean }>
  paymentModes: string[]
}) {
  const [student, setStudent] = useState<StudentOption | null>(null)
  const [manualName, setManualName] = useState('')
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '')
  const [depositType, setDepositType] = useState('REFUNDABLE')
  const [amount, setAmount] = useState('')
  const [paymentDate, setPaymentDate] = useState(todayIso())
  const [paymentMode, setPaymentMode] = useState(paymentModes[0] ?? 'CASH')
  const [transactionReference, setTransactionReference] = useState('')
  const [remarks, setRemarks] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const createMut = useSeMutation(async (body: Record<string, unknown>) => studentExpensesApi.createDeposit(body))

  const save = async () => {
    setError(null)
    const amt = Number(amount)
    if (!student && !manualName.trim()) { setError('Select a student or enter the student name.'); return }
    if (!amt || amt <= 0) { setError('Enter a valid amount.'); return }
    setSaving(true)
    try {
      const body: Record<string, unknown> = {
        student_id: student?.student_id ?? undefined,
        admission_no: student?.admission_no ?? undefined,
        student_name: student?.name ?? manualName.trim(),
        category_id: categoryId || undefined,
        deposit_type: depositType,
        amount: amt,
        payment_date: paymentDate,
        payment_mode: paymentMode,
        transaction_reference: transactionReference || undefined,
        remarks: remarks || undefined,
        idempotency_key: idempotencyKey('DEP'),
      }
      const created = await createMut.mutateAsync(body)
      try { openBlob(await studentExpensesApi.depositReceiptPdf(created.id)) } catch { /* receipt opens best-effort */ }
      onClose()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog aria-labelledby="dialog-title-1" open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle id="dialog-title-1">New Deposit</DialogTitle>
      <DialogContent>
        <ErrorAlert message={error} />
        <Grid container spacing={2} sx={{ mt: 0.5 }}>
          <Grid size={{xs: 12}}><StudentSelect value={student} options={students} onChange={setStudent} /></Grid>
          {!student && (
            <Grid size={{xs: 12}}><TextField label="Student Name (if not in list)" size="small" fullWidth value={manualName} onChange={(e) => setManualName(e.target.value)} /></Grid>
          )}
          <Grid size={{xs: 12, sm: 6}}>
            <TextField select label="Deposit Category" size="small" fullWidth value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
              {categories.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{xs: 12, sm: 6}}>
            <TextField select label="Deposit Type" size="small" fullWidth value={depositType} onChange={(e) => setDepositType(e.target.value)}>
              <MenuItem value="REFUNDABLE">Refundable</MenuItem>
              <MenuItem value="NON_REFUNDABLE">Non-Refundable</MenuItem>
            </TextField>
          </Grid>
          <Grid size={{xs: 12, sm: 6}}>
            <TextField label="Amount" type="number" size="small" fullWidth required value={amount} onChange={(e) => setAmount(e.target.value)} inputProps={{ min: 0, step: '0.01' }} />
          </Grid>
          <Grid size={{xs: 12, sm: 6}}>
            <IntelliDateField label="Payment Date" type="date" size="small" fullWidth value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} InputLabelProps={{ shrink: true }} />
          </Grid>
          <Grid size={{xs: 12, sm: 6}}><ModeSelect value={paymentMode} options={paymentModes} onChange={setPaymentMode} /></Grid>
          <Grid size={{xs: 12, sm: 6}}>
            <TextField label="Transaction Reference" size="small" fullWidth value={transactionReference} onChange={(e) => setTransactionReference(e.target.value)} placeholder="UTR / cheque no (optional)" />
          </Grid>
          <Grid size={{xs: 12}}>
            <TextField label="Remarks" size="small" fullWidth multiline minRows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button variant="contained" onClick={() => void save()} disabled={saving} startIcon={<Pencil size={15} />}>
          {saving ? 'Saving…' : 'Save Deposit'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

function DepositViewDialog({ row, onClose, onReceipt }: { row: StudentDeposit; onClose: () => void; onReceipt: () => void }) {
  const fields: Array<[string, string]> = [
    ['Receipt No', row.receipt_number],
    ['Date', shortDate(row.payment_date)],
    ['Student', row.student_name],
    ['Admission No', row.admission_no ?? '—'],
    ['Department', row.department ?? '—'],
    ['Course / Class', row.course_class ?? '—'],
    ['Category', row.category_name],
    ['Deposit Type', row.deposit_type.replaceAll('_', ' ')],
    ['Amount', money(row.amount)],
    ['Payment Mode', row.payment_mode],
    ['Reference', row.transaction_reference ?? '—'],
    ['Status', row.status],
    ['Voucher', row.voucher_id ?? '—'],
    ['Remarks', row.remarks ?? '—'],
  ]
  return (
    <Dialog aria-labelledby="dialog-title-2" open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle id="dialog-title-2">Deposit {row.receipt_number}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={0.75}>
          {fields.map(([label, value]) => (
            <Stack key={label} direction="row" spacing={2}>
              <Typography variant="body2" sx={{ width: 160, color: 'text.secondary', fontWeight: 600 }}>{label}</Typography>
              <Typography variant="body2">{value}</Typography>
            </Stack>
          ))}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button variant="contained" startIcon={<FileText size={15} />} onClick={onReceipt}>Receipt PDF</Button>
      </DialogActions>
    </Dialog>
  )
}
