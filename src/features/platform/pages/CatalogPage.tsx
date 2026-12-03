import { Box, Chip, Stack, Typography } from '@mui/material';
import { useCatalog } from '../api/platformApi';

export default function CatalogPage() {
  const { data, isLoading } = useCatalog();
  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h5" sx={{ mb: 2 }}>Module catalog</Typography>
      {isLoading && <Typography>Loading…</Typography>}
      {(data ?? []).map((c) => (
        <Stack key={c.module_code} direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ sm: 'center' }} sx={{ borderBottom: '1px solid', borderColor: 'divider', py: 1.5 }}>
          <Typography sx={{ minWidth: 180, fontWeight: 600 }}>{c.module_code}</Typography>
          <Chip label={c.status} size="small" color={c.status === 'shipping' ? 'success' : 'default'} />
          <Typography variant="body2" sx={{ flex: 1 }} color="text.secondary">{c.summary}</Typography>
          <Typography variant="caption" color="text.secondary">requires: {c.requires.join(', ') || '—'} · tenants: {c.tenants_live}</Typography>
        </Stack>
      ))}
    </Box>
  );
}
