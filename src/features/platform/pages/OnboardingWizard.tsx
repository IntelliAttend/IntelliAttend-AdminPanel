import { useState } from 'react';
import { Box, Button, Stack, TextField, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { useCreateInstitution } from '../api/platformApi';

const PLANS = ['campus_core', 'smart_campus', 'campus_enterprise'];

export default function OnboardingWizard() {
  const navigate = useNavigate();
  const create = useCreateInstitution();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [plan, setPlan] = useState('campus_core');
  const [done, setDone] = useState('');
  const valid = name.trim().length >= 2 && /^[a-z][a-z0-9-]{2,31}$/.test(slug.trim());
  return (
    <Box sx={{ p: 3, maxWidth: 560 }}>
      <Typography variant="h5" sx={{ mb: 1 }}>Onboard school</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Step 1 of 7 · Identity. Structure (departments, programs, sections) and people are imported
        per tenant afterwards. Identity + plan are all that is required to create the tenant; the
        smoke test then resolves a faculty, student, and board projection before this account is usable.
      </Typography>
      <Stack spacing={2}>
        <TextField label="Institution name" value={name} onChange={(e) => setName(e.target.value)} fullWidth />
        <TextField label="Slug (address: {slug || 'slug'}.intelliattend.app)" value={slug} onChange={(e) => setSlug(e.target.value)} helperText="lowercase, 3–32 chars. Becomes the tenant id; it can never change." fullWidth />
        <TextField label="Timezone (IANA)" value={timezone} onChange={(e) => setTimezone(e.target.value)} fullWidth />
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography>Plan:</Typography>
          {PLANS.map((p) => (
            <Button key={p} size="small" variant={plan === p ? 'contained' : 'outlined'} onClick={() => setPlan(p)}>{p}</Button>
          ))}
        </Stack>
        <Button variant="contained" disabled={!valid || create.isPending} onClick={() => { create.mutate({ name: name.trim(), slug: slug.trim(), timezone: timezone.trim() || 'Asia/Kolkata', plan }, { onSuccess: (r) => setDone(r.id) }) }}>
          Create tenant
        </Button>
        {create.isError && <Typography color="error">Could not create — is the slug taken, or is your backend reachable?</Typography>}
        {done && <Typography color="success.main">Tenant {done} created. Import its structure and people, then run the smoke test before handover.</Typography>}
        <Button variant="text" onClick={() => navigate('/dashboard/infrastructure/platform/institutions')}>Back to institutions</Button>
      </Stack>
    </Box>
  );
}
