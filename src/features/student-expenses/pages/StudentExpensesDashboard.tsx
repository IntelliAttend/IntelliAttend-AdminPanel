import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Box,
  Button,
  Chip,
  Grid,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import {
  ArrowDownUp,
  Banknote,
  ClipboardList,
  Coffee,
  IndianRupee,
  ScanLine,
  Undo2,
  Users,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react'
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
import { useSeDashboard } from '../hooks/useStudentExpenses'
import {
  DateRangeFields,
  EmptyState,
  ErrorAlert,
  LoadingState,
  RefreshButton,
} from '../components/SeUi'
import {
  PageHeader,
} from '@features/accounts/components/AccountsUi'
import { StatusCard } from '../components/SeUi'
import { money, shortDate, errorMessage, TABLE_HEAD_SX } from '../utils/format'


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

export default function StudentExpensesDashboard() {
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

  return (
    <Box>
      <PageHeader
        title="Student Expenses Dashboard"
        subtitle="Deposits, cafeteria, hostel & mess charges, paybacks and mess attendance"
        actions={
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
            <TextField select label="Period" size="small" value={preset} onChange={(e) => applyPreset(e.target.value)} sx={{ minWidth: 150 }}>
              <MenuItem value="today">Today</MenuItem>
              <MenuItem value="month">This Month</MenuItem>
              <MenuItem value="last30">Last 30 Days</MenuItem>
              <MenuItem value="quarter">This Quarter</MenuItem>
              <MenuItem value="year">This Year</MenuItem>
              <MenuItem value="custom">Custom</MenuItem>
            </TextField>
            <DateRangeFields from={from} to={to} onFrom={(v) => { setFrom(v); setPreset('custom') }} onTo={(v) => { setTo(v); setPreset('custom') }} />
            <RefreshButton onRefresh={() => void refetch()} busy={isFetching} />
          </Stack>
        }
      />
      <ErrorAlert message={error ? errorMessage(error) : null} />
      {cards && (
        <>
          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid size={{xs: 6, md: 3}}><StatusCard label="Total Deposits" value={money(cards.total_deposits)} icon={<Banknote size={20} />} onClick={() => navigate('/dashboard/student-expenses/deposits')} /></Grid>
            <Grid size={{xs: 6, md: 3}}><StatusCard label="Total Expenses" value={money(cards.total_expenses)} icon={<ClipboardList size={20} />} onClick={() => navigate('/dashboard/student-expenses/cafeteria')} /></Grid>
            <Grid size={{xs: 6, md: 3}}><StatusCard label="Paybacks Paid" value={money(cards.total_paybacks_paid)} icon={<Undo2 size={20} />} onClick={() => navigate('/dashboard/student-expenses/paybacks')} /></Grid>
            <Grid size={{xs: 6, md: 3}}><StatusCard label="Pending Paybacks" value={`${cards.pending_paybacks_count} · ${money(cards.pending_paybacks_amount)}`} icon={<ArrowDownUp size={20} />} tone="warning" onClick={() => navigate('/dashboard/student-expenses/paybacks')} /></Grid>
            <Grid size={{xs: 6, md: 3}}><StatusCard label="Wallet Balance (all students)" value={money(cards.wallet_balance)} icon={<Wallet size={20} />} /></Grid>
            <Grid size={{xs: 6, md: 3}}><StatusCard label="Students With Balance" value={String(cards.students_with_balance)} icon={<Users size={20} />} onClick={() => navigate('/dashboard/student-expenses/students')} /></Grid>
            <Grid size={{xs: 6, md: 3}}><StatusCard label="Students Owing" value={String(cards.students_owing)} icon={<IndianRupee size={20} />} tone={cards.students_owing > 0 ? 'error' : undefined} onClick={() => navigate('/dashboard/student-expenses/students')} /></Grid>
            <Grid size={{xs: 6, md: 3}}><StatusCard label="Net Position (period)" value={money(cards.net_position)} icon={<UtensilsCrossed size={20} />} onClick={() => navigate('/dashboard/student-expenses/reports')} /></Grid>
            <Grid size={{xs: 6, md: 3}}><StatusCard label="Mess Present Today" value={String(cards.mess_present_today)} icon={<ScanLine size={20} />} onClick={() => navigate('/dashboard/student-expenses/mess-attendance')} /></Grid>
            <Grid size={{xs: 6, md: 3}}><StatusCard label="Mess Absent Today" value={String(cards.mess_absent_today)} icon={<Coffee size={20} />} tone={cards.mess_absent_today > 0 ? 'warning' : undefined} onClick={() => navigate('/dashboard/student-expenses/mess-attendance')} /></Grid>
          </Grid>

          <Grid container spacing={2} sx={{ mb: 2 }}>
            <Grid size={{xs: 12, lg: 7}}>
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography fontWeight={700} sx={{ mb: 1 }}>Deposits vs Expenses</Typography>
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
              </Paper>
            </Grid>
            <Grid size={{xs: 12, lg: 5}}>
              <Paper variant="outlined" sx={{ p: 2 }}>
                <Typography fontWeight={700} sx={{ mb: 1 }}>Expenses by Type</Typography>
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
              </Paper>
            </Grid>
          </Grid>

          <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Typography fontWeight={700} sx={{ mb: 1 }}>Daily Expenses</Typography>
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={data?.daily_series ?? []}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <ChartTooltip formatter={(v) => money(typeof v === 'number' ? v : 0)} />
                <Bar dataKey="expenses" fill="#1976d2" name="Expenses" />
              </BarChart>
            </ResponsiveContainer>
          </Paper>

          <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
            <Typography fontWeight={700} sx={{ mb: 1.5 }}>Quick Actions</Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Button variant="contained" startIcon={<Banknote size={16} />} onClick={() => navigate('/dashboard/student-expenses/deposits')}>New Deposit</Button>
              <Button variant="outlined" startIcon={<Coffee size={16} />} onClick={() => navigate('/dashboard/student-expenses/cafeteria/entry')}>Cafeteria Entry</Button>
              <Button variant="outlined" startIcon={<ClipboardList size={16} />} onClick={() => navigate('/dashboard/student-expenses/hostel-expenses/entry')}>Hostel Expense</Button>
              <Button variant="outlined" startIcon={<UtensilsCrossed size={16} />} onClick={() => navigate('/dashboard/student-expenses/mess-expenses/entry')}>Mess Expense</Button>
              <Button variant="outlined" startIcon={<Undo2 size={16} />} onClick={() => navigate('/dashboard/student-expenses/paybacks')}>Payback Entry</Button>
              <Button variant="outlined" startIcon={<ScanLine size={16} />} onClick={() => navigate('/dashboard/student-expenses/mess-attendance')}>Mess Attendance</Button>
            </Stack>
          </Paper>

          <Grid container spacing={2}>
            <Grid size={{xs: 12, lg: 4}}>
              <RecentTable title="Recent Deposits" rows={(data?.recent_deposits ?? []).map((d) => ({ id: d.id, label: d.receipt_number, sub: d.student_name, date: d.payment_date, amount: d.amount, status: d.status }))} />
            </Grid>
            <Grid size={{xs: 12, lg: 4}}>
              <RecentTable title="Recent Expenses" rows={(data?.recent_transactions ?? []).map((t) => ({ id: t.id, label: t.transaction_no, sub: `${t.transaction_type} · ${t.student_name}`, date: t.txn_date, amount: t.amount, status: t.status }))} />
            </Grid>
            <Grid size={{xs: 12, lg: 4}}>
              <RecentTable title="Recent Paybacks" rows={(data?.recent_paybacks ?? []).map((p) => ({ id: p.id, label: p.refund_no, sub: p.student_name, date: p.refund_date, amount: p.amount, status: p.refund_status }))} />
            </Grid>
          </Grid>
        </>
      )}
      {!cards && !isLoading && <EmptyState message="No dashboard data available for the selected period." />}
    </Box>
  )
}

function RecentTable({ title, rows }: { title: string; rows: Array<{ id: string; label: string; sub: string; date: string; amount: number; status: string }> }) {
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography fontWeight={700} sx={{ mb: 1 }}>{title}</Typography>
      {rows.length === 0 ? (
        <Typography color="text.secondary" variant="body2">No records yet.</Typography>
      ) : (
        <Table size="small" sx={TABLE_HEAD_SX}>
          <TableHead>
            <TableRow>
              <TableCell>Reference</TableCell>
              <TableCell>Date</TableCell>
              <TableCell align="right">Amount</TableCell>
              <TableCell>Status</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id}>
                <TableCell>
                  <Typography variant="body2" fontWeight={600}>{r.label}</Typography>
                  <Typography variant="caption" color="text.secondary">{r.sub}</Typography>
                </TableCell>
                <TableCell>{shortDate(r.date)}</TableCell>
                <TableCell align="right">{money(r.amount)}</TableCell>
                <TableCell><Chip size="small" label={r.status} variant="outlined" /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Paper>
  )
}
