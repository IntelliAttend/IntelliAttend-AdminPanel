import { Alert, Button, Card, Stack, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs, Typography } from '@mui/material'
import { useState } from 'react'
import { useApproveAdjustment, useFeeAdjustments, useFeeAdvances, useFeeChanges, useFeeConcessions, useFeeRefunds, usePayRefund } from '../hooks/useFees'
import { formatCurrency } from '@shared/utils/currency'

export default function RefundsAdjustmentsPanel() {
  const [tab, setTab] = useState(0)
  const [statusFilter, setStatusFilter] = useState<string | undefined>(undefined)
  const { data: refunds = [], isLoading: rLoading } = useFeeRefunds()
  const { data: adjustments = [], isLoading: aLoading } = useFeeAdjustments()
  const { data: changes = [] } = useFeeChanges(statusFilter)
  const { data: concessions = [] } = useFeeConcessions()
  const { data: advances = [] } = useFeeAdvances()
  const payRefund = usePayRefund()
  const approveAdj = useApproveAdjustment()
  const [msg, setMsg] = useState<string | null>(null)
  const run = async (fn: () => Promise<any>, ok: string) => { try { await fn(); setMsg(ok) } catch (e: any) { setMsg(e?.response?.data?.detail ?? 'Failed') } }

  return (
    <Stack spacing={2}>
      {msg && <Alert severity={msg.includes('Failed') ? 'error' : 'success'} onClose={() => setMsg(null)}>{msg}</Alert>}
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto">
        <Tab label="Refunds" /><Tab label="Adjustments" /><Tab label="Fee Changes" /><Tab label="Waivers/Concessions" /><Tab label="Advances" />
      </Tabs>
      {tab === 0 && <Card sx={{ p: 2 }}>
        <Typography fontWeight={700} sx={{ mb: 1 }}>Refunds</Typography>
        <Table size="small"><TableHead><TableRow><TableCell>Student</TableCell><TableCell align="right">Amount</TableCell><TableCell>Status</TableCell><TableCell>Reason</TableCell><TableCell>Action</TableCell></TableRow></TableHead>
        <TableBody>{refunds.map((r: any) => (<TableRow key={r.id}><TableCell>{r.student_id}</TableCell><TableCell align="right">{formatCurrency(r.amount)}</TableCell><TableCell>{r.status}</TableCell><TableCell>{r.reason ?? 'ÔÇö'}</TableCell><TableCell><Button size="small" disabled={r.status === 'paid' || payRefund.isPending} onClick={() => run(() => payRefund.mutateAsync({ refundId: r.id }), 'Refund paid')}>Mark paid</Button></TableCell></TableRow>))}
        {!rLoading && refunds.length === 0 && <TableRow><TableCell colSpan={5}><Typography color="text.secondary" sx={{ py: 2 }}>No refunds.</Typography></TableCell></TableRow>}</TableBody></Table>
      </Card>}
      {tab === 1 && <Card sx={{ p: 2 }}>
        <Typography fontWeight={700} sx={{ mb: 1 }}>Adjustments</Typography>
        <Table size="small"><TableHead><TableRow><TableCell>Student</TableCell><TableCell>Kind</TableCell><TableCell align="right">Amount</TableCell><TableCell>Approved</TableCell><TableCell>Reason</TableCell><TableCell>Action</TableCell></TableRow></TableHead>
        <TableBody>{adjustments.map((a: any) => (<TableRow key={a.id}><TableCell>{a.student_id}</TableCell><TableCell>{a.kind}</TableCell><TableCell align="right">{formatCurrency(a.amount)}</TableCell><TableCell>{a.approved_at ? 'Yes' : 'No'}</TableCell><TableCell>{a.reason ?? 'ÔÇö'}</TableCell><TableCell><Button size="small" disabled={!!a.approved_at || approveAdj.isPending} onClick={() => run(() => approveAdj.mutateAsync({ adjustmentId: a.id }), 'Adjustment approved')}>Approve</Button></TableCell></TableRow>))}
        {!aLoading && adjustments.length === 0 && <TableRow><TableCell colSpan={6}><Typography color="text.secondary" sx={{ py: 2 }}>No adjustments.</Typography></TableCell></TableRow>}</TableBody></Table>
      </Card>}
      {tab === 2 && <Card sx={{ p: 2 }}>
        <Stack direction="row" spacing={1} sx={{ mb: 1 }}><Typography fontWeight={700}>Fee changes</Typography><Button size="small" variant={!statusFilter ? 'contained' : 'outlined'} onClick={() => setStatusFilter(undefined)}>All</Button><Button size="small" variant={statusFilter==='pending' ? 'contained' : 'outlined'} onClick={() => setStatusFilter('pending')}>Pending</Button><Button size="small" variant={statusFilter==='approved' ? 'contained' : 'outlined'} onClick={() => setStatusFilter('approved')}>Approved</Button></Stack>
        <Table size="small"><TableHead><TableRow><TableCell>Student</TableCell><TableCell>Kind</TableCell><TableCell align="right">Amount</TableCell><TableCell>Status</TableCell><TableCell>Action</TableCell></TableRow></TableHead>
        <TableBody>{changes.map((a: any) => (<TableRow key={a.id}><TableCell>{a.student_id}</TableCell><TableCell>{a.kind}</TableCell><TableCell align="right">{formatCurrency(a.amount)}</TableCell><TableCell>{a.approved_at ? 'approved' : 'pending'}</TableCell><TableCell><Button size="small" disabled={!!a.approved_at} onClick={() => run(() => approveAdj.mutateAsync({ adjustmentId: a.id }), 'Approved')}>Approve</Button></TableCell></TableRow>))}
        {changes.length === 0 && <TableRow><TableCell colSpan={5}><Typography color="text.secondary" sx={{ py: 2 }}>No fee changes.</Typography></TableCell></TableRow>}</TableBody></Table>
      </Card>}
      {tab === 3 && <Card sx={{ p: 2 }}><Typography fontWeight={700} sx={{ mb: 1 }}>Waivers / Concessions</Typography>
        <Table size="small"><TableHead><TableRow><TableCell>Student</TableCell><TableCell>Kind</TableCell><TableCell align="right">Amount</TableCell><TableCell>Reason</TableCell><TableCell>Approved</TableCell></TableRow></TableHead>
        <TableBody>{concessions.map((a: any) => (<TableRow key={a.id}><TableCell>{a.student_id}</TableCell><TableCell>{a.kind}</TableCell><TableCell align="right">{formatCurrency(a.amount)}</TableCell><TableCell>{a.reason ?? 'ÔÇö'}</TableCell><TableCell>{a.approved_at ? 'Yes' : 'No'}</TableCell></TableRow>))}
        {concessions.length === 0 && <TableRow><TableCell colSpan={5}><Typography color="text.secondary" sx={{ py: 2 }}>No waivers/concessions.</Typography></TableCell></TableRow>}</TableBody></Table>
      </Card>}
      {tab === 4 && <Card sx={{ p: 2 }}><Typography fontWeight={700} sx={{ mb: 1 }}>Advances</Typography>
        <Table size="small"><TableHead><TableRow><TableCell>Student</TableCell><TableCell>Kind</TableCell><TableCell align="right">Amount</TableCell><TableCell>Reason</TableCell><TableCell>Approved</TableCell></TableRow></TableHead>
        <TableBody>{advances.map((a: any) => (<TableRow key={a.id}><TableCell>{a.student_id}</TableCell><TableCell>{a.kind}</TableCell><TableCell align="right">{formatCurrency(a.amount)}</TableCell><TableCell>{a.reason ?? 'ÔÇö'}</TableCell><TableCell>{a.approved_at ? 'Yes' : 'No'}</TableCell></TableRow>))}
        {advances.length === 0 && <TableRow><TableCell colSpan={5}><Typography color="text.secondary" sx={{ py: 2 }}>No advances.</Typography></TableCell></TableRow>}</TableBody></Table>
      </Card>}
    </Stack>
  )
}
