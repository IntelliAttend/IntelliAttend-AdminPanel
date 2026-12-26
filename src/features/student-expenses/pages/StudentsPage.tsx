import { useMemo, useState } from 'react'
import {
  Box,
  Chip,
  Dialog,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TablePagination,
  TableRow,
  Tabs,
  Tab,
  TextField,
  Typography,
} from '@mui/material'
import { Eye, X } from 'lucide-react'
import { useSeConfig, useSeCapabilities, useSeStudentProfile, useSeStudents } from '../hooks/useStudentExpenses'
import type { StudentProfile } from '../types'
import {
  EmptyState,
  ErrorAlert,
  LoadingState,
  RefreshButton,
} from '../components/SeUi'
import {
  PageHeader,
} from '@features/accounts/components/AccountsUi'
import { money, shortDate, errorMessage, TABLE_HEAD_SX } from '../utils/format'


export default function StudentsPage() {
  const caps = useSeCapabilities()
  const config = useSeConfig()
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState('')
  const [hostelStatus, setHostelStatus] = useState('')
  const [page, setPage] = useState(0)
  const [pageSize, setPageSize] = useState(25)
  const [profileId, setProfileId] = useState<string | null>(null)

  const filters = useMemo(
    () => ({ search, department: department || undefined, hostel_status: hostelStatus || undefined, page: page + 1, page_size: pageSize }),
    [search, department, hostelStatus, page, pageSize],
  )
  const { data, isLoading, isFetching, error, refetch } = useSeStudents(filters)
  const departments = useMemo(
    () => Array.from(new Set((config.data?.students ?? []).map((s) => s.name))).slice(0, 0),
    [config.data],
  )

  return (
    <Box>
      <PageHeader
        title="Students"
        subtitle="Student wallet balances, hostel / cafeteria / mess status and history"
        actions={<RefreshButton onRefresh={() => void refetch()} busy={isFetching} />}
      />
      <ErrorAlert message={error ? errorMessage(error) : null} />
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
          <TextField label="Search" size="small" placeholder="Name or admission no" value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0) }} sx={{ minWidth: 240 }} />
          <TextField select label="Hostel Status" size="small" value={hostelStatus}
            onChange={(e) => { setHostelStatus(e.target.value); setPage(0) }} sx={{ minWidth: 160 }}>
            <MenuItem value="">All</MenuItem>
            <MenuItem value="YES">Hostel — Yes</MenuItem>
            <MenuItem value="NO">Hostel — No</MenuItem>
          </TextField>
          {departments.length > 0 && (
            <TextField select label="Department" size="small" value={department}
              onChange={(e) => { setDepartment(e.target.value); setPage(0) }} sx={{ minWidth: 180 }}>
              <MenuItem value="">All</MenuItem>
              {departments.map((d) => <MenuItem key={d} value={d}>{d}</MenuItem>)}
            </TextField>
          )}
        </Stack>
      </Paper>

      {isLoading ? <LoadingState /> : (data?.items.length ?? 0) === 0 ? (
        <EmptyState message="No students found. Students appear here once admission records exist." />
      ) : (
        <Paper variant="outlined">
          <TableContainer>
            <Table size="small" sx={TABLE_HEAD_SX}>
              <TableHead>
                <TableRow>
                  <TableCell>Admission No</TableCell>
                  <TableCell>Student</TableCell>
                  <TableCell>Course / Class</TableCell>
                  <TableCell>Hostel</TableCell>
                  <TableCell>Cafeteria</TableCell>
                  <TableCell>Mess</TableCell>
                  <TableCell align="right">Deposits</TableCell>
                  <TableCell align="right">Expenses</TableCell>
                  <TableCell align="right">Paybacks</TableCell>
                  <TableCell align="right">Balance</TableCell>
                  <TableCell align="right">Outstanding</TableCell>
                  <TableCell>Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {(data?.items ?? []).map((s) => (
                  <TableRow key={`${s.student_id}-${s.admission_no}`} hover>
                    <TableCell>{s.admission_no ?? '—'}</TableCell>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>{s.name}</Typography>
                      {s.parent_name && <Typography variant="caption" color="text.secondary">{s.parent_name}{s.contact_number ? ` · ${s.contact_number}` : ''}</Typography>}
                    </TableCell>
                    <TableCell>{s.course_class ?? '—'}</TableCell>
                    <TableCell><Chip size="small" label={s.hostel_status} color={s.hostel_status === 'YES' ? 'success' : 'default'} variant="outlined" /></TableCell>
                    <TableCell><Chip size="small" label={s.cafeteria_status} color={s.cafeteria_status === 'YES' ? 'success' : 'default'} variant="outlined" /></TableCell>
                    <TableCell><Chip size="small" label={s.mess_status} color={s.mess_status === 'YES' ? 'success' : 'default'} variant="outlined" /></TableCell>
                    <TableCell align="right">{money(s.total_deposits)}</TableCell>
                    <TableCell align="right">{money(s.total_expenses)}</TableCell>
                    <TableCell align="right">{money(s.total_paybacks)}</TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700, color: s.balance < 0 ? 'error.main' : 'success.main' }}>{money(s.balance)}</TableCell>
                    <TableCell align="right">{s.outstanding_balance > 0 ? money(s.outstanding_balance) : '—'}</TableCell>
                    <TableCell>
                      <IconButton size="small" disabled={!s.student_id} onClick={() => setProfileId(s.student_id)} title="View profile">
                        <Eye size={16} />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          <TablePagination
            component="div"
            count={data?.total ?? 0}
            page={page}
            rowsPerPage={pageSize}
            onPageChange={(_, p) => setPage(p)}
            onRowsPerPageChange={(e) => { setPageSize(Number(e.target.value)); setPage(0) }}
            rowsPerPageOptions={[10, 25, 50, 100]}
          />
        </Paper>
      )}

      <StudentProfileDialog studentId={profileId} onClose={() => setProfileId(null)} canView={caps.canView} />
    </Box>
  )
}

function StudentProfileDialog({ studentId, onClose }: { studentId: string | null; onClose: () => void; canView?: boolean }) {
  const [tab, setTab] = useState(0)
  const { data, isLoading, error } = useSeStudentProfile(studentId)
  const tabs = ['Overview', 'Deposits', 'Cafeteria', 'Hostel', 'Mess', 'Paybacks'] as const

  return (
    <Dialog aria-labelledby="dialog-title-1" open={Boolean(studentId)} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle id="dialog-title-1" sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span>Student Profile</span>
        <IconButton size="small" onClick={onClose}><X size={18} /></IconButton>
      </DialogTitle>
      <DialogContent dividers>
        {isLoading ? <LoadingState /> : error ? <ErrorAlert message={errorMessage(error)} /> : data ? (
          <>
            <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mb: 2 }}>
              <Chip label={`Balance: ${money(data.student.balance)}`} color={data.student.balance < 0 ? 'error' : 'success'} />
              <Chip label={`Deposits: ${money(data.student.total_deposits)}`} variant="outlined" />
              <Chip label={`Expenses: ${money(data.student.total_expenses)}`} variant="outlined" />
              <Chip label={`Paybacks: ${money(data.student.total_paybacks)}`} variant="outlined" />
              <Chip label={`Mess present: ${data.student.mess_present_count ?? 0}`} variant="outlined" />
              <Chip label={`Hostel: ${data.student.hostel_status}`} variant="outlined" />
              <Chip label={`Cafeteria: ${data.student.cafeteria_status}`} variant="outlined" />
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              {data.student.name} · {data.student.admission_no ?? '—'}
              {data.student.parent_name ? ` · ${data.student.parent_name}` : ''}
              {data.student.contact_number ? ` · ${data.student.contact_number}` : ''}
            </Typography>
            <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto" sx={{ mb: 1.5 }}>
              {tabs.map((t) => <Tab key={t} label={t} />)}
            </Tabs>
            {tab === 0 && (
              <Typography variant="body2">
                Outstanding balance: <strong>{money(data.student.outstanding_balance)}</strong>.
                {' '}Open the Deposits / Cafeteria / Hostel / Mess / Paybacks tabs for full history.
              </Typography>
            )}
            {tab === 1 && (
              <MiniTable
                columns={['Receipt', 'Date', 'Category', 'Amount', 'Status']}
                rows={data.deposits.map((d) => [d.receipt_number, shortDate(d.payment_date), d.category_name, money(d.amount), d.status])}
              />
            )}
            {tab === 2 && <TxnRows rows={data.cafeteria} />}
            {tab === 3 && <TxnRows rows={data.hostel} />}
            {tab === 4 && <TxnRows rows={data.mess} />}
            {tab === 5 && (
              <MiniTable
                columns={['Refund No', 'Date', 'Category', 'Amount', 'Approval', 'Refund']}
                rows={data.paybacks.map((p) => [p.refund_no, shortDate(p.refund_date), p.refund_category, money(p.amount), p.approval_status, p.refund_status])}
              />
            )}
          </>
        ) : <Typography color="text.secondary">No profile available.</Typography>}
      </DialogContent>
    </Dialog>
  )
}

function MiniTable({ columns, rows }: { columns: string[]; rows: string[][] }) {
  if (rows.length === 0) return <Typography color="text.secondary" variant="body2">No records.</Typography>
  return (
    <Table size="small" sx={TABLE_HEAD_SX}>
      <TableHead><TableRow>{columns.map((c) => <TableCell key={c}>{c}</TableCell>)}</TableRow></TableHead>
      <TableBody>
        {rows.map((r, i) => (
          <TableRow key={i}>{r.map((cell, j) => <TableCell key={j}>{cell}</TableCell>)}</TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function TxnRows({ rows }: { rows: StudentProfile['transactions'] }) {
  return (
    <MiniTable
      columns={['Transaction No', 'Date', 'Category', 'Amount', 'Payment', 'Status']}
      rows={rows.map((t) => [t.transaction_no, shortDate(t.txn_date), t.category_name, money(t.amount), `${t.payment_mode} (${t.payment_status})`, t.status])}
    />
  )
}
