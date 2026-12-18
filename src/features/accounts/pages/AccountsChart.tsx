import React, { useState } from 'react'
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  MenuItem,
  Paper,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material'
import { Delete, Plus } from 'lucide-react'
import {
  useAccountHeads,
  useAccountsCapabilities,
  useAccountsSettings,
  useAccountsList,
  useCreateAccount,
  useCreateHead,
  useDeleteAccount,
} from '../hooks/useAccounts'
import {
  AccountsTable,
  ErrorNote,
  type Column,
  PageHeader,
} from '../components/AccountsUi'
import { money } from '../utils/format'
import { ACCOUNT_TYPES, HEAD_CATEGORIES } from '../types'
import type { Account, AccountHead } from '../types'

const emptyHead = { code: '', name: '', category: 'ASSET' as string, nature: 'DEBIT' as string, parent_id: '' }
const emptyAccount = {
  code: '', name: '', head_id: '', account_type: 'GENERAL' as string, bank_name: '',
  opening_balance: '0', opening_nature: 'DEBIT' as string, is_active: true,
}

const Chart: React.FC<{ embedded?: boolean }> = ({ embedded = false }) => {
  const [tab, setTab] = useState(0)
  const [headDialog, setHeadDialog] = useState(false)
  const [accountDialog, setAccountDialog] = useState(false)
  const [headForm, setHeadForm] = useState(emptyHead)
  const [accountForm, setAccountForm] = useState(emptyAccount)
  const [formError, setFormError] = useState<unknown>(null)
  const [removeAccount, setRemoveAccount] = useState<Account | null>(null)
  const [removeBusy, setRemoveBusy] = useState(false)

  const heads = useAccountHeads()
  const accounts = useAccountsList()
  const { canManageLedger, canManageSettings } = useAccountsCapabilities()
  const chartSettings = useAccountsSettings()
  const headsRestricted =
    chartSettings.data?.restrict_heads_to_admins === true && !canManageSettings
  const createHead = useCreateHead()
  const createAccount = useCreateAccount()
  const deleteAccount = useDeleteAccount()

  const headColumns: Array<Column<AccountHead>> = [
    { key: 'code', header: 'Code', render: (row) => <strong>{row.code}</strong> },
    { key: 'name', header: 'Name', render: (row) => row.name },
    { key: 'category', header: 'Category', render: (row) => row.category },
    { key: 'nature', header: 'Nature', render: (row) => row.nature },
    { key: 'active', header: 'Active', render: (row) => <Chip size="small" label={row.is_active ? 'Active' : 'Inactive'} color={row.is_active ? 'success' : 'default'} variant="outlined" /> },
  ]
  const accountColumns: Array<Column<Account>> = [
    { key: 'code', header: 'Code', render: (row) => <strong>{row.code}</strong> },
    { key: 'name', header: 'Name', render: (row) => row.name },
    { key: 'head', header: 'Head', render: (row) => row.head_name },
    { key: 'type', header: 'Type', render: (row) => row.account_type },
    { key: 'bank', header: 'Bank', render: (row) => row.bank_name ?? '—' },
    { key: 'opening', header: 'Opening', align: 'right', render: (row) => `${money(row.opening_balance)} ${row.opening_nature}` },
    { key: 'active', header: 'Active', render: (row) => <Chip size="small" label={row.is_active ? 'Active' : 'Inactive'} color={row.is_active ? 'success' : 'default'} variant="outlined" /> },
  ]

  const submitHead = async () => {
    setFormError(null)
    try {
      await createHead.mutateAsync({
        code: headForm.code,
        name: headForm.name,
        category: headForm.category,
        nature: headForm.nature,
        parent_id: headForm.parent_id || null,
      })
      setHeadForm(emptyHead)
      setHeadDialog(false)
    } catch (error) {
      setFormError(error)
    }
  }

  const submitAccount = async () => {
    setFormError(null)
    try {
      await createAccount.mutateAsync({
        code: accountForm.code,
        name: accountForm.name,
        head_id: accountForm.head_id,
        account_type: accountForm.account_type,
        bank_name: accountForm.bank_name || null,
        opening_balance: Number(accountForm.opening_balance || 0),
        opening_nature: accountForm.opening_nature,
        is_active: accountForm.is_active,
      })
      setAccountForm(emptyAccount)
      setAccountDialog(false)
    } catch (error) {
      setFormError(error)
    }
  }

  const confirmRemoveAccount = async () => {
    if (!removeAccount) return
    setRemoveBusy(true)
    try {
      await deleteAccount.mutateAsync(removeAccount.id)
      setRemoveAccount(null)
    } catch (error) {
      const detail = (error as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail
      if (detail && typeof detail === 'object' && (detail as { error_code?: string }).error_code === 'ACCOUNT_IN_USE') {
        setFormError(new Error('This account is referenced by vouchers, ledger entries, or other records and cannot be removed.'))
      } else {
        setFormError(error)
      }
    } finally {
      setRemoveBusy(false)
    }
  }

  return (
    <Box>
      {!embedded && (
        <PageHeader
          title="Chart of Accounts"
          subtitle="Heads and ledgers that every voucher and report draws from."
          actions={canManageLedger ? (
            <>
              <Button size="small" variant="outlined" startIcon={<Plus size={15} />} onClick={() => setHeadDialog(true)} disabled={headsRestricted}>Add head</Button>
              <Button size="small" variant="contained" startIcon={<Plus size={15} />} onClick={() => setAccountDialog(true)} disabled={headsRestricted}>Add account</Button>
            </>
          ) : undefined}
        />
      )}
      {headsRestricted && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
          Creating new Heads / Sub-Accounts is restricted to Administrators by Accounts Settings.
        </Typography>
      )}
      {embedded && canManageLedger && (
        <Box sx={{ display: 'flex', gap: 1, mb: 1.5 }}>
          <Button size="small" variant="outlined" startIcon={<Plus size={15} />} onClick={() => setHeadDialog(true)} disabled={headsRestricted}>Add head</Button>
          <Button size="small" variant="contained" startIcon={<Plus size={15} />} onClick={() => setAccountDialog(true)} disabled={headsRestricted}>Add account</Button>
        </Box>
      )}
      <ErrorNote error={heads.error ?? accounts.error ?? formError} />

      <Paper variant="outlined">
        <Tabs value={tab} onChange={(_, value: number) => setTab(value)} sx={{ borderBottom: 1, borderColor: 'divider', px: 2 }}>
          <Tab label={`Heads (${heads.data?.length ?? 0})`} />
          <Tab label={`Accounts (${accounts.data?.length ?? 0})`} />
        </Tabs>
        <Box sx={{ p: 2 }}>
          {tab === 0 ? (
            <AccountsTable columns={headColumns} rows={heads.data ?? []} rowKey={(row) => row.id} empty="No heads defined yet." />
          ) : (
            <AccountsTable
              columns={accountColumns}
              rows={accounts.data ?? []}
              rowKey={(row) => row.id}
              empty="No accounts defined yet."
              actions={(row) => (
                <Button
                  size="small"
                  variant="outlined"
                  color="error"
                  startIcon={<Delete size={14} />}
                  onClick={() => setRemoveAccount(row)}
                >
                  Remove
                </Button>
              )}
            />
          )}
        </Box>
      </Paper>

      <Dialog aria-labelledby="dialog-title-1" open={headDialog} onClose={() => setHeadDialog(false)} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-1">New account head</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <TextField label="Code" value={headForm.code} onChange={(e) => setHeadForm({ ...headForm, code: e.target.value })} required />
          <TextField label="Name" value={headForm.name} onChange={(e) => setHeadForm({ ...headForm, name: e.target.value })} required />
          <TextField select label="Category" value={headForm.category} onChange={(e) => setHeadForm({ ...headForm, category: e.target.value })}>
            {HEAD_CATEGORIES.map((category) => <MenuItem key={category} value={category}>{category}</MenuItem>)}
          </TextField>
          <TextField select label="Nature" value={headForm.nature} onChange={(e) => setHeadForm({ ...headForm, nature: e.target.value })}>
            <MenuItem value="DEBIT">Debit</MenuItem>
            <MenuItem value="CREDIT">Credit</MenuItem>
          </TextField>
          <TextField select label="Parent head (optional)" value={headForm.parent_id} onChange={(e) => setHeadForm({ ...headForm, parent_id: e.target.value })}>
            <MenuItem value="">None</MenuItem>
            {(heads.data ?? []).map((head) => <MenuItem key={head.id} value={head.id}>{head.code} — {head.name}</MenuItem>)}
          </TextField>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setHeadDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => void submitHead()} disabled={createHead.isPending}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-2" open={accountDialog} onClose={() => setAccountDialog(false)} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-2">New account</DialogTitle>
        <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1 }}>
          <TextField label="Code" value={accountForm.code} onChange={(e) => setAccountForm({ ...accountForm, code: e.target.value })} required />
          <TextField label="Name" value={accountForm.name} onChange={(e) => setAccountForm({ ...accountForm, name: e.target.value })} required />
          <TextField select label="Head" value={accountForm.head_id} onChange={(e) => setAccountForm({ ...accountForm, head_id: e.target.value })} required>
            {(heads.data ?? []).map((head) => <MenuItem key={head.id} value={head.id}>{head.code} — {head.name}</MenuItem>)}
          </TextField>
          <TextField select label="Account type" value={accountForm.account_type} onChange={(e) => setAccountForm({ ...accountForm, account_type: e.target.value })}>
            {ACCOUNT_TYPES.map((type) => <MenuItem key={type} value={type}>{type}</MenuItem>)}
          </TextField>
          <TextField label="Bank name" value={accountForm.bank_name} onChange={(e) => setAccountForm({ ...accountForm, bank_name: e.target.value })} />
          <TextField label="Opening balance" type="number" value={accountForm.opening_balance} onChange={(e) => setAccountForm({ ...accountForm, opening_balance: e.target.value })} />
          <TextField select label="Opening nature" value={accountForm.opening_nature} onChange={(e) => setAccountForm({ ...accountForm, opening_nature: e.target.value })}>
            <MenuItem value="DEBIT">Debit</MenuItem>
            <MenuItem value="CREDIT">Credit</MenuItem>
          </TextField>
          <FormControlLabel
            control={<Switch checked={accountForm.is_active} onChange={(e) => setAccountForm({ ...accountForm, is_active: e.target.checked })} />}
            label="Active"
          />
          <Typography variant="caption" color="text.secondary">Opening balances are validated by the backend on save.</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAccountDialog(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => void submitAccount()} disabled={createAccount.isPending}>Save</Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-3" open={removeAccount !== null} onClose={() => setRemoveAccount(null)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-3">Remove account</DialogTitle>
        <DialogContent>
          {removeAccount ? (
            <>
              <Typography>Remove account &quot;{removeAccount.name}&quot;?</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                The account will be soft-deleted (is_active = false). All vouchers, ledger entries, opening records, audit records, and accounting history are preserved. Removal is blocked if the account is referenced by vouchers, ledger entries, or other records.
              </Typography>
            </>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRemoveAccount(null)}>Cancel</Button>
          <Button variant="contained" color="error" onClick={() => void confirmRemoveAccount()} disabled={removeBusy}>
            {removeBusy ? 'Removing…' : 'Remove'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

export default Chart
