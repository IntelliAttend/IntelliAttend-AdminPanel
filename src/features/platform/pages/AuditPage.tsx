import { useState } from 'react';
import { Box, Stack, TextField, Typography } from '@mui/material';
import { useAudit } from '../api/platformApi';

export default function AuditPage() {
  const [tenant, setTenant] = useState('');
  const { data, isLoading } = useAudit(tenant);
  return (
    <Box sx={{ p: 3 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 2 }}>
        <Typography variant="h5">Audit ledger</Typography>
        <Box sx={{ flex: 1 }} />
        <TextField size="small" label="Tenant id" value={tenant} onChange={(e) => setTenant(e.target.value)} placeholder="empty = all tenants" />
      </Stack>
      {isLoading && <Typography>Loading…</Typography>}
      {(data ?? []).map((r) => (
        <Typography key={r.id} variant="body2" color="text.secondary" sx={{ py: 0.5, borderBottom: '1px solid', borderColor: 'divider' }}>
          {r.at?.slice(0, 16)} · {r.actor} · {r.action}{r.tenant ? ` · ${r.tenant}` : ''} · {JSON.stringify(r.detail)}
        </Typography>
      ))}
    </Box>
  );
}
