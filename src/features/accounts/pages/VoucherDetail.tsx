import React, { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  Grid,
  Paper,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  FileDown,
  FileText,
  Paperclip,
  Pencil,
  Printer,
  Send,
  XCircle,
} from 'lucide-react'
import ActionSnackbar, { type SnackbarMessage } from '@shared/components/ActionSnackbar'
import { useArtifactUrl } from '@shared/hooks/useArtifacts'
import { accountsApi, openBlob, saveBlob } from '../api'
import {
  useAccountsCapabilities,
  useApproveVoucher,
  useCancelVoucher,
  usePostVoucher,
  useVoucher,
} from '../hooks/useAccounts'
import {
  AccountsTable,
  ErrorNote,
  type Column,
  PageHeader,
  SectionCard,
  StatusChip,
} from '../components/AccountsUi'
import { money, shortDate } from '../utils/format'
import { amountInWords } from '../utils/voucherPdf'
import type { VoucherLine } from '../types'

const MODE_LABELS: Record<string, string> = {
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank Transfer',
  CHEQUE: 'Cheque',
  UPI: 'UPI',
  NEFT: 'NEFT',
  RTGS: 'RTGS',
  OTHER: 'Other',
}

const modeLabel = (mode: string) => MODE_LABELS[mode] ?? mode.replaceAll('_', ' ')

const errorMessage = (error: unknown): string => {
  const err = error as {
    response?: { status?: number; data?: { detail?: string | { error_code?: string; message?: string } } }
    message?: string
  }
  const detail = err.response?.data?.detail
  if (typeof detail === 'string') return detail.replaceAll('_', ' ')
  if (detail?.message) return detail.message
  if (detail?.error_code) return detail.error_code.replaceAll('_', ' ')
  if (err.response?.status === 409) return 'This change conflicts with existing data. Refresh and try again.'
  return err.message ?? 'Something went wrong.'
}

function DetailItem({
  label,
  value,
  wide = false,
}: {
  label: string
  value: React.ReactNode
  wide?: boolean
}) {
  return (
    <Grid size={{ xs: 12, sm: wide ? 12 : 6, md: wide ? 12 : 4 }}>
      <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', fontWeight: 700 }}>
        {label}
      </Typography>
      <Typography component="div" variant="body2" sx={{ mt: 0.25, wordBreak: 'break-word' }}>
        {value || '—'}
      </Typography>
    </Grid>
  )
}

const VoucherDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const voucher = useVoucher(id)
  const artifactUrl = useArtifactUrl()
  const {
    canApproveVoucher,
    canCancelVoucher,
    canCreateVoucher,
    canEditVoucher,
  } = useAccountsCapabilities()
  const approve = useApproveVoucher()
  const post = usePostVoucher()
  const cancel = useCancelVoucher()
  const [cancelOpen, setCancelOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [cancelError, setCancelError] = useState<string | null>(null)
  const [actionError, setActionError] = useState<unknown>(null)
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)
  const [busyAttachment, setBusyAttachment] = useState<string | null>(null)

  const data = voucher.data
  const editable = Boolean(data && ['DRAFT', 'PENDING_APPROVAL'].includes(data.status))

  useEffect(() => {
    if (window.location.hash !== '#attachments' || !data) return
    const timer = window.setTimeout(() => {
      document.getElementById('attachments')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 150)
    return () => window.clearTimeout(timer)
  }, [data])

  const run = async (action: () => Promise<unknown>, success: string) => {
    setActionError(null)
    try {
      await action()
      await voucher.refetch()
      setSnack({ severity: 'success', message: success })
    } catch (error) {
      setActionError(error)
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const openAttachment = async (artifactId: string, download: boolean) => {
    setBusyAttachment(artifactId)
    try {
      const result = await artifactUrl.mutateAsync(artifactId)
      if (download) {
        const anchor = document.createElement('a')
        anchor.href = result.url
        anchor.download = ''
        anchor.target = '_blank'
        anchor.rel = 'noopener noreferrer' // QE-025
        document.body.appendChild(anchor)
        anchor.click()
        anchor.remove()
      } else {
        window.open(result.url, '_blank', 'noopener,noreferrer')
      }
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    } finally {
      setBusyAttachment(null)
    }
  }

  const printVoucher = async () => {
    if (!data) return
    try {
      openBlob(await accountsApi.voucherPdf(data.id))
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const downloadVoucher = async () => {
    if (!data) return
    try {
      saveBlob(
        await accountsApi.voucherPdf(data.id),
        `${data.voucher_no.replace(/[^A-Za-z0-9._-]/g, '-')}.pdf`,
      )
    } catch (error) {
      setSnack({ severity: 'error', message: errorMessage(error) })
    }
  }

  const columns: Array<Column<VoucherLine>> = [
    {
      key: 'account',
      header: 'Account',
      render: (row) => (
        <Box>
          <Typography variant="body2">{row.account_name}</Typography>
          {row.account_code && (
            <Typography variant="caption" color="text.secondary">
              {row.account_code}
            </Typography>
          )}
        </Box>
      ),
    },
    { key: 'head', header: 'Head of Account', render: (row) => row.head_name || row.head_code || '—' },
    { key: 'narration', header: 'Narration', render: (row) => row.narration ?? '—' },
    {
      key: 'debit',
      header: 'Debit',
      align: 'right',
      render: (row) => (row.debit ? money(row.debit) : '—'),
    },
    {
      key: 'credit',
      header: 'Credit',
      align: 'right',
      render: (row) => (row.credit ? money(row.credit) : '—'),
    },
  ]

  return (
    <Box>
      <PageHeader
        title={data ? `Voucher ${data.voucher_no}` : 'Voucher'}
        subtitle={
          data
            ? `${data.voucher_type.replaceAll('_', ' ')} · ${shortDate(data.voucher_date)} · ${modeLabel(data.payment_mode)}`
            : undefined
        }
        actions={
          <>
            <Button
              size="small"
              variant="outlined"
              startIcon={<ArrowLeft size={15} />}
              onClick={() => navigate('/dashboard/accounts/vouchers')}
            >
              Back to list
            </Button>
            {data && (
              <>
                {editable && canEditVoucher && (
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<Pencil size={15} />}
                    onClick={() => navigate(`/dashboard/accounts/vouchers/${data.id}/edit`)}
                  >
                    Edit
                  </Button>
                )}
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<Printer size={15} />}
                  onClick={() => void printVoucher()}
                >
                  Print
                </Button>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<FileDown size={15} />}
                  onClick={() => void downloadVoucher()}
                >
                  Download PDF
                </Button>
              </>
            )}
          </>
        }
      />
      <ErrorNote error={voucher.error ?? actionError} />

      {voucher.isLoading && !data && (
        <Paper variant="outlined" sx={{ p: 3 }}>
          <Typography variant="body2" color="text.secondary">
            Loading voucher…
          </Typography>
        </Paper>
      )}

      {data && (
        <>
          <Paper variant="outlined" sx={{ p: 2.5, mb: 2 }}>
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, md: 5 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                  AMOUNT
                </Typography>
                <Typography variant="h4" sx={{ fontWeight: 800, color: 'primary.main' }}>
                  {money(data.total_debit)}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {amountInWords(data.total_debit)}
                </Typography>
              </Grid>
              <Grid size={{ xs: 12, md: 7 }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                  TRANSACTION INFORMATION
                </Typography>
                <Grid container spacing={2}>
                  <DetailItem label="Voucher Number" value={data.voucher_no} />
                  <DetailItem label="Transaction Type" value={data.voucher_type.replaceAll('_', ' ')} />
                  <DetailItem label="Voucher Date" value={shortDate(data.voucher_date)} />
                  <DetailItem label="Status" value={<StatusChip status={data.status} />} />
                </Grid>
                <Divider sx={{ my: 1.5 }} />
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                  PARTY INFORMATION
                </Typography>
                <Grid container spacing={2}>
                  <DetailItem label="Payee Type" value={data.payee_type_name || '—'} />
                  <DetailItem
                    label="Payment To"
                    value={<Box component="span" sx={{ fontWeight: 700 }}>{data.party_name || '—'}</Box>}
                  />
                </Grid>
                <Divider sx={{ my: 1.5 }} />
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                  ACCOUNTING INFORMATION
                </Typography>
                <Grid container spacing={2}>
                  <DetailItem label="Debit Account" value={data.debit_account_name} />
                  <DetailItem label="Credit Account" value={data.credit_account_name} />
                  <DetailItem label="Head of Account" value={data.head_name} />
                  <DetailItem label="Payment Mode" value={modeLabel(data.payment_mode)} />
                  <DetailItem label="Cash / Bank Account" value={data.bank_account_name} />
                  <DetailItem label="Reference" value={data.reference_no || '—'} />
                </Grid>
                <Divider sx={{ my: 1.5 }} />
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                  ADDITIONAL INFORMATION
                </Typography>
                <Grid container spacing={2}>
                  <DetailItem label="Cheque Number" value={data.cheque_no} />
                  <DetailItem
                    label="Cheque Date"
                    value={data.cheque_date ? shortDate(data.cheque_date) : null}
                  />
                  <DetailItem label="Bank Name" value={data.bank_name} />
                  <DetailItem label="Created By" value={data.created_by_name || data.created_by} />
                  <DetailItem
                    label="Created Date"
                    value={data.created_at ? new Date(data.created_at).toLocaleString('en-IN') : null}
                  />
                  <DetailItem label="Last Modified By" value={data.updated_by} />
                  <DetailItem
                    label="Last Modified Date"
                    value={data.updated_at ? new Date(data.updated_at).toLocaleString('en-IN') : null}
                  />
                </Grid>
              </Grid>
            </Grid>
            {data.description && (
              <>
                <Divider sx={{ my: 2 }} />
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                  NARRATION
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.5, whiteSpace: 'pre-wrap' }}>
                  {data.description}
                </Typography>
              </>
            )}
            {data.remarks && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                Remarks: {data.remarks}
              </Typography>
            )}
            {data.cancellation_reason && (
              <Typography variant="body2" color="error.main" sx={{ mt: 1 }}>
                Cancellation reason: {data.cancellation_reason}
              </Typography>
            )}
            <Stack direction="row" spacing={1} sx={{ mt: 2, flexWrap: 'wrap' }} useFlexGap>
              {data.status === 'PENDING_APPROVAL' && canApproveVoucher && (
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<CheckCircle2 size={15} />}
                  disabled={approve.isPending}
                  onClick={() =>
                    void run(() => approve.mutateAsync(data.id), `Voucher ${data.voucher_no} approved.`)
                  }
                >
                  Approve
                </Button>
              )}
              {data.status !== 'POSTED' && data.status !== 'CANCELLED' && canCreateVoucher && (
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<Send size={15} />}
                  disabled={post.isPending}
                  onClick={() =>
                    void run(
                      () => post.mutateAsync(data.id),
                      `Voucher ${data.voucher_no} posted to the ledger.`,
                    )
                  }
                >
                  Post to ledger
                </Button>
              )}
              {data.status !== 'CANCELLED' && canCancelVoucher && (
                <Button
                  size="small"
                  variant="outlined"
                  color="error"
                  startIcon={<XCircle size={15} />}
                  onClick={() => setCancelOpen(true)}
                >
                  Cancel voucher
                </Button>
              )}
            </Stack>
          </Paper>

          {data.vehicle && (
            <SectionCard
              title="Vehicle expense details"
              action={
                <Button
                  size="small"
                  startIcon={<FileText size={14} />}
                  onClick={() => navigate('/dashboard/accounts/vehicle-expenses')}
                >
                  Open Vehicle Expenses
                </Button>
              }
            >
              <Grid container spacing={2}>
                <DetailItem label="Vehicle number" value={data.vehicle.vehicle_number} />
                <DetailItem label="Vehicle name" value={data.vehicle.vehicle_name} />
                <DetailItem label="Vehicle type" value={data.vehicle.vehicle_type ?? '—'} />
                <DetailItem label="Expense category" value={data.vehicle.category_label} />
                <DetailItem label="Driver" value={data.vehicle.driver_name ?? '—'} />
                <DetailItem label="Expense status" value={data.vehicle.expense_status} />
              </Grid>
            </SectionCard>
          )}

          {data.fuel && (
            <SectionCard
              title="Fuel entry details"
              action={
                <Button
                  size="small"
                  startIcon={<FileText size={14} />}
                  onClick={() => navigate('/dashboard/accounts/fuel-entry')}
                >
                  Open Fuel Entry
                </Button>
              }
            >
              <Grid container spacing={2}>
                <DetailItem label="Vehicle number" value={data.fuel.vehicle_number} />
                <DetailItem label="Vehicle name" value={data.fuel.vehicle_name} />
                <DetailItem label="Vehicle type" value={data.fuel.vehicle_type ?? '—'} />
                <DetailItem label="Fuel type" value={data.fuel.fuel_type ?? '—'} />
                <DetailItem label="Fuel station" value={data.fuel.fuel_station ?? '—'} />
                <DetailItem label="Quantity (L)" value={String(data.fuel.quantity_litres)} />
                <DetailItem label="Rate / litre" value={money(data.fuel.rate_per_litre)} />
                <DetailItem label="Previous reading" value={String(data.fuel.previous_reading)} />
                <DetailItem label="Current reading" value={String(data.fuel.current_reading)} />
                <DetailItem
                  label="Consumption"
                  value={
                    data.fuel.consumption_per_litre !== null
                      ? `${data.fuel.consumption_per_litre.toFixed(2)} km/L`
                      : '—'
                  }
                />
                <DetailItem label="Entry status" value={data.fuel.entry_status} />
              </Grid>
            </SectionCard>
          )}

          <SectionCard title="Double-entry lines">
            <AccountsTable columns={columns} rows={data.lines} rowKey={(row) => row.id} />
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 4, mt: 2, flexWrap: 'wrap' }}>
              <Typography variant="body2">
                Total debit: <strong>{money(data.total_debit)}</strong>
              </Typography>
              <Typography variant="body2">
                Total credit: <strong>{money(data.total_credit)}</strong>
              </Typography>
            </Box>
            <Typography variant="caption" color="text.secondary">
              Every voucher is balanced before it reaches the append-only ledger. Editing a posted
              voucher is not allowed — cancel with a reversal and enter a corrected voucher.
            </Typography>
          </SectionCard>

          <Box id="attachments">
            <SectionCard
              title={`Supporting documents (${data.attachments?.length ?? 0})`}
              action={
                <Chip
                  size="small"
                  variant="outlined"
                  icon={<Paperclip size={13} />}
                  label="JPG, PNG or PDF · max 10 MB each"
                />
              }
            >
              {(data.attachments?.length ?? 0) === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  No supporting documents were attached to this voucher.
                </Typography>
              ) : (
                <Stack spacing={1}>
                  {data.attachments.map((attachment) => (
                    <Paper key={attachment.id} variant="outlined" sx={{ p: 1.25 }}>
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <FileText size={18} />
                        <Box sx={{ flex: 1, minWidth: 0 }}>
                          <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                            {attachment.file_name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {(attachment.size_bytes / 1024).toFixed(1)} KB · {attachment.mime} ·{' '}
                            {attachment.security_status.replaceAll('_', ' ')}
                          </Typography>
                        </Box>
                        <Button
                          size="small"
                          startIcon={<FileText size={14} />}
                          disabled={busyAttachment === attachment.id}
                          onClick={() => void openAttachment(attachment.id, false)}
                        >
                          View
                        </Button>
                        <Button
                          size="small"
                          startIcon={<Download size={14} />}
                          disabled={busyAttachment === attachment.id}
                          onClick={() => void openAttachment(attachment.id, true)}
                        >
                          Download
                        </Button>
                      </Stack>
                    </Paper>
                  ))}
                </Stack>
              )}
            </SectionCard>
          </Box>

          <Paper variant="outlined" sx={{ p: 2 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
              Audit trail
            </Typography>
            <Grid container spacing={2}>
              <DetailItem label="Voucher number" value={data.voucher_no} />
              <DetailItem label="Financial year" value={data.voucher_date.slice(0, 4)} />
              <DetailItem label="Source" value={data.source_domain} />
              <DetailItem label="Created by" value={data.created_by_name || data.created_by || '—'} />
              <DetailItem label="Last updated by" value={data.updated_by || '—'} />
              <DetailItem label="Approved by" value={data.approved_by || '—'} />
              <DetailItem label="Posted by" value={data.posted_by || '—'} />
              <DetailItem label="Cancelled by" value={data.cancelled_by || '—'} />
              <DetailItem label="Idempotency key" value={data.idempotency_key || '—'} />
            </Grid>
          </Paper>
        </>
      )}

      <Dialog aria-labelledby="dialog-title-1" open={cancelOpen} onClose={() => { if (!cancel.isPending) setCancelOpen(false) }} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-1">Cancel voucher {data?.voucher_no}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Cancellation posts a reversal entry while retaining the original voucher.
          </Typography>
          {cancelError ? <Alert severity="error" sx={{ mb: 2 }}>{cancelError}</Alert> : null}
          <TextField
            label="Reason"
            multiline
            minRows={2}
            fullWidth
            required
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            error={cancelOpen && !reason.trim()}
            helperText="Required. This is stored with the reversal and shown in the voucher detail."
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { if (!cancel.isPending) setCancelOpen(false) }} disabled={cancel.isPending}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            disabled={cancel.isPending || !reason.trim()}
            onClick={() =>
              void (async () => {
                setCancelError(null)
                try {
                  await cancel.mutateAsync({ id: data?.id ?? '', reason: reason.trim() })
                  setCancelOpen(false)
                  setReason('')
                  setSnack({ severity: 'success', message: `Voucher ${data?.voucher_no} cancelled with a reversal entry.` })
                } catch (error) {
                  setCancelError(errorMessage(error))
                }
              })()
            }
          >
            {cancel.isPending ? 'Confirming…' : 'Confirm Cancellation'}
          </Button>
        </DialogActions>
      </Dialog>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}

export default VoucherDetail
