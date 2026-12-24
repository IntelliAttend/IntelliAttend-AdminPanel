import React from 'react'
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Box, Typography, Divider, useTheme } from '@mui/material'
import { Printer } from 'lucide-react'
import { formatCurrency } from '@shared/utils/currency'
import { type FeeStudentInfo } from '../hooks/useFees'

const money = (n: number | null | undefined) => formatCurrency(n)
const displayCollector = (r: ReceiptPrintData) =>
  r.collector_name || (r.received_by && !/^(usr_|[0-9a-f-]{20,}$|.*@.*)/i.test(r.received_by) ? r.received_by : null) || 'Admin'
const displayRemarks = (r: ReceiptPrintData) => r.remarks?.trim() || 'None'

export interface ReceiptPrintData {
  number: string
  student_id: string
  amount: number
  mode: string
  received_at: string
  academic_year?: string | null
  period_label?: string | null
  head_name?: string | null
  received_from?: string | null
  received_by?: string | null
  collector_name?: string | null
  reference?: string | null
  remarks?: string | null
  cancelled_at?: string | null
  splits?: Array<{ head: string; amount: number; head_id?: string }>
  split_allocations?: Array<{ head_id: string; amount: number }>
  account?: string | null
}

interface Props {
  receipt: ReceiptPrintData | null
  student?: FeeStudentInfo
  onClose: () => void
}

export function buildReceiptHtml(r: ReceiptPrintData, student?: FeeStudentInfo): string {
  const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] || c))
  const rows: Array<[string, string]> = [
    ['Student', `${student?.name || r.student_id} (${r.student_id})`],
    ['Class / Section', student?.class_level || student?.section ? [student?.class_level, student?.section && `Sec ${student.section}`].filter(Boolean).join(' · ') : '—'],
    ['Guardian / Father', student?.father_name || r.received_from || '—'],
    ['Academic Year / Batch', r.academic_year || r.period_label || '—'],
    ['Fee Head', r.splits?.length ? r.splits.map((s) => `${s.head}: ${money(s.amount)}`).join(' · ') : (r.head_name || 'Unallocated / auto')],
    ['Payment Mode', r.mode],
    ['Institutional Account', r.account || '—'],
    ['Received From', r.received_from || '—'],
    ['Collected By', displayCollector(r)],
    ['Reference', r.reference || '—'],
    ['Date', r.received_at ? new Date(r.received_at).toLocaleString('en-IN') : '—'],
    ['Remarks', displayRemarks(r)],
    ['Status', r.cancelled_at ? 'CANCELLED' : 'ACTIVE'],
  ]
  return `<!doctype html><html><head><meta charset="utf-8"><title>Receipt ${esc(r.number)}</title>
<style>
  body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#1f2937;margin:36px;max-width:760px}
  h1{font-size:20px;font-weight:700;margin:0 0 4px;color:#0d9488;letter-spacing:-.02em}
  .sub{font-size:12px;color:#6b7280;margin-bottom:24px}
  .amount{font-size:30px;font-weight:750;color:#0d9488;margin:12px 0 20px;font-variant-numeric:tabular-nums}
  table{width:100%;border-collapse:collapse;font-size:13px}
  td{padding:9px 8px;border-bottom:1px solid #e5e7eb}
  td:first-child{color:#6b7280;width:190px;font-weight:600}
  td:last-child{font-weight:500}
  .foot{margin-top:28px;font-size:11px;color:#9ca3af;border-top:1px solid #e5e7eb;padding-top:10px}
  @media print{body{margin:20px}}
</style></head><body>
<h1>Sri Shantiniketan CBSE School</h1>
<div class="sub">Fee Receipt · ${esc(r.number)} · Kanthi Nagar, Nandyal, Andhra Pradesh 518502</div>
<div class="amount">${esc(money(r.amount))}</div>
${r.splits?.length ? `<table style="margin-bottom:14px"><tr><th style="text-align:left;font-size:11px;color:#6b7280">FEE HEAD ALLOCATION</th><th style="text-align:right;font-size:11px;color:#6b7280">AMOUNT</th></tr>${r.splits.map((s) => `<tr><td>${esc(s.head)}</td><td style="text-align:right;font-weight:700">${esc(money(s.amount))}</td></tr>`).join('')}</table>` : ''}
<table>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>
<div class="foot">Computer-generated receipt · IntelliAttend · ${new Date().toLocaleString('en-IN')}</div>
</body></html>`
}

export default function PrintableReceipt({ receipt, student, onClose }: Props) {
  const theme = useTheme()
  if (!receipt) return null
  const print = () => {
    const w = window.open('', '_blank')
    if (!w) return
    w.document.write(buildReceiptHtml(receipt, student))
    w.document.close()
    w.focus()
    setTimeout(() => w.print(), 250)
  }
  return (
    <Dialog open={Boolean(receipt)} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>Receipt {receipt.number}</DialogTitle>
      <DialogContent dividers>
        <Box sx={{ p: 1 }}>
          <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>AMOUNT RECEIVED</Typography>
          <Typography sx={{ fontSize: '2rem', fontWeight: 750, color: '#0d9488', letterSpacing: '-0.03em', fontVariantNumeric: 'tabular-nums', mb: 2 }}>
            {money(receipt.amount)}
          </Typography>
          <Divider sx={{ mb: 1.5 }} />
          {receipt.splits && receipt.splits.length > 0 && (
            <Box sx={{ mb: 2 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>FEE HEAD ALLOCATION</Typography>
              {receipt.splits.map((s) => (
                <Box key={s.head} sx={{ display: 'flex', justifyContent: 'space-between', py: 0.5, borderBottom: `1px dashed ${theme.palette.divider}` }}>
                  <Typography variant="body2">{s.head}</Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{money(s.amount)}</Typography>
                </Box>
              ))}
            </Box>
          )}
          {[
            ['Student', student?.name ? `${student.name} (${receipt.student_id})` : receipt.student_id],
            ['Class / Section', student?.class_level || student?.section ? [student?.class_level, student?.section && `Sec ${student.section}`].filter(Boolean).join(' · ') : '—'],
            ['Guardian / Father', student?.father_name || receipt.received_from || '—'],
            ['Academic Year / Batch', receipt.academic_year || receipt.period_label || '—'],
            ['Fee Head', receipt.splits?.length ? receipt.splits.map((s) => `${s.head}: ${money(s.amount)}`).join(' · ') : (receipt.head_name || 'Unallocated / auto')],
            ['Mode', receipt.mode],
            ['Institutional Account', receipt.account || '—'],
            ['Received From', receipt.received_from || '—'],
            ['Collected By', displayCollector(receipt)],
            ['Reference', receipt.reference || '—'],
            ['Date', receipt.received_at ? new Date(receipt.received_at).toLocaleString('en-IN') : '—'],
            ['Remarks', displayRemarks(receipt)],
          ].map(([k, v]) => (
            <Box key={k} sx={{ display: 'grid', gridTemplateColumns: '170px 1fr', py: 0.85, borderBottom: `1px solid ${theme.palette.divider}` }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>{k}</Typography>
              <Typography variant="body2" sx={{ fontWeight: 500 }}>{v}</Typography>
            </Box>
          ))}
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button variant="contained" startIcon={<Printer size={16} />} onClick={print}>Print receipt</Button>
      </DialogActions>
    </Dialog>
  )
}
