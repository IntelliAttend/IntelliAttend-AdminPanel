import { useState } from 'react';
import { Box, Button, Stack, TextField, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { usePlatformInstitutions } from '../api/platformApi';

export default function InstitutionsPage() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const { data, isLoading } = usePlatformInstitutions(q, status);
  return (
    <Box sx={{ p: 3 }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 2 }}>
        <Typography variant="h5">Institutions</Typography>
        <Box sx={{ flex: 1 }} />
        <TextField size="small" label="Search" value={q} onChange={(e) => setQ(e.target.value)} />
        <TextField size="small" label="Status" value={status} onChange={(e) => setStatus(e.target.value)} placeholder="active · suspended · archived" />
        <Button variant="contained" onClick={() => navigate('/dashboard/infrastructure/platform/onboard')}>Onboard school</Button>
      </Stack>
      {isLoading && <Typography>Loading…</Typography>}
      {(data ?? []).map((i) => (
        <Box
          key={i.id}
          onClick={() => navigate(`/dashboard/infrastructure/platform/institutions/${i.id}`)}
          sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, p: 2, mb: 1, cursor: 'pointer' }}
        >
          <Typography variant="subtitle1">{i.name} <Typography component="span" color="text.secondary">· {i.address} · {i.status}</Typography></Typography>
          <Typography variant="body2" color="text.secondary">Plan: {i.plan_code ?? '—'} · Modules: {i.module_count} · Users: {i.user_count}</Typography>
        </Box>
      ))}
    </Box>
  );
}
