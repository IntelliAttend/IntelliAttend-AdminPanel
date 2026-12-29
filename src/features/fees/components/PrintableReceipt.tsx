import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Box, Typography, Divider, useTheme } from '@mui/material'
import { Printer } from 'lucide-react'
import { useMeContext } from '@hooks/useMeContext'
import { printInstitutionLines, type PrintInstitution } from '@shared/print/standardPrint'
import { formatCurrency } from '@shared/utils/currency'
import { type FeeStudentInfo } from '../hooks/useFees'

const money = (n: number | null | undefined) => formatCurrency(n)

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
  reference?: string | null
  remarks?: string | null
  cancelled_at?: string | null
  splits?: Array<{ head: string; amount: number }>
  account?: string | null
}

interface Props {
  receipt: ReceiptPrintData | null
  student?: FeeStudentInfo
  duplicate?: boolean
  onClose: () => void
}

function buildReceiptHtml(
  r: ReceiptPrintData,
  student?: FeeStudentInfo,
  institution?: PrintInstitution | null,
  status?: 'DUPLICATE' | 'CANCELLED' | 'DRAFT' | null,
): string {
  const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] || c))
  const lines = printInstitutionLines(institution)
  const applyTo = institution?.branding?.watermark_apply_to
  const mode = institution?.branding?.watermark_mode
  const showImageWm = Boolean(institution?.watermark_url && mode !== 'off' && mode !== 'text' && applyTo?.receipts !== false)
  const statusStamp = status || (r.cancelled_at ? 'CANCELLED' : null)
  const wmHtml = mode === 'text'
    ? `<div class="wm-text">${esc(institution?.display_name || institution?.name || 'INSTITUTION')}</div>`
    : showImageWm
      ? `<div class="wm"><img src="${esc(institution?.watermark_url)}" alt="" /></div>`
      : ''
  const stampHtml = statusStamp ? `<div class="stamp ${statusStamp}">${statusStamp}</div>` : ''
  const rows: Array<[string, string]> = [
    ['Student', `${student?.name || r.student_id} (${r.student_id})`],
    ['Class / Section', student?.class_level || student?.section ? [student?.class_level, student?.section && `Sec ${student.section}`].filter(Boolean).join(' · ') : '—'],
    ['Guardian / Father', student?.father_name || r.received_from || '—'],
    ['Academic Year / Batch', r.academic_year || r.period_label || '—'],
    ['Fee Head', r.splits?.length ? r.splits.map((s) => `${s.head}: ${money(s.amount)}`).join(' · ') : (r.head_name || 'Unallocated / auto')],
    ['Payment Mode', r.mode],
    ['Institutional Account', r.account || '—'],
    ['Received From', r.received_from || '—'],
    ['Collected By', r.received_by || '—'],
    ['Reference', r.reference || '—'],
    ['Date', r.received_at ? new Date(r.received_at).toLocaleString('en-IN') : '—'],
    ['Remarks', r.remarks || '—'],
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
  .wm{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;z-index:-1;pointer-events:none}
  .wm img{max-width:50%;max-height:50%;object-fit:contain}
  .wm-text{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;z-index:-1;pointer-events:none;color:rgba(15,23,42,.16);font-size:42px;font-weight:800;text-transform:uppercase;transform:rotate(-25deg);white-space:nowrap}
  .stamp{position:fixed;top:45%;left:50%;transform:translate(-50%,-50%) rotate(-18deg);z-index:2;pointer-events:none;border:3px solid rgba(180,30,30,.65);color:rgba(180,30,30,.7);padding:4px 18px;font-size:28px;font-weight:800;letter-spacing:.08em}
  @media print{body{margin:20px;-webkit-print-color-adjust:exact;print-color-adjust:exact}}
</style></head><body>
${wmHtml}${stampHtml}
${lines[0] ? `<div style="font-size:11px;color:#6b7280">${esc(lines[0])}</div>` : ''}
<h1>${esc(lines[1] || 'Institution')}</h1>
<div class="sub">Fee Receipt · ${esc(r.number)}${lines[2] ? ` · ${esc(lines[2])}` : ''}${lines[3] ? `<br/>${esc(lines[3])}` : ''}${lines[4] ? `<br/>${esc(lines[4])}` : ''}</div>
<div class="amount">${esc(money(r.amount))}</div>
<table>${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>
<div class="foot">${statusStamp === 'DUPLICATE' ? 'DUPLICATE — reprint of original receipt · ' : ''}Computer-generated receipt · IntelliAttend · ${new Date().toLocaleString('en-IN')}</div>
</body></html>`
}

export default function PrintableReceipt({ receipt, student, duplicate, onClose }: Props) {
  const theme = useTheme()
  const { data: me } = useMeContext()
  if (!receipt) return null
  const print = () => {
    const w = window.open('', '_blank')
    if (!w) return
    w.document.write(buildReceiptHtml(receipt, student, me?.institution, duplicate ? 'DUPLICATE' : null))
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
            ['Collected By', receipt.received_by || '—'],
            ['Reference', receipt.reference || '—'],
            ['Date', receipt.received_at ? new Date(receipt.received_at).toLocaleString('en-IN') : '—'],
            ['Remarks', receipt.remarks || '—'],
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
