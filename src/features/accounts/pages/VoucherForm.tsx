import React, { useState } from 'react'
import { IntelliDateField } from '@shared/components/IntelliDateField'
import { useNavigate } from 'react-router-dom'
import {
  Box,
  Button,
  IconButton,
  MenuItem,
  Paper,
  TextField,
  Typography,
} from '@mui/material'
import { Plus, Trash2 } from 'lucide-react'
import { useAccountsList, useCreateVoucher } from '../hooks/useAccounts'
import { ErrorNote, PageHeader } from '../components/AccountsUi'
import { money } from '../utils/format'
import { VOUCHER_TYPES } from '../types'
import type { DraftVoucherLine, VoucherType } from '../types'

const today = new Date().toISOString().slice(0, 10)
const blankLine = (): DraftVoucherLine => ({ account_id: '', debit: 0, credit: 0, narration: '' })

const VoucherForm: React.FC = () => {
  const navigate = useNavigate()
  const accounts = useAccountsList()
  const create = useCreateVoucher()
  const [formError, setFormError] = useState<unknown>(null)

  const [voucherType, setVoucherType] = useState<VoucherType>('PAYMENT')
  const [voucherDate, setVoucherDate] = useState(today)
  const [paymentMode, setPaymentMode] = useState('CASH')
  const [referenceNo, setReferenceNo] = useState('')
  const [description, setDescription] = useState('')
  const [remarks, setRemarks] = useState('')
  const [lines, setLines] = useState<DraftVoucherLine[]>([blankLine(), blankLine()])

  const totalDebit = lines.reduce((sum, line) => sum + Number(line.debit || 0), 0)
  const totalCredit = lines.reduce((sum, line) => sum + Number(line.credit || 0), 0)
  const balanced = totalDebit > 0 && Math.abs(totalDebit - totalCredit) < 0.005

  const updateLine = (index: number, patch: Partial<DraftVoucherLine>) =>
    setLines((current) => current.map((line, i) => (i === index ? { ...line, ...patch } : line)))

  const submit = async () => {
    setFormError(null)
    try {
      const result = await create.mutateAsync({
        voucher_date: voucherDate,
        voucher_type: voucherType,
        payment_mode: paymentMode,
        reference_no: referenceNo || undefined,
        description: description || undefined,
        remarks: remarks || undefined,
        lines: lines.map((line) => ({
          account_id: line.account_id,
          debit: Number(line.debit || 0),
          credit: Number(line.credit || 0),
          narration: line.narration || undefined,
        })),
      })
      navigate(`/dashboard/accounts/vouchers/${result.id}`)
    } catch (error) {
      setFormError(error)
    }
  }

  return (
    <Box>
      <PageHeader title="New voucher" subtitle="Every line must balance — the backend rejects unbalanced vouchers." />
      <ErrorNote error={accounts.error ?? formError} />

      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
          <TextField select size="small" label="Voucher type" value={voucherType} onChange={(e) => setVoucherType(e.target.value as VoucherType)} sx={{ minWidth: 170 }}>
            {VOUCHER_TYPES.map((type) => <MenuItem key={type} value={type}>{type.replaceAll('_', ' ')}</MenuItem>)}
          </TextField>
          <IntelliDateField size="small" type="date" label="Date" InputLabelProps={{ shrink: true }} value={voucherDate} onChange={(e) => setVoucherDate(e.target.value)} />
          <TextField select size="small" label="Payment mode" value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} sx={{ minWidth: 150 }}>
            {['CASH', 'BANK', 'UPI', 'CHEQUE', 'OTHER'].map((mode) => <MenuItem key={mode} value={mode}>{mode}</MenuItem>)}
          </TextField>
          <TextField size="small" label="Reference no." value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} />
        </Box>
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mt: 2 }}>
          <TextField size="small" label="Description" value={description} onChange={(e) => setDescription(e.target.value)} sx={{ flex: 1, minWidth: 260 }} />
          <TextField size="small" label="Remarks" value={remarks} onChange={(e) => setRemarks(e.target.value)} sx={{ flex: 1, minWidth: 260 }} />
        </Box>
      </Paper>

      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>Voucher lines</Typography>
          <Button size="small" startIcon={<Plus size={15} />} onClick={() => setLines((current) => [...current, blankLine()])}>Add line</Button>
        </Box>
        {lines.map((line, index) => (
          <Box key={index} sx={{ display: 'flex', gap: 1.5, alignItems: 'center', mb: 1.5, flexWrap: 'wrap' }}>
            <TextField
              select
              size="small"
              label={`Account ${index + 1}`}
              value={line.account_id}
              onChange={(e) => updateLine(index, { account_id: e.target.value })}
              sx={{ minWidth: 240, flex: 1 }}
              required
            >
              {(accounts.data ?? []).filter((account) => account.is_active).map((account) => (
                <MenuItem key={account.id} value={account.id}>{account.code} — {account.name}</MenuItem>
              ))}
            </TextField>
            <TextField size="small" type="number" label="Debit" value={line.debit} onChange={(e) => updateLine(index, { debit: e.target.value, credit: 0 })} sx={{ width: 140 }} />
            <TextField size="small" type="number" label="Credit" value={line.credit} onChange={(e) => updateLine(index, { credit: e.target.value, debit: 0 })} sx={{ width: 140 }} />
            <TextField size="small" label="Narration" value={line.narration ?? ''} onChange={(e) => updateLine(index, { narration: e.target.value })} sx={{ flex: 1, minWidth: 180 }} />
            <IconButton size="small" onClick={() => setLines((current) => current.filter((_, i) => i !== index))} disabled={lines.length <= 2}>
              <Trash2 size={16} />
            </IconButton>
          </Box>
        ))}
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 4, mt: 1 }}>
          <Typography variant="body2">Debit: <strong>{money(totalDebit)}</strong></Typography>
          <Typography variant="body2">Credit: <strong>{money(totalCredit)}</strong></Typography>
          <Typography variant="body2" color={balanced ? 'success.main' : 'error.main'}>
            {balanced ? 'Balanced' : 'Must balance before saving'}
          </Typography>
        </Box>
      </Paper>

      <Box sx={{ display: 'flex', gap: 1 }}>
        <Button variant="contained" onClick={() => void submit()} disabled={create.isPending || !balanced}>
          Save voucher
        </Button>
        <Button variant="outlined" onClick={() => navigate('/dashboard/accounts/vouchers')}>Cancel</Button>
      </Box>
    </Box>
  )
}

export default VoucherForm
