import { useMemo, useState } from 'react'
import { IntelliDateField } from '@shared/components/IntelliDateField'
import {
  Box,
  Button,
  Chip,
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
import { Check, FileText, IndianRupee, Plus, ReceiptText, X } from 'lucide-react'
import { studentExpensesApi, openBlob, saveBlob } from '../api'
import { useSeConfig, useSeCapabilities, useSeDeposits, useSeMutation, useSePaybacks , useDefaultDates } from '../hooks/useStudentExpenses'
import type { StudentOption, StudentPayback } from '../types'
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


export default function PaybacksPage() {
  const caps = useSeCapabilities()
  const config = useSeConfig()
  const { from, to, setFrom, setTo } = useDefaultDates()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(25)
  const [entryOpen, setEntryOpen] = useState(false)
  const [viewRow, setViewRow] = useState<StudentPayback | null>(null)
  const [actionRow, setActionRow] = useState<{ row: StudentPayback; action: 'approve' | 'reject' | 'pay' } | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const filters = useMemo(
    () => ({ date_from: from, date_to: to, search, status_filter: statusFilter || undefined, page: page + 1, page_size: pageSize }),
    [from, to, search, statusFilter, page, pageSize],
  )
  const { data, isLoading, isFetching, error, refetch } = useSePaybacks(filters)
  const approveMut = useSeMutation(async (body: { id: string; approve: boolean }) => studentExpensesApi.approvePayback(body.id, body.approve))
  const payMut = useSeMutation(async (id: string) => studentExpensesApi.payPayback(id))

  const doAction = async () => {
    if (!actionRow) return
    setActionError(null)
    try {
      if (actionRow.action === 'pay') await payMut.mutateAsync(actionRow.row.id)
      else await approveMut.mutateAsync({ id: actionRow.row.id, approve: actionRow.action === 'approve' })
      setActionRow(null)
    } catch (e) {
      setActionError(errorMessage(e))
      setActionRow(null)
    }
  }

  const actionMeta = {
    approve: { title: 'Approve Payback', label: 'Approve' },
    reject: { title: 'Reject Payback', label: 'Reject', danger: true },
    pay: { title: 'Pay Payback', label: 'Mark Paid' },
  }[actionRow?.action ?? 'approve']

  return (
    <Box>
      <PageHeader
        title="Payback Entry & View"
        subtitle="Deposit refunds: create, approve and pay against refundable balances"
        actions={
          <Stack direction="row" spacing={1} alignItems="center">
            <ExportButtons
              canExport={caps.canExportReports}
              onExcel={async () => saveBlob(await studentExpensesApi.exportPaybacks('excel', filters), 'student-paybacks.xlsx')}
              onPdf={async () => saveBlob(await studentExpensesApi.exportPaybacks('pdf', filters), 'student-paybacks.pdf')}
              onPrint={async () => openBlob(await studentExpensesApi.exportPaybacks('pdf', filters))}
            />
            <RefreshButton onRefresh={() => void refetch()} busy={isFetching} />
            {caps.canManage && (
              <Button variant="contained" startIcon={<Plus size={16} />} onClick={() => setEntryOpen(true)}>New Payback</Button>
            )}
          </Stack>
        }
      />
      <ErrorAlert message={actionError ?? (error ? errorMessage(error) : null)} />
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} flexWrap="wrap">
          <DateRangeFields from={from} to={to} onFrom={(v) => { setFrom(v); setPage(0) }} onTo={(v) => { setTo(v); setPage(0) }} />
          <TextField label="Search" size="small" placeholder="Refund no / student" value={search} onChange={(e) => { setSearch(e.target.value); setPage(0) }} sx={{ minWidth: 220 }} />
          <TextField select label="Status" size="small" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(0) }} sx={{ minWidth: 160 }}>
            <MenuItem value="">All</MenuItem>
            <MenuItem value="PENDING">Pending Approval</MenuItem>
            <MenuItem value="APPROVED">Approved (Unpaid)</MenuItem>
            <MenuItem value="PAID">Paid</MenuItem>
            <MenuItem value="REJECTED">Rejected</MenuItem>
          </TextField>
        </Stack>
      </Paper>

      {isLoading ? <LoadingState /> : (data?.items.length ?? 0) === 0 ? (
        <EmptyState message="No paybacks found for the selected period." />
      ) : (
        <Paper variant="outlined">
          <TableContainer>
            <Table size="small" sx={TABLE_HEAD_SX}>
              <TableHead>
                <TableRow>
                  <TableCell>Refund No</TableCell>
                  <TableCell>Date</TableCell>
                  <TableCell>Student</TableCell>
                  <TableCell>Admission No</TableCell>
                  <TableCell>Category</TableCell>
                  <TableCell align="right">Amount</TableCell>
                  <TableCell>Approval</TableCell>
                  <TableCell>Refund Status</TableCell>
                  <TableCell>Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(data?.items ?? []).map((p) => (
                  <TableRow key={p.id} hover>
                    <TableCell>{p.refund_no}</TableCell>
                    <TableCell>{shortDate(p.refund_date)}</TableCell>
                    <TableCell>{p.student_name}</TableCell>
                    <TableCell>{p.admission_no ?? '—'}</TableCell>
                    <TableCell>{p.refund_category}</TableCell>
                    <TableCell align="right">{money(p.amount)}</TableCell>
                    <TableCell><StatusChip status={p.approval_status} /></TableCell>
                    <TableCell><StatusChip status={p.refund_status} /></TableCell>
                    <TableCell>
                      <Stack direction="row" spacing={0.25}>
                        <Tooltip title="View"><IconButton aria-label="View" size="small" onClick={() => setViewRow(p)}><ReceiptText size={15} /></IconButton></Tooltip>
                        <Tooltip title="Receipt PDF"><IconButton aria-label="Receipt PDF" size="small" onClick={() => void studentExpensesApi.paybackReceiptPdf(p.id).then(openBlob)}><FileText size={15} /></IconButton></Tooltip>
                        {caps.canApprovePayback && p.approval_status === 'PENDING' && (
                          <>
                            <Tooltip title="Approve"><IconButton aria-label="Approve" size="small" color="success" onClick={() => setActionRow({ row: p, action: 'approve' })}><Check size={15} /></IconButton></Tooltip>
                            <Tooltip title="Reject"><IconButton aria-label="Reject" size="small" color="error" onClick={() => setActionRow({ row: p, action: 'reject' })}><X size={15} /></IconButton></Tooltip>
                          </>
                        )}
                        {caps.canApprovePayback && p.approval_status === 'APPROVED' && p.refund_status === 'PENDING' && (
                          <Tooltip title="Mark Paid"><IconButton aria-label="Mark Paid" size="small" color="primary" onClick={() => setActionRow({ row: p, action: 'pay' })}><IndianRupee size={15} /></IconButton></Tooltip>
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
        <PaybackEntryDialog
          students={config.data?.students ?? []}
          paymentModes={config.data?.payment_modes ?? []}
          categories={(config.data?.categories ?? []).filter((c) => c.kind === 'PAYBACK')}
          onClose={() => setEntryOpen(false)}
        />
      )}
      {viewRow && (
        <Dialog aria-labelledby="dialog-title-1" open onClose={() => setViewRow(null)} maxWidth="sm" fullWidth>
          <DialogTitle id="dialog-title-1">Payback {viewRow.refund_no}</DialogTitle>
          <DialogContent dividers>
            <Stack spacing={0.75}>
              {([
                ['Student', `${viewRow.student_name} (${viewRow.admission_no ?? '—'})`],
                ['Category', viewRow.refund_category],
                ['Original Reference', viewRow.original_reference ?? '—'],
                ['Amount', money(viewRow.amount)],
                ['Refund Date', shortDate(viewRow.refund_date)],
                ['Payment Mode', viewRow.payment_mode],
                ['Bank Reference', viewRow.bank_reference ?? '—'],
                ['Reason', viewRow.reason],
                ['Approval', viewRow.approval_status],
                ['Refund Status', viewRow.refund_status],
                ['Approved By', viewRow.approved_by ?? '—'],
              ] as Array<[string, string]>).map(([label, value]) => (
                <Stack key={label} direction="row" spacing={2}>
                  <Typography variant="body2" sx={{ width: 160, color: 'text.secondary', fontWeight: 600 }}>{label}</Typography>
                  <Typography variant="body2">{value}</Typography>
                </Stack>
              ))}
            </Stack>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setViewRow(null)}>Close</Button>
            {viewRow.refund_status === 'PAID' && (
              <Button variant="contained" startIcon={<FileText size={15} />} onClick={() => void studentExpensesApi.paybackReceiptPdf(viewRow.id).then(openBlob)}>
                Receipt PDF
              </Button>
            )}
          </DialogActions>
        </Dialog>
      )}
      <ConfirmDialog
        open={Boolean(actionRow)}
        title={actionMeta.title}
        message={actionRow ? <>{actionMeta.label} payback <strong>{actionRow.row.refund_no}</strong> — {actionRow.row.student_name} ({money(actionRow.row.amount)})?</> : null}
        confirmLabel={actionMeta.label}
        danger={Boolean((actionMeta as { danger?: boolean }).danger)}
        busy={approveMut.isPending || payMut.isPending}
        onConfirm={doAction}
        onClose={() => setActionRow(null)}
      />
    </Box>
  )
}

function PaybackEntryDialog({
  students, paymentModes, categories, onClose,
}: {
  students: StudentOption[]
  paymentModes: string[]
  categories: Array<{ id: string; code: string; name: string }>
  onClose: () => void
}) {
  const [student, setStudent] = useState<StudentOption | null>(null)
  const [manualName, setManualName] = useState('')
  const [refundCategory, setRefundCategory] = useState(categories[0]?.name ?? 'Deposit Refund')
  const [amount, setAmount] = useState('')
  const [refundDate, setRefundDate] = useState(todayIso())
  const [paymentMode, setPaymentMode] = useState(paymentModes[0] ?? 'CASH')
  const [bankReference, setBankReference] = useState('')
  const [reason, setReason] = useState('')
  const [remarks, setRemarks] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [balanceHint, setBalanceHint] = useState<string | null>(null)
  const createMut = useSeMutation(async (body: Record<string, unknown>) => studentExpensesApi.createPayback(body))
  const depositsQuery = useSeDeposits({ student_id: student?.student_id, page: 1, page_size: 50 })

  const onStudentChange = (s: StudentOption | null) => {
    setStudent(s)
    setBalanceHint(null)
  }

  const checkBalance = () => {
    const items = depositsQuery.data?.items ?? []
    const deposited = items.filter((d) => d.status === 'POSTED').reduce((sum, d) => sum + d.amount, 0)
    setBalanceHint(`Total posted deposits on record: ${money(deposited)}. The refundable balance is enforced on save.`)
  }

  const save = async () => {
    setError(null)
    const amt = Number(amount)
    if (!student && !manualName.trim()) { setError('Select a student or enter the student name.'); return }
    if (!amt || amt <= 0) { setError('Enter a valid amount.'); return }
    if (!reason.trim()) { setError('Reason is required for a payback.'); return }
    setSaving(true)
    try {
      await createMut.mutateAsync({
        student_id: student?.student_id ?? undefined,
        admission_no: student?.admission_no ?? undefined,
        student_name: student?.name ?? manualName.trim(),
        refund_category: refundCategory,
        amount: amt,
        refund_date: refundDate,
        payment_mode: paymentMode,
        bank_reference: bankReference || undefined,
        reason: reason.trim(),
        remarks: remarks || undefined,
        idempotency_key: idempotencyKey('PAY'),
      })
      onClose()
    } catch (e) {
      setError(errorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog aria-labelledby="dialog-title-2" open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle id="dialog-title-2">New Payback</DialogTitle>
      <DialogContent>
        <ErrorAlert message={error} />
        <Grid container spacing={2} sx={{ mt: 0.5 }}>
          <Grid size={{xs: 12}}><StudentSelect value={student} options={students} onChange={onStudentChange} /></Grid>
          {!student && (
            <Grid size={{xs: 12}}><TextField label="Student Name (if not in list)" size="small" fullWidth value={manualName} onChange={(e) => setManualName(e.target.value)} /></Grid>
          )}
          {student && (
            <Grid size={{xs: 12}}>
              <Stack direction="row" spacing={1} alignItems="center">
                <Chip size="small" label="Refundable balance is validated on save" variant="outlined" />
                <Button size="small" onClick={checkBalance}>Check deposited total</Button>
              </Stack>
              {balanceHint && <Typography variant="caption" color="text.secondary">{balanceHint}</Typography>}
            </Grid>
          )}
          <Grid size={{xs: 12, sm: 6}}>
            <TextField select label="Refund Category" size="small" fullWidth value={refundCategory} onChange={(e) => setRefundCategory(e.target.value)}>
              {(categories.length ? categories.map((c) => c.name) : ['Deposit Refund', 'Overpayment Refund', 'Other Refund']).map((name) => (
                <MenuItem key={name} value={name}>{name}</MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid size={{xs: 12, sm: 6}}>
            <TextField label="Amount" type="number" size="small" fullWidth required value={amount} onChange={(e) => setAmount(e.target.value)} inputProps={{ min: 0, step: '0.01' }} />
          </Grid>
          <Grid size={{xs: 12, sm: 6}}>
            <IntelliDateField label="Refund Date" type="date" size="small" fullWidth value={refundDate} onChange={(e) => setRefundDate(e.target.value)} InputLabelProps={{ shrink: true }} />
          </Grid>
          <Grid size={{xs: 12, sm: 6}}><ModeSelect value={paymentMode} options={paymentModes} onChange={setPaymentMode} /></Grid>
          <Grid size={{xs: 12, sm: 6}}>
            <TextField label="Bank Reference" size="small" fullWidth value={bankReference} onChange={(e) => setBankReference(e.target.value)} />
          </Grid>
          <Grid size={{xs: 12, sm: 6}}>
            <TextField label="Reason" size="small" fullWidth required value={reason} onChange={(e) => setReason(e.target.value)} />
          </Grid>
          <Grid size={{xs: 12}}>
            <TextField label="Remarks" size="small" fullWidth multiline minRows={2} value={remarks} onChange={(e) => setRemarks(e.target.value)} />
          </Grid>
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>Cancel</Button>
        <Button variant="contained" onClick={() => void save()} disabled={saving}>
          {saving ? 'Saving…' : 'Create Payback'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
