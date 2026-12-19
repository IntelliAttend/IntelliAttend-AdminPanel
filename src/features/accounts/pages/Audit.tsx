import React from 'react'
import {
  Box, Button, Chip, Paper, Typography,
} from '@mui/material'
import { RefreshCw } from 'lucide-react'
import { useAccountsAudit } from '../hooks/useAccounts'
import { AccountsTable, ErrorNote, type Column, PageHeader } from '../components/AccountsUi'
import type { AuditEvent } from '../types'

const Audit: React.FC = () => {
  const audit = useAccountsAudit()

  const columns: Array<Column<AuditEvent>> = [
    { key: 'when', header: 'When', render: (row) => new Date(row.created_at).toLocaleString() },
    { key: 'entity', header: 'Entity', render: (row) => `${row.entity_type} / ${row.entity_id.slice(0, 8)}` },
    { key: 'action', header: 'Action', render: (row) => <Chip size="small" variant="outlined" label={row.action} /> },
    { key: 'actor', header: 'Actor', render: (row) => row.actor_id ?? 'system' },
    { key: 'reason', header: 'Reason', render: (row) => row.reason ?? '—' },
  ]

  return (
    <Box>
      <PageHeader
        title="Accounts Audit Trail"
        subtitle="Append-only record of every accounts mutation."
        actions={<Button size="small" variant="outlined" startIcon={<RefreshCw size={15} />} onClick={() => void audit.refetch()}>Refresh</Button>}
      />
      <ErrorNote error={audit.error} />
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Ledger entries and cheque transitions are immutable; cancellations append reversals instead of deleting rows.
      </Typography>
      <Paper variant="outlined">
        <AccountsTable columns={columns} rows={audit.data ?? []} rowKey={(row) => row.id} empty="No audit events recorded yet." />
      </Paper>
    </Box>
  )
}

export default Audit
