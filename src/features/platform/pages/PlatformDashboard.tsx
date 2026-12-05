import { Box, Button, Card, CardContent, Grid, Stack, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { usePlatformDashboard, useSupportList } from '../api/platformApi';

export default function PlatformDashboard() {
  const navigate = useNavigate();
  const { data, isLoading, isError, refetch } = usePlatformDashboard();
  const { data: support } = useSupportList();

  const openSessions = (support ?? [])
    .filter((s) => s.action === 'SUPPORT_OPENED')
    .slice(0, 3);

  const tiles: Array<{ label: string; value: string | number }> = [
    { label: 'Institutions (live)', value: data?.live_tenants ?? '-' },
    { label: 'People (all tenants)', value: data?.users_total ?? '-' },
    { label: 'Sessions today', value: data?.sessions_today ?? '-' },
    { label: 'Boards online', value: data ? `${data.boards_online}/${data.boards_total}` : '-' },
    { label: 'Boards dark', value: data?.boards_dark ?? '-' },
    { label: 'Modules shipping', value: data?.modules_shipping ?? '-' },
    { label: 'Suspended / archived', value: data ? `${data.suspended}/${data.archived}` : '-' },
    { label: 'Licenses expiring <30d', value: data?.expiring?.length ?? '-' },
  ];

  return (
    <Box sx={{ p: 3, maxWidth: 1200, mx: 'auto' }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems="center" sx={{ mb: 3 }}>
        <Box>
          <Typography variant="h5" fontWeight={700}>Platform overview</Typography>
          <Typography variant="body2" color="text.secondary">
            What needs your attention today. Every switch you flip here changes what a school can see.
          </Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" size="small" onClick={() => refetch()}>Refresh</Button>
        </Stack>
      </Stack>

      {isLoading && <Typography>Loading platform data...</Typography>}
      {isError && (
        <Typography color="error" sx={{ mb: 2 }}>
          Could not load platform data. Are you signed in as super admin?
        </Typography>
      )}

      {!isLoading && !isError && (
        <>
          <Grid container spacing={2} sx={{ mb: 3 }}>
            {tiles.map((t) => (
              <Grid key={t.label} size={{ xs: 12, sm: 6, md: 3 }}>
                <Card variant="outlined">
                  <CardContent>
                    <Typography variant="caption" color="text.secondary">{t.label}</Typography>
                    <Typography variant="h4" fontWeight={700}>{t.value}</Typography>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>

          {Object.keys(data?.users_by_role ?? {}).length > 0 && (
            <Box sx={{ mb: 3 }}>
              <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>People by role</Typography>
              <Typography variant="body2" color="text.secondary">
                {Object.entries(data?.users_by_role ?? {})
                  .map(([role, n]) => `${role}: ${n}`)
                  .join('  |  ')}
              </Typography>
            </Box>
          )}

          {(data?.expiring ?? []).length > 0 && (
            <Box sx={{ mb: 3 }}>
              <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>Licenses expiring soon</Typography>
              {(data?.expiring ?? []).map((e, i) => (
                <Typography key={i} variant="body2" color="warning.main">
                  {e.tenant} - {e.module} - expires {e.expires_at?.slice(0, 10) ?? 'unknown'}
                </Typography>
              ))}
            </Box>
          )}

          {(data?.attention ?? []).length > 0 && (
            <Box sx={{ mb: 3 }}>
              <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>Needs your action</Typography>
              {(data?.attention ?? []).map((a, i) => (
                <Stack key={i} direction="row" spacing={1} alignItems="center" sx={{ py: 0.5 }}>
                  <Typography variant="body2">{a.text}</Typography>
                  {a.tenant && (
                    <Button
                      size="small"
                      variant="text"
                      onClick={() => navigate(`/dashboard/infrastructure/platform/institutions/${a.tenant}`)}
                    >
                      Open
                    </Button>
                  )}
                </Stack>
              ))}
            </Box>
          )}

          {openSessions.length > 0 && (
            <Box sx={{ mb: 3 }}>
              <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>Open support sessions</Typography>
              {openSessions.map((s) => (
                <Typography key={s.id} variant="body2" color="text.secondary" sx={{ py: 0.25 }}>
                  {s.actor} to {s.tenant} - opened {s.at?.slice(0, 16) ?? ''} - read-only - {(s.detail as { reason?: string })?.reason ?? ''}
                </Typography>
              ))}
            </Box>
          )}

          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 3 }}>
            <Button variant="contained" onClick={() => navigate('/dashboard/infrastructure/platform/institutions')}>
              Institutions
            </Button>
            <Button variant="outlined" onClick={() => navigate('/dashboard/infrastructure/platform/catalog')}>
              Module catalog
            </Button>
            <Button variant="outlined" onClick={() => navigate('/dashboard/infrastructure/platform/audit')}>
              Audit ledger
            </Button>
            <Button variant="outlined" onClick={() => navigate('/dashboard/infrastructure/platform/onboard')}>
              Onboard school
            </Button>
          </Stack>

          {(data?.recent_activity ?? []).length > 0 && (
            <Box>
              <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>Recent platform activity</Typography>
              {(data?.recent_activity ?? []).map((r) => (
                <Typography key={r.id} variant="body2" color="text.secondary" sx={{ py: 0.25 }}>
                  {r.at?.slice(0, 16) ?? ''} - {r.actor} - {r.action}{r.tenant ? ` - ${r.tenant}` : ''}
                </Typography>
              ))}
            </Box>
          )}
        </>
      )}
    </Box>
  );
}