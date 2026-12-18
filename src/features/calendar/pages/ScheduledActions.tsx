import React, { useState } from 'react'
import {
  Alert, Box, Button, Card, Checkbox, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, FormControlLabel, IconButton, MenuItem, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Tooltip, Typography, alpha, useTheme,
} from '@mui/material'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import {
  useActionRegistry, useCalendarActions, useCreateCalendarAction, useDeleteCalendarAction,
  useDueCalendarActions, useUpdateCalendarAction,
  type CalendarAction, type CalendarActionPayload,
} from '@hooks/useApi'

const emptyForm: CalendarActionPayload = {
  name: '', action_type: 'result.release', module_code: 'admin_console',
  trigger_type: 'time', trigger_date: new Date().toISOString().slice(0, 10),
  trigger_time: '00:00', source_code: '', scope_type: 'institution', scope_id: '',
  conditions: {}, payload: {}, enabled: true, status: 'published',
}

const ScheduledActions: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const brand = '#0d9488'

  const [open, setOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [form, setForm] = useState<CalendarActionPayload>(emptyForm)
  const [error, setError] = useState('')
  const [dueDay, setDueDay] = useState(new Date().toISOString().slice(0, 10))
  const [dueTime, setDueTime] = useState('09:00')
  const [conditionsText, setConditionsText] = useState('{}')
  const [payloadText, setPayloadText] = useState('{}')

  const { data: actions = [] } = useCalendarActions()
  const { data: registry = [] } = useActionRegistry()
  const { data: due = [] } = useDueCalendarActions(dueDay, dueTime)
  const createMutation = useCreateCalendarAction()
  const updateMutation = useUpdateCalendarAction()
  const deleteMutation = useDeleteCalendarAction()

  const setField = (field: keyof CalendarActionPayload, value: string | boolean) =>
    setForm((prev) => {
      const next = { ...prev, [field]: value }
      if (field === 'action_type') {
        const spec = registry.find((item) => item.code === value)
        if (spec) next.module_code = spec.module
      }
      return next
    })

  const openForm = (action?: CalendarAction) => {
    setError('')
    setEditingId(action?.id ?? null)
    const next: CalendarActionPayload = action ? {
      name: action.name,
      action_type: action.action_type,
      module_code: action.module_code,
      trigger_type: action.trigger_type,
      trigger_date: action.trigger_date || null,
      trigger_time: action.trigger_time || null,
      source_code: action.source_code || null,
      scope_type: action.scope_type,
      scope_id: action.scope_id || null,
      conditions: action.conditions || {},
      payload: action.payload || {},
      enabled: action.enabled,
      status: action.status,
    } : { ...emptyForm }
    setForm(next)
    setConditionsText(JSON.stringify(next.conditions || {}, null, 2))
    setPayloadText(JSON.stringify(next.payload || {}, null, 2))
    setOpen(true)
  }

  const save = async () => {
    setError('')
    let conditions: Record<string, unknown>
    let payload: Record<string, unknown>
    try {
      conditions = JSON.parse(conditionsText)
      payload = JSON.parse(payloadText)
    } catch {
      setError('Conditions and payload must be valid JSON')
      return
    }
    const body = { ...form, conditions, payload }
    try {
      if (editingId) await updateMutation.mutateAsync({ id: editingId, payload: body })
      else await createMutation.mutateAsync(body)
      setOpen(false)
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to save action')
    }
  }

  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Reveal as="div" delay={0.05} y={9}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>Scheduled Actions</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.84rem' }}>
              Tenant-configured work on the timeline — result releases, board context, orders, audits and notifications.
            </Typography>
          </Box>
          <Button variant="contained" startIcon={<Plus size={14} />} onClick={() => openForm()}
            sx={{ textTransform: 'none', borderRadius: 2, bgcolor: brand, '&:hover': { bgcolor: '#0f766e' } }}>
            Add action
          </Button>
        </Box>
      </Reveal>

      <Reveal as="div" delay={0.09} y={9}>
        <Card sx={{ borderRadius: 2.5, border: `1px solid ${border}`, bgcolor: isDark ? '#121212' : '#fff', overflow: 'hidden' }}>
          <Box sx={{ px: 3, py: 2, display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', borderBottom: `1px solid ${border}` }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>DUE ACTIONS</Typography>
            <TextField type="date" size="small" value={dueDay} onChange={(e) => setDueDay(e.target.value)} InputLabelProps={{ shrink: true }} sx={{ width: 180 }} />
            <TextField type="time" size="small" value={dueTime} onChange={(e) => setDueTime(e.target.value)} InputLabelProps={{ shrink: true }} sx={{ width: 130 }} />
            <Chip size="small" label={`${due.length} due`} sx={{ fontSize: '0.68rem', bgcolor: alpha(brand, 0.12), color: brand }} />
          </Box>
          {due.length === 0 ? (
            <Box sx={{ p: 3, color: 'text.secondary', fontSize: '0.8rem' }}>No actions due at this local date/time.</Box>
          ) : (
            <Stack spacing={1} sx={{ p: 2 }}>
              {due.map((action) => (
                <Box key={action.id} sx={{ p: 1.25, border: `1px solid ${border}`, borderRadius: 2 }}>
                  <Typography sx={{ fontSize: '0.8rem', fontWeight: 600 }}>{action.name}</Typography>
                  <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
                    {action.action_type} · {action.module_code} · {action.trigger_type}
                    {action.trigger_time ? ` at ${action.trigger_time}` : ''}
                  </Typography>
                </Box>
              ))}
            </Stack>
          )}
        </Card>
      </Reveal>

      <Reveal as="div" delay={0.12} y={9}>
        <Card sx={{ borderRadius: 2.5, border: `1px solid ${border}`, bgcolor: isDark ? '#121212' : '#fff', overflow: 'hidden' }}>
          <Box sx={{ px: 3, py: 2, borderBottom: `1px solid ${border}` }}>
            <Typography sx={{ fontWeight: 600, fontSize: '0.92rem' }}>Configured actions ({actions.length})</Typography>
          </Box>
          {actions.length === 0 ? (
            <Box sx={{ p: 4, textAlign: 'center', color: 'text.secondary', fontSize: '0.8rem' }}>No scheduled actions configured.</Box>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>NAME</TableCell>
                    <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>TYPE / MODULE</TableCell>
                    <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>TRIGGER</TableCell>
                    <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>STATE</TableCell>
                    <TableCell />
                  </TableRow>
                </TableHead>
                <TableBody>
                  {actions.map((action) => (
                    <TableRow key={action.id} hover>
                      <TableCell sx={{ fontSize: '0.8rem' }}>{action.name}</TableCell>
                      <TableCell sx={{ fontSize: '0.72rem' }}>{action.action_type}<br /><Typography variant="caption" color="text.secondary">{action.module_code}</Typography></TableCell>
                      <TableCell sx={{ fontSize: '0.72rem' }}>
                        {action.trigger_type}{action.trigger_date ? ` · ${action.trigger_date}` : ''}{action.trigger_time ? ` ${action.trigger_time}` : ''}
                        {action.source_code ? ` · ${action.source_code}` : ''}
                      </TableCell>
                      <TableCell>
                        <Chip size="small" label={action.status} sx={{ fontSize: '0.6rem', height: 20, bgcolor: alpha(brand, 0.12), color: brand }} />
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.64rem', display: 'block' }}>dispatched {action.dispatch_count}×</Typography>
                      </TableCell>
                      <TableCell>
                        <Tooltip title="Edit"><IconButton aria-label="Edit" size="small" onClick={() => openForm(action)} sx={{ color: brand }}><Pencil size={12} /></IconButton></Tooltip>
                        <Tooltip title="Delete"><IconButton aria-label="Delete" size="small" onClick={() => deleteMutation.mutate(action.id)} sx={{ color: '#ef4444' }}><Trash2 size={12} /></IconButton></Tooltip>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Card>
      </Reveal>

      <Dialog aria-labelledby="dialog-title-1" open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-1" sx={{ fontSize: '0.95rem', fontWeight: 600 }}>{editingId ? 'Edit scheduled action' : 'Add scheduled action'}</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ mt: 1 }}>
            <TextField label="Name" value={form.name} onChange={(e) => setField('name', e.target.value)} fullWidth size="small" />
            <TextField select label="Action type" value={form.action_type} onChange={(e) => setField('action_type', e.target.value)} fullWidth size="small">
              {registry.map((spec) => <MenuItem key={spec.code} value={spec.code}>{spec.label} ({spec.code})</MenuItem>)}
            </TextField>
            <TextField label="Module (from registry)" value={form.module_code} fullWidth size="small" InputProps={{ readOnly: true }} />
            <TextField select label="Trigger" value={form.trigger_type} onChange={(e) => setField('trigger_type', e.target.value)} fullWidth size="small">
              {['time', 'calendar_event', 'threshold'].map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
            </TextField>
            {form.trigger_type === 'time' && (
              <Box sx={{ display: 'flex', gap: 1 }}>
                <TextField label="Date" type="date" value={form.trigger_date || ''} onChange={(e) => setField('trigger_date', e.target.value)} fullWidth size="small" InputLabelProps={{ shrink: true }} />
                <TextField label="Time (local)" type="time" value={form.trigger_time || ''} onChange={(e) => setField('trigger_time', e.target.value)} fullWidth size="small" InputLabelProps={{ shrink: true }} />
              </Box>
            )}
            {form.trigger_type === 'calendar_event' && (
              <TextField label="Source code" value={form.source_code || ''} onChange={(e) => setField('source_code', e.target.value)} fullWidth size="small" placeholder="exam, holiday, event..." />
            )}
            <TextField label="Conditions (JSON)" value={conditionsText} onChange={(e) => setConditionsText(e.target.value)} fullWidth size="small" multiline minRows={2} />
            <TextField label="Action payload (JSON)" value={payloadText} onChange={(e) => setPayloadText(e.target.value)} fullWidth size="small" multiline minRows={3} />
            <FormControlLabel control={<Checkbox checked={Boolean(form.enabled)} onChange={(e) => setField('enabled', e.target.checked)} sx={{ color: brand }} />} label="Enabled" />
            {error && <Alert severity="error" sx={{ fontSize: '0.76rem' }}>{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} sx={{ fontSize: '0.78rem' }}>Cancel</Button>
          <Button variant="contained" onClick={save} disabled={createMutation.isPending || updateMutation.isPending} sx={{ fontSize: '0.78rem', bgcolor: brand }}>Save</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

export default ScheduledActions
