import { useState } from 'react'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import { Alert, Button, Card, Checkbox, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material'
import { useCancelReceipt, useFeeReceipts, useReactivateReceipt } from '../hooks/useFees'
import apiClient from '@config/apiClient'
import { formatCurrency } from '@shared/utils/currency'

export default function ReceiptsPanel() {
  const [number, setNumber] = useState('')
  const [studentId, setStudentId] = useState('')
  const [includeCancelled, setIncludeCancelled] = useState(false)
  const [selected, setSelected] = useState<Record<string, boolean>>({})
  const { data: rows = [], isLoading, isError } = useFeeReceipts({ number: number || undefined, studentId: studentId || undefined, includeCancelled })
  const cancelReceipt = useCancelReceipt()
  const reactivateReceipt = useReactivateReceipt()
  const [msg, setMsg] = useState<string | null>(null)
  const selectedIds = rows.filter((r: any) => selected[r.id]).map((r: any) => r.id)

  const bulkPrint = async (ids: string[]) => {
    try {
      const res = await apiClient.post('/api/v1/fees/receipts/bulk-print', { receipt_ids: ids }, { responseType: 'text' })
      const w = window.open('', '_blank'); if (w) { w.document.write(res.data as string); w.document.close() }
    } catch (e: any) { setMsg(apiErrorDetail(e, 'Failed')) }
  }

  return (
    <Stack spacing={2}>
      {msg && <Alert severity={msg.includes('Failed') ? 'error' : 'success'} onClose={() => setMsg(null)}>{msg}</Alert>}
      <Card sx={{ p: 2 }}>
        <Typography fontWeight={700} sx={{ mb: 1 }}>Receipt search / list</Typography>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 2 }}>
          <TextField size="small" label="Receipt number" value={number} onChange={e => setNumber(e.target.value)} />
          <TextField size="small" label="Student ID" value={studentId} onChange={e => setStudentId(e.target.value)} />
          <Button size="small" variant={includeCancelled ? 'contained' : 'outlined'} onClick={() => setIncludeCancelled(v => !v)}>{includeCancelled ? 'Including cancelled' : 'Show cancelled'}</Button>
          <Button size="small" variant="outlined" disabled={selectedIds.length === 0} onClick={() => bulkPrint(selectedIds)}>Print selected ({selectedIds.length})</Button>
          <Button size="small" variant="outlined" disabled={rows.length === 0} onClick={() => bulkPrint(rows.map((r: any) => r.id))}>Bulk print visible</Button>
        </Stack>
        {isLoading && <Typography>Loading...</Typography>}
        {isError && <Typography color="error">Failed to load receipts.</Typography>}
        <Table size="small">
          <TableHead><TableRow><TableCell padding="checkbox"></TableCell><TableCell>Number</TableCell><TableCell>Student</TableCell><TableCell align="right">Amount</TableCell><TableCell>Mode</TableCell><TableCell>Date</TableCell><TableCell>Action</TableCell></TableRow></TableHead>
          <TableBody>
            {rows.map((r: any) => (
              <TableRow key={r.id} sx={{ opacity: r.cancelled_at ? 0.6 : 1 }}>
                <TableCell padding="checkbox"><Checkbox size="small" checked={!!selected[r.id]} onChange={e => setSelected(s => ({ ...s, [r.id]: e.target.checked }))} /></TableCell>
                <TableCell>{r.number}</TableCell><TableCell>{r.student_id}</TableCell><TableCell align="right">{formatCurrency(r.amount, r.currency_code ?? 'INR')}</TableCell><TableCell>{r.mode}</TableCell><TableCell>{r.received_at ? new Date(r.received_at).toLocaleString() : '���'}</TableCell>
                <TableCell>
                  <Stack direction="row" spacing={0.5}>
                    {r.cancelled_at
                      ? <Button size="small" onClick={async () => { try { await reactivateReceipt.mutateAsync({ receiptId: r.id }); setMsg('Reactivated') } catch (e: any) { setMsg(apiErrorDetail(e, 'Failed')) } }}>Reactivate</Button>
                      : <Button size="small" color="warning" onClick={async () => { try { await cancelReceipt.mutateAsync({ receiptId: r.id }); setMsg('Receipt cancelled') } catch (e: any) { setMsg(apiErrorDetail(e, 'Failed')) } }}>Cancel</Button>}
                    <Button size="small" onClick={async () => {
                      try {
                        // A direct window.open carries no Authorization header.
                        const res = await apiClient.get(`/api/v1/fees/receipts/${r.id}/print`, { responseType: 'text' })
                        const w = window.open('', '_blank')
                        if (w) { w.document.write(String(res.data)); w.document.close() }
                        else setMsg('Allow pop-ups to print receipts')
                      } catch (e: any) { setMsg(apiErrorDetail(e, 'Print failed')) }
                    }}>Print</Button>
                  </Stack>
                </TableCell>
              </TableRow>
            ))}
            {!isLoading && rows.length === 0 && <TableRow><TableCell colSpan={7}><Typography color="text.secondary" sx={{ py: 2 }}>No receipts found.</Typography></TableCell></TableRow>}
          </TableBody>
        </Table>
      </Card>
    </Stack>
  )
}
