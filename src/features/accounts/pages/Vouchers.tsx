import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Button, MenuItem, Paper, TextField } from '@mui/material'
import { Plus, RefreshCw } from 'lucide-react'
import { useAccountsCapabilities, useVouchers } from '../hooks/useAccounts'
import {
  AccountsTable,
  ErrorNote,
  type Column,
  PageHeader,
  StatusChip,
} from '../components/AccountsUi'
import { money } from '../utils/format'
import { VOUCHER_TYPES } from '../types'
import type { Voucher, VoucherStatus } from '../types'

const STATUSES: VoucherStatus[] = ['DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'POSTED', 'CANCELLED']

const Vouchers: React.FC = () => {
  const navigate = useNavigate()
  const [filters, setFilters] = useState<Record<string, string | undefined>>({})
  const { canCreateVoucher } = useAccountsCapabilities()
  const vouchers = useVouchers(filters)

  const columns: Array<Column<Voucher>> = [
    { key: 'no', header: 'Voucher no.', render: (row) => <strong>{row.voucher_no}</strong> },
    { key: 'date', header: 'Date', render: (row) => row.voucher_date },
    { key: 'type', header: 'Type', render: (row) => row.voucher_type.replaceAll('_', ' ') },
    { key: 'source', header: 'Source', render: (row) => row.source_domain },
    { key: 'status', header: 'Status', render: (row) => <StatusChip status={row.status} /> },
    { key: 'amount', header: 'Amount', align: 'right', render: (row) => money(row.total_debit) },
    { key: 'action', header: '', align: 'right', render: (row) => (
      <Button size="small" onClick={() => navigate(`/dashboard/accounts/vouchers/${row.id}`)}>Open</Button>
    ) },
  ]

  const set = (key: string, value: string) =>
    setFilters((current) => ({ ...current, [key]: value || undefined }))

  return (
    <Box>
      <PageHeader
        title="Vouchers"
        subtitle="Payment, receipt, contra and journal vouchers — balanced before they reach the ledger."
        actions={
          <>
            <Button size="small" variant="outlined" startIcon={<RefreshCw size={15} />} onClick={() => void vouchers.refetch()}>Refresh</Button>
            {canCreateVoucher && (
              <Button size="small" variant="contained" startIcon={<Plus size={15} />} onClick={() => navigate('/dashboard/accounts/vouchers/new')}>New voucher</Button>
            )}
          </>
        }
      />
      <ErrorNote error={vouchers.error} />

      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <TextField select size="small" label="Type" value={filters.voucher_type ?? ''} onChange={(e) => set('voucher_type', e.target.value)} sx={{ minWidth: 160 }}>
            <MenuItem value="">All</MenuItem>
            {VOUCHER_TYPES.map((type) => <MenuItem key={type} value={type}>{type.replaceAll('_', ' ')}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="Status" value={filters.voucher_status ?? ''} onChange={(e) => set('voucher_status', e.target.value)} sx={{ minWidth: 160 }}>
            <MenuItem value="">All</MenuItem>
            {STATUSES.map((status) => <MenuItem key={status} value={status}>{status.replaceAll('_', ' ')}</MenuItem>)}
          </TextField>
          <TextField size="small" type="date" label="From" InputLabelProps={{ shrink: true }} value={filters.date_from ?? ''} onChange={(e) => set('date_from', e.target.value)} />
          <TextField size="small" type="date" label="To" InputLabelProps={{ shrink: true }} value={filters.date_to ?? ''} onChange={(e) => set('date_to', e.target.value)} />
          <TextField size="small" label="Search voucher no." value={filters.search ?? ''} onChange={(e) => set('search', e.target.value)} />
        </Box>
      </Paper>

      <Paper variant="outlined">
        <Box sx={{ p: 2 }}>
          <AccountsTable columns={columns} rows={vouchers.data ?? []} rowKey={(row) => row.id} empty="No vouchers match these filters." />
        </Box>
      </Paper>
    </Box>
  )
}

export default Vouchers
