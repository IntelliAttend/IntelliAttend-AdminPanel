/**
 * Access & Modules — the live, visible answer to "who has what and why".
 * Everything on this screen comes from /api/v1/me/context: the server is the
 * single source of truth. It is intentionally read-only.
 */
import { useState } from 'react'
import {
  Alert, Box, Button, Card, CardContent, Chip, CircularProgress, Dialog,
  DialogActions, DialogContent, DialogTitle, Divider, MenuItem, Stack,
  TextField, Typography,
} from '@mui/material'
import { useAuthStore } from '@store/authStore'
import { useMeContext, useUpdateInstitutionProfile } from '@hooks/useMeContext'
import { useCan } from '@shared/hooks/useCan'
import { Permission } from '@shared/lib/rbac'
import { displayRoleLabel } from '@shared/lib/displayRole'

const TITLE = { fontSize: 22, fontWeight: 700 }

function Chips({ items, color = 'primary' }: { items: string[]; color?: 'primary' | 'default' | 'success' }) {
  if (!items.length) return <Typography variant="body2" color="text.secondary">None</Typography>
  return (
    <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.6}>
      {items.map((item) => <Chip key={item} label={item} size="small" color={color} variant="outlined" />)}
    </Stack>
  )
}

export default function Access() {
  const { data: context, isLoading, error } = useMeContext()
  const role = useAuthStore((s) => s.role)
  const canEdit = useCan(Permission.CONFIG_UPDATE)
  const updateProfile = useUpdateInstitutionProfile()
  const [editOpen, setEditOpen] = useState(false)
  const [form, setForm] = useState<Record<string, any>>({})

  if (isLoading) return <Box p={3}><CircularProgress size={24} /></Box>
  if (error || !context) return <Box p={3}><Alert severity="error">Could not load access context from the server.</Alert></Box>

  const writable = context.permissions.filter((p) =>
    /(?:create|update|delete|approve|collect|manage|issue|clear|enrol|publish|evaluate|dispatch|send|override|act|admin|export|lock|provision)$/.test(p)
  )
  const readable = context.permissions.filter((p) => !writable.includes(p))

  return (
    <Box p={3} sx={{ maxWidth: 1100 }}>
      <Typography sx={TITLE} gutterBottom>Access &amp; Modules</Typography>
      <Stack direction="row" justifyContent="space-between" alignItems="center">
        <Typography variant="body2" color="text.secondary" gutterBottom>
          Live view of what your institution has bought and what your role may do. Source: <code>/api/v1/me/context</code>.
        </Typography>
        {canEdit && context.institution && (
          <Button size="small" variant="outlined" onClick={() => { setForm({ ...context.institution }); setEditOpen(true) }}>
            Edit institution profile
          </Button>
        )}
      </Stack>

      <Stack direction="row" flexWrap="wrap" useFlexGap gap={2} mt={2}>
        <Card sx={{ minWidth: 220, flex: 1 }}>
          <CardContent>
            <Typography variant="overline" color="text.secondary">Identity</Typography>
            <Typography variant="h6">
              {displayRoleLabel(context.role ?? role, context.permissions)}
            </Typography>
            <Typography variant="body2">Tenant: {context.tenant_id ?? 'platform'}</Typography>
            <Typography variant="body2">Plan: {context.plan}</Typography>
            <Typography variant="body2">Template: {context.template}</Typography>
          </CardContent>
        </Card>
        <Card sx={{ minWidth: 260, flex: 1.4 }}>
          <CardContent>
            <Typography variant="overline" color="text.secondary">Institution identity</Typography>
            <Typography variant="h6">{context.institution?.legal_name || context.institution?.name || '—'}</Typography>
            <Typography variant="body2">
              {context.institution?.display_name} · {context.institution?.institution_type} · {context.institution?.progression_rule}
            </Typography>
            <Typography variant="body2">
              Affiliation: {context.institution?.affiliation_board || '—'}
              {context.institution?.affiliation_code ? ` (${context.institution.affiliation_code})` : ''}
            </Typography>
            <Typography variant="body2">
              {[
                context.institution?.address.line1,
                context.institution?.address.city,
                context.institution?.address.state,
                context.institution?.address.country,
              ].filter(Boolean).join(', ') || 'No address on file'}
            </Typography>
            <Typography variant="body2">Fiscal year starts: month {context.institution?.fiscal_year_start_month ?? '—'}</Typography>
            <Typography variant="body2">Contact: {context.institution?.contact.email || '—'}</Typography>
          </CardContent>
        </Card>
        <Card sx={{ minWidth: 220, flex: 1 }}>
          <CardContent>
            <Typography variant="overline" color="text.secondary">Modules enabled</Typography>
            <Box mt={1}><Chips items={context.modules} color="success" /></Box>
          </CardContent>
        </Card>
        <Card sx={{ minWidth: 220, flex: 1 }}>
          <CardContent>
            <Typography variant="overline" color="text.secondary">Dashboards available</Typography>
            <Box mt={1}><Chips items={context.dashboards.map((d) => d.label)} /></Box>
          </CardContent>
        </Card>
      </Stack>

      <Divider sx={{ my: 3 }} />

      <Stack spacing={3}>
        <div>
          <Typography variant="h6" gutterBottom>Capabilities ({context.capabilities.length})</Typography>
          <Chips items={context.capabilities} />
        </div>
        <div>
          <Typography variant="h6" gutterBottom>May read / view ({readable.length})</Typography>
          <Chips items={readable} />
        </div>
        <div>
          <Typography variant="h6" gutterBottom>May change / approve ({writable.length})</Typography>
          <Chips items={writable} color="success" />
        </div>
      </Stack>

      <Alert severity="info" sx={{ mt: 3 }}>
        If a module is disabled by the platform operator, its menu, dashboard card and API all disappear together.
        Your data is preserved and returns when the module is enabled again.
      </Alert>

      <Dialog open={editOpen} onClose={() => setEditOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Edit institution identity</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            {[
              ['name', 'Name'],
              ['legal_name', 'Full legal name'],
              ['display_name', 'Display name'],
              ['institution_type', 'Type (k12/college/university/coaching)'],
              ['affiliation_board', 'Affiliation board'],
              ['affiliation_code', 'Affiliation code'],
              ['address_line1', 'Address line 1'],
              ['city', 'City'],
              ['state', 'State'],
              ['postal_code', 'Postal code'],
              ['country', 'Country'],
              ['contact_email', 'Contact email'],
              ['contact_phone', 'Contact phone'],
            ].map(([key, label]) => (
              <TextField key={key} label={label} size="small" fullWidth
                value={form[key] ?? ''} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
            ))}
            <TextField select label="progression_rule" size="small" fullWidth
              value={form.progression_rule ?? 'annual_grade'}
              onChange={(e) => setForm({ ...form, progression_rule: e.target.value })}>
              <MenuItem value="annual_grade">annual_grade</MenuItem>
              <MenuItem value="credit_based">credit_based</MenuItem>
            </TextField>
            <TextField label="fiscal_year_start_month" type="number" size="small" fullWidth
              value={form.fiscal_year_start_month ?? 7}
              onChange={(e) => setForm({ ...form, fiscal_year_start_month: Number(e.target.value) })} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => {
            const payload: Record<string, unknown> = {}
            for (const key of Object.keys(form)) {
              if (['institution_type', 'progression_rule', 'fiscal_year_start_month'].includes(key)) {
                if (form[key] !== '' && form[key] != null) payload[key] = key === 'fiscal_year_start_month' ? Number(form[key]) : form[key]
              } else if (typeof form[key] === 'string') {
                payload[key] = form[key]
              }
            }
            updateProfile.mutate(payload, { onSuccess: () => setEditOpen(false) })
          }}>Save</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
