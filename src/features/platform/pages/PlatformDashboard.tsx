import { Box, Button, Card, CardContent, Grid, Stack, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { usePlatformDashboard } from '../api/platformApi';

export default function PlatformDashboard() {
  const navigate = useNavigate();
  const { data, isLoading, isError } = usePlatformDashboard();
  const tiles = [
    { label: 'Live tenants', value: data?.live_tenants ?? '—' },
    { label: 'Modules shipping', value: data?.modules_shipping ?? '—' },
    { label: 'Suspended', value: data?.suspended ?? '—' },
    { label: 'Boards online', value: data ? `${data.boards_online}/${data.boards_total}` : '—' },
  ];
  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h5" sx={{ mb: 2 }}>Platform dashboard</Typography>
      {isLoading && <Typography>Loading…</Typography>}
      {isError && <Typography color="error">Could not load platform data. Are you signed in as super admin?</Typography>}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {tiles.map((t) => (
          <Grid key={t.label} size={{ xs: 12, sm: 6, md: 3 }}>
            <Card><CardContent><Typography variant="caption" color="text.secondary">{t.label}</Typography><Typography variant="h4">{t.value}</Typography></CardContent></Card>
          </Grid>
        ))}
      </Grid>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 3 }}>
        <Button variant="contained" onClick={() => navigate('/dashboard/infrastructure/platform/institutions')}>Institutions</Button>
        <Button variant="outlined" onClick={() => navigate('/dashboard/infrastructure/platform/catalog')}>Module catalog</Button>
        <Button variant="outlined" onClick={() => navigate('/dashboard/infrastructure/platform/audit')}>Audit ledger</Button>
        <Button variant="outlined" onClick={() => navigate('/dashboard/infrastructure/platform/onboard')}>Onboard school</Button>
      </Stack>
      <Typography variant="subtitle1" sx={{ mb: 1 }}>Recent platform activity</Typography>
      {(data?.recent_activity ?? []).map((r) => (
        <Typography key={r.id} variant="body2" color="text.secondary">
          {r.at?.slice(0, 16)} · {r.actor} · {r.action}{r.tenant ? ` · ${r.tenant}` : ''}
        </Typography>
      ))}
    </Box>
  );
}
