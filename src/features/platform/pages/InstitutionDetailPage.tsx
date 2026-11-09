import { useState } from 'react';
import { Box, Button, Chip, Stack, Switch, TextField, Typography } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import { useAudit, useCatalog, useOpenSupport, usePersonaMatrix, usePlatformInstitution, useSetCapability, useSetModule, useSetStatus, useTenantUsers } from '../api/platformApi';

export default function InstitutionDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { data: inst, isLoading } = usePlatformInstitution(id);
  const { data: catalog } = useCatalog();
  const { data: users } = useTenantUsers(id);
  const { data: audit } = useAudit(id);
  const { data: matrix } = usePersonaMatrix(id);
  const setCapability = useSetCapability();
  const [userRole, setUserRole] = useState('');
  const { data: filteredUsers } = useTenantUsers(id, userRole);
  const setModule = useSetModule();
  const setStatus = useSetStatus();
  const openSupport = useOpenSupport();
  const [reason, setReason] = useState('Support session');
  const [persona, setPersona] = useState('faculty');
  if (isLoading) return <Typography sx={{ p: 3 }}>Loading…</Typography>;
  if (!inst) return <Typography sx={{ p: 3 }}>Not found.</Typography>;
  const enabledSet = new Set((inst.modules ?? []).filter((m) => m.enabled).map((m) => m.module_code));
  const shownUsers = userRole ? filteredUsers : users;
  return (
    <Box sx={{ p: 3 }}>
      <Button onClick={() => navigate('/dashboard/infrastructure/platform/institutions')}>← Institutions</Button>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems="center" sx={{ my: 1 }}>
        <Typography variant="h5">{inst.name}</Typography>
        <Chip label={inst.status} color={inst.status === 'active' ? 'success' : 'warning'} />
        <Typography color="text.secondary">{inst.address} · {inst.timezone} · plan: {inst.plan_code ?? '—'}</Typography>
      </Stack>
      <Typography variant="body2" color="text.secondary">{inst.user_count} people · {Object.entries(inst.users_by_role ?? {}).map(([r, n]) => `${r}: ${n}`).join(' · ')} · {inst.module_count} modules given</Typography>
      <Typography variant="body2" color="text.secondary">Today: {inst.sessions_today ?? 0} sessions · Boards: {inst.boards_online ?? 0}/{inst.boards_total ?? 0} online</Typography>

      <Typography variant="subtitle1" sx={{ mt: 2, mb: 1 }}>Give or toggle modules</Typography>
      {(catalog ?? []).map((c) => {
        const requires = c.requires as string[];
        const missing = requires.filter((r) => !enabledSet.has(r));
        const off = !enabledSet.has(c.module_code);
        return (
          <Stack key={c.module_code} direction="row" alignItems="center" spacing={1} sx={{ py: 0.5 }}>
            <Switch
              checked={!off}
              disabled={c.status !== 'shipping' || setModule.isPending}
              onChange={(e) => setModule.mutate({ id, module_code: c.module_code, enabled: e.target.checked })}
            />
            <Typography sx={{ flex: 1 }}>{c.module_code} {c.status !== 'shipping' && <Chip label={c.status} size="small" sx={{ ml: 1 }} />}</Typography>
            <Typography variant="caption" color="text.secondary">requires: {requires.join(', ') || '—'} · tenants: {c.tenants_live}</Typography>
            {off && missing.length > 0 && <Typography variant="caption" color="error">missing: {missing.join(', ')}</Typography>}
          </Stack>
        );
      })}
      {setModule.isError && <Typography color="error">Could not change module — check the dependency chain above.</Typography>}

      <Typography variant="subtitle1" sx={{ mt: 3, mb: 1 }}>Lifecycle</Typography>
      <Stack direction="row" spacing={1}>
        <Button variant="outlined" disabled={inst.status === 'suspended' || setStatus.isPending} onClick={() => setStatus.mutate({ id, status: 'suspended' })}>Suspend</Button>
        <Button variant="outlined" disabled={inst.status === 'archived' || setStatus.isPending} onClick={() => setStatus.mutate({ id, status: 'archived' })}>Archive</Button>
        <Button variant="outlined" disabled={inst.status === 'active' || setStatus.isPending} onClick={() => setStatus.mutate({ id, status: 'active' })}>Reactivate</Button>
      </Stack>

      <Typography variant="subtitle1" sx={{ mt: 3, mb: 1 }}>Functionalities per person</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        Toggle what each person-type sees. It takes effect on their next login — nothing else changes.
      </Typography>
      <Stack direction="row" spacing={0.5} sx={{ mb: 1, flexWrap: 'wrap', gap: 0.5 }}>
        {(matrix?.personas ?? []).map((p) => (
          <Button key={p} size="small" variant={persona === p ? 'contained' : 'outlined'} onClick={() => setPersona(p)}>{p}</Button>
        ))}
      </Stack>
      {Object.entries(matrix?.matrix?.[persona] ?? {}).map(([cap, allowed]) => (
        <Stack key={cap} direction="row" alignItems="center" spacing={1} sx={{ py: 0.25 }}>
          <Switch
            checked={allowed}
            disabled={setCapability.isPending}
            onChange={(e) => setCapability.mutate({ id, persona, capability: cap, allowed: e.target.checked })}
          />
          <Typography sx={{ flex: 1 }}>{cap}</Typography>
        </Stack>
      ))}
      {setCapability.isError && <Typography color="error">Could not change — try again.</Typography>}

      <Typography variant="subtitle1" sx={{ mt: 3, mb: 1 }}>People here (read-only)</Typography>
      <TextField size="small" label="Filter by role" value={userRole} onChange={(e) => setUserRole(e.target.value)} placeholder="faculty · student · board" sx={{ mb: 1 }} />
      {(shownUsers ?? []).map((u) => (
        <Typography key={u.id} variant="body2" color="text.secondary">{u.role} · {u.email} · {u.name} · {u.status ?? ''}</Typography>
      ))}
      {(shownUsers ?? []).length === 0 && <Typography variant="body2" color="text.secondary">No people in this view (first 100).</Typography>}

      <Typography variant="subtitle1" sx={{ mt: 3, mb: 1 }}>What you've done here</Typography>
      {(audit ?? []).map((r) => (
        <Typography key={r.id} variant="body2" color="text.secondary">
          {r.at?.slice(0, 16)} · {r.actor} · {r.action} · {JSON.stringify(r.detail)}
        </Typography>
      ))}
      {(audit ?? []).length === 0 && <Typography variant="body2" color="text.secondary">No platform actions logged for this school yet — your first toggle appears here.</Typography>}

      <Typography variant="subtitle1" sx={{ mt: 3, mb: 1 }}>Support session (read-only, 30 min, audited)</Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
        <input aria-label="reason" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why?" />
        <Button variant="contained" disabled={openSupport.isPending} onClick={() => openSupport.mutate({ institution_id: id, reason })}>Open session</Button>
      </Stack>
      {openSupport.data && <Typography variant="body2">Session {openSupport.data.session_id} · expires {new Date(openSupport.data.expires_at).toLocaleTimeString()} · read-only</Typography>}
    </Box>
  );
}
