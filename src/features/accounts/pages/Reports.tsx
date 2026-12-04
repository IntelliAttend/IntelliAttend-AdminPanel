import React, { useState } from 'react'
import {
  Box, Button, MenuItem, Paper, TextField, Typography,
} from '@mui/material'
import { Download, RefreshCw } from 'lucide-react'
import { useAccountsCapabilities, useAccountsList, useAccountsReport } from '../hooks/useAccounts'
import { AccountsTable, ErrorNote, type Column, PageHeader, SectionCard } from '../components/AccountsUi'
import { money } from '../utils/format'
import { REPORT_TYPES } from '../types'
import type { ReportRow } from '../types'

const Reports: React.FC = () => {
  const [type, setType] = useState<string>('ledger')
  const [filters, setFilters] = useState<Record<string, string | undefined>>({})
  const accounts = useAccountsList()
  const report = useAccountsReport(type, filters)
  const { canExportReport } = useAccountsCapabilities()

  const columns: Array<Column<ReportRow>> = [
    { key: 'date', header: 'Date', render: (row) => row.date },
    { key: 'voucher', header: 'Voucher / ref', render: (row) => row.voucher },
    { key: 'account', header: 'Account', render: (row) => row.account },
    { key: 'head', header: 'Head', render: (row) => row.head },
    { key: 'debit', header: 'Debit', align: 'right', render: (row) => (row.debit ? money(row.debit) : '—') },
    { key: 'credit', header: 'Credit', align: 'right', render: (row) => (row.credit ? money(row.credit) : '—') },
    { key: 'balance', header: 'Balance', align: 'right', render: (row) => money(row.balance) },
  ]

  const set = (key: string, value: string) =>
    setFilters((current) => ({ ...current, [key]: value || undefined }))

  const exportCsv = () => {
    const rows = report.data?.rows ?? []
    const headers = ['Date', 'Voucher', 'Account', 'Head', 'Debit', 'Credit', 'Balance']
    const escape = (value: string | number) => `"${String(value).replaceAll('"', '""')}"`
    const body = rows.map((row) => [
      row.date, row.voucher, row.account, row.head, row.debit, row.credit, row.balance,
    ].map(escape).join(','))
    const blob = new Blob([[headers.join(','), ...body].join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `accounts-${type}-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Box>
      <PageHeader
        title="Financial Reports"
        subtitle="Every row comes from real posted ledger entries — no static figures."
        actions={
          <>
            <Button size="small" variant="outlined" startIcon={<RefreshCw size={15} />} onClick={() => void report.refetch()}>Refresh</Button>
            {canExportReport && (
              <Button size="small" variant="contained" startIcon={<Download size={15} />} onClick={exportCsv} disabled={!report.data?.rows.length}>Export CSV</Button>
            )}
          </>
        }
      />
      <ErrorNote error={accounts.error ?? report.error} />

      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <TextField select size="small" label="Report" value={type} onChange={(e) => setType(e.target.value)} sx={{ minWidth: 200 }}>
            {REPORT_TYPES.map((name) => <MenuItem key={name} value={name}>{name.replaceAll('_', ' ')}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="Account" value={filters.account_id ?? ''} onChange={(e) => set('account_id', e.target.value)} sx={{ minWidth: 200 }}>
            <MenuItem value="">All accounts</MenuItem>
            {(accounts.data ?? []).map((account) => <MenuItem key={account.id} value={account.id}>{account.code} — {account.name}</MenuItem>)}
          </TextField>
          <TextField size="small" type="date" label="From" InputLabelProps={{ shrink: true }} value={filters.date_from ?? ''} onChange={(e) => set('date_from', e.target.value)} />
          <TextField size="small" type="date" label="To" InputLabelProps={{ shrink: true }} value={filters.date_to ?? ''} onChange={(e) => set('date_to', e.target.value)} />
        </Box>
        {report.data?.summary && (
          <Box sx={{ display: 'flex', gap: 4, mt: 2, flexWrap: 'wrap' }}>
            <Typography variant="body2">Entries: <strong>{report.data.summary.count}</strong></Typography>
            <Typography variant="body2">Total debit: <strong>{money(report.data.summary.total_debit)}</strong></Typography>
            <Typography variant="body2">Total credit: <strong>{money(report.data.summary.total_credit)}</strong></Typography>
          </Box>
        )}
      </Paper>

      <SectionCard title={`${type.replaceAll('_', ' ')} report`}>
        <AccountsTable columns={columns} rows={report.data?.rows ?? []} rowKey={(row) => row.id} empty="No records for this report and filter." />
      </SectionCard>
    </Box>
  )
}

export default Reports
