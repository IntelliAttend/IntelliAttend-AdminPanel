/**
 * Access & Modules — the live, visible answer to "who has what and why".
 * Everything on this screen comes from /api/v1/me/context: the server is the
 * single source of truth. It is intentionally read-only.
 */
import {
  Alert, Box, Card, CardContent, Chip, CircularProgress, Divider,
  Stack, Typography,
} from '@mui/material'
import { useAuthStore } from '@store/authStore'
import { useMeContext } from '@hooks/useMeContext'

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

  if (isLoading) return <Box p={3}><CircularProgress size={24} /></Box>
  if (error || !context) return <Box p={3}><Alert severity="error">Could not load access context from the server.</Alert></Box>

  const writable = context.permissions.filter((p) =>
    /(?:create|update|delete|approve|collect|manage|issue|clear|enrol|publish|evaluate|dispatch|send|override|act|admin|export|lock|provision)$/.test(p)
  )
  const readable = context.permissions.filter((p) => !writable.includes(p))

  return (
    <Box p={3} sx={{ maxWidth: 1100 }}>
      <Typography sx={TITLE} gutterBottom>Access &amp; Modules</Typography>
      <Typography variant="body2" color="text.secondary" gutterBottom>
        Live view of what your institution has bought and what your role may do. Source: <code>/api/v1/me/context</code>.
      </Typography>

      <Stack direction="row" flexWrap="wrap" useFlexGap gap={2} mt={2}>
        <Card sx={{ minWidth: 220, flex: 1 }}>
          <CardContent>
            <Typography variant="overline" color="text.secondary">Identity</Typography>
            <Typography variant="h6">{role ?? context.persona ?? context.role}</Typography>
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
    </Box>
  )
}
