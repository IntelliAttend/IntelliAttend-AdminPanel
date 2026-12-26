import { useState } from 'react'
import { IntelliDateField } from '@shared/components/IntelliDateField'
import { useNavigate } from 'react-router-dom'
import { Box, Button, Grid, MenuItem, TextField } from '@mui/material'
import { RefreshCw } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { useSeDashboard } from '@features/student-expenses/hooks/useStudentExpenses'
import { LoadingState, ErrorAlert } from '@features/student-expenses/components/SeUi'
import {
  AccountsTable,
  PageHeader,
  SectionCard,
  StatCard,
  StatusChip,
  type Column,
} from '@features/accounts/components/AccountsUi'
import { money, shortDate, errorMessage } from '@features/student-expenses/utils/format'
import type { StudentDeposit, StudentExpenseTransaction, StudentPayback } from '@features/student-expenses/types'

const PIE_COLORS = ['#1976d2', '#2e7d32', '#ed6c02', '#9c27b0', '#0288d1']

function presetRange(preset: string): { from: string; to: string } {
  const today = new Date()
  const iso = (d: Date) => d.toISOString().slice(0, 10)
  const to = iso(today)
  const start = new Date(today)
  if (preset === 'today') return { from: to, to }
  if (preset === 'month') start.setDate(1)
  else if (preset === 'last30') start.setDate(today.getDate() - 29)
  else if (preset === 'quarter') start.setMonth(today.getMonth() - 2, 1)
  else start.setMonth(today.getMonth() - 11, 1)
  return { from: iso(start), to }
}

type RecentRow = { id: string; ref: string; date: string; who: string; amount: number; status: string }

const columns: Array<Column<RecentRow>> = [
  { key: 'ref', header: 'Reference', render: (row) => <strong>{row.ref}</strong> },
  { key: 'who', header: 'Student', render: (row) => row.who },
  { key: 'date', header: 'Date', render: (row) => shortDate(row.date) },
  { key: 'amount', header: 'Amount', align: 'right', render: (row) => money(row.amount) },
  { key: 'status', header: 'Status', render: (row) => <StatusChip status={row.status} /> },
]

