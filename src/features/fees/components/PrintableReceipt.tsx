import { useState } from 'react'
import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, TextField, Typography } from '@mui/material'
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

export default function PrintableReceipt({ receipt, student, institution, onClose }: Props) {
  const [printError, setPrintError] = useState<string | null>(null)
  if (!receipt) return null
  const print = async () => {
    const sent = await printViaCounterAgent(
      buildReceiptText(receipt, student, institution),
      `${receipt.number}:${receipt.amount}`,
    )
    if (sent) { setPrintError(null); onClose(); return }
    setPrintError('Allow local network access when Chrome asks, and ensure IntelliAttend Print Agent is running on the counter PC.')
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
      {printError && <Box sx={{ px: 3, pb: 1 }}><Alert severity="error">{printError}</Alert></Box>}
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button variant="contained" startIcon={<Printer size={16} />} onClick={print}>Print receipt</Button>
      </DialogActions>
    </Dialog>
  )
}
