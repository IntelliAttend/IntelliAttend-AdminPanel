import { Box, Button, Card, Grid, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material'
import { useState } from 'react'
import apiClient from '@config/apiClient'
import { formatCurrency } from '@shared/utils/currency'
import { useBranchCollection, useCollectionRows, useCollectionSummary, useDebtAnalysis, useDuesProjection, useDuesSummary, useStudentFeeStructureReport, useStudentTransactionsReport } from '../hooks/useFees'

const REMAINING = [
  '4.1 Collection reports: exact SKOOL4U daily format2/session layout; session/campus-shift model',
  '4.2 Online collection: real payment gateway, webhook signature/idempotency, reconciliation/settlement state machine (stubs only)',
  '4.3 Class-wise/special group structure management (apply-group added; special-group allotment model pending)',
  '4.4 Fee changes: dedicated change-request workflow beyond adjustment approve/reject',
  '4.5 Waiver/advance: dedicated waiver workflow/advance ledger semantics (approve/reject + lists added)',
  '4.6 Duplicate print: single/bulk print + selection UI added; branded template pending',
  '4.7 Intimation/tax certificate HTML endpoints added; full report-engine/templates pending',
  '4.8 Branch-wise aggregation uses campus_id; full multi-branch hierarchy/report pending',
  '4.9 Student structure/transaction report endpoints + lookup UI added; dedicated screens pending',
]

export default function FeeReportsPanel() {
  const [dateFrom, setDateFrom] = useState('')
  const [dateTo, setDateTo] = useState('')
  const [groupBy, setGroupBy] = useState('day')
  const [studentId, setStudentId] = useState('')
  const { data: col, refetch } = useCollectionSummary(dateFrom || undefined, dateTo || undefined, groupBy)
  const { data: rows = [] } = useCollectionRows(dateFrom || undefined, dateTo || undefined)
  const { data: dues } = useDuesSummary()
  const { data: debt } = useDebtAnalysis()
  const { data: proj } = useDuesProjection()
  const { data: branch } = useBranchCollection()
  const { data: structureRpt } = useStudentFeeStructureReport(studentId)
  const { data: txRpt } = useStudentTransactionsReport(studentId)

  // Authenticated fetch: a bare window.open carries no Authorization header.
  const openReport = async (path: string) => {
    try {
      const res = await apiClient.get(path, { responseType: 'text' })
      const w = window.open('', '_blank')
      if (w) { w.document.write(String(res.data)); w.document.close() }
    } catch {
      console.error('Report fetch failed')
    }
  }

  return (
    <Stack spacing={2}>
      <Card sx={{ p: 2 }}>
        <Typography fontWeight={700} sx={{ mb: 1 }}>Collection reports</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 2 }}>
          <TextField size="small" label="From (ISO)" value={dateFrom} onChange={e => setDateFrom(e.target.value)} />
          <TextField size="small" label="To (ISO)" value={dateTo} onChange={e => setDateTo(e.target.value)} />
          <TextField size="small" label="Group by" value={groupBy} onChange={e => setGroupBy(e.target.value)} />
          <Button variant="outlined" onClick={() => refetch()}>Refresh</Button>
        </Stack>
        <Typography variant="body2">Total: {col?.total ?? 0} -À Receipts: {col?.count ?? 0}</Typography>
        <Box sx={{ maxHeight: 180, overflow: 'auto' }}><Table size="small"><TableHead><TableRow><TableCell>Number</TableCell><TableCell>Student</TableCell><TableCell align="right">Amount</TableCell><TableCell>Mode</TableCell><TableCell>Date</TableCell></TableRow></TableHead>
          <TableBody>{rows.slice(0, 40).map((r: any) => <TableRow key={r.id}><TableCell>{r.number}</TableCell><TableCell>{r.student_id}</TableCell><TableCell align="right">{formatCurrency(r.amount, r.currency_code ?? 'INR')}</TableCell><TableCell>{r.mode}</TableCell><TableCell>{r.received_at ? new Date(r.received_at).toLocaleString() : 'ÔÇö'}</TableCell></TableRow>)}</TableBody></Table></Box>
      </Card>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 4 }}><Card sx={{ p: 2 }}><Typography fontWeight={700}>Dues summary</Typography><Typography variant="body2">Students: {dues?.students ?? 0}</Typography><Typography variant="body2">Agreed: {dues?.agreed ?? 0}</Typography><Typography variant="body2">Paid: {dues?.paid ?? 0}</Typography><Typography variant="body2">Due: {dues?.due ?? 0}</Typography></Card></Grid>
        <Grid size={{ xs: 12, md: 4 }}><Card sx={{ p: 2 }}><Typography fontWeight={700}>Debt / projection</Typography><Typography variant="body2">With due: {debt?.total_students_with_due ?? 0}</Typography><Typography variant="body2">Total due: {debt?.total_due ?? 0}</Typography><Typography variant="body2">Collection rate: {proj?.collection_rate ?? 0}%</Typography>{Object.entries(debt?.buckets ?? {}).map(([k,v]: any) => <Typography key={k} variant="body2">{k}: {v}</Typography>)}</Card></Grid>
        <Grid size={{ xs: 12, md: 4 }}><Card sx={{ p: 2 }}><Typography fontWeight={700}>Branch/campus collection</Typography>{Object.entries(branch?.by_branch ?? {}).map(([k,v]: any) => <Typography key={k} variant="body2">{k}: {v}</Typography>)}{Object.keys(branch?.by_branch ?? {}).length === 0 && <Typography variant="body2" color="text.secondary">No data.</Typography>}</Card></Grid>
      </Grid>
      <Card sx={{ p: 2 }}>
        <Typography fontWeight={700} sx={{ mb: 1 }}>Student fee reports</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 1 }}>
          <TextField size="small" label="Student ID" value={studentId} onChange={e => setStudentId(e.target.value)} />
          <Button size="small" variant="outlined" disabled={!studentId} onClick={() => void openReport(`/api/v1/fees/reports/intimation/${studentId}`)}>Intimation</Button>
          <Button size="small" variant="outlined" disabled={!studentId} onClick={() => void openReport(`/api/v1/fees/reports/tax-certificate/${studentId}`)}>Tax certificate</Button>
        </Stack>
        {studentId && <Grid container spacing={2}><Grid size={{ xs: 12, md: 6 }}><Typography variant="subtitle2">Structure/ledger</Typography><Typography variant="body2">Agreements: {structureRpt?.agreements?.length ?? 0}</Typography><Typography variant="body2">Lines: {structureRpt?.lines?.length ?? 0}</Typography><Typography variant="body2">Due: {structureRpt?.totals?.due ?? 0}</Typography></Grid><Grid size={{ xs: 12, md: 6 }}><Typography variant="subtitle2">Transactions</Typography><Typography variant="body2">Receipts: {txRpt?.ledger?.receipts?.length ?? 0}</Typography><Typography variant="body2">Adjustments: {txRpt?.adjustments?.length ?? 0}</Typography><Typography variant="body2">Refunds: {txRpt?.refunds?.length ?? 0}</Typography></Grid></Grid>}
      </Card>
      <Card sx={{ p: 2 }}><Typography fontWeight={700} sx={{ mb: 1 }}>Remaining SKOOL4U gaps</Typography>{REMAINING.map((t, i) => <Typography key={i} variant="body2" sx={{ mb: 0.5 }}>ÔÇó {t}</Typography>)}</Card>
    </Stack>
  )
}
