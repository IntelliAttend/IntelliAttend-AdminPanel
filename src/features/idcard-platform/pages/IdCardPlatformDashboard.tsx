import { useQuery } from '@tanstack/react-query'
import {
  Alert, alpha, Box, Card, CircularProgress, Chip, Stack, Table, TableBody,
  TableCell, TableHead, TableRow, Typography,
} from '@mui/material'
import { Building2, ShieldCheck, ShieldOff, History } from 'lucide-react'
import { getDashboard, idcardPlatformKeys, platformErrorMessage } from '../api/idcardPlatformApi'

export default function IdCardPlatformDashboard() {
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
    { label: 'Institutions using ID Cards', value: data.institutions_using_id_cards, icon: <Building2 size={18} /> },
    { label: 'Active institutions', value: data.active_institutions, icon: <ShieldCheck size={18} /> },
    { label: 'Disabled institutions', value: data.disabled_institutions, icon: <ShieldOff size={18} /> },
    { label: 'Active platform admins', value: data.active_platform_admins, icon: <History size={18} /> },
  ]

  return (
    <Stack spacing={3}>
      <Box>
        <Typography variant="h5" sx={{ fontWeight: 700 }}>Platform overview</Typography>
        <Typography variant="body2" color="text.secondary">
          Governance metadata only — no institution card, student or RFID records are shown here.
        </Typography>
      </Box>

      <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', md: 'repeat(4, 1fr)' } }}>
        {metrics.map((metric) => (
          <Card key={metric.label} sx={{ p: 2.5, boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: 2.5 }}>
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Box sx={{
                width: 36, height: 36, borderRadius: 2, flexShrink: 0,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                bgcolor: alpha('#0d9488', 0.12), color: '#0d9488',
              }}>
                {metric.icon}
              </Box>
              <Box>
                <Typography variant="h5" sx={{ fontWeight: 700 }}>{metric.value}</Typography>
                <Typography variant="caption" color="text.secondary">{metric.label}</Typography>
              </Box>
            </Stack>
          </Card>
        ))}
      </Box>

      <Card sx={{ boxShadow: 'none', border: '1px solid', borderColor: 'divider', borderRadius: 2.5, overflow: 'hidden' }}>
        <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Typography sx={{ fontWeight: 700 }}>Recent configuration changes</Typography>
        </Box>
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Action</TableCell>
                <TableCell>Actor</TableCell>
                <TableCell>Target</TableCell>
                <TableCell>When</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.recent_changes.length === 0 ? (
                <TableRow><TableCell colSpan={4}>No configuration changes yet.</TableCell></TableRow>
              ) : data.recent_changes.map((row) => (
                <TableRow key={row.id}>
                  <TableCell><Chip size="small" label={row.action} /></TableCell>
                  <TableCell>{row.actor_email ?? row.actor_id}</TableCell>
                  <TableCell>{row.target_type}{row.target_id ? `: ${row.target_id}` : ''}</TableCell>
                  <TableCell>{new Date(row.created_at).toLocaleString()}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
      </Card>
    </Stack>
  )
}