export default function PortalDashboard() {
  const navigate = useNavigate()
  const [preset, setPreset] = useState('last30')
  const initial = presetRange('last30')
  const [from, setFrom] = useState(initial.from)
  const [to, setTo] = useState(initial.to)
  const { data, isLoading, isFetching, error, refetch } = useSeDashboard({ date_from: from, date_to: to })

  const applyPreset = (value: string) => {
    setPreset(value)
    if (value !== 'custom') {
      const range = presetRange(value)
      setFrom(range.from)
      setTo(range.to)
    }
  }

  if (isLoading) return <LoadingState label="Loading dashboard…" />
  const cards = data?.cards

  const recentDeposits: RecentRow[] = (data?.recent_deposits ?? []).map((d: StudentDeposit) => ({
    id: d.id, ref: d.receipt_number, date: d.payment_date, who: d.student_name, amount: d.amount, status: d.status,
  }))
  const recentTxns: RecentRow[] = (data?.recent_transactions ?? []).map((t: StudentExpenseTransaction) => ({
    id: t.id, ref: t.transaction_no, date: t.txn_date, who: `${t.transaction_type} · ${t.student_name}`, amount: t.amount, status: t.status,
  }))
  const recentPaybacks: RecentRow[] = (data?.recent_paybacks ?? []).map((p: StudentPayback) => ({
    id: p.id, ref: p.refund_no, date: p.refund_date, who: p.student_name, amount: p.amount, status: p.refund_status,
  }))
  const pendingRows: RecentRow[] = (data?.pending_transactions ?? []).map((t) => ({
    id: t.id, ref: t.transaction_no, date: t.txn_date, who: `${t.transaction_type} · ${t.student_name}`, amount: t.amount, status: t.payment_status,
  }))

  return (
    <Box>
      <PageHeader
        title="Student Expenses Dashboard"
        subtitle="Deposits, cafeteria, hostel and mess position from live wallet records."
        actions={
          <>
            <TextField select label="Period" size="small" value={preset} onChange={(e) => applyPreset(e.target.value)} sx={{ minWidth: 140 }}>
              <MenuItem value="today">Today</MenuItem>
              <MenuItem value="month">This Month</MenuItem>
              <MenuItem value="last30">Last 30 Days</MenuItem>
              <MenuItem value="quarter">This Quarter</MenuItem>
              <MenuItem value="year">This Year</MenuItem>
              <MenuItem value="custom">Custom</MenuItem>
            </TextField>
            <IntelliDateField size="small" type="date" label="Date from" value={from}
              onChange={(e) => { setFrom(e.target.value); setPreset('custom') }} InputLabelProps={{ shrink: true }} />
            <IntelliDateField size="small" type="date" label="Date to" value={to}
              onChange={(e) => { setTo(e.target.value); setPreset('custom') }} InputLabelProps={{ shrink: true }} />
            <Button size="small" variant="outlined" startIcon={<RefreshCw size={15} />}
              onClick={() => void refetch()} disabled={isFetching}>
              Refresh
            </Button>
          </>
        }
      />
      <ErrorAlert message={error ? errorMessage(error) : null} />

      {cards && (
        <>
          <SectionCard
            title="Expense overview"
            action={<Button size="small" onClick={() => navigate('/student-expenses/reports')}>Open all reports</Button>}
          >
            <Grid container spacing={2}>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <StatCard label="Total Deposits" value={money(cards.total_deposits)} caption="Posted deposit entries" color="success.main"
                  onClick={() => navigate('/student-expenses/deposit-entry')} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <StatCard label="Total Expenses" value={money(cards.total_expenses)} caption="Cafeteria, hostel and mess charges" color="error.main"
                  onClick={() => navigate('/student-expenses/cafeteria-view')} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <StatCard label="Total Paybacks" value={money(cards.total_paybacks ?? cards.total_paybacks_paid)} caption="Refunds paid out"
                  onClick={() => navigate('/student-expenses/payback-view')} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <StatCard label="Pending Approvals" value={cards.pending_paybacks_count} caption="Paybacks awaiting approval" color="warning.main"
                  onClick={() => navigate('/student-expenses/payback-view')} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <StatCard label="Students With Balance" value={cards.students_with_balance} caption="Positive wallet balances"
                  onClick={() => navigate('/student-expenses/students')} />
              </Grid>
              <Grid size={{ xs: 12, sm: 6, md: 4 }}>
                <StatCard label="Mess Present Today" value={cards.mess_present_today} caption="Marked present today"
                  onClick={() => navigate('/student-expenses/mess-attendance')} />
              </Grid>
            </Grid>
          </SectionCard>

          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <StatCard label="Total Students" value={cards.total_students ?? 0} caption="Admitted students"
                onClick={() => navigate('/student-expenses/students')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <StatCard label="Cafeteria Expenses" value={money(cards.cafeteria_expenses ?? 0)} caption="Canteen sales to wallets" color="error.main"
                onClick={() => navigate('/student-expenses/cafeteria-view')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <StatCard label="Hostel Expenses" value={money(cards.hostel_expenses ?? 0)} caption="Hostel charges to wallets" color="error.main"
                onClick={() => navigate('/student-expenses/hostel-view')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <StatCard label="Mess Expenses" value={money(cards.mess_expenses ?? 0)} caption="Mess charges to wallets" color="error.main"
                onClick={() => navigate('/student-expenses/mess-view')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <StatCard label="Monthly Expenses" value={money(cards.monthly_expenses ?? 0)} caption="This calendar month" color="error.main"
                onClick={() => navigate('/student-expenses/monthly-reports')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <StatCard label="Monthly Deposits" value={money(cards.monthly_deposits ?? 0)} caption="This calendar month" color="success.main" />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <StatCard label="Pending Payments" value={money(cards.pending_payments_amount ?? 0)} caption="Credit / unpaid expenses" color="warning.main"
                onClick={() => navigate('/student-expenses/reports')} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 3 }}>
              <StatCard label="Wallet Balance" value={money(cards.wallet_balance)} caption="All student wallets"
                onClick={() => navigate('/student-expenses/students')} />
            </Grid>
          </Grid>

          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid size={{ xs: 12, lg: 7 }}>
              <SectionCard title="Collections vs Expenses">
                <ResponsiveContainer width="100%" height={260}>
                  <LineChart data={data?.daily_series ?? []}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <ChartTooltip />
                    <Legend />
                    <Line type="monotone" dataKey="deposits" stroke="#2e7d32" name="Deposits" dot={false} />
                    <Line type="monotone" dataKey="expenses" stroke="#1976d2" name="Expenses" dot={false} />
                  </LineChart>
                </ResponsiveContainer>
              </SectionCard>
            </Grid>
            <Grid size={{ xs: 12, lg: 5 }}>
              <SectionCard title="Expenses by Type">
                <ResponsiveContainer width="100%" height={260}>
                  <PieChart>
                    <Pie data={data?.expenses_by_type ?? []} dataKey="amount" nameKey="type" outerRadius={85} label>
                      {(data?.expenses_by_type ?? []).map((_, i) => (
                        <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                      ))}
                    </Pie>
                    <ChartTooltip formatter={(v) => money(typeof v === 'number' ? v : 0)} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </SectionCard>
            </Grid>
          </Grid>

          <SectionCard title="Daily Expenses">
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={data?.daily_series ?? []}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <ChartTooltip formatter={(v) => money(typeof v === 'number' ? v : 0)} />
                <Bar dataKey="expenses" fill="#1976d2" name="Expenses" />
              </BarChart>
            </ResponsiveContainer>
          </SectionCard>

          <SectionCard title="Recent deposits" action={<Button size="small" onClick={() => navigate('/student-expenses/deposit-receipts')}>View all receipts</Button>}>
            <AccountsTable columns={columns} rows={recentDeposits} rowKey={(r) => r.id} empty="No deposits yet." />
          </SectionCard>

          <SectionCard title="Recent transactions" action={<Button size="small" onClick={() => navigate('/student-expenses/cafeteria-view')}>Open expense views</Button>}>
            <AccountsTable columns={columns} rows={recentTxns} rowKey={(r) => r.id} empty="No transactions yet." />
          </SectionCard>

          <Grid container spacing={2}>
            <Grid size={{ xs: 12, lg: 6 }}>
              <SectionCard title="Pending payments">
                <AccountsTable columns={columns} rows={pendingRows} rowKey={(r) => r.id} empty="No pending payments." />
              </SectionCard>
            </Grid>
            <Grid size={{ xs: 12, lg: 6 }}>
              <SectionCard title="Recent paybacks" action={<Button size="small" onClick={() => navigate('/student-expenses/payback-view')}>Open paybacks</Button>}>
                <AccountsTable columns={columns} rows={recentPaybacks} rowKey={(r) => r.id} empty="No paybacks yet." />
              </SectionCard>
            </Grid>
          </Grid>
        </>
      )}
    </Box>
  )
}
