import { useEffect, useMemo, useState } from 'react';
import {
  Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Grid,
  Stack, Switch, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, Typography, Paper, Accordion, AccordionSummary, AccordionDetails,
  Divider, Alert,
} from '@mui/material';
import { ChevronDown as ExpandMore, ArrowLeft } from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  useAudit, useCatalog, useClients, useOpenSupport, usePersonaMatrix,
  usePlatformInstitution, useSetCapability, useSetClient, useSetModule,
  useSurfaceFunctions, useTenantUsers, useUpdateProfile,
} from '../api/platformApi';
import { useTransition } from '../api/usePlatform';

const MODULE_GROUP: Array<{ label: string; codes: string[] }> = [
  { label: 'Core', codes: ['attendance_core', 'admin_console'] },
  { label: 'Boards', codes: ['smartboard', 'media_push'] },
  { label: 'People & comms', codes: ['notifications', 'student_app', 'leaves', 'syllabus'] },
  { label: 'Fleet', codes: ['transport'] },
  { label: 'Growth', codes: ['examinations', 'campus_perimeter'] },
  { label: 'Academics', codes: ['admissions', 'fees', 'resources'] },
];

const STATUS_COLOR: Record<string, 'success' | 'warning' | 'error' | 'default'> = {
  active: 'success', provisioning: 'default', configuring: 'default',
  validating: 'warning', suspended: 'error', exiting: 'warning', archived: 'default',
};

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
  const transition = useTransition(id);
  const updateProfile = useUpdateProfile();
  const openSupport = useOpenSupport();

  const [reason, setReason] = useState('Support session');
  const [persona, setPersona] = useState('faculty');
  const [drilled, setDrilled] = useState<string | null>(null);
  const [userRole, setUserRole] = useState('');
  const [profileName, setProfileName] = useState('');
  const [profileTz, setProfileTz] = useState('');
  const [confirm, setConfirm] = useState<{ title: string; body: string; action: () => void } | null>(null);

  const { data: filteredUsers } = useTenantUsers(id, userRole);
  const { data: drilledFunctions } = useSurfaceFunctions(id, drilled);

  useEffect(() => {
    if (inst) {
      setProfileName((prev) => (prev === '' ? inst.name : prev));
      setProfileTz((prev) => (prev === '' ? inst.timezone : prev));
    }
  }, [inst]);

  const personaCaps = useMemo(() => matrix?.matrix?.[persona] ?? {}, [matrix, persona]);
  const enabledCaps = useMemo(() => Object.entries(personaCaps).filter(([, v]) => v).map(([k]) => k), [personaCaps]);

  if (isLoading) return <Typography sx={{ p: 3 }}>Loading institution...</Typography>;
  if (!inst) return <Typography sx={{ p: 3 }}>Institution not found.</Typography>;

  const enabledSet = new Set((inst.modules ?? []).filter((m) => m.enabled).map((m) => m.module_code));
  const byCode = new Map((catalog ?? []).map((c) => [c.module_code, c]));
  const shownUsers = userRole ? filteredUsers : users;
  const drilledClient = (clients ?? []).find((c) => c.code === drilled) ?? null;

  return (
    <Box sx={{ p: 3, maxWidth: 1200, mx: 'auto' }}>
      <Button startIcon={<ArrowLeft />} onClick={() => navigate('/dashboard/infrastructure/platform/institutions')} sx={{ mb: 2 }}>
        Back to institutions
      </Button>

      {/* Header */}
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems="center" sx={{ mb: 1 }}>
        <Typography variant="h5" fontWeight={700}>{inst.name}</Typography>
        <Chip label={inst.status} color={STATUS_COLOR[inst.status] ?? 'default'} />
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        {inst.address} | Plan: {inst.plan_code ?? 'none'} | {inst.user_count} people | {inst.module_count} modules | {inst.boards_online}/{inst.boards_total} boards online | Timezone: {inst.timezone}
      </Typography>

      {/* Identity */}
      <Accordion defaultExpanded>
        <AccordionSummary expandIcon={<ExpandMore />}>
          <Typography fontWeight={600}>Identity</Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems="center">
            <TextField size="small" label="Name" value={profileName} onChange={(e) => setProfileName(e.target.value)} sx={{ minWidth: 260 }} />
            <TextField size="small" label="Timezone" value={profileTz} onChange={(e) => setProfileTz(e.target.value)} sx={{ minWidth: 160 }} />
            <Button variant="outlined" size="small" disabled={updateProfile.isPending}
              onClick={() => updateProfile.mutate({ id, name: profileName || inst.name, timezone: profileTz || inst.timezone })}>
              Save
            </Button>
            {updateProfile.isSuccess && <Typography variant="body2" color="success.main">Saved</Typography>}
            {updateProfile.isError && <Typography variant="body2" color="error">Could not save</Typography>}
          </Stack>
        </AccordionDetails>
      </Accordion>

      {/* Modules */}
      <Accordion defaultExpanded>
        <AccordionSummary expandIcon={<ExpandMore />}>
          <Typography fontWeight={600}>Modules - give or toggle</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ ml: 2, alignSelf: 'center' }}>
            {enabledSet.size} of {byCode.size} enabled
          </Typography>
        </AccordionSummary>
        <AccordionDetails>
          {MODULE_GROUP.map((group) => {
            const codes = group.codes.filter((c) => byCode.has(c));
            if (codes.length === 0) return null;
            return (
              <Box key={group.label} sx={{ mb: 2 }}>
                <Typography variant="subtitle2" color="text.secondary" sx={{ mb: 0.5, textTransform: 'uppercase', fontSize: 11 }}>
                  {group.label}
                </Typography>
                <Grid container spacing={1.5}>
                  {codes.map((code) => {
                    const c = byCode.get(code)!;
                    const requires = (c.requires ?? []) as string[];
                    const missing = requires.filter((r) => !enabledSet.has(r));
                    const off = !enabledSet.has(code);
                    return (
                      <Grid key={code} size={{ xs: 12, sm: 6 }}>
                        <Box sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, p: 2, height: '100%' }}>
                          <Stack direction="row" alignItems="center" spacing={1}>
                            <Typography sx={{ fontWeight: 600, flex: 1, fontSize: 14 }}>{code}</Typography>
                            {off && <Chip label="OFF" size="small" />}
                            {c.status !== 'shipping' && <Chip label={c.status} size="small" color="warning" />}
                            <Switch
                              size="small"
                              checked={!off}
                              disabled={c.status !== 'shipping' || setModule.isPending}
                              onChange={(e) => setModule.mutate({ id, module_code: code, enabled: e.target.checked })}
                            />
                          </Stack>
                          <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
                            {c.summary}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" display="block">
                            requires: {requires.join(', ') || 'none'} | live tenants: {c.tenants_live}
                          </Typography>
                          {off && c.status === 'shipping' && missing.length > 0 && (
                            <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.5 }}>
                              <Typography variant="caption" color="error">needs {missing.join(', ')}</Typography>
                              <Button size="small" variant="text" disabled={setModule.isPending}
                                onClick={() => setModule.mutate({ id, module_code: code, enabled: true, with_dependencies: true })}>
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
            );
          })}
          {setModule.isError && <Alert severity="error" sx={{ mt: 1 }}>Could not change module. Check the dependency chain.</Alert>}
        </AccordionDetails>
      </Accordion>

      {/* Client surfaces */}
      <Accordion>
        <AccordionSummary expandIcon={<ExpandMore />}>
          <Typography fontWeight={600}>Client surfaces (apps)</Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            Which apps exist for this school and which runs first. A disabled surface means no login on that device.
          </Typography>
          <Grid container spacing={1.5}>
            {(clients ?? []).map((c) => (
              <Grid key={c.code} size={{ xs: 12, sm: 6 }}>
                <Box
                  sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1.5, p: 2, cursor: 'pointer' }}
                  onClick={() => setDrilled(c.code)}
                >
                  <Stack direction="row" alignItems="center" spacing={1}>
                    <Typography sx={{ flex: 1, fontWeight: 600, color: c.enabled ? undefined : 'text.disabled' }}>{c.name}</Typography>
                    <Typography variant="caption" color="text.secondary">P{c.priority}</Typography>
                    <Switch size="small" checked={c.enabled} disabled={setClient.isPending}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => { e.stopPropagation(); setClient.mutate({ id, client_code: c.code, enabled: e.target.checked }); }} />
                  </Stack>
                  <Typography variant="caption" color="text.secondary" display="block">
                    {c.implies ? `on when ${c.implies} is bought` : 'always available'} | {c.modules_serving.join(', ')}
                  </Typography>
                  <Stack direction="row" spacing={0.5} sx={{ mt: 0.5 }}>
                    {[1, 2, 3, 4, 5].map((p) => (
                      <Button key={p} size="small" variant={c.priority === p ? 'contained' : 'outlined'}
                        disabled={setClient.isPending}
                        onClick={(e) => { e.stopPropagation(); setClient.mutate({ id, client_code: c.code, priority: p }); }}>
                        P{p}
                      </Button>
                    ))}
                  </Stack>
                </Box>
              </Grid>
            ))}
          </Grid>
          {setClient.isError && <Alert severity="error" sx={{ mt: 1 }}>Could not change client surface.</Alert>}

          {/* Drilled functions dialog */}
          <Dialog open={!!drilled} onClose={() => setDrilled(null)} fullWidth maxWidth="sm">
            <DialogTitle>
              {drilledClient?.name}
              <Typography variant="body2" color="text.secondary">
                Toggle individual functions within this surface.
              </Typography>
            </DialogTitle>
            <DialogContent dividers>
              {(drilledFunctions ?? []).map((f) => (
                <Stack key={f.code} direction="row" alignItems="center" spacing={1} sx={{ py: 0.75 }}>
                  <Switch size="small" checked={f.enabled} disabled={setModule.isPending}
                    onChange={() => setModule.mutate({ id, module_code: f.module, enabled: !f.enabled })} />
                  <Typography sx={{ flex: 1 }}>{f.label}</Typography>
                  <Chip label={f.module} size="small" variant="outlined" />
                  <Chip label={f.enabled ? 'on' : 'off'} size="small" color={f.enabled ? 'success' : 'default'} />
                </Stack>
              ))}
              {(drilledFunctions ?? []).length === 0 && (
                <Typography color="text.secondary">Nothing built for this surface yet.</Typography>
              )}
              {setModule.isError && <Alert severity="error">Could not change function.</Alert>}
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setDrilled(null)}>Done</Button>
            </DialogActions>
          </Dialog>
        </AccordionDetails>
      </Accordion>

      {/* Capabilities per persona */}
      <Accordion>
        <AccordionSummary expandIcon={<ExpandMore />}>
          <Typography fontWeight={600}>Functionalities per person (capability matrix)</Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            What each person-type sees on login. Toggle now - takes effect on next login.
          </Typography>
          <Stack direction="row" spacing={0.5} sx={{ mb: 1, flexWrap: 'wrap', gap: 0.5 }}>
            {(matrix?.personas ?? []).map((p) => (
              <Button key={p} size="small" variant={persona === p ? 'contained' : 'outlined'} onClick={() => setPersona(p)}>{p}</Button>
            ))}
          </Stack>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
            Preview: {persona} will see {enabledCaps.length} functionalities
          </Typography>
          <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
            <Button size="small" variant="outlined" disabled={setCapability.isPending}
              onClick={() => Object.entries(personaCaps).forEach(([cap]) => setCapability.mutate({ id, persona, capability: cap, allowed: true }))}>
              Allow all
            </Button>
            <Button size="small" variant="outlined" disabled={setCapability.isPending}
              onClick={() => Object.entries(personaCaps).forEach(([cap]) => setCapability.mutate({ id, persona, capability: cap, allowed: false }))}>
              Block all
            </Button>
          </Stack>
          <Box sx={{ maxHeight: 300, overflowY: 'auto' }}>
            {Object.entries(personaCaps).map(([cap, allowed]) => (
              <Stack key={cap} direction="row" alignItems="center" spacing={1} sx={{ py: 0.25 }}>
                <Switch size="small" checked={allowed} disabled={setCapability.isPending}
                  onChange={(e) => setCapability.mutate({ id, persona, capability: cap, allowed: e.target.checked })} />
                <Typography sx={{ flex: 1, fontSize: 13 }}>{cap}</Typography>
                <Chip size="small" label={allowed ? 'visible' : 'hidden'} color={allowed ? 'success' : 'default'} />
              </Stack>
            ))}
          </Box>
          {setCapability.isError && <Alert severity="error" sx={{ mt: 1 }}>Could not change capability.</Alert>}
        </AccordionDetails>
      </Accordion>

      {/* Lifecycle */}
      <Accordion>
        <AccordionSummary expandIcon={<ExpandMore />}>
          <Typography fontWeight={600}>Lifecycle</Typography>
          <Chip label={inst.status} color={STATUS_COLOR[inst.status] ?? 'default'} size="small" sx={{ ml: 2 }} />
        </AccordionSummary>
        <AccordionDetails>
          <Stack direction="row" spacing={1} flexWrap="wrap">
            {inst.status === 'active' && (
              <>
                <Button variant="outlined" size="small" color="warning" disabled={transition.isPending}
                  onClick={() => setConfirm({ title: 'Suspend this institution?', body: 'Every user here immediately gets TENANT_SUSPENDED. Data stays; reactivation restores.', action: () => transition.mutate({ action: 'suspend', reason: 'Manual suspension by platform operator' }) })}>
                  Suspend
                </Button>
                <Button variant="outlined" size="small" color="error" disabled={transition.isPending}
                  onClick={() => setConfirm({ title: 'Archive this institution?', body: 'Read-only decommission. Modules and data stay; logins stay blocked.', action: () => transition.mutate({ action: 'begin_exit', reason: 'Manual archive by platform operator' }) })}>
                  Archive
                </Button>
              </>
            )}
            {inst.status === 'suspended' && (
              <>
                <Button variant="outlined" size="small" color="success" disabled={transition.isPending}
                  onClick={() => transition.mutate({ action: 'resume' })}>
                  Reactivate
                </Button>
                <Button variant="outlined" size="small" color="error" disabled={transition.isPending}
                  onClick={() => setConfirm({ title: 'Archive this institution?', body: 'Read-only decommission. Modules and data stay; logins stay blocked.', action: () => transition.mutate({ action: 'begin_exit', reason: 'Manual archive by platform operator' }) })}>
                  Archive
                </Button>
              </>
            )}
            {inst.status === 'archived' && (
              <Button variant="outlined" size="small" color="primary" disabled={transition.isPending}
                onClick={() => transition.mutate({ action: 'reinstate', reason: 'Manual reinstate by platform operator' })}>
                Reinstate
              </Button>
            )}
            {inst.status === 'provisioning' && (
              <Button variant="outlined" size="small" color="primary" disabled={transition.isPending}
                onClick={() => transition.mutate({ action: 'begin_configuration' })}>
                Configure
              </Button>
            )}
            {inst.status === 'configuring' && (
              <Button variant="outlined" size="small" color="primary" disabled={transition.isPending}
                onClick={() => transition.mutate({ action: 'begin_validation' })}>
                Validate
              </Button>
            )}
            {inst.status === 'validating' && (
              <Button variant="outlined" size="small" color="success" disabled={transition.isPending}
                onClick={() => transition.mutate({ action: 'activate' })}>
                Activate
              </Button>
            )}
          </Stack>
          {transition.isError && <Alert severity="error" sx={{ mt: 1 }}>Could not change status: {String(transition.error)}</Alert>}
          <Dialog open={!!confirm} onClose={() => setConfirm(null)}>
            <DialogTitle>{confirm?.title}</DialogTitle>
            <DialogContent><Typography>{confirm?.body}</Typography></DialogContent>
            <DialogActions>
              <Button onClick={() => setConfirm(null)}>Cancel</Button>
              <Button variant="contained" color="warning" onClick={() => { confirm?.action(); setConfirm(null); }}>Confirm</Button>
            </DialogActions>
          </Dialog>
        </AccordionDetails>
      </Accordion>

      {/* People */}
      <Accordion>
        <AccordionSummary expandIcon={<ExpandMore />}>
          <Typography fontWeight={600}>People (read-only)</Typography>
        </AccordionSummary>
        <AccordionDetails>
          <TextField size="small" label="Filter by role" value={userRole} onChange={(e) => setUserRole(e.target.value)} placeholder="faculty, student, board..." sx={{ mb: 1 }} />
          <Box sx={{ maxHeight: 200, overflowY: 'auto' }}>
            {(shownUsers ?? []).map((u) => (
              <Typography key={u.id} variant="body2" color="text.secondary" sx={{ py: 0.25 }}>
                {u.role} | {u.email} | {u.name} | {u.status ?? ''}
              </Typography>
            ))}
            {(shownUsers ?? []).length === 0 && <Typography variant="body2" color="text.secondary">No people in this view.</Typography>}
          </Box>
        </AccordionDetails>
      </Accordion>

      {/* Audit */}
      <Accordion>
        <AccordionSummary expandIcon={<ExpandMore />}>
          <Typography fontWeight={600}>What you've done here (audit log)</Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Box sx={{ maxHeight: 200, overflowY: 'auto' }}>
            {(audit ?? []).map((r) => (
              <Typography key={r.id} variant="body2" color="text.secondary" sx={{ py: 0.25 }}>
                {r.at?.slice(0, 16) ?? ''} | {r.actor} | {r.action} | {JSON.stringify(r.detail)}
              </Typography>
            ))}
            {(audit ?? []).length === 0 && <Typography variant="body2" color="text.secondary">No platform actions logged yet.</Typography>}
          </Box>
        </AccordionDetails>
      </Accordion>

      {/* Support session */}
      <Accordion>
        <AccordionSummary expandIcon={<ExpandMore />}>
          <Typography fontWeight={600}>Support session (read-only, 30 min, audited)</Typography>
        </AccordionSummary>
        <AccordionDetails>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1}>
            <TextField size="small" label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} sx={{ minWidth: 260 }} />
            <Button variant="contained" size="small" disabled={openSupport.isPending} onClick={() => openSupport.mutate({ institution_id: id, reason })}>
              Open session
            </Button>
          </Stack>
          {openSupport.data && (
            <Typography variant="body2" color="success.main" sx={{ mt: 1 }}>
              Session {openSupport.data.session_id} | expires {new Date(openSupport.data.expires_at).toLocaleTimeString()} | read-only
            </Typography>
          )}
        </AccordionDetails>
      </Accordion>
    </Box>
  );
}