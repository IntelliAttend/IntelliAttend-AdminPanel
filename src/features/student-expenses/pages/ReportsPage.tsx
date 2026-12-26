import { useMemo, useState } from 'react'
import {
  Box,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  Tab,
  TextField,
  Typography,
} from '@mui/material'
import { studentExpensesApi, openBlob, saveBlob } from '../api'
import { useSeCapabilities, useSeConfig, useSeReport , useDefaultDates } from '../hooks/useStudentExpenses'
import {
  DateRangeFields,
  EmptyState,
  ErrorAlert,
  ExportButtons,
  LoadingState,
  RefreshButton,
} from '../components/SeUi'
import {
  PageHeader,
} from '@features/accounts/components/AccountsUi'
import { money, errorMessage, TABLE_HEAD_SX } from '../utils/format'


const REPORTS = [
  { key: 'student_expenses', label: 'Student Expenses Report' },
  { key: 'monthly', label: 'Monthly Summary' },
  { key: 'mess_attendance', label: 'Mess Attendance Report' },
] as const

type ReportKey = (typeof REPORTS)[number]['key']

export default function ReportsPage({ initialTab = 0 }: { initialTab?: number }) {
  const caps = useSeCapabilities()
  const config = useSeConfig()
  const { from, to, setFrom, setTo } = useDefaultDates()
  const [tab, setTab] = useState(initialTab)
  const [studentId, setStudentId] = useState('')

  const reportKey = REPORTS[tab].key as ReportKey
  const filters = useMemo(
    () => ({ date_from: from, date_to: to, student_id: studentId || undefined }),
    [from, to, studentId],
  )
  const { data, isLoading, isFetching, error, refetch } = useSeReport(reportKey, filters, caps.canViewReports)

  const fmt = (key: string, value: string | number | null | undefined) => {
    if (value === null || value === undefined || value === '') return '—'
    if (typeof value === 'number') {
      return ['percentage'].includes(key) ? `${value}%` : money(value)
    }
    return String(value)
  }

  return (
    <Box>
      <PageHeader
        title="Student Expenses Reports"
        subtitle="Student expenses, monthly summary and mess attendance"
        actions={
          <Stack direction="row" spacing={1} alignItems="center">
            <ExportButtons
              canExport={caps.canExportReports}
              onExcel={async () => saveBlob(await studentExpensesApi.exportReport(reportKey, 'excel', filters), `student-expenses-${reportKey}.xlsx`)}
              onPdf={async () => saveBlob(await studentExpensesApi.exportReport(reportKey, 'pdf', filters), `student-expenses-${reportKey}.pdf`)}
              onPrint={async () => openBlob(await studentExpensesApi.exportReport(reportKey, 'pdf', filters))}
            />
            <RefreshButton onRefresh={() => void refetch()} busy={isFetching} />
          </Stack>
        }
      />
      <ErrorAlert message={error ? errorMessage(error) : null} />
      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
          {REPORTS.map((r) => <Tab key={r.key} label={r.label} />)}
        </Tabs>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} flexWrap="wrap">
          <DateRangeFields from={from} to={to} onFrom={setFrom} onTo={setTo} />
          <TextField select label="Student" size="small" value={studentId} onChange={(e) => setStudentId(e.target.value)} sx={{ minWidth: 260 }}>
            <MenuItem value="">All Students</MenuItem>
            {(config.data?.students ?? []).map((s) => (
              <MenuItem key={s.student_id} value={s.student_id}>{s.name}{s.admission_no ? ` (${s.admission_no})` : ''}</MenuItem>
            ))}
          </TextField>
        </Stack>
      </Paper>

      {!caps.canViewReports ? (
        <EmptyState message="You do not have the report view capability." />
      ) : isLoading ? (
        <LoadingState />
      ) : !data || data.rows.length === 0 ? (
        <EmptyState message="No records for the selected report and period." />
      ) : (
        <Paper variant="outlined">
          <TableContainer>
            <Table size="small" sx={TABLE_HEAD_SX}>
              <TableHead>
                <TableRow>
                  {data.columns.map((c) => (
                    <TableCell key={c.key} align={typeof data.rows[0]?.[c.key] === 'number' ? 'right' : 'left'}>{c.label}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {data.rows.map((row, index) => (
                  <TableRow key={index} hover>
                    {data.columns.map((c) => (
                      <TableCell key={c.key} align={typeof row[c.key] === 'number' ? 'right' : 'left'} sx={{ fontWeight: c.key === 'balance' || c.key === 'net' ? 700 : undefined }}>
                        {fmt(c.key, row[c.key])}
                      </TableCell>
                    ))}
                  </TableRow>
                ))}
                {Object.keys(data.totals).length > 0 && (
                  <TableRow sx={{ bgcolor: 'action.hover' }}>
                    {data.columns.map((c, idx) => (
                      <TableCell key={c.key} align={typeof data.rows[0]?.[c.key] === 'number' ? 'right' : 'left'} sx={{ fontWeight: 800 }}>
                        {idx === 0 ? `TOTAL (${data.total_rows})` : data.totals[c.key] != null ? fmt(c.key, data.totals[c.key]) : '—'}
                      </TableCell>
                    ))}
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
          <Typography variant="body2" sx={{ px: 2, py: 1.5 }}>
            {REPORTS[tab].label} · {data.date_from} to {data.date_to} · {data.total_rows} record(s). Cancelled / rejected entries are excluded from balances.
          </Typography>
        </Paper>
      )}
    </Box>
  )
}
