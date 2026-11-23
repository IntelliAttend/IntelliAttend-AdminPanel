/**
 * Platform Console — the operator's control room.
 *
 * One place to see every tenant, decide what each bought, which client apps
 * may connect, what each persona can do, and the complete audit trail.
 * Every write is audited server-side in platform_audit_events.
 */
import { useState } from 'react'
import {
  Alert, Box, Button, Card, CardContent, Chip, CircularProgress,
  Divider, MenuItem, Stack, Switch,
  Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs, TextField,
  Typography,
} from '@mui/material'
import {
  usePlatformAudit, usePlatformCapabilities, usePlatformCatalog,
  usePlatformClients, usePlatformDashboard, usePlatformInstitution,
  usePlatformInstitutions, usePlatformMatrix, usePlatformSupport,
  usePlatformTemplates, useCloseSupport, useCreateInstitution, useOpenSupport,
  useSetCapability, useSetClient, useSetModule, useSetStatus,
  useUpdatePlatformProfile,
} from '../api/usePlatform'

const rows = (data: any): any[] =>
  Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : []

function Field({ label, value, onChange, multiline }: {
  label: string; value: any; onChange: (v: any) => void; multiline?: boolean
}) {
  return (
    <TextField
      label={label}
      value={value ?? ''}
      onChange={(e) => onChange(e.target.value)}
      size="small"
      fullWidth
      multiline={multiline}
      minRows={multiline ? 2 : undefined}
    />
  )
}

