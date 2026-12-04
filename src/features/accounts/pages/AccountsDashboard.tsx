import React from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Button, Grid, LinearProgress, Typography } from '@mui/material'
import { RefreshCw } from 'lucide-react'
import { useAccountsDashboard } from '../hooks/useAccounts'
import {
  AccountsTable,
  ErrorNote,
  type Column,
  PageHeader,
  SectionCard,
  StatCard,
  StatusChip,
} from '../components/AccountsUi'
import { money } from '../utils/format'
import type { DashboardSnapshot } from '../types'

type RecentVoucher = DashboardSnapshot['recent_vouchers'][number]

const Dashboard: React.FC = () => {
  const navigate = useNavigate()
  const dashboard = useAccountsDashboard()
  const data = dashboard.data

  const cashFlow = data?.analytics.cash_flow ?? []
  const maxFlow = Math.max(1, ...cashFlow.map((point) => Math.abs(point.value)))

  const columns: Array<Column<RecentVoucher>> = [
    { key: 'no', header: 'Voucher', render: (row) => <strong>{row.voucher_no}</strong> },
    { key: 'date', header: 'Date', render: (row) => row.date },
    { key: 'type', header: 'Type', render: (row) => row.voucher_type.replaceAll('_', ' ') },
    { key: 'status', header: 'Status', render: (row) => <StatusChip status={row.status} /> },
    { key: 'amount', header: 'Amount', align: 'right', render: (row) => money(row.amount) },
  ]

  return (
    <Box>
      <PageHeader
        title="Accounts Dashboard"
        subtitle="Consolidated cash, bank, income and expense position from the posted ledger."
        actions={
          <Button
            size="small"
            variant="outlined"
            startIcon={<RefreshCw size={15} />}
            onClick={() => void dashboard.refetch()}
            disabled={dashboard.isFetching}
          >
            Refresh
          </Button>
        }
      />
      <ErrorNote error={dashboard.error} />

      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard label="Cash in hand" value={money(data?.cash_balance)} caption="Cash accounts" color="primary.main" />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard label="Bank balance" value={money(data?.bank_balance)} caption="Bank accounts" />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard label="Total income" value={money(data?.total_income)} caption="Income heads" color="success.main" />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard label="Total expenses" value={money(data?.total_expenses)} caption="Expense heads" color="error.main" />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard label="Receivables" value={money(data?.receivables)} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard label="Payables" value={money(data?.payables)} />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard label="Today's collections" value={money(data?.today_collections)} color="success.main" />
        </Grid>
        <Grid size={{ xs: 12, sm: 6, md: 3 }}>
          <StatCard label="Today's expenses" value={money(data?.today_expenses)} color="error.main" />
        </Grid>
      </Grid>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 7 }}>
          <SectionCard
            title="Recent vouchers"
            action={<Button size="small" onClick={() => navigate('/dashboard/accounts/vouchers')}>View all</Button>}
          >
            <AccountsTable
              columns={columns}
              rows={data?.recent_vouchers ?? []}
              rowKey={(row) => row.id}
              empty="No vouchers recorded yet."
            />
          </SectionCard>
        </Grid>
        <Grid size={{ xs: 12, md: 5 }}>
          <SectionCard title="Monthly cash flow">
            {cashFlow.length === 0 ? (
              <Typography variant="body2" color="text.secondary">No posted ledger data yet.</Typography>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                {cashFlow.map((point) => (
                  <Box key={point.period}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                      <Typography variant="caption">{point.period}</Typography>
                      <Typography variant="caption" sx={{ color: point.value >= 0 ? 'success.main' : 'error.main' }}>
                        {money(point.value)}
                      </Typography>
                    </Box>
                    <LinearProgress
                      variant="determinate"
                      value={Math.round((Math.abs(point.value) / maxFlow) * 100)}
                      color={point.value >= 0 ? 'success' : 'error'}
                      sx={{ height: 6, borderRadius: 3, mt: 0.5 }}
                    />
                  </Box>
                ))}
              </Box>
            )}
          </SectionCard>
          <SectionCard title="Pending actions">
            <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
              <StatCard label="Payments awaiting posting" value={data?.pending_payments ?? 0} />
              <StatCard label="Cheques to clear" value={data?.pending_cheques ?? 0} />
            </Box>
            {(data?.alerts ?? []).length > 0 && (
              <Box sx={{ mt: 2 }}>
                {data?.alerts.map((alert) => (
                  <Typography key={alert.id} variant="body2" color="warning.main">{alert.message}</Typography>
                ))}
              </Box>
            )}
          </SectionCard>
        </Grid>
      </Grid>

      <Typography variant="caption" color="text.secondary">
        Balances are derived from append-only ledger entries. Last updated {new Date().toLocaleString()}.
      </Typography>
    </Box>
  )
}

export default Dashboard
