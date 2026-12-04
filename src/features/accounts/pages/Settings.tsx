import React, { useState } from 'react'
import {
  Box, Button, Chip, MenuItem, Paper, Switch, FormControlLabel, TextField, Typography,
} from '@mui/material'
import {
  useAccountsCapabilities,
  useAccountsSettings,
  useNotificationHistory,
  useNotificationSettings,
  useSaveNotificationSetting,
  useUpdateSettings,
} from '../hooks/useAccounts'
import {
  AccountsTable,
  ErrorNote,
  type Column,
  PageHeader,
  SectionCard,
} from '../components/AccountsUi'
import { money } from '../utils/format'
import type { NotificationHistory } from '../types'

const DEFAULT_EVENTS = ['voucher.posted', 'voucher.cancelled', 'cheque.state_changed', 'expense.approved', 'fuel.approved']

const Settings: React.FC = () => {
  const settings = useAccountsSettings()
  const notifications = useNotificationSettings()
  const history = useNotificationHistory()
  const update = useUpdateSettings()
  const saveNotification = useSaveNotificationSetting()
  const { canManageSettings, canViewAudit } = useAccountsCapabilities()
  const [formError, setFormError] = useState<unknown>(null)

  const [startMonth, setStartMonth] = useState('4')
  const [currency, setCurrency] = useState('INR')
  const [ceiling, setCeiling] = useState('0')
  const [eventKey, setEventKey] = useState(DEFAULT_EVENTS[0])
  const [recipients, setRecipients] = useState('')
  const [template, setTemplate] = useState('')
  const [enabled, setEnabled] = useState(true)

  React.useEffect(() => {
    if (settings.data) {
      setStartMonth(String(settings.data.financial_year_start_month))
      setCurrency(settings.data.base_currency)
      setCeiling(String(settings.data.dual_approval_ceiling))
    }
  }, [settings.data])

  const historyColumns: Array<Column<NotificationHistory>> = [
    { key: 'event', header: 'Event', render: (row) => row.event_key },
    { key: 'recipient', header: 'Recipient', render: (row) => row.recipient },
    { key: 'status', header: 'Status', render: (row) => <Chip size="small" variant="outlined" label={row.status} /> },
    { key: 'sent', header: 'Sent at', render: (row) => row.sent_at ?? '—' },
  ]

  const run = async (action: () => Promise<unknown>) => {
    setFormError(null)
    try { await action() } catch (error) { setFormError(error) }
  }

  const submitSettings = async () => run(async () => {
    await update.mutateAsync({
      financial_year_start_month: Number(startMonth),
      base_currency: currency,
      dual_approval_ceiling: Number(ceiling || 0),
    })
  })

  const submitNotification = async () => run(async () => {
    await saveNotification.mutateAsync({
      event_key: eventKey,
      is_enabled: enabled,
      recipients: recipients.split(',').map((value) => value.trim()).filter(Boolean),
      template: template || null,
    })
  })

  return (
    <Box>
      <PageHeader title="Accounts Settings" subtitle="Financial year, currency, approval ceiling and notification recipients." />
      <ErrorNote error={settings.error ?? notifications.error ?? history.error ?? formError} />

      <SectionCard title="Financial configuration">
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <TextField select size="small" label="Financial year starts" value={startMonth} onChange={(e) => setStartMonth(e.target.value)} sx={{ minWidth: 180 }} disabled={!canManageSettings}>
            {Array.from({ length: 12 }, (_, index) => index + 1).map((month) => (
              <MenuItem key={month} value={String(month)}>Month {month}</MenuItem>
            ))}
          </TextField>
          <TextField size="small" label="Base currency" value={currency} onChange={(e) => setCurrency(e.target.value)} disabled={!canManageSettings} />
          <TextField size="small" label="Dual approval ceiling" type="number" value={ceiling} onChange={(e) => setCeiling(e.target.value)} disabled={!canManageSettings} helperText={`Amounts above ${money(Number(ceiling || 0), currency)} need a second approval`} />
          {canManageSettings && <Button size="small" variant="contained" disabled={update.isPending} onClick={() => void submitSettings()}>Save settings</Button>}
        </Box>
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

      {canViewAudit && (
        <SectionCard title="Notification history">
          <Paper variant="outlined">
            <AccountsTable columns={historyColumns} rows={history.data ?? []} rowKey={(row) => row.id} empty="No notification attempts yet." />
          </Paper>
        </SectionCard>
      )}
    </Box>
  )
}

export default Settings