export default function PlatformConsole() {
  const [tab, setTab] = useState(0)
  const [selected, setSelected] = useState<string>('')
  const [detailTab, setDetailTab] = useState(0)
  const [query, setQuery] = useState('')

  const dashboard = usePlatformDashboard()
  const institutions = usePlatformInstitutions(query)
  const detail = usePlatformInstitution(selected || null)
  const catalog = usePlatformCatalog()
  const templates = usePlatformTemplates()
  const capabilities = usePlatformCapabilities()
  const audit = usePlatformAudit()
  const support = usePlatformSupport()
  const clients = usePlatformClients(selected || null)
  const matrix = usePlatformMatrix(selected || null)

  const setModule = useSetModule(selected)
  const setClient = useSetClient(selected)
  const setCapability = useSetCapability(selected)
  const setStatus = useSetStatus(selected)
  const updateProfile = useUpdatePlatformProfile(selected)
  const createInstitution = useCreateInstitution()
  const openSupport = useOpenSupport()
  const closeSupport = useCloseSupport()

  const [onboard, setOnboard] = useState({ name: '', slug: '', timezone: 'Asia/Kolkata', plan: 'campus_core' })
  const [supportForm, setSupportForm] = useState({ institution_id: '', reason: '' })
  const [profile, setProfile] = useState<Record<string, any>>({})

  const inst = detail.data
  const busy = dashboard.isLoading || institutions.isLoading
  if (busy) return <Box p={3}><CircularProgress size={24} /></Box>

  const d = dashboard.data ?? {}

  return (
    <Box p={3} sx={{ maxWidth: 1300 }}>
      <Typography variant="h5" fontWeight={700} gutterBottom>Platform Console</Typography>
      <Typography variant="body2" color="text.secondary" gutterBottom>
        Cross-tenant control room. Every change here is written to the immutable audit ledger.
      </Typography>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3 }}>
        <Tab label="Overview" />
        <Tab label="Institutions" />
        <Tab label="Onboarding" />
        <Tab label="Capabilities" />
        <Tab label="Support sessions" />
        <Tab label="Audit ledger" />
      </Tabs>

      {tab === 0 && (
        <Stack direction="row" flexWrap="wrap" useFlexGap gap={2}>
          {[
            ['Live tenants', d.live_tenants],
            ['Suspended', d.suspended],
            ['Archived', d.archived],
            ['Shipping modules', d.modules_shipping],
            ['Boards online', `${d.boards_online ?? 0} / ${d.boards_total ?? 0}`],
          ].map(([label, value]) => (
            <Card key={String(label)} sx={{ minWidth: 180, flex: 1 }}>
              <CardContent>
                <Typography variant="overline" color="text.secondary">{label}</Typography>
                <Typography variant="h4">{value ?? 0}</Typography>
              </CardContent>
            </Card>
          ))}
          <Card sx={{ width: '100%' }}>
            <CardContent>
              <Typography variant="h6" gutterBottom>Attention</Typography>
              {rows(d.attention).length === 0 ? <Typography variant="body2">Nothing needs attention.</Typography> : (
                rows(d.attention).map((a: any, i: number) => (
                  <Typography key={i} variant="body2">• {JSON.stringify(a)}</Typography>
                ))
              )}
              <Divider sx={{ my: 2 }} />
              <Typography variant="h6" gutterBottom>Recent activity</Typography>
              {rows(d.recent_activity).length === 0 ? <Typography variant="body2">No activity yet.</Typography> : (
                rows(d.recent_activity).map((a: any, i: number) => (
                  <Typography key={i} variant="body2">• {a.action} — {a.institution_id ?? 'platform'} — {a.created_at}</Typography>
                ))
              )}
            </CardContent>
          </Card>
        </Stack>
      )}

      {tab === 1 && (
        <Stack direction="row" spacing={2} alignItems="flex-start">
          <Box sx={{ flex: 1 }}>
            <TextField label="Search" value={query} onChange={(e) => setQuery(e.target.value)} size="small" fullWidth sx={{ mb: 2 }} />
            <Table size="small">
              <TableHead><TableRow><th>Name</th><th>Slug</th><th>Status</th><th>Users</th><th>Modules</th></TableRow></TableHead>
              <TableBody>
                {rows(institutions.data).map((i: any) => (
                  <TableRow key={i.id} hover selected={selected === i.id} onClick={() => { setSelected(i.id); setProfile({}); }}>
                    <TableCell>{i.name}</TableCell>
                    <TableCell>{i.slug}</TableCell>
                    <TableCell><Chip size="small" label={i.status} color={i.status === 'active' ? 'success' : 'default'} /></TableCell>
                    <TableCell>{i.user_count}</TableCell>
                    <TableCell>{i.module_count}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>
          <Box sx={{ flex: 2 }}>
            {!selected ? <Alert severity="info">Select an institution to manage it.</Alert> : (
              <Card>
                <CardContent>
                  <Stack direction="row" justifyContent="space-between" alignItems="center">
                    <Typography variant="h6">{inst?.name ?? selected}</Typography>
                    <Stack direction="row" spacing={1}>
                      <Button size="small" color="success" onClick={() => setStatus.mutate({ status: 'active' } as any)}>Activate</Button>
                      <Button size="small" color="warning" onClick={() => setStatus.mutate({ status: 'suspended' } as any)}>Suspend</Button>
                      <Button size="small" color="error" onClick={() => setStatus.mutate({ status: 'archived' } as any)}>Archive</Button>
                    </Stack>
                  </Stack>
                  <Tabs value={detailTab} onChange={(_, v) => setDetailTab(v)} sx={{ mt: 1 }}>
                    <Tab label="Profile" /><Tab label="Modules" /><Tab label="Clients" /><Tab label="Capabilities" />
                  </Tabs>

                  {detailTab === 0 && inst && (
                    <Stack spacing={1.5} mt={2}>
                      {[
                        'name', 'legal_name', 'display_name', 'institution_type',
                        'affiliation_board', 'affiliation_code', 'address_line1', 'city',
                        'state', 'postal_code', 'country', 'contact_email', 'contact_phone',
                      ].map((key) => (
                        <Field key={key} label={key} value={profile[key] ?? (inst as any)[key]}
                          onChange={(v) => setProfile({ ...profile, [key]: v })} />
                      ))}
                      <TextField select label="progression_rule" size="small"
                        value={profile.progression_rule ?? inst.progression_rule ?? 'annual_grade'}
                        onChange={(e) => setProfile({ ...profile, progression_rule: e.target.value })}>
                        <MenuItem value="annual_grade">annual_grade</MenuItem>
                        <MenuItem value="credit_based">credit_based</MenuItem>
                      </TextField>
                      <Button variant="contained" onClick={() => updateProfile.mutate(profile as any)}>Save profile</Button>
                    </Stack>
                  )}

                  {detailTab === 1 && (
                    <Table size="small" sx={{ mt: 2 }}>
                      <TableHead><TableRow><th>Module</th><th>Status</th><th>Requires</th><th>Enabled</th></TableRow></TableHead>
                      <TableBody>
                        {rows(catalog.data).map((m: any) => {
                          const active = (inst?.modules ?? []).some((x: any) => (x.module_code ?? x.code) === (m.code ?? m.module_code) && x.enabled)
                          return (
                            <TableRow key={m.code ?? m.module_code}>
                              <TableCell>{m.code ?? m.module_code}</TableCell>
                              <TableCell>{m.status}</TableCell>
                              <TableCell>{JSON.stringify(m.requires ?? [])}</TableCell>
                              <TableCell>
                                <Switch checked={!!active} onChange={(e) => setModule.mutate({
                                  module_code: m.code ?? m.module_code, enabled: e.target.checked, with_dependencies: true,
                                } as any)} />
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  )}

                  {detailTab === 2 && (
                    <Table size="small" sx={{ mt: 2 }}>
                      <TableHead><TableRow><th>Client</th><th>Enabled</th><th>Priority</th></TableRow></TableHead>
                      <TableBody>
                        {rows(clients.data).map((c: any) => (
                          <TableRow key={c.client_code}>
                            <TableCell>{c.client_code}</TableCell>
                            <TableCell><Switch checked={!!c.enabled} onChange={(e) => setClient.mutate({ client_code: c.client_code, enabled: e.target.checked } as any)} /></TableCell>
                            <TableCell>{c.priority}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}

                  {detailTab === 3 && (
                    <Box mt={2}>
                      <Typography variant="body2" gutterBottom>
                        Template: {String(templates.data ?? '')} · Capabilities: {capabilities.data?.capabilities?.length ?? 0}
                      </Typography>
                      <Table size="small">
                        <TableHead><TableRow><th>Persona</th><th>Capability</th><th>Allowed</th></TableRow></TableHead>
                        <TableBody>
                          {Object.entries((matrix.data?.matrix ?? {}) as Record<string, any>).flatMap(([persona, caps]: [string, any]) =>
                            Object.entries(caps as Record<string, boolean>).map(([cap, allowed]) => (
                              <TableRow key={`${persona}-${cap}`}>
                                <TableCell>{persona}</TableCell>
                                <TableCell>{cap}</TableCell>
                                <TableCell>
                                  <Switch checked={!!allowed} onChange={(e) => setCapability.mutate({
                                    persona, capability: cap, allowed: e.target.checked,
                                  } as any)} />
                                </TableCell>
                              </TableRow>
                            ))
                          )}
                        </TableBody>
                      </Table>
                    </Box>
                  )}
                </CardContent>
              </Card>
            )}
          </Box>
        </Stack>
      )}

      {tab === 2 && (
        <Card sx={{ maxWidth: 520 }}>
          <CardContent>
            <Typography variant="h6" gutterBottom>Onboard an institution</Typography>
            <Stack spacing={2}>
              <Field label="name" value={onboard.name} onChange={(v) => setOnboard({ ...onboard, name: v })} />
              <Field label="slug" value={onboard.slug} onChange={(v) => setOnboard({ ...onboard, slug: v })} />
              <Field label="timezone" value={onboard.timezone} onChange={(v) => setOnboard({ ...onboard, timezone: v })} />
              <TextField select label="plan" size="small" value={onboard.plan}
                onChange={(e) => setOnboard({ ...onboard, plan: e.target.value })}>
                {['campus_core', 'smart_campus', 'campus_enterprise'].map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
              </TextField>
              <Button variant="contained" onClick={() => createInstitution.mutate(onboard as any)}>Create tenant</Button>
            </Stack>
          </CardContent>
        </Card>
      )}

      {tab === 3 && (
        <Card>
          <CardContent>
            <Typography variant="h6" gutterBottom>Capability registry</Typography>
            <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.5}>
              {rows(capabilities.data?.capabilities ?? []).map((c: any) => <Chip key={c} size="small" label={c} />)}
            </Stack>
            <Divider sx={{ my: 2 }} />
            <Typography variant="h6" gutterBottom>Templates</Typography>
            <pre>{JSON.stringify(templates.data ?? {}, null, 2)}</pre>
          </CardContent>
        </Card>
      )}

      {tab === 4 && (
        <Stack spacing={2}>
          <Card><CardContent>
            <Typography variant="h6" gutterBottom>Open a support session</Typography>
            <Stack direction="row" spacing={2}>
              <Field label="institution_id" value={supportForm.institution_id} onChange={(v) => setSupportForm({ ...supportForm, institution_id: v })} />
              <Field label="reason" value={supportForm.reason} onChange={(v) => setSupportForm({ ...supportForm, reason: v })} />
              <Button variant="contained" onClick={() => openSupport.mutate(supportForm as any)}>Open</Button>
            </Stack>
          </CardContent></Card>
          <Table size="small">
            <TableHead><TableRow><th>ID</th><th>Tenant</th><th>Reason</th><th>Status</th><th></th></TableRow></TableHead>
            <TableBody>
              {rows(support.data).map((s: any) => (
                <TableRow key={s.id}>
                  <TableCell>{s.id}</TableCell><TableCell>{s.institution_id}</TableCell>
                  <TableCell>{s.reason}</TableCell><TableCell>{s.status ?? s.closed_at ? 'closed' : 'open'}</TableCell>
                  <TableCell><Button size="small" onClick={() => closeSupport.mutate({ session_id: s.id } as any)}>Close</Button></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Stack>
      )}

      {tab === 5 && (
        <Table size="small">
          <TableHead><TableRow><th>Action</th><th>Tenant</th><th>Actor</th><th>When</th><th>Detail</th></TableRow></TableHead>
          <TableBody>
            {rows(audit.data).map((a: any, i: number) => (
              <TableRow key={a.id ?? i}>
                <TableCell>{a.action}</TableCell><TableCell>{a.institution_id}</TableCell>
                <TableCell>{a.actor_email ?? a.actor_id}</TableCell><TableCell>{a.created_at}</TableCell>
                <TableCell>{JSON.stringify(a.detail ?? {})}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Box>
  )
}
