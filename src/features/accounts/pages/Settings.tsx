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
  const [numberFormat, setNumberFormat] = useState('{PREFIX}-{SEQ:5}')
  const [paymentModes, setPaymentModes] = useState('CASH, BANK_TRANSFER, CHEQUE, UPI, NEFT, RTGS, OTHER')
  const [allowPastDates, setAllowPastDates] = useState(true)
  const [pastDateLimit, setPastDateLimit] = useState('365')
  const [eventKey, setEventKey] = useState(DEFAULT_EVENTS[0])
  const [recipients, setRecipients] = useState('')
  const [template, setTemplate] = useState('')
  const [enabled, setEnabled] = useState(true)

  React.useEffect(() => {
    if (settings.data) {
      setStartMonth(String(settings.data.financial_year_start_month))
      setCurrency(settings.data.base_currency)
      setCeiling(String(settings.data.dual_approval_ceiling))
      setNumberFormat(settings.data.voucher_number_format || '{PREFIX}-{SEQ:5}')
      setPaymentModes((settings.data.payment_modes ?? []).join(', '))
      setAllowPastDates(settings.data.allow_past_dates)
      setPastDateLimit(String(settings.data.past_date_limit_days ?? 365))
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
      voucher_number_format: numberFormat.trim(),
      payment_modes: paymentModes
        .split(',')
        .map((value) => value.trim().toUpperCase())
        .filter(Boolean),
      allow_past_dates: allowPastDates,
      past_date_limit_days: Number(pastDateLimit || 0),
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

      <SectionCard title="Voucher entry configuration">
        <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <TextField
            size="small"
            label="Voucher number format"
            value={numberFormat}
            onChange={(e) => setNumberFormat(e.target.value)}
            disabled={!canManageSettings}
            sx={{ minWidth: 240 }}
            helperText="Tokens: {PREFIX} {TYPE} {FY} {SEQ} or {SEQ:5}. Example: {PREFIX}-{FY}-{SEQ:4}"
          />
          <TextField
            size="small"
            label="Payment modes (comma-separated)"
            value={paymentModes}
            onChange={(e) => setPaymentModes(e.target.value)}
            disabled={!canManageSettings}
            sx={{ flex: 1, minWidth: 320 }}
            helperText="These modes drive the entry form and are validated on the server."
          />
          <FormControlLabel
            control={
              <Switch
                checked={allowPastDates}
                onChange={(e) => setAllowPastDates(e.target.checked)}
                disabled={!canManageSettings}
              />
            }
            label="Allow past-dated vouchers"
          />
          <TextField
            size="small"
            type="number"
            label="Past date limit (days)"
            value={pastDateLimit}
            onChange={(e) => setPastDateLimit(e.target.value)}
            disabled={!canManageSettings || !allowPastDates}
            inputProps={{ min: 0, max: 3650 }}
            helperText="0 means no limit (still bounded by the active financial year)."
            sx={{ width: 220 }}
          />
          {canManageSettings && (
            <Button
              size="small"
              variant="contained"
              disabled={update.isPending}
              onClick={() => void submitSettings()}
            >
              Save voucher settings
            </Button>
          )}
        </Box>
        <Typography variant="caption" color="text.secondary">
          Sequence numbers are allocated per financial year inside the save transaction, so two
          simultaneous entries can never receive the same voucher number.
        </Typography>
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
