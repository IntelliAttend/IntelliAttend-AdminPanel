import { useMemo, useState } from 'react';
import {
  Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Grid,
  Stack, Switch, TextField, Typography,
} from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import { useAudit, useCatalog, useClients, useOpenSupport, usePersonaMatrix, usePlatformInstitution, useSetCapability, useSetClient, useSetModule, useSetStatus, useSurfaceFunctions, useTenantUsers, useUpdateProfile } from '../api/platformApi';
const MODULE_GROUP: Array<[string, string[]]> = [
  ['Core', ['attendance_core', 'admin_console']],
  ['Boards', ['smartboard', 'media_push']],
  ['People & comms', ['notifications', 'student_app', 'leaves', 'syllabus']],
  ['Fleet', ['transport']],
  ['Growth', ['examinations', 'campus_perimeter']],
];

export default function InstitutionDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { data: inst, isLoading } = usePlatformInstitution(id);
  const { data: catalog } = useCatalog();
  const { data: users } = useTenantUsers(id);
  const { data: audit } = useAudit(id);
  const { data: matrix } = usePersonaMatrix(id);
  const { data: clients } = useClients(id);
  const setClient = useSetClient();
  const setCapability = useSetCapability();
  const setModule = useSetModule();
  const setStatus = useSetStatus();
  const updateProfile = useUpdateProfile();
  const openSupport = useOpenSupport();
  const [reason, setReason] = useState('Support session');
  const [persona, setPersona] = useState('faculty');
  const [drilled, setDrilled] = useState<string | null>(null);
  const [userRole, setUserRole] = useState('');
  const { data: filteredUsers } = useTenantUsers(id, userRole);
  const { data: drilledFunctions } = useSurfaceFunctions(id, drilled);
  const [confirm, setConfirm] = useState<{ title: string; body: string; action: () => void } | null>(null);  const personaCaps = useMemo(() => matrix?.matrix?.[persona] ?? {}, [matrix, persona]);
  const enabledCaps = useMemo(() => Object.entries(personaCaps).filter(([, v]) => v).map(([k]) => k), [personaCaps]);

  if (isLoading) return <Typography sx={{ p: 3 }}>Loading…</Typography>;
  if (!inst) return <Typography sx={{ p: 3 }}>Not found.</Typography>;

  const enabledSet = new Set((inst.modules ?? []).filter((m) => m.enabled).map((m) => m.module_code));
  const byCode = new Map((catalog ?? []).map((c) => [c.module_code, c]));
  const shownUsers = userRole ? filteredUsers : users;
  const drilledClient = (clients ?? []).find((c) => c.code === drilled) ?? null;

  return (
    <Box sx={{ p: 3, maxWidth: 1100 }}>
      <Button onClick={() => navigate('/dashboard/infrastructure/platform/institutions')}>← Institutions</Button>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems="center" sx={{ my: 1 }}>
        <Typography variant="h5">{inst.name}</Typography>
        <Chip label={inst.status} color={inst.status === 'active' ? 'success' : 'warning'} />
        <Typography color="text.secondary">{inst.address} · plan: {inst.plan_code ?? '—'} · {inst.user_count} people · {inst.module_count} modules given</Typography>
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Timezone {inst.timezone} · Today: {inst.sessions_today ?? 0} sessions · Boards: {inst.boards_online ?? 0}/{inst.boards_total ?? 0} online · {Object.entries(inst.users_by_role ?? {}).map(([r, n]) => `${r}: ${n}`).join(' · ')}
      </Typography>

      <Typography variant="h6" sx={{ mb: 1 }}>Identity</Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 3, alignItems: { sm: 'center' } }}>
        <TextField size="small" label="Name" defaultValue={inst.name} inputProps={{ 'aria-label': 'name' }} sx={{ minWidth: 260 }} />
        <TextField size="small" label="Timezone" defaultValue={inst.timezone} inputProps={{ 'aria-label': 'timezone' }} sx={{ minWidth: 160 }} />
        <Button
          variant="outlined"
          disabled={updateProfile.isPending}
          onClick={() => {
            const nameEl = document.querySelector<HTMLInputElement>('[aria-label="name"]');
            const tzEl = document.querySelector<HTMLInputElement>('[aria-label="timezone"]');
            updateProfile.mutate({ id, name: nameEl?.value ?? inst.name, timezone: tzEl?.value ?? inst.timezone });
          }}
        >
          Save
        </Button>
        {updateProfile.isSuccess && <Typography variant="body2" color="success.main">Saved ✓</Typography>}
        {updateProfile.isError && <Typography variant="body2" color="error">Could not save</Typography>}
      </Stack>

      <Typography variant="h6" sx={{ mb: 1 }}>Modules — give or toggle</Typography>
      {MODULE_GROUP.map(([group, codes]) => (
        <Box key={group} sx={{ mb: 2 }}>
          <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 0.5 }}>{group}</Typography>
          <Grid container spacing={1.5}>
            {codes.filter((c) => byCode.has(c)).map((code) => {
              const c = byCode.get(code)!;
              const requires = c.requires as string[];
              const missing = requires.filter((r) => !enabledSet.has(r));
              const off = !enabledSet.has(code);
              return (
                <Grid key={code} size={{ xs: 12, sm: 6 }}>
                  <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, p: 2, height: '100%' }}>
                    <Stack direction="row" alignItems="center" spacing={1}>
                      <Typography sx={{ fontWeight: 600, flex: 1 }}>
                        {code} {c.status !== 'shipping' && <Chip label={c.status} size="small" sx={{ ml: 1 }} />}
                        {off && <Chip label="OFF" size="small" color="default" sx={{ ml: 1 }} />}
                      </Typography>
                      <Switch
                        checked={!off}
                        disabled={c.status !== 'shipping' || setModule.isPending}
                        onChange={(e) => setModule.mutate({ id, module_code: code, enabled: e.target.checked })}
                      />
                    </Stack>
                    <Typography variant="body2" color="text.secondary">{c.summary}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      requires: {requires.join(', ') || '—'} · tenants: {c.tenants_live}
                    </Typography>
                    {off && c.status === 'shipping' && missing.length > 0 && (
                      <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.5 }}>
                        <Typography variant="caption" color="error">needs {missing.join(', ')} first</Typography>
                        <Button size="small" variant="text" disabled={setModule.isPending} onClick={() => setModule.mutate({ id, module_code: code, enabled: true, with_dependencies: true })}>
                          Add prerequisites
                        </Button>
                      </Stack>
                    )}
                  </Box>
                </Grid>
              );
            })}
          </Grid>
        </Box>
      ))}
      {setModule.isError && <Typography color="error">Could not change module — check the dependency chain above.</Typography>}

      <Typography variant="h6" sx={{ mt: 3, mb: 1 }}>Client surfaces</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        Which apps exist for this school, and which one runs first. Admin Web, Faculty + Student + Parent mobile,
        SmartBoard, Bus Unit, Watchman, Public Web. A disabled surface means no login on that device, ever.
      </Typography>
      <Grid container spacing={1.5} sx={{ mb: 1 }}>
        {(clients ?? []).map((c) => (
          <Grid key={c.code} size={{ xs: 12, sm: 6 }}>
            <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, p: 2, height: '100%', cursor: 'pointer' }} onClick={() => setDrilled(c.code)}>
              <Stack direction="row" alignItems="center" spacing={1}>
                <Typography sx={{ flex: 1, fontWeight: 600, color: c.enabled ? undefined : 'text.disabled' }}>{c.name}</Typography>
                <Typography variant="caption" color="text.secondary">priority {c.priority}</Typography>
                <Switch
                  checked={c.enabled}
                  disabled={setClient.isPending}
                  onChange={(e) => { e.stopPropagation(); setClient.mutate({ id, client_code: c.code, enabled: e.target.checked }); }}
                  onClick={(e) => e.stopPropagation()}
                />
              </Stack>
              <Typography variant="caption" color="text.secondary">
                {c.implies ? `on when ${c.implies} is bought` : 'always available'} · {c.modules_serving.join(' · ')}
              </Typography>
              <Stack direction="row" spacing={0.5} sx={{ mt: 0.5 }}>
                {[1, 2, 3, 4, 5].map((p) => (
                  <Button key={p} size="small" variant={c.priority === p ? 'contained' : 'outlined'}
                    disabled={setClient.isPending}
                    onClick={(e) => { e.stopPropagation(); setClient.mutate({ id, client_code: c.code, priority: p }); }}>
                    P{p}
                  </Button>
                ))}
                <Typography variant="caption" color="text.secondary" sx={{ alignSelf: 'center' }}>P1 runs first · click to open →</Typography>
              </Stack>
            </Box>
          </Grid>
        ))}
      </Grid>
      {setClient.isError && <Typography color="error">Could not change — try again.</Typography>}

      <Dialog aria-labelledby="dialog-title-1" open={!!drilled} onClose={() => setDrilled(null)} fullWidth maxWidth="sm">
        <DialogTitle id="dialog-title-1">
          {drilledClient?.name}
          <Typography variant="body2" color="text.secondary">
            Inside this surface — one switch per functionality. What doesn't exist never appears.
          </Typography>
        </DialogTitle>
        <DialogContent dividers>
          {(drilledFunctions ?? []).map((f) => (
            <Stack key={f.code} direction="row" alignItems="center" spacing={1} sx={{ py: 0.75 }}>
              <Switch
                checked={f.enabled}
                disabled={setModule.isPending}
                onChange={(e) => setModule.mutate({ id, module_code: f.module, enabled: e.target.checked })}
              />
              <Typography sx={{ flex: 1 }}>{f.label}</Typography>
              <Chip label={f.module} size="small" variant="outlined" />
              {f.enabled ? <Chip label="on" size="small" color="success" /> : <Chip label="off" size="small" />}
            </Stack>
          ))}
          {(drilledFunctions ?? []).length === 0 && (
            <Typography color="text.secondary">Nothing built for this surface yet.</Typography>
          )}
          {setModule.isError && <Typography color="error">Could not change — check prerequisites.</Typography>}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDrilled(null)}>Done</Button>
        </DialogActions>
      </Dialog>

      <Typography variant="h6" sx={{ mt: 2, mb: 1 }}>Functionalities per person</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        What each person-type sees on login. Toggle now → takes effect on their next login.
      </Typography>
      <Stack direction="row" spacing={0.5} sx={{ mb: 1, flexWrap: 'wrap', gap: 0.5 }}>
        {(matrix?.personas ?? []).map((p) => (
          <Button key={p} size="small" variant={persona === p ? 'contained' : 'outlined'} onClick={() => setPersona(p)}>{p}</Button>
        ))}
      </Stack>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ mb: 1 }}>
        <Typography variant="body2" color="text.secondary">Preview — {persona} will see <b>{enabledCaps.length}</b> functionalities</Typography>
        <Box sx={{ flex: 1 }} />
        <Button size="small" variant="outlined" disabled={setCapability.isPending} onClick={() => Object.entries(personaCaps).forEach(([cap]) => setCapability.mutate({ id, persona, capability: cap, allowed: true }))}>
          Allow all
        </Button>
        <Button size="small" variant="outlined" disabled={setCapability.isPending} onClick={() => Object.entries(personaCaps).forEach(([cap]) => setCapability.mutate({ id, persona, capability: cap, allowed: false }))}>
          Block all
        </Button>
      </Stack>
      {Object.entries(personaCaps).map(([cap, allowed]) => (
        <Stack key={cap} direction="row" alignItems="center" spacing={1} sx={{ py: 0.25 }}>
          <Switch checked={allowed} disabled={setCapability.isPending} onChange={(e) => setCapability.mutate({ id, persona, capability: cap, allowed: e.target.checked })} />
          <Typography sx={{ flex: 1 }}>{cap}</Typography>
          {allowed && <Chip label="visible" size="small" color="success" />}
        </Stack>
      ))}
      {setCapability.isError && <Typography color="error">Could not change — try again.</Typography>}

      <Typography variant="h6" sx={{ mt: 3, mb: 1 }}>Lifecycle</Typography>
      <Stack direction="row" spacing={1}>
        <Button variant="outlined" disabled={inst.status === 'suspended' || setStatus.isPending} onClick={() => setConfirm({ title: 'Suspend this institution?', body: 'Every user here immediately gets TENANT_SUSPENDED. Data stays; reactivation restores.', action: () => setStatus.mutate({ id, status: 'suspended' }) })}>Suspend</Button>
        <Button variant="outlined" disabled={inst.status === 'archived' || setStatus.isPending} onClick={() => setConfirm({ title: 'Archive this institution?', body: 'Read-only decommission. Modules and data stay; logins stay blocked.', action: () => setStatus.mutate({ id, status: 'archived' }) })}>Archive</Button>
        <Button variant="outlined" disabled={inst.status === 'active' || setStatus.isPending} onClick={() => setStatus.mutate({ id, status: 'active' })}>Reactivate</Button>
      </Stack>
      <Dialog aria-labelledby="dialog-title-2" open={!!confirm} onClose={() => setConfirm(null)}>
        <DialogTitle id="dialog-title-2">{confirm?.title}</DialogTitle>
        <DialogContent><Typography>{confirm?.body}</Typography></DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(null)}>Cancel</Button>
          <Button variant="contained" color="warning" onClick={() => { confirm?.action(); setConfirm(null); }}>Confirm</Button>
        </DialogActions>
      </Dialog>

      <Typography variant="h6" sx={{ mt: 3, mb: 1 }}>People here (read-only)</Typography>
      <TextField size="small" label="Filter by role" value={userRole} onChange={(e) => setUserRole(e.target.value)} placeholder="faculty · student · board" sx={{ mb: 1 }} />
      {(shownUsers ?? []).map((u) => (
        <Typography key={u.id} variant="body2" color="text.secondary">{u.role} · {u.email} · {u.name} · {u.status ?? ''}</Typography>
      ))}
      {(shownUsers ?? []).length === 0 && <Typography variant="body2" color="text.secondary">No people in this view (first 100).</Typography>}

      <Typography variant="h6" sx={{ mt: 3, mb: 1 }}>What you've done here</Typography>
      {(audit ?? []).map((r) => (
        <Typography key={r.id} variant="body2" color="text.secondary">
          {r.at?.slice(0, 16)} · {r.actor} · {r.action} · {JSON.stringify(r.detail)}
        </Typography>
      ))}
      {(audit ?? []).length === 0 && <Typography variant="body2" color="text.secondary">No platform actions logged for this school yet — your first toggle appears here.</Typography>}

      <Typography variant="h6" sx={{ mt: 3, mb: 1 }}>Support session (read-only, 30 min, audited)</Typography>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
        <TextField size="small" label="Why?" value={reason} onChange={(e) => setReason(e.target.value)} sx={{ minWidth: 260 }} />
        <Button variant="contained" disabled={openSupport.isPending} onClick={() => openSupport.mutate({ institution_id: id, reason })}>Open session</Button>
      </Stack>
      {openSupport.data && <Typography variant="body2">Session {openSupport.data.session_id} · expires {new Date(openSupport.data.expires_at).toLocaleTimeString()} · read-only</Typography>}
    </Box>
  );
}
