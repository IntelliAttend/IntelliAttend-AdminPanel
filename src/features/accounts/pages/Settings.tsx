import React, { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { Delete, Pencil, Plus, RefreshCw, Search, Star } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import {
  useAccountHeads,
  useAccountsCapabilities,
  useAccountsList,
  useAccountsSettings,
  useCreateAccount,
  useNotificationSettings,
  usePayeeTypes,
  useSaveNotificationSetting,
  useUpdateSettings,
} from '../hooks/useAccounts'
import { accountsApi } from '../api'
import { ErrorNote, PageHeader, SectionCard } from '../components/AccountsUi'
import type {
  PayeeType,
  PayeeTypePayload,
} from '../types'
import AccountsChart from './AccountsChart'

const DEFAULT_EVENTS = [
  'voucher.posted',
  'voucher.cancelled',
  'cheque.state_changed',
  'expense.approved',
  'fuel.approved',
]

interface PayeeForm {
  name: string
  code: string
  description: string
  is_active: boolean
  is_default: boolean
  display_order: string
}
const blankPayee = (): PayeeForm => ({
  name: '',
  code: '',
  description: '',
  is_active: true,
  is_default: false,
  display_order: '0',
})

const Settings: React.FC = () => {
  const queryClient = useQueryClient()
  const settings = useAccountsSettings()
  const notifications = useNotificationSettings()
  const accounts = useAccountsList()
  const payeeTypes = usePayeeTypes(true)
  const update = useUpdateSettings()
  const saveNotification = useSaveNotificationSetting()
  const { canManageSettings } = useAccountsCapabilities()
  const [formError, setFormError] = useState<unknown>(null)

  const [numberMode, setNumberMode] = useState<'AUTO' | 'MANUAL'>('AUTO')
  const [paymentMethods, setPaymentMethods] = useState<string[]>(['CASH', 'BANK_TRANSFER', 'CHEQUE', 'UPI'])
  const [newMethod, setNewMethod] = useState('')
  const [defaultCashId, setDefaultCashId] = useState('')
  const [addAccountFor, setAddAccountFor] = useState<'CASH' | null>(null)
  const [newAccountForm, setNewAccountForm] = useState({ code: '', name: '', head_id: '' })
  const heads = useAccountHeads()
  const createAccount = useCreateAccount()
  const [eventKey, setEventKey] = useState(DEFAULT_EVENTS[0])
  const [recipients, setRecipients] = useState('')
  const [template, setTemplate] = useState('')
  const [enabled, setEnabled] = useState(true)

  // Payee Type management (Voucher Settings)
  const [payeeSearch, setPayeeSearch] = useState('')
  const [payeeDialog, setPayeeDialog] = useState<{ open: boolean; id: string | null }>({
    open: false,
    id: null,
  })
  const [payeeForm, setPayeeForm] = useState<PayeeForm>(blankPayee())
  const [payeeDeleteTarget, setPayeeDeleteTarget] = useState<PayeeType | null>(null)
  const [payeeBusy, setPayeeBusy] = useState(false)
  const [payeeError, setPayeeError] = useState<string | null>(null)

  React.useEffect(() => {
    if (settings.data) {
      setNumberMode(settings.data.voucher_number_mode === 'MANUAL' ? 'MANUAL' : 'AUTO')
      const modes = (settings.data.payment_modes ?? []).map((v) => v.trim().toUpperCase()).filter(Boolean)
      setPaymentMethods(modes.length ? modes : ['CASH', 'BANK_TRANSFER'])
      setDefaultCashId(settings.data.default_cash_account_id ?? '')
    }
  }, [settings.data])

  const run = async (action: () => Promise<unknown>) => {
    setFormError(null)
    try {
      await action()
    } catch (error) {
      setFormError(error)
    }
  }

  const cashOptions = (accounts.data ?? []).filter((a) => a.is_active && a.account_type === 'CASH')

  const submitNewAccount = async () => {
    if (!addAccountFor) return
    if (!newAccountForm.code.trim() || !newAccountForm.name.trim() || !newAccountForm.head_id) {
      setFormError(new Error('Code, name and head are required.'))
      return
    }
    try {
      await createAccount.mutateAsync({
        code: newAccountForm.code.trim(),
        name: newAccountForm.name.trim(),
        head_id: newAccountForm.head_id,
        account_type: addAccountFor,
        bank_name: null,
        opening_balance: 0,
        opening_nature: 'DEBIT',
        is_active: true,
      })
      setAddAccountFor(null)
      setNewAccountForm({ code: '', name: '', head_id: '' })
      void queryClient.invalidateQueries({ queryKey: ['accounts'] })
    } catch (error) {
      setFormError(error)
    }
  }

  const addPaymentMethod = () => {
    const name = newMethod.trim().toUpperCase().replace(/\s+/g, '_')
    if (!name) return
    if (paymentMethods.some((m) => m.toUpperCase() === name)) {
      setFormError(new Error(`Payment method "${name}" already exists.`))
      return
    }
    setFormError(null)
    setPaymentMethods((cur) => [...cur, name])
    setNewMethod('')
  }

  const submitSettings = async () =>
    run(async () => {
      const modes = paymentMethods.map((m) => m.trim().toUpperCase()).filter(Boolean)
      const seen = new Set<string>()
      for (const m of modes) {
        if (seen.has(m)) throw new Error(`Duplicate payment method: ${m}`)
        seen.add(m)
      }
      if (modes.length === 0) throw new Error('Add at least one payment method.')
      await update.mutateAsync({
        voucher_number_mode: numberMode,
        payment_modes: modes,
        default_cash_account_id: defaultCashId || null,
      })
    })

  const submitNotification = async () =>
    run(async () => {
      await saveNotification.mutateAsync({
        event_key: eventKey,
        is_enabled: enabled,
        recipients: recipients
          .split(',')
          .map((value) => value.trim())
          .filter(Boolean),
        template: template || null,
      })
    })

  const invalidatePayees = async () => {
    await queryClient.invalidateQueries({ queryKey: ['accounts', 'payee-types'] })
  }

  const openPayeeCreate = () => {
    setPayeeError(null)
    setPayeeForm(blankPayee())
    setPayeeDialog({ open: true, id: null })
  }
  const openPayeeEdit = (row: PayeeType) => {
    setPayeeError(null)
    setPayeeForm({
      name: row.name,
      code: row.code,
      description: row.description ?? '',
      is_active: row.is_active,
      is_default: row.is_default,
      display_order: String(row.display_order ?? 0),
    })
    setPayeeDialog({ open: true, id: row.id })
  }
  const savePayee = async () => {
    setPayeeBusy(true)
    setPayeeError(null)
    try {
      const body: PayeeTypePayload = {
        name: payeeForm.name.trim(),
        code: payeeForm.code.trim() || undefined,
        description: payeeForm.description.trim() || null,
        is_active: payeeForm.is_active,
        is_default: payeeForm.is_default,
        display_order: Number(payeeForm.display_order || 0),
      }
      if (!body.name) throw new Error('Payee Type name is required.')
      if (payeeDialog.id) await accountsApi.updatePayeeType(payeeDialog.id, body)
      else await accountsApi.createPayeeType(body)
      await invalidatePayees()
      setPayeeDialog({ open: false, id: null })
    } catch (error) {
      setPayeeError(error instanceof Error ? error.message : 'Could not save Payee Type.')
    } finally {
      setPayeeBusy(false)
    }
  }
  const togglePayee = async (row: PayeeType) => {
    setPayeeError(null)
    try {
      await accountsApi.togglePayeeType(row.id)
      await invalidatePayees()
    } catch (error) {
      setPayeeError(error instanceof Error ? error.message : 'Could not update Payee Type.')
    }
  }
  const makeDefaultPayee = async (row: PayeeType) => {
    setPayeeError(null)
    try {
      await accountsApi.defaultPayeeType(row.id)
      await invalidatePayees()
    } catch (error) {
      setPayeeError(error instanceof Error ? error.message : 'Could not set default Payee Type.')
    }
  }
  const deletePayee = (row: PayeeType) => {
    setPayeeDeleteTarget(row)
  }

  const confirmDeletePayee = async () => {
    if (!payeeDeleteTarget) return
    setPayeeError(null)
    try {
      await accountsApi.deletePayeeType(payeeDeleteTarget.id)
      await invalidatePayees()
      setPayeeDeleteTarget(null)
    } catch (error) {
      setPayeeError(error instanceof Error ? error.message : 'Could not delete Payee Type.')
    }
  }

  const filteredPayees = (payeeTypes.data ?? []).filter((row) => {
    const q = payeeSearch.trim().toLowerCase()
    if (!q) return true
    return [row.name, row.code, row.description ?? ''].some((value) => value.toLowerCase().includes(q))
  })

  return (
    <Box>
      <PageHeader
        title="Accounts Settings"
        subtitle="Financial year, voucher numbering, voucher settings, payment modes, validations, workflow and notifications."
      />
      <ErrorNote error={settings.error ?? notifications.error ?? formError} />

      <SectionCard title="Voucher numbering">
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
          <FormControlLabel
            control={
              <Switch
                checked={numberMode === 'MANUAL'}
                onChange={(e) => setNumberMode(e.target.checked ? 'MANUAL' : 'AUTO')}
                disabled={!canManageSettings}
              />
            }
            label={numberMode === 'MANUAL' ? 'Voucher number: Manual' : 'Voucher number: Automatic'}
          />
          <Typography variant="body2" color="text.secondary">
            {numberMode === 'MANUAL'
              ? 'You will type the voucher number when creating a voucher.'
              : 'Voucher numbers are generated and stored automatically.'}
          </Typography>
          {canManageSettings && (
            <Button size="small" variant="contained" disabled={update.isPending} onClick={() => void submitSettings()}>
              Save
            </Button>
          )}
        </Box>
      </SectionCard>

      <SectionCard title="Payment Methods & Default Accounts">
        <Stack spacing={1.5}>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
              <TextField
                select
                size="small"
                label="Cash account"
                value={defaultCashId}
                onChange={(e) => setDefaultCashId(e.target.value)}
                disabled={!canManageSettings}
                sx={{ minWidth: 260 }}
              >
                <MenuItem value="">None</MenuItem>
                {cashOptions.map((a) => (
                  <MenuItem key={a.id} value={a.id}>
                    {a.name} ({a.code})
                  </MenuItem>
                ))}
              </TextField>
              <Tooltip title="Add a new cash account (e.g. In Hand)">
                <IconButton aria-label="Add a new cash account (e.g. In Hand)" size="small" disabled={!canManageSettings} onClick={() => setAddAccountFor('CASH')}>
                  <Plus size={16} />
                </IconButton>
              </Tooltip>
            </Box>
          </Box>

          <Box>
            <Typography variant="subtitle2" sx={{ mb: 1 }}>Payment methods</Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1 }}>
              {paymentMethods.map((method) => (
                <Chip
                  key={method}
                  label={method.replaceAll('_', ' ')}
                  onDelete={canManageSettings ? () => setPaymentMethods((cur) => cur.filter((m) => m !== method)) : undefined}
                />
              ))}
              {paymentMethods.length === 0 && (
                <Typography variant="body2" color="text.secondary">No payment methods added yet.</Typography>
              )}
            </Box>
            {canManageSettings && (
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'flex-start', flexWrap: 'wrap' }}>
                <TextField
                  size="small"
                  label="New payment method"
                  placeholder="e.g. UPI"
                  value={newMethod}
                  onChange={(e) => setNewMethod(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault()
                      addPaymentMethod()
                    }
                  }}
                  sx={{ width: 260 }}
                />
                <Button size="small" variant="outlined" startIcon={<Plus size={15} />} onClick={addPaymentMethod}>
                  Add Payment Method
                </Button>
              </Box>
            )}
          </Box>

          {canManageSettings && (
            <Box>
              <Button size="small" variant="contained" disabled={update.isPending} onClick={() => void submitSettings()}>
                Save
              </Button>
            </Box>
          )}
        </Stack>
      </SectionCard>

      <SectionCard title="Voucher Settings — Payee Type Management">
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          Configure who you pay. Payee Types appear in the Voucher Entry “Payee Type” dropdown. “Payment To” on the voucher
          remains the actual recipient name.
        </Typography>
        {payeeError && <Alert severity="error" sx={{ mb: 1.5 }}>{payeeError}</Alert>}
        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', alignItems: 'center', mb: 1.5 }}>
          <TextField
            size="small"
            placeholder="Search payee types"
            value={payeeSearch}
            onChange={(e) => setPayeeSearch(e.target.value)}
            InputProps={{ startAdornment: <Search size={15} style={{ marginRight: 6 }} /> }}
            sx={{ width: 280 }}
          />
          <Box sx={{ flex: 1 }} />
          {canManageSettings && (
            <Button size="small" variant="contained" startIcon={<Plus size={15} />} onClick={openPayeeCreate}>
              Add Payee Type
            </Button>
          )}
          <Tooltip title="Refresh">
            <IconButton size="small" onClick={() => void invalidatePayees()} aria-label="Refresh payee types">
              <RefreshCw size={16} />
            </IconButton>
          </Tooltip>
        </Box>
        <Paper variant="outlined" sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow sx={{ bgcolor: '#f1f5f9' }}>
                <TableCell sx={{ fontWeight: 700 }}>Payee Type</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Code</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Description</TableCell>
                <TableCell sx={{ fontWeight: 700, width: 80 }}>Order</TableCell>
                <TableCell sx={{ fontWeight: 700, width: 100 }}>Status</TableCell>
                <TableCell sx={{ fontWeight: 700, width: 110 }}>Vouchers</TableCell>
                <TableCell sx={{ fontWeight: 700, width: 220 }} align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {payeeTypes.isLoading ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 4 }}>
                    <CircularProgress size={20} /> <Typography component="span" variant="body2" sx={{ ml: 1 }}>Loading payee types…</Typography>
                  </TableCell>
                </TableRow>
              ) : payeeTypes.isError ? (
                <TableRow>
                  <TableCell colSpan={7}>
                    <Alert severity="error">Could not load Payee Types. Check your connection and retry.</Alert>
                  </TableCell>
                </TableRow>
              ) : filteredPayees.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                    {payeeSearch ? 'No payee types match your search.' : 'No Payee Types yet. Add Teacher, Vendor, Supplier, etc.'}
                  </TableCell>
                </TableRow>
              ) : (
                filteredPayees.map((row) => (
                  <TableRow key={row.id} hover>
                    <TableCell>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        {row.is_default && <Star size={14} color="#d97706" fill="#d97706" />}
                        <Typography variant="body2" fontWeight={600}>{row.name}</Typography>
                        {row.is_default && <Chip size="small" label="Default" color="warning" variant="outlined" />}
                      </Box>
                    </TableCell>
                    <TableCell><Typography variant="body2" sx={{ fontFamily: 'monospace' }}>{row.code}</Typography></TableCell>
                    <TableCell><Typography variant="body2" color="text.secondary">{row.description || '—'}</Typography></TableCell>
                    <TableCell>{row.display_order}</TableCell>
                    <TableCell>
                      <Chip size="small" label={row.is_active ? 'Active' : 'Inactive'} color={row.is_active ? 'success' : 'default'} variant="outlined" />
                    </TableCell>
                    <TableCell>{row.usage_count ?? 0}</TableCell>
                    <TableCell align="right">
                      {canManageSettings && (
                        <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                          <Tooltip title="Edit">
                            <IconButton size="small" aria-label={`Edit ${row.name}`} onClick={() => openPayeeEdit(row)}>
                              <Pencil size={15} />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title={row.is_active ? 'Deactivate (hidden for new vouchers)' : 'Activate'}>
                            <IconButton size="small" aria-label={`${row.is_active ? 'Deactivate' : 'Activate'} ${row.name}`} onClick={() => void togglePayee(row)}>
                              <Switch size="small" checked={row.is_active} readOnly />
                            </IconButton>
                          </Tooltip>
                          <Tooltip title="Set as default">
                            <span>
                              <IconButton size="small" aria-label={`Set ${row.name} as default`} disabled={row.is_default} onClick={() => void makeDefaultPayee(row)}>
                                <Star size={15} />
                              </IconButton>
                            </span>
                          </Tooltip>
                          <Tooltip title={row.usage_count ? 'Used by vouchers (deactivate instead)' : 'Delete'}>
                            <span>
                              <IconButton size="small" aria-label={`Delete ${row.name}`} color="error" disabled={Boolean(row.usage_count)} onClick={() => void deletePayee(row)}>
                                <Delete size={15} />
                              </IconButton>
                            </span>
                          </Tooltip>
                        </Stack>
                      )}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </Paper>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          Inactive types stay on historical vouchers but cannot be selected for new vouchers. Types used by vouchers cannot be deleted.
        </Typography>
      </SectionCard>

      <SectionCard title="Chart of Accounts">
        <AccountsChart />
      </SectionCard>

      <SectionCard title="Notification recipients & templates">
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <TextField select size="small" label="Event" value={eventKey} onChange={(e) => setEventKey(e.target.value)} sx={{ minWidth: 200 }} disabled={!canManageSettings}>
            {Array.from(new Set([...DEFAULT_EVENTS, ...(notifications.data ?? []).map((item) => item.event_key)])).map((key) => (
              <MenuItem key={key} value={key}>{key}</MenuItem>
            ))}
          </TextField>
          <TextField size="small" label="Recipients (comma-separated emails)" value={recipients} onChange={(e) => setRecipients(e.target.value)} sx={{ flex: 1, minWidth: 260 }} disabled={!canManageSettings} />
          <TextField size="small" label="Message template" value={template} onChange={(e) => setTemplate(e.target.value)} sx={{ flex: 1, minWidth: 260 }} disabled={!canManageSettings} />
          <FormControlLabel control={<Switch checked={enabled} onChange={(e) => setEnabled(e.target.checked)} disabled={!canManageSettings} />} label="Enabled" />
          {canManageSettings && <Button size="small" variant="contained" disabled={saveNotification.isPending} onClick={() => void submitNotification()}>Save notification</Button>}
        </Box>
        <Typography variant="caption" color="text.secondary">
          Recipients and templates are stored per tenant — no credentials or addresses are hardcoded.
        </Typography>
        <Box sx={{ mt: 2 }}>
          {(notifications.data ?? []).map((item) => (
            <Typography key={item.id} variant="body2">
              {item.event_key}: {item.is_enabled ? 'enabled' : 'disabled'} · {item.recipients.join(', ') || 'no recipients'}
            </Typography>
          ))}
        </Box>
      </SectionCard>
      <Dialog aria-labelledby="dialog-title-1" open={addAccountFor !== null} onClose={() => setAddAccountFor(null)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-1">Add cash account</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Code"
              value={newAccountForm.code}
              onChange={(e) => setNewAccountForm((c) => ({ ...c, code: e.target.value }))}
              required
              fullWidth
              autoFocus
            />
            <TextField
              label="Name"
              value={newAccountForm.name}
              onChange={(e) => setNewAccountForm((c) => ({ ...c, name: e.target.value }))}
              required
              fullWidth
            />
            <TextField
              select
              label="Head"
              value={newAccountForm.head_id}
              onChange={(e) => setNewAccountForm((c) => ({ ...c, head_id: e.target.value }))}
              required
              fullWidth
            >
              <MenuItem value="">Select a head</MenuItem>
              {(heads.data ?? []).map((head) => (
                <MenuItem key={head.id} value={head.id}>
                  {head.code} — {head.name}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddAccountFor(null)}>Cancel</Button>
          <Button variant="contained" onClick={() => void submitNewAccount()} disabled={createAccount.isPending}>
            {createAccount.isPending ? 'Saving…' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-2" open={payeeDialog.open} onClose={() => !payeeBusy && setPayeeDialog({ open: false, id: null })} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-2">{payeeDialog.id ? 'Edit Payee Type' : 'Add Payee Type'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {payeeError && <Alert severity="error">{payeeError}</Alert>}
            <TextField label="Payee Type Name" value={payeeForm.name} onChange={(e) => setPayeeForm((c) => ({ ...c, name: e.target.value }))} required fullWidth autoFocus />
            <TextField label="Unique Code" value={payeeForm.code} onChange={(e) => setPayeeForm((c) => ({ ...c, code: e.target.value }))} helperText="Leave blank to auto-generate (e.g. TEACHER)." fullWidth />
            <TextField label="Description" value={payeeForm.description} onChange={(e) => setPayeeForm((c) => ({ ...c, description: e.target.value }))} fullWidth multiline minRows={2} />
            <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
              <TextField label="Display Order" type="number" value={payeeForm.display_order} onChange={(e) => setPayeeForm((c) => ({ ...c, display_order: e.target.value }))} sx={{ width: 160 }} />
              <FormControlLabel control={<Switch checked={payeeForm.is_active} onChange={(e) => setPayeeForm((c) => ({ ...c, is_active: e.target.checked }))} />} label="Active" />
              <FormControlLabel control={<Switch checked={payeeForm.is_default} onChange={(e) => setPayeeForm((c) => ({ ...c, is_default: e.target.checked, is_active: e.target.checked ? true : c.is_active }))} />} label="Default" />
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPayeeDialog({ open: false, id: null })} disabled={payeeBusy}>Cancel</Button>
          <Button variant="contained" onClick={() => void savePayee()} disabled={payeeBusy}>
            {payeeBusy ? 'Saving…' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-3" open={payeeDeleteTarget !== null} onClose={() => setPayeeDeleteTarget(null)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-3">Delete Payee Type</DialogTitle>
        <DialogContent>
          {payeeDeleteTarget ? (
            <>
              <Typography>Delete &quot;{payeeDeleteTarget.name}&quot;?</Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                This is only allowed when it has no vouchers.
              </Typography>
            </>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPayeeDeleteTarget(null)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            disabled={Boolean(payeeDeleteTarget?.usage_count)}
            onClick={() => void confirmDeletePayee()}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

export default Settings
