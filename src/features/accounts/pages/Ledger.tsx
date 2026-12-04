import React, { useState } from 'react'
import { Box, MenuItem, Paper, TextField, Typography } from '@mui/material'
import { RefreshCw } from 'lucide-react'
import { Button } from '@mui/material'
import { useAccountsList, useAccountsReport } from '../hooks/useAccounts'
import {
  AccountsTable,
  ErrorNote,
  type Column,
  PageHeader,
  SectionCard,
} from '../components/AccountsUi'
import { money } from '../utils/format'
import type { ReportRow } from '../types'

const Ledger: React.FC = () => {
  const [filters, setFilters] = useState<Record<string, string | undefined>>({})
  const accounts = useAccountsList()
  const report = useAccountsReport('ledger', filters)
  const summary = report.data?.summary

  const columns: Array<Column<ReportRow>> = [
    { key: 'date', header: 'Date', render: (row) => row.date },
    { key: 'voucher', header: 'Voucher', render: (row) => row.voucher },
    { key: 'account', header: 'Account', render: (row) => row.account },
    { key: 'head', header: 'Head', render: (row) => row.head },
    { key: 'debit', header: 'Debit', align: 'right', render: (row) => (row.debit ? money(row.debit) : '—') },
    { key: 'credit', header: 'Credit', align: 'right', render: (row) => (row.credit ? money(row.credit) : '—') },
    { key: 'balance', header: 'Balance', align: 'right', render: (row) => money(row.balance) },
  ]

  const set = (key: string, value: string) =>
    setFilters((current) => ({ ...current, [key]: value || undefined }))

  return (
    <Box>
      <PageHeader
        title="General Ledger"
        subtitle="Append-only posting history with a running balance per account."
        actions={<Button size="small" variant="outlined" startIcon={<RefreshCw size={15} />} onClick={() => void report.refetch()}>Refresh</Button>}
      />
      <ErrorNote error={accounts.error ?? report.error} />

      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <TextField select size="small" label="Account" value={filters.account_id ?? ''} onChange={(e) => set('account_id', e.target.value)} sx={{ minWidth: 220 }}>
            <MenuItem value="">All accounts</MenuItem>
            {(accounts.data ?? []).map((account) => <MenuItem key={account.id} value={account.id}>{account.code} — {account.name}</MenuItem>)}
          </TextField>
          <TextField size="small" type="date" label="From" InputLabelProps={{ shrink: true }} value={filters.date_from ?? ''} onChange={(e) => set('date_from', e.target.value)} />
          <TextField size="small" type="date" label="To" InputLabelProps={{ shrink: true }} value={filters.date_to ?? ''} onChange={(e) => set('date_to', e.target.value)} />
        </Box>
        {summary && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
            {summary.count} entries · Debit {money(summary.total_debit)} · Credit {money(summary.total_credit)}
          </Typography>
        )}
      </Paper>

      <SectionCard title="Ledger entries">
        <AccountsTable columns={columns} rows={report.data?.rows ?? []} rowKey={(row) => row.id} empty="No posted entries for these filters." />
      </SectionCard>
    </Box>
  )
}

export default Ledger
