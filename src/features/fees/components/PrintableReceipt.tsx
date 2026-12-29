import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from '@mui/material'
import { Printer } from 'lucide-react'
import { printViaCounterAgent } from '@shared/services/counterPrint'
import { buildReceiptText, type ReceiptInstitution } from '../utils/receiptText'
import { type FeeStudentInfo } from '../hooks/useFees'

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
  due_after?: number | null
}

interface Props {
  receipt: ReceiptPrintData | null
  student?: FeeStudentInfo
  institution?: ReceiptInstitution
  onClose: () => void
}

function buildReceiptHtml(r: ReceiptPrintData, student?: FeeStudentInfo, institution?: ReceiptInstitution): string {
  const esc = (s: unknown) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] || c))
  return `<!doctype html><html><head><meta charset="ascii"><title>Receipt ${esc(r.number)}</title>
<style>
  @page{size:80mm auto;margin:10mm 5mm}
  html,body{margin:0;padding:0}
  body{display:flex;justify-content:center;font:9pt 'Courier New',Courier,monospace;
       white-space:pre;line-height:1.35;break-inside:avoid;
       -webkit-print-color-adjust:exact;print-color-adjust:exact}
  pre{margin:0;font:inherit;white-space:pre}
</style></head><body><pre>${esc(buildReceiptText(r, student, institution))}</pre></body></html>`
}


export default function PrintableReceipt({ receipt, student, institution, onClose }: Props) {
  if (!receipt) return null
  const print = async () => {
    const sent = await printViaCounterAgent(
      buildReceiptText(receipt, student, institution),
      `${receipt.number}:${receipt.amount}`,
    )
    if (sent) { onClose(); return }
    const iframe = document.createElement('iframe')
    iframe.setAttribute('aria-hidden', 'true')
    iframe.style.cssText = 'position:fixed;left:-9999px;top:0;width:1px;height:1px;border:0'
    document.body.appendChild(iframe)
    const doc = iframe.contentDocument
    if (!doc) { iframe.remove(); return }
    const cleanup = () => iframe.remove()
    iframe.contentWindow?.addEventListener('afterprint', cleanup, { once: true })
    doc.open()
    doc.write(buildReceiptHtml(receipt, student, institution))
    doc.close()
    iframe.onload = () => {
      iframe.contentWindow?.focus()
      iframe.contentWindow?.print()
    }
    setTimeout(cleanup, 60000)
  }
  return (
    <Dialog open={Boolean(receipt)} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle sx={{ fontWeight: 700 }}>Receipt {receipt.number}</DialogTitle>
      <DialogContent dividers>
        <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', display: 'block', mb: 1, textAlign: 'center' }}>
          EXACT PRINT PREVIEW · INTELLIATTEND
        </Typography>
        <Box sx={{ display: 'flex', justifyContent: 'center' }}>
          <TextField
            multiline
            minRows={20}
            value={buildReceiptText(receipt, student, institution)}
            InputProps={{ readOnly: true, sx: { fontFamily: "'Courier New', Courier, monospace", fontSize: '0.85rem', lineHeight: 1.4, width: '35ch', maxWidth: '100%' } }}
          />
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button variant="contained" startIcon={<Printer size={16} />} onClick={print}>Print receipt</Button>
      </DialogActions>
    </Dialog>
  )
}
