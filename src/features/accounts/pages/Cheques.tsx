import React, { useState } from 'react'
import { IntelliDateField } from '@shared/components/IntelliDateField'
import {
  Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Paper, TextField, Typography,
} from '@mui/material'
import { Plus } from 'lucide-react'
import {
  useAccountsCapabilities,
  useAccountsList,
  useCheques,
  useCreateCheque,
  useTransitionCheque,
} from '../hooks/useAccounts'
import { AccountsTable, ErrorNote, type Column, PageHeader, StatusChip } from '../components/AccountsUi'
import { money } from '../utils/format'
import { CHEQUE_STATES } from '../types'
import type { Cheque } from '../types'

const today = new Date().toISOString().slice(0, 10)

const Cheques: React.FC = () => {
  const [status, setStatus] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [transition, setTransition] = useState<Cheque | null>(null)
  const [formError, setFormError] = useState<unknown>(null)
  const [form, setForm] = useState({
    cheque_no: '', bank_name: '', account_id: '', cheque_date: today,
    amount: '0', party_name: '',
  })
  const [transitionForm, setTransitionForm] = useState({ status: 'CLEARED', deposit_date: '', clearance_date: '', transaction_reference: '', reconciliation_details: '', reason: '' })

  const accounts = useAccountsList()
  const cheques = useCheques(status || undefined)
  const capabilities = useAccountsCapabilities()
  const create = useCreateCheque()
  const change = useTransitionCheque()

  const columns: Array<Column<Cheque>> = [
    { key: 'no', header: 'Cheque no.', render: (row) => <strong>{row.cheque_no}</strong> },
    { key: 'bank', header: 'Bank', render: (row) => row.bank_name },
    { key: 'date', header: 'Date', render: (row) => row.date },
    { key: 'party', header: 'Party', render: (row) => row.party_name ?? '—' },
    { key: 'amount', header: 'Amount', align: 'right', render: (row) => money(row.amount) },
    { key: 'status', header: 'Status', render: (row) => <StatusChip status={row.status} /> },
    {
      key: 'action', header: '', align: 'right',
      render: (row) => capabilities.canReconcileCheque ? (
        <Button size="small" onClick={() => { setTransition(row); setTransitionForm({ ...transitionForm, status: row.status === 'TO_BE_CLEARED' ? 'SENT_FOR_CLEARANCE' : 'CLEARED' }) }}>Update</Button>
      ) : null,
    },
  ]

  const run = async (action: () => Promise<unknown>) => {
    setFormError(null)
    try { await action() } catch (error) { setFormError(error) }
  }

  const submitCreate = async () => {
    await run(async () => {
      await create.mutateAsync({
        cheque_no: form.cheque_no, bank_name: form.bank_name,
        account_id: form.account_id || null, cheque_date: form.cheque_date,
        amount: Number(form.amount || 0), party_name: form.party_name || null,
      })
      setForm({ cheque_no: '', bank_name: '', account_id: '', cheque_date: today, amount: '0', party_name: '' })
      setCreateOpen(false)
    })
  }

  const submitTransition = async () => {
    if (!transition) return
    await run(async () => {
      await change.mutateAsync({
        id: transition.id,
        body: {
          status: transitionForm.status,
          deposit_date: transitionForm.deposit_date || undefined,
          clearance_date: transitionForm.clearance_date || undefined,
          transaction_reference: transitionForm.transaction_reference || undefined,
          reconciliation_details: transitionForm.reconciliation_details || undefined,
          reason: transitionForm.reason || undefined,
        },
      })
      setTransition(null)
    })
  }

  return (
    <Box>
      <PageHeader
        title="Cheque Register"
        subtitle="Cheque lifecycle with an append-only status history."
        actions={capabilities.canReconcileCheque ? (
          <Button size="small" variant="contained" startIcon={<Plus size={15} />} onClick={() => setCreateOpen(true)}>Add cheque</Button>
        ) : undefined}
      />
      <ErrorNote error={accounts.error ?? cheques.error ?? formError} />

      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <TextField select size="small" label="Status" value={status} onChange={(e) => setStatus(e.target.value)} sx={{ minWidth: 220 }}>
          <MenuItem value="">All statuses</MenuItem>
          {CHEQUE_STATES.map((state) => <MenuItem key={state} value={state}>{state.replaceAll('_', ' ')}</MenuItem>)}
        </TextField>
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <AccountsTable columns={columns} rows={cheques.data ?? []} rowKey={(row) => row.id} empty="No cheques recorded." />
      </Paper>

      <Dialog aria-labelledby="dialog-title-1" open={createOpen} onClose={() => setCreateOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-1">Add cheque</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <TextField label="Cheque number" value={form.cheque_no} onChange={(e) => setForm({ ...form, cheque_no: e.target.value })} required />
          <TextField label="Bank name" value={form.bank_name} onChange={(e) => setForm({ ...form, bank_name: e.target.value })} required />
          <TextField select label="Bank account (optional)" value={form.account_id} onChange={(e) => setForm({ ...form, account_id: e.target.value })}>
            <MenuItem value="">None</MenuItem>
            {(accounts.data ?? []).filter((a) => a.account_type === 'BANK').map((account) => (
              <MenuItem key={account.id} value={account.id}>{account.code} — {account.name}</MenuItem>
            ))}
          </TextField>
          <IntelliDateField type="date" label="Cheque date" InputLabelProps={{ shrink: true }} value={form.cheque_date} onChange={(e) => setForm({ ...form, cheque_date: e.target.value })} />
          <TextField type="number" label="Amount" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required />
          <TextField label="Party name" value={form.party_name} onChange={(e) => setForm({ ...form, party_name: e.target.value })} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateOpen(false)}>Cancel</Button>
          <Button variant="contained" disabled={create.isPending} onClick={() => void submitCreate()}>Save cheque</Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-2" open={Boolean(transition)} onClose={() => setTransition(null)} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-2">Update cheque {transition?.cheque_no}</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <TextField select label="New status" value={transitionForm.status} onChange={(e) => setTransitionForm({ ...transitionForm, status: e.target.value })}>
            {CHEQUE_STATES.map((state) => <MenuItem key={state} value={state}>{state.replaceAll('_', ' ')}</MenuItem>)}
          </TextField>
          <IntelliDateField type="date" label="Deposit date" InputLabelProps={{ shrink: true }} value={transitionForm.deposit_date} onChange={(e) => setTransitionForm({ ...transitionForm, deposit_date: e.target.value })} />
          <IntelliDateField type="date" label="Clearance date" InputLabelProps={{ shrink: true }} value={transitionForm.clearance_date} onChange={(e) => setTransitionForm({ ...transitionForm, clearance_date: e.target.value })} />
          <TextField label="Transaction reference" value={transitionForm.transaction_reference} onChange={(e) => setTransitionForm({ ...transitionForm, transaction_reference: e.target.value })} />
          <TextField label="Reconciliation details" value={transitionForm.reconciliation_details} onChange={(e) => setTransitionForm({ ...transitionForm, reconciliation_details: e.target.value })} multiline minRows={2} />
          <TextField label="Reason" value={transitionForm.reason} onChange={(e) => setTransitionForm({ ...transitionForm, reason: e.target.value })} />
          <Typography variant="caption" color="text.secondary">Each state change is written to the cheque history.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTransition(null)}>Cancel</Button>
          <Button variant="contained" disabled={change.isPending} onClick={() => void submitTransition()}>Save change</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

export default Cheques
