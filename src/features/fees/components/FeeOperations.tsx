import { useState } from 'react'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import { Alert, Button, Card, MenuItem, Select, Stack, TextField, Typography } from '@mui/material'
import { useApplyFeeStructure, useApplyStructureGroup, useAdjustFee, useApproveAdjustment, usePayRefund, useRolloverFees } from '../hooks/useFees'
import { usePrograms } from '../../structure/api/useStructure'
import { useTerminology } from '@hooks/useTerminology'

export default function FeeOperations() {
  const apply = useApplyFeeStructure()
  const adjust = useAdjustFee()
  const approveAdj = useApproveAdjustment()
  const payRefund = usePayRefund()
  const rollover = useRolloverFees()
  const applyGroup = useApplyStructureGroup()
  const { data: programs = [] } = usePrograms()
  const t = useTerminology()
  const [msg, setMsg] = useState<string | null>(null)
  const [applyForm, setApplyForm] = useState({ studentId: '', structureCode: '', academicYear: '' })
  const [adj, setAdj] = useState({ student_id: '', amount: '', kind: 'credit' as 'credit' | 'debit', reason: '' })
  const [adjId, setAdjId] = useState('')
  const [refundId, setRefundId] = useState('')
  const [roll, setRoll] = useState({ from_year: '', to_year: '', structure_code: '' })
  const [grp, setGrp] = useState({ structure_code: '', academic_year: '', program_id: '', section_id: '', year: '' })

  const run = async (fn: () => Promise<any>, ok: string) => {
    setMsg(null)
    try { await fn(); setMsg(ok) } catch (e: any) { setMsg(apiErrorDetail(e, 'Operation failed')) }
  }

  return (
    <Stack spacing={2}>
      {msg && <Alert severity={msg.includes('failed') || msg.includes('Failed') ? 'error' : 'success'}>{msg}</Alert>}
      <Card sx={{ p: 2 }}>
        <Typography fontWeight={700} sx={{ mb: 1 }}>Apply structure to student</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <TextField size="small" label="Student ID" value={applyForm.studentId} onChange={e => setApplyForm({ ...applyForm, studentId: e.target.value })} />
          <TextField size="small" label="Structure code" value={applyForm.structureCode} onChange={e => setApplyForm({ ...applyForm, structureCode: e.target.value })} />
          <TextField size="small" label="Academic year" value={applyForm.academicYear} onChange={e => setApplyForm({ ...applyForm, academicYear: e.target.value })} />
          <Button variant="contained" disabled={apply.isPending} onClick={() => run(() => apply.mutateAsync({ studentId: applyForm.studentId, structureCode: applyForm.structureCode, academicYear: applyForm.academicYear || undefined }), 'Structure applied')}>Apply</Button>
        </Stack>
      </Card>
      <Card sx={{ p: 2 }}>
        <Typography fontWeight={700} sx={{ mb: 1 }}>Adjustment</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} flexWrap="wrap">
          <TextField size="small" label="Student ID" value={adj.student_id} onChange={e => setAdj({ ...adj, student_id: e.target.value })} />
          <TextField size="small" label="Amount" type="number" value={adj.amount} onChange={e => setAdj({ ...adj, amount: e.target.value })} />
          <TextField size="small" label="Kind (credit/debit)" value={adj.kind} onChange={e => setAdj({ ...adj, kind: e.target.value as any })} />
          <TextField size="small" label="Reason" value={adj.reason} onChange={e => setAdj({ ...adj, reason: e.target.value })} />
          <Button variant="contained" disabled={adjust.isPending} onClick={() => run(() => adjust.mutateAsync({ student_id: adj.student_id, amount: Number(adj.amount), kind: adj.kind, reason: adj.reason || null }), 'Adjustment created')}>Create</Button>
        </Stack>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mt: 1 }}>
          <TextField size="small" label="Adjustment ID to approve" value={adjId} onChange={e => setAdjId(e.target.value)} />
          <Button variant="outlined" disabled={approveAdj.isPending} onClick={() => run(() => approveAdj.mutateAsync({ adjustmentId: adjId }), 'Adjustment approved')}>Approve</Button>
        </Stack>
      </Card>
      <Card sx={{ p: 2 }}>
        <Typography fontWeight={700} sx={{ mb: 1 }}>Refund payout</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <TextField size="small" label="Refund ID" value={refundId} onChange={e => setRefundId(e.target.value)} />
          <Button variant="contained" disabled={payRefund.isPending} onClick={() => run(() => payRefund.mutateAsync({ refundId }), 'Refund marked paid')}>Mark paid</Button>
        </Stack>
      </Card>
      <Card sx={{ p: 2 }}>
        <Typography fontWeight={700} sx={{ mb: 1 }}>Rollover</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
          <TextField size="small" label="From year" value={roll.from_year} onChange={e => setRoll({ ...roll, from_year: e.target.value })} />
          <TextField size="small" label="To year" value={roll.to_year} onChange={e => setRoll({ ...roll, to_year: e.target.value })} />
          <TextField size="small" label="Structure code" value={roll.structure_code} onChange={e => setRoll({ ...roll, structure_code: e.target.value })} />
          <Button variant="contained" disabled={rollover.isPending} onClick={() => run(() => rollover.mutateAsync(roll), 'Rollover completed')}>Run</Button>
        </Stack>
      </Card>
      <Card sx={{ p: 2 }}>
        <Typography fontWeight={700} sx={{ mb: 1 }}>Class-wise / group apply</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} flexWrap="wrap">
          <TextField size="small" label="Structure code" value={grp.structure_code} onChange={e => setGrp({ ...grp, structure_code: e.target.value })} />
          <TextField size="small" label="Academic year" value={grp.academic_year} onChange={e => setGrp({ ...grp, academic_year: e.target.value })} />
          <Select size="small" value={grp.program_id || ''} onChange={e => setGrp({ ...grp, program_id: e.target.value })} sx={{ minWidth: 180 }}>
            <MenuItem value="">All {t.programs.toLowerCase()}</MenuItem>
            {programs.map(p => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
          </Select>
          <TextField size="small" label="Section ID" value={grp.section_id} onChange={e => setGrp({ ...grp, section_id: e.target.value })} />
          <TextField size="small" label="Year" value={grp.year} onChange={e => setGrp({ ...grp, year: e.target.value })} />
          <Button variant="contained" disabled={applyGroup.isPending} onClick={() => run(() => applyGroup.mutateAsync({ structure_code: grp.structure_code, academic_year: grp.academic_year || undefined, program_id: grp.program_id || undefined, section_id: grp.section_id || undefined, year: grp.year ? Number(grp.year) : undefined }), 'Group apply completed')}>Apply</Button>
        </Stack>
      </Card>
    </Stack>
  )
}
