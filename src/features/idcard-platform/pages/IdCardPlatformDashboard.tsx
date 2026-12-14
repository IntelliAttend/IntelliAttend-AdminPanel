import { useQuery } from '@tanstack/react-query'
import {
  Alert, alpha, Box, Card, CircularProgress, Chip, Stack, Table, TableBody,
  TableCell, TableHead, TableRow, Typography, useTheme,
} from '@mui/material'
import { Building2, ShieldCheck, ShieldOff, Users } from 'lucide-react'
import { getDashboard, idcardPlatformKeys, platformErrorMessage } from '../api/idcardPlatformApi'
import {
  actionLabel, actionTone, actorLabel, actorTitle, formatWhen, targetLabel,
  type ActionTone,
} from '../utils/dashboardFormat'

const TONE_COLORS: Record<ActionTone, string> = {
  success: '#047857',
  warning: '#b45309',
  error: '#b91c1c',
  info: '#0369a1',
  neutral: '#475569',
}

export default function IdCardPlatformDashboard() {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { data, isLoading, error } = useQuery({
    queryKey: idcardPlatformKeys.dashboard,
    queryFn: getDashboard,
  })

  if (isLoading) {
    return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress size={24} /></Box>
  }
  if (error) return <Alert severity="error">{platformErrorMessage(error)}</Alert>
  if (!data) return null

  const metrics = [
    { label: 'Institutions using ID Cards', value: data.institutions_using_id_cards, icon: <Building2 size={17} />, color: '#0d9488' },
    { label: 'Active institutions', value: data.active_institutions, icon: <ShieldCheck size={17} />, color: '#059669' },
    { label: 'Disabled institutions', value: data.disabled_institutions, icon: <ShieldOff size={17} />, color: '#b45309' },
    { label: 'Active platform admins', value: data.active_platform_admins, icon: <Users size={17} />, color: '#0284c7' },
  ]

  const count = data.recent_changes.length

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>Platform overview</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          Governance metadata only — no institution card, student or RFID records are shown here.
        </Typography>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(4, 1fr)' } }}>
        {metrics.map((metric) => (
          <Card
            key={metric.label}
            sx={{
              p: 2, boxShadow: 'none', border: '1px solid', borderColor: 'divider',
              borderRadius: '14px', height: '100%', minHeight: 88,
              display: 'flex', alignItems: 'center',
            }}
          >
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box sx={{
                width: 38, height: 38, borderRadius: '10px', flexShrink: 0,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                bgcolor: alpha(metric.color, 0.12), color: metric.color,
              }}>
                {metric.icon}
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Typography sx={{ fontWeight: 700, fontSize: '1.35rem', lineHeight: 1.1 }}>{metric.value}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25, lineHeight: 1.3 }}>
                  {metric.label}
                </Typography>
              </Box>
            </Stack>
          </Card>
        ))}
      </Box>

      <Card sx={{ boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: '14px', overflow: 'hidden' }}>
        <Stack
          direction="row" spacing={1} alignItems="baseline" justifyContent="space-between"
          sx={{ px: 2.5, py: 2, borderBottom: '1px solid', borderColor: 'divider' }}
        >
          <Typography sx={{ fontWeight: 700 }}>Recent configuration changes</Typography>
          <Typography variant="caption" color="text.secondary">
            Latest {count} {count === 1 ? 'change' : 'changes'}
          </Typography>
        </Stack>
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small" sx={{ minWidth: 640 }}>
            <TableHead>
              <TableRow sx={{ bgcolor: isDark ? '#1c1c1e' : '#f8fafc' }}>
                <TableCell sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>Action</TableCell>
                <TableCell sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>Actor</TableCell>
                <TableCell sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>Target</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>When</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {count === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                    No configuration changes yet.
                  </TableCell>
                </TableRow>
              ) : data.recent_changes.map((row) => {
                const tone = actionTone(row.action)
                const color = TONE_COLORS[tone]
                return (
                  <TableRow key={row.id} hover>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      <Chip
                        size="small"
                        label={actionLabel(row.action)}
                        title={row.action}
                        sx={{
                          borderRadius: 1.5, height: 24, fontSize: '0.7rem', fontWeight: 600,
                          color, bgcolor: alpha(color, isDark ? 0.18 : 0.1),
                          border: '1px solid', borderColor: alpha(color, 0.25),
                        }}
                      />
                    </TableCell>
                    <TableCell
                      title={actorTitle(row.actor_email, row.actor_id)}
                      sx={{ whiteSpace: 'nowrap', fontSize: '0.82rem' }}
                    >
                      {actorLabel(row.actor_email, row.actor_id)}
                    </TableCell>
                    <TableCell
                      title={`${row.target_type}${row.target_id ? `: ${row.target_id}` : ''}`}
                      sx={{
                        whiteSpace: 'nowrap', fontSize: '0.82rem',
                        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                      }}
                    >
                      {targetLabel(row.target_type, row.target_id)}
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontSize: '0.82rem', color: 'text.secondary' }}>
                      {formatWhen(row.created_at)}
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </Box>
      </Card>
    </Stack>
  )
}
