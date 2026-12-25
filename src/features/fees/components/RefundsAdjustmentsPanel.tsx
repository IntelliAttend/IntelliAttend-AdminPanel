import { Alert, Button, Card, Chip, MenuItem, Select, Stack, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs, TextField, Typography } from '@mui/material'
import { useState } from 'react'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import { useAdjustFee, useApproveAdjustment, useApproveRefund, useFeeAdjustments, useFeeAdvances, useFeeChanges, useFeeConcessions, useFeeRefunds, usePayRefund, useRejectAdjustment } from '../hooks/useFees'
import { formatCurrency } from '@shared/utils/currency'

const STATUS_COLOR: Record<string, 'success' | 'error' | 'warning'> = {
  approved: 'success', rejected: 'error', pending: 'warning',
}

const StatusBadge = ({ status }: { status?: string | null }) => {
  const value = status ?? 'pending'
  return <Chip size="small" label={value} color={STATUS_COLOR[value] ?? 'warning'} variant="outlined" />
}

export default function RefundsAdjustmentsPanel() {
  const [tab, setTab] = useState(0)
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined)
  const { data: refunds = [], isLoading: rLoading } = useFeeRefunds()
  const { data: adjustments = [], isLoading: aLoading } = useFeeAdjustments()
  const { data: changes = [] } = useFeeChanges(statusFilter)
  const { data: concessions = [] } = useFeeConcessions()
  const { data: advances = [] } = useFeeAdvances()
  const approveRefund = useApproveRefund()
  const payRefund = usePayRefund()
  const approveAdj = useApproveAdjustment()
  const rejectAdj = useRejectAdjustment()
  const adjustFee = useAdjustFee()
  const [waiver, setWaiver] = useState({ student_id: '', amount: '', kind: 'waiver', reason: '', academic_year: '2026-27' })
  const [msg, setMsg] = useState<string | null>(null)
  const run = async (fn: () => Promise<any>, ok: string) => { try { await fn(); setMsg(ok) } catch (e: any) { setMsg(`Failed: ${apiErrorDetail(e, 'request')}`) } }

  return (
    <Stack spacing={2}>
      {msg && <Alert severity={msg.includes('Failed') ? 'error' : 'success'} onClose={() => setMsg(null)}>{msg}</Alert>}
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto">
        <Tab label="Refunds" /><Tab label="Adjustments" /><Tab label="Fee Changes" /><Tab label="Waivers/Concessions" /><Tab label="Advances" />
      </Tabs>
      {tab === 0 && <Card sx={{ p: 2 }}>
        <Typography fontWeight={700} sx={{ mb: 1 }}>Refunds</Typography>
        <Table size="small"><TableHead><TableRow><TableCell>Student</TableCell><TableCell align="right">Amount</TableCell><TableCell>Status</TableCell><TableCell>Reason</TableCell><TableCell>Action</TableCell></TableRow></TableHead>
        <TableBody>{refunds.map((r: any) => (<TableRow key={r.id}><TableCell>{r.student_id}</TableCell><TableCell align="right">{formatCurrency(r.amount, r.currency_code ?? 'INR')}</TableCell><TableCell>{r.status}</TableCell><TableCell>{r.reason ?? '—'}</TableCell><TableCell>
          {r.status === 'requested' && <Button size="small" disabled={approveRefund.isPending} onClick={() => run(() => approveRefund.mutateAsync({ refundId: r.id }), 'Refund approved')}>Approve</Button>}
          {r.status === 'approved' && <Button size="small" disabled={payRefund.isPending} onClick={() => run(() => payRefund.mutateAsync({ refundId: r.id }), 'Refund paid')}>Mark paid</Button>}
        </TableCell></TableRow>))}
        {!rLoading && refunds.length === 0 && <TableRow><TableCell colSpan={5}><Typography color="text.secondary" sx={{ py: 2 }}>No refunds.</Typography></TableCell></TableRow>}</TableBody></Table>
      </Card>}
      {tab === 1 && <Card sx={{ p: 2 }}>
        <Typography fontWeight={700} sx={{ mb: 1 }}>Adjustments</Typography>
        <Table size="small"><TableHead><TableRow><TableCell>Student</TableCell><TableCell>Kind</TableCell><TableCell align="right">Amount</TableCell><TableCell>Status</TableCell><TableCell>Reason</TableCell><TableCell>Action</TableCell></TableRow></TableHead>
        <TableBody>{adjustments.map((a: any) => (<TableRow key={a.id}><TableCell>{a.student_id}</TableCell><TableCell>{a.kind}</TableCell><TableCell align="right">{formatCurrency(a.amount, a.currency_code ?? 'INR')}</TableCell><TableCell><StatusBadge status={a.status} /></TableCell><TableCell>{a.reason ?? '���'}</TableCell><TableCell><Button size="small" disabled={!!a.approved_at || approveAdj.isPending} onClick={() => run(() => approveAdj.mutateAsync({ adjustmentId: a.id }), 'Adjustment approved')}>Approve</Button><Button size="small" color="error" disabled={!!a.approved_at || rejectAdj.isPending} onClick={() => run(() => rejectAdj.mutateAsync({ adjustmentId: a.id, reason: 'Rejected from adjustments panel' }), 'Adjustment rejected')}>Reject</Button></TableCell></TableRow>))}
        {!aLoading && adjustments.length === 0 && <TableRow><TableCell colSpan={6}><Typography color="text.secondary" sx={{ py: 2 }}>No adjustments.</Typography></TableCell></TableRow>}</TableBody></Table>
      </Card>}
      {tab === 2 && <Card sx={{ p: 2 }}>
        <Stack direction="row" spacing={1} sx={{ mb: 1 }}><Typography fontWeight={700}>Fee changes</Typography><Button size="small" variant={!statusFilter ? 'contained' : 'outlined'} onClick={() => setStatusFilter(undefined)}>All</Button><Button size="small" variant={statusFilter==='pending' ? 'contained' : 'outlined'} onClick={() => setStatusFilter('pending')}>Pending</Button><Button size="small" variant={statusFilter==='approved' ? 'contained' : 'outlined'} onClick={() => setStatusFilter('approved')}>Approved</Button></Stack>
        <Table size="small"><TableHead><TableRow><TableCell>Student</TableCell><TableCell>Kind</TableCell><TableCell align="right">Amount</TableCell><TableCell>Status</TableCell><TableCell>Action</TableCell></TableRow></TableHead>
        <TableBody>{changes.map((a: any) => (<TableRow key={a.id}><TableCell>{a.student_id}</TableCell><TableCell>{a.kind}</TableCell><TableCell align="right">{formatCurrency(a.amount, a.currency_code ?? 'INR')}</TableCell><TableCell><StatusBadge status={a.status} /></TableCell><TableCell><Button size="small" disabled={!!a.approved_at} onClick={() => run(() => approveAdj.mutateAsync({ adjustmentId: a.id }), 'Approved')}>Approve</Button></TableCell></TableRow>))}
        {changes.length === 0 && <TableRow><TableCell colSpan={5}><Typography color="text.secondary" sx={{ py: 2 }}>No fee changes.</Typography></TableCell></TableRow>}</TableBody></Table>
      </Card>}
      {tab === 3 && <Card sx={{ p: 2 }}><Typography fontWeight={700} sx={{ mb: 1 }}>Waivers / Concessions</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 2 }} flexWrap="wrap">
          <TextField size="small" label="Student ID" value={waiver.student_id} onChange={e => setWaiver({ ...waiver, student_id: e.target.value })} />
          <TextField size="small" type="number" label="Amount" value={waiver.amount} onChange={e => setWaiver({ ...waiver, amount: e.target.value })} />
          <Select size="small" value={waiver.kind} onChange={e => setWaiver({ ...waiver, kind: e.target.value })}>
            <MenuItem value="waiver">Waiver</MenuItem>
            <MenuItem value="concession">Concession</MenuItem>
          </Select>
          <TextField size="small" label="Academic year" value={waiver.academic_year} onChange={e => setWaiver({ ...waiver, academic_year: e.target.value })} />
          <TextField size="small" label="Reason" value={waiver.reason} onChange={e => setWaiver({ ...waiver, reason: e.target.value })} />
          <Button size="small" variant="contained" disabled={adjustFee.isPending || !waiver.student_id || !waiver.amount} onClick={() => run(() => adjustFee.mutateAsync({ student_id: waiver.student_id, amount: Number(waiver.amount), kind: waiver.kind as 'waiver', academic_year: waiver.academic_year, reason: waiver.reason || undefined }), 'Waiver recorded')}>Create</Button>
        </Stack>
        <Table size="small"><TableHead><TableRow><TableCell>Student</TableCell><TableCell>Kind</TableCell><TableCell align="right">Amount</TableCell><TableCell>Reason</TableCell><TableCell>Status</TableCell></TableRow></TableHead>
        <TableBody>{concessions.map((a: any) => (<TableRow key={a.id}><TableCell>{a.student_id}</TableCell><TableCell>{a.kind}</TableCell><TableCell align="right">{formatCurrency(a.amount, a.currency_code ?? 'INR')}</TableCell><TableCell>{a.reason ?? '���'}</TableCell><TableCell><StatusBadge status={a.status} /></TableCell></TableRow>))}
        {concessions.length === 0 && <TableRow><TableCell colSpan={5}><Typography color="text.secondary" sx={{ py: 2 }}>No waivers/concessions.</Typography></TableCell></TableRow>}</TableBody></Table>
      </Card>}
      {tab === 4 && <Card sx={{ p: 2 }}><Typography fontWeight={700} sx={{ mb: 1 }}>Advances</Typography>
        <Table size="small"><TableHead><TableRow><TableCell>Student</TableCell><TableCell>Kind</TableCell><TableCell align="right">Amount</TableCell><TableCell>Reason</TableCell><TableCell>Status</TableCell></TableRow></TableHead>
        <TableBody>{advances.map((a: any) => (<TableRow key={a.id}><TableCell>{a.student_id}</TableCell><TableCell>{a.kind}</TableCell><TableCell align="right">{formatCurrency(a.amount, a.currency_code ?? 'INR')}</TableCell><TableCell>{a.reason ?? '���'}</TableCell><TableCell><StatusBadge status={a.status} /></TableCell></TableRow>))}
        {advances.length === 0 && <TableRow><TableCell colSpan={5}><Typography color="text.secondary" sx={{ py: 2 }}>No advances.</Typography></TableCell></TableRow>}</TableBody></Table>
      </Card>}
    </Stack>
  )
}
