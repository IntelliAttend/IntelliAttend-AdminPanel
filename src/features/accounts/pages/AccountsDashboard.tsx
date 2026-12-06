import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Box, Button, Grid, LinearProgress, TextField, Typography } from '@mui/material'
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

const isoDate = (date: Date) => {
  const year = date.getFullYear()
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${year}-${month}-${day}`
}

const Dashboard: React.FC = () => {
  const navigate = useNavigate()
  const [range, setRange] = useState({ date_from: '', date_to: '' })
  const dashboard = useAccountsDashboard(range)
  const data = dashboard.data
  const vehicles = data?.vehicle_expenses

  const cashFlow = data?.analytics.cash_flow ?? []
  const maxFlow = Math.max(1, ...cashFlow.map((point) => Math.abs(point.value)))
  const today = new Date()
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1)
  const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0)

  const voucherLink = (params: Record<string, string> = {}) => {
    const search = new URLSearchParams(params).toString()
    return `/dashboard/accounts/vouchers${search ? `?${search}` : ''}`
  }

  const columns: Array<Column<RecentVoucher>> = [
    { key: 'no', header: 'Voucher', render: (row) => <strong>{row.voucher_no}</strong> },
    { key: 'date', header: 'Date', render: (row) => row.date },
    { key: 'type', header: 'Type', render: (row) => row.voucher_type.replaceAll('_', ' ') },
    { key: 'status', header: 'Status', render: (row) => <StatusChip status={row.status} /> },
    { key: 'amount', header: 'Amount', align: 'right', render: (row) => money(row.amount) },
  ]
  const vehicleColumns: Array<
    Column<NonNullable<NonNullable<typeof data>['vehicle_expenses']>['by_vehicle'][number]>
  > = [
    {
      key: 'vehicle',
      header: 'Vehicle',
      render: (row) => (
        <Box>
          <Typography variant="body2" sx={{ fontWeight: 600 }}>
            {row.vehicle_number}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {row.vehicle_name}
          </Typography>
        </Box>
      ),
    },
    { key: 'count', header: 'Vouchers', align: 'right', render: (row) => row.count },
    { key: 'total', header: 'Expenses', align: 'right', render: (row) => money(row.total) },
  ]

  return (
    <Box>
      <PageHeader
        title="Accounts Dashboard"
        subtitle="Consolidated cash, bank, income and expense position from the posted ledger."
        actions={
          <>
            <TextField
              size="small"
              type="date"
              label="Date from"
              value={range.date_from}
              onChange={(event) => setRange((current) => ({ ...current, date_from: event.target.value }))}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              size="small"
              type="date"
              label="Date to"
              value={range.date_to}
              onChange={(event) => setRange((current) => ({ ...current, date_to: event.target.value }))}
              InputLabelProps={{ shrink: true }}
            />
            <Button
              size="small"
              variant="outlined"
              startIcon={<RefreshCw size={15} />}
              onClick={() => void dashboard.refetch()}
              disabled={dashboard.isFetching}
            >
              Refresh
            </Button>
          </>
        }
      />
      <ErrorNote error={dashboard.error} />

      <SectionCard
        title="Voucher overview"
        action={
          <Button size="small" onClick={() => navigate(voucherLink())}>
            Open all vouchers
          </Button>
        }
      >
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <StatCard
              label="Total Payments"
              value={money(data?.total_payments)}
              caption="Posted payment vouchers"
              color="error.main"
              onClick={() => navigate(voucherLink({ voucher_type: 'PAYMENT', voucher_status: 'POSTED' }))}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <StatCard
              label="Total Receipts"
              value={money(data?.total_receipts)}
              caption="Posted receipt vouchers"
              color="success.main"
              onClick={() => navigate(voucherLink({ voucher_type: 'RECEIPT', voucher_status: 'POSTED' }))}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <StatCard
              label="Total Vouchers"
              value={data?.total_vouchers ?? 0}
              caption="All vouchers in this institution"
              onClick={() => navigate(voucherLink())}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <StatCard
              label="Pending Approvals"
              value={data?.pending_approvals ?? 0}
              caption="Awaiting approval or posting"
              color="warning.main"
              onClick={() => navigate(voucherLink({ voucher_status: 'PENDING_APPROVAL' }))}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <StatCard
              label="Today's Transactions"
              value={data?.today_transactions ?? 0}
              caption={`Vouchers dated ${today.toLocaleDateString('en-IN')}`}
              onClick={() =>
                navigate(voucherLink({ date_from: isoDate(today), date_to: isoDate(today) }))
              }
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <StatCard
              label="Monthly Transactions"
              value={data?.monthly_transactions ?? 0}
              caption={today.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
              onClick={() =>
                navigate(voucherLink({ date_from: isoDate(monthStart), date_to: isoDate(monthEnd) }))
              }
            />
          </Grid>
        </Grid>
      </SectionCard>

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

      <SectionCard
        title="Vehicle expenses"
        action={
          <Button size="small" onClick={() => navigate('/dashboard/accounts/vehicle-expenses?tab=reports')}>
            Open vehicle report
          </Button>
        }
      >
        <Grid container spacing={2} sx={{ mb: 2 }}>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <StatCard label="Vehicle expenses in range" value={money(vehicles?.total)} caption={`${vehicles?.count ?? 0} voucher(s)`} color="error.main" />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <StatCard label="Current month" value={money(vehicles?.current_month)} caption={`${vehicles?.current_month_count ?? 0} voucher(s)`} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <StatCard label="Current financial year" value={money(vehicles?.current_fy)} caption={`${vehicles?.current_fy_count ?? 0} voucher(s)`} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <StatCard label="Cash paid" value={money(vehicles?.cash_total)} />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <StatCard label="Bank paid" value={money(vehicles?.bank_total)} />
          </Grid>
        </Grid>
        <AccountsTable
          columns={vehicleColumns}
          rows={vehicles?.by_vehicle ?? []}
          rowKey={(row) => row.vehicle_id}
          empty="No vehicle expenses posted for this range."
        />
      </SectionCard>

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
