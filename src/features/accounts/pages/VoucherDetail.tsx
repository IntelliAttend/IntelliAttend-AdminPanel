import React, { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from '@mui/material'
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
import { money } from '../utils/format'
import type { VoucherLine } from '../types'

const VoucherDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const voucher = useVoucher(id)
  const { canApproveVoucher, canCancelVoucher, canCreateVoucher, canEditVoucher } = useAccountsCapabilities()
  const approve = useApproveVoucher()
  const post = usePostVoucher()
  const cancel = useCancelVoucher()
  const [cancelOpen, setCancelOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [actionError, setActionError] = useState<unknown>(null)

  const run = async (action: () => Promise<unknown>) => {
    setActionError(null)
    try {
      await action()
      await voucher.refetch()
    } catch (error) {
      setActionError(error)
    }
  }

  const columns: Array<Column<VoucherLine>> = [
    { key: 'account', header: 'Account', render: (row) => row.account_name },
    { key: 'narration', header: 'Narration', render: (row) => row.narration ?? '—' },
    { key: 'debit', header: 'Debit', align: 'right', render: (row) => (row.debit ? money(row.debit) : '—') },
    { key: 'credit', header: 'Credit', align: 'right', render: (row) => (row.credit ? money(row.credit) : '—') },
  ]

  const data = voucher.data
  return (
    <Box>
      <PageHeader
        title={data ? `Voucher ${data.voucher_no}` : 'Voucher'}
        subtitle={data ? `${data.voucher_type.replaceAll('_', ' ')} · ${data.voucher_date}` : undefined}
        actions={
          <Button size="small" variant="outlined" onClick={() => navigate('/dashboard/accounts/vouchers')}>Back to list</Button>
        }
      />
      <ErrorNote error={voucher.error ?? actionError} />

      {data && (
        <>
          <SectionCard title="Details">
            <Box sx={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              <Typography variant="body2">Status: <StatusChip status={data.status} /></Typography>
              <Typography variant="body2">Payment mode: <strong>{data.payment_mode}</strong></Typography>
              <Typography variant="body2">Source: <strong>{data.source_domain}</strong></Typography>
              <Typography variant="body2">Reference: <strong>{data.reference_no ?? '—'}</strong></Typography>
              <Typography variant="body2">Total: <strong>{money(data.total_debit)}</strong></Typography>
            </Box>
            {data.description && <Typography variant="body2" sx={{ mt: 1.5 }}>{data.description}</Typography>}
            {data.remarks && <Typography variant="body2" color="text.secondary">{data.remarks}</Typography>}
            <Box sx={{ display: 'flex', gap: 1, mt: 2, flexWrap: 'wrap' }}>
              {data.status === 'PENDING_APPROVAL' && canApproveVoucher && (
                <Button size="small" variant="contained" disabled={approve.isPending} onClick={() => void run(() => approve.mutateAsync(data.id))}>Approve</Button>
              )}
              {data.status !== 'POSTED' && data.status !== 'CANCELLED' && canCreateVoucher && (
                <Button size="small" variant="contained" disabled={post.isPending} onClick={() => void run(() => post.mutateAsync(data.id))}>Post to ledger</Button>
              )}
              {data.status !== 'CANCELLED' && canCancelVoucher && (
                <Button size="small" variant="outlined" color="error" onClick={() => setCancelOpen(true)}>Cancel voucher</Button>
              )}
              {data.status === 'DRAFT' && canEditVoucher && (
                <Typography variant="caption" color="text.secondary">Draft can be edited before posting.</Typography>
              )}
            </Box>
          </SectionCard>

          <SectionCard title="Lines">
            <AccountsTable columns={columns} rows={data.lines} rowKey={(row) => row.id} />
            <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 4, mt: 2 }}>
              <Typography variant="body2">Total debit: <strong>{money(data.total_debit)}</strong></Typography>
              <Typography variant="body2">Total credit: <strong>{money(data.total_credit)}</strong></Typography>
            </Box>
          </SectionCard>
        </>
      )}

      <Dialog open={cancelOpen} onClose={() => setCancelOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Cancel voucher</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            Cancellation appends reversing ledger entries — posted history is never deleted.
          </Typography>
          <TextField label="Reason" multiline minRows={2} fullWidth value={reason} onChange={(e) => setReason(e.target.value)} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCancelOpen(false)}>Keep voucher</Button>
          <Button
            color="error"
            variant="contained"
            disabled={cancel.isPending}
            onClick={() => void run(async () => {
              await cancel.mutateAsync({ id: data?.id ?? '', reason })
              setCancelOpen(false)
            })}
          >
            Cancel with reversal
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

export default VoucherDetail
