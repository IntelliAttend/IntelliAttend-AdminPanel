/**
 * Platform Console — Cloudflare-style control plane for IntelliAttend.
 *
 * Six sections, one decision each. No raw JSON, no database column names
 * presented to the operator, no school-data operations.
 */
import { useState } from 'react'
import {
  Alert, Box, Button, Card, CardContent, Chip, CircularProgress, Dialog,
  DialogActions, DialogContent, DialogTitle, Divider, MenuItem, Stack,
  Switch, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs,
  TextField, Typography,
} from '@mui/material'
import {
  usePlatformAuditRows, usePlatformCapabilities,
  usePlatformClients, usePlatformDashboard, usePlatformDomains,
  usePlatformFleet, usePlatformFunctions, usePlatformInstitution,
  usePlatformInstitutions, usePlatformMatrix, usePlatformPlans, usePlatformSubscription,
  usePlatformSupport, usePlatformTemplates, usePlatformUsage,
  useCloseSupport, useCreateInstitution, useOpenSupport, useSetCapability,
  useSetClient, useSetDomain, useSetFunction, useSetModule, useSetStatus,
  useUpdatePlatformProfile,
} from '../api/usePlatform'

const list = (data: any): any[] =>
  Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : []

const LABELS: Record<string, string> = {
  name: 'Institution name', legal_name: 'Full legal name', display_name: 'Short name',
  institution_type: 'Type', affiliation_board: 'Affiliation board',
  affiliation_code: 'Affiliation code', address_line1: 'Address', city: 'City',
  state: 'State', postal_code: 'Postal code', country: 'Country',
  contact_email: 'Contact email', contact_phone: 'Contact phone',
  progression_rule: 'Progression model', fiscal_year_start_month: 'Fiscal year starts (month)',
}
const GROUPS: Array<{ title: string; fields: string[] }> = [
  { title: 'Identity', fields: ['name', 'legal_name', 'display_name', 'institution_type'] },
  { title: 'Affiliation', fields: ['affiliation_board', 'affiliation_code'] },
  { title: 'Location & contact', fields: ['address_line1', 'city', 'state', 'postal_code', 'country', 'contact_email', 'contact_phone'] },
]

const when = (v: any) => (v ? new Date(v).toLocaleString() : '—')
const detailText = (detail: any) =>
  Object.entries(detail ?? {}).map(([k, v]) => `${LABELS[k] ?? k}: ${String(v)}`).join(' · ') || '—'

function downloadCsv(name: string, rows: any[]) {
  if (!rows.length) return
  const cols = Array.from(new Set(rows.flatMap((r) => Object.keys(r))))
  const esc = (v: any) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const csv = [cols.join(','), ...rows.map((r) => cols.map((c) => esc(typeof r[c] === 'object' ? JSON.stringify(r[c]) : r[c])).join(','))].join('\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  a.download = name
  a.click()
  URL.revokeObjectURL(a.href)
}

function Field({ label, value, onChange }: { label: string; value: any; onChange: (v: any) => void }) {
  return (
    <TextField label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value)}
      size="small" fullWidth />
  )
}

export default function PlatformConsole() {
  const [tab, setTab] = useState(0)
  const [selected, setSelected] = useState('')
  const [detailTab, setDetailTab] = useState(0)
  const [query, setQuery] = useState('')
  const [form, setForm] = useState<Record<string, any>>({})
  const [newDomain, setNewDomain] = useState('')
  const [supportReason, setSupportReason] = useState('')
  const [featureClient, setFeatureClient] = useState('student_mobile')

  const dashboard = usePlatformDashboard()
  const institutions = usePlatformInstitutions(query)
  const detail = usePlatformInstitution(selected || null)
  const plans = usePlatformPlans()
  const capabilities = usePlatformCapabilities()
  const templates = usePlatformTemplates()
  const fleet = usePlatformFleet()
  const support = usePlatformSupport()
  const auditRows = usePlatformAuditRows()
  const subscription = usePlatformSubscription(selected || null)
  const domains = usePlatformDomains(selected || null)
  const usage = usePlatformUsage(selected || null)
  const clients = usePlatformClients(selected || null)
  const functions = usePlatformFunctions(selected || null, featureClient)
  const matrix = usePlatformMatrix(selected || null)

  const setModule = useSetModule(selected)
  const setClient = useSetClient(selected)
  const setFunction = useSetFunction(selected)
  const setCapability = useSetCapability(selected)
  const setStatus = useSetStatus(selected)
  const setDomain = useSetDomain(selected)
  const updateProfile = useUpdatePlatformProfile(selected)
  const createInstitution = useCreateInstitution()
  const openSupport = useOpenSupport()
  const closeSupport = useCloseSupport()

  const [onboard, setOnboard] = useState({ name: '', slug: '', timezone: 'Asia/Kolkata', plan: 'campus_core' })
  const [onboardOpen, setOnboardOpen] = useState(false)
  const inst = detail.data
  const d = dashboard.data ?? {}
  if (dashboard.isLoading) return <Box p={3}><CircularProgress size={24} /></Box>

  const saveProfile = () => {
    const payload: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(form)) {
      payload[key] = key === 'fiscal_year_start_month' ? Number(value) : value
    }
    updateProfile.mutate(payload)
  }

  return (
    <Box p={3} sx={{ maxWidth: 1300 }}>
      <Typography variant="h5" fontWeight={700} gutterBottom>Platform Console</Typography>
      <Typography variant="body2" color="text.secondary" gutterBottom>
        Control plane: tenants, subscriptions, access, domains and platform health. School data stays with school admins.
      </Typography>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 3 }} variant="scrollable">
        <Tab label="Overview" />
        <Tab label="Tenants" />
        <Tab label="Plans & Billing" />
        <Tab label="Security & Access" />
        <Tab label="Network & Domains" />
        <Tab label="Operations" />
      </Tabs>

      {/* OVERVIEW */}
      {tab === 0 && (
        <Stack spacing={3}>
          <Stack direction="row" flexWrap="wrap" useFlexGap gap={2}>
            {[
              ['Active tenants', d.live_tenants],
              ['Suspended', d.suspended],
              ['Archived', d.archived],
              ['Shipping modules', d.modules_shipping],
              ['Users', d.users_total],
              ['Boards online', `${d.boards_online ?? 0} / ${d.boards_total ?? 0}`],
            ].map(([label, value]) => (
              <Card key={String(label)} sx={{ minWidth: 170, flex: 1 }}>
                <CardContent>
                  <Typography variant="overline" color="text.secondary">{label}</Typography>
                  <Typography variant="h4">{value ?? 0}</Typography>
                </CardContent>
              </Card>
            ))}
          </Stack>
          <Stack direction="row" spacing={2}>
            <Card sx={{ flex: 1 }}>
              <CardContent>
                <Typography variant="h6" gutterBottom>Needs attention</Typography>
                {list(d.attention).length === 0 ? <Typography variant="body2">Everything looks normal.</Typography> : (
                  list(d.attention).map((a: any, i: number) => (
                    <Alert key={i} severity={a.kind === 'fleet' ? 'warning' : 'info'} sx={{ mb: 1 }}>
                      {a.text ?? `${a.kind ?? 'Notice'} — ${a.tenant ?? 'platform'}`}
                    </Alert>
                  ))
                )}
              </CardContent>
            </Card>
            <Card sx={{ flex: 1 }}>
              <CardContent>
                <Typography variant="h6" gutterBottom>Recent activity</Typography>
                {list(d.recent_activity).length === 0 ? <Typography variant="body2">No platform changes yet.</Typography> : (
                  list(d.recent_activity).slice(0, 8).map((a: any, i: number) => (
                    <Typography key={i} variant="body2">• {a.action} · {a.institution_id ?? 'platform'} · {when(a.created_at)}</Typography>
                  ))
                )}
              </CardContent>
            </Card>
          </Stack>
        </Stack>
      )}

      {/* TENANTS */}
      {tab === 1 && (
        <Stack direction="row" spacing={2} alignItems="flex-start">
          <Box sx={{ flex: 1 }}>
            <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
              <TextField label="Search tenants" value={query} onChange={(e) => setQuery(e.target.value)} size="small" fullWidth />
              <Button variant="contained" size="small" onClick={() => setOnboardOpen(true)}>Add tenant</Button>
            </Stack>
            <Table size="small">
              <TableHead><TableRow><th>Tenant</th><th>Plan</th><th>Status</th><th>Users</th></TableRow></TableHead>
              <TableBody>
                {list(institutions.data).map((i: any) => (
                  <TableRow key={i.id} hover selected={selected === i.id}
                    onClick={() => { setSelected(i.id); setForm({}); setDetailTab(0) }}>
                    <TableCell>{i.name}<br /><Typography variant="caption">{i.slug}</Typography></TableCell>
                    <TableCell>{i.plan_code ?? '—'}</TableCell>
                    <TableCell><Chip size="small" label={i.status} color={i.status === 'active' ? 'success' : 'default'} /></TableCell>
                    <TableCell>{i.user_count}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Box>

          <Box sx={{ flex: 2 }}>
            {!selected ? <Alert severity="info">Select a tenant to manage it.</Alert> : (
              <Card>
                <CardContent>
                  <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
                    <div>
                      <Typography variant="h6">{inst?.legal_name || inst?.name || selected}</Typography>
                      <Typography variant="caption">Plan: {subscription.data?.plan_code ?? '—'} · Status: {inst?.status}</Typography>
                    </div>
                    <Stack direction="row" spacing={1}>
                      <Button size="small" onClick={() => setStatus.mutate({ status: 'active' } as any)}>Activate</Button>
                      <Button size="small" color="warning" onClick={() => setStatus.mutate({ status: 'suspended' } as any)}>Suspend</Button>
                      <Button size="small" color="error" onClick={() => setStatus.mutate({ status: 'archived' } as any)}>Archive</Button>
                    </Stack>
                  </Stack>

                  {list(support.data).some((s: any) => s.institution_id === selected && !s.closed_at) && (
                    <Alert severity="info" sx={{ mt: 2 }}>
                      Support session open on this tenant — access is read-only and audited.
                      <Button size="small" sx={{ ml: 1 }} onClick={() => {
                        const s = list(support.data).find((x: any) => x.institution_id === selected && !x.closed_at)
                        if (s) closeSupport.mutate({ session_id: s.id } as any)
                      }}>Close now</Button>
                    </Alert>
                  )}

                  <Tabs value={detailTab} onChange={(_, v) => setDetailTab(v)} sx={{ mt: 1 }} variant="scrollable">
                    <Tab label="Overview" /><Tab label="Subscription" /><Tab label="Access" />
                    <Tab label="Domains" /><Tab label="Support" /><Tab label="Audit" />
                  </Tabs>

                  {detailTab === 0 && (
                    <Stack spacing={2} mt={2}>
                      <Stack direction="row" flexWrap="wrap" gap={1}>
                        {Object.entries(usage.data ?? {}).filter(([k]) => k !== 'institution_id').map(([k, v]) => (
                          <Chip key={k} label={`${k}: ${v}`} size="small" />
                        ))}
                      </Stack>
                      {GROUPS.map((group) => (
                        <Box key={group.title}>
                          <Typography variant="subtitle2" gutterBottom>{group.title}</Typography>
                          <Stack direction="row" flexWrap="wrap" gap={1.5}>
                            {group.fields.map((key) => (
                              <Box key={key} sx={{ width: key === 'address_line1' ? '100%' : 230 }}>
                                <Field label={LABELS[key]} value={form[key] ?? (inst as any)?.[key]}
                                  onChange={(v) => setForm({ ...form, [key]: v })} />
                              </Box>
                            ))}
                          </Stack>
                        </Box>
                      ))}
                      <Stack direction="row" spacing={1}>
                        <TextField select label="Progression model" size="small" sx={{ width: 230 }}
                          value={form.progression_rule ?? inst?.progression_rule ?? 'annual_grade'}
                          onChange={(e) => setForm({ ...form, progression_rule: e.target.value })}>
                          <MenuItem value="annual_grade">Annual grade (K-12)</MenuItem>
                          <MenuItem value="credit_based">Credit based (college)</MenuItem>
                        </TextField>
                        <TextField label="Fiscal year starts (month)" type="number" size="small" sx={{ width: 200 }}
                          value={form.fiscal_year_start_month ?? inst?.fiscal_year_start_month ?? 7}
                          onChange={(e) => setForm({ ...form, fiscal_year_start_month: Number(e.target.value) })} />
                      </Stack>
                      <Button variant="contained" onClick={saveProfile}>Save identity</Button>
                    </Stack>
                  )}

                  {detailTab === 1 && (
                    <Box mt={2}>
                      <Typography variant="subtitle2" gutterBottom>Modules enabled for this tenant</Typography>
                      <Table size="small">
                        <TableHead><TableRow><th>Module</th><th>What it unlocks</th><th>Depends on</th><th>Enabled</th></TableRow></TableHead>
                        <TableBody>
                          {list(subscription.data?.modules).map((m: any) => (
                            <TableRow key={m.code}>
                              <TableCell>{m.code}</TableCell>
                              <TableCell>{m.label}</TableCell>
                              <TableCell>{m.requires.length ? m.requires.join(', ') : '—'}</TableCell>
                              <TableCell><Switch checked onChange={(e) => setModule.mutate({
                                module_code: m.code, enabled: e.target.checked, with_dependencies: true,
                              } as any)} /></TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </Box>
                  )}

                  {detailTab === 2 && (
                    <Box mt={2}>
                      <Typography variant="subtitle2" gutterBottom>Apps & devices</Typography>
                      <Table size="small">
                        <TableHead><TableRow><th>Surface</th><th>Enabled</th></TableRow></TableHead>
                        <TableBody>
                          {list(clients.data).map((c: any) => (
                            <TableRow key={c.client_code}>
                              <TableCell>{c.client_code.replace(/_/g, ' ')}</TableCell>
                              <TableCell><Switch checked={!!c.enabled} onChange={(e) => setClient.mutate({
                                client_code: c.client_code, enabled: e.target.checked,
                              } as any)} /></TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                      <Divider sx={{ my: 2 }} />
                      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                        <Typography variant="subtitle2">Function switches</Typography>
                        <TextField select size="small" value={featureClient} sx={{ width: 230 }}
                          onChange={(e) => setFeatureClient(e.target.value)}>
                          {list(clients.data).map((c: any) => <MenuItem key={c.code} value={c.code}>{c.name}</MenuItem>)}
                        </TextField>
                      </Stack>
                      <Table size="small">
                        <TableHead><TableRow><th>Function</th><th>Backed by module</th><th>Enabled</th></TableRow></TableHead>
                        <TableBody>
                          {list(functions.data).map((fn: any) => (
                            <TableRow key={fn.code}>
                              <TableCell>{fn.label}</TableCell>
                              <TableCell>{fn.module}</TableCell>
                              <TableCell><Switch size="small" checked={!!fn.enabled} onChange={(e) => setFunction.mutate({
                                client_code: featureClient, function_code: fn.code, enabled: e.target.checked,
                              } as any)} /></TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                      <Divider sx={{ my: 2 }} />
                      <Typography variant="subtitle2" gutterBottom>Persona capability overrides</Typography>
                      <Table size="small">
                        <TableHead><TableRow><th>Persona</th><th>Capability</th><th>Allowed</th></TableRow></TableHead>
                        <TableBody>
                          {Object.entries((matrix.data?.matrix ?? {}) as Record<string, any>).flatMap(([persona, caps]: [string, any]) =>
                            Object.entries(caps as Record<string, boolean>).map(([cap, allowed]) => (
                              <TableRow key={`${persona}-${cap}`}>
                                <TableCell>{persona}</TableCell>
                                <TableCell>{cap}</TableCell>
                                <TableCell><Switch size="small" checked={!!allowed} onChange={(e) => setCapability.mutate({
                                  persona, capability: cap, allowed: e.target.checked,
                                } as any)} /></TableCell>
                              </TableRow>
                            ))
                          )}
                        </TableBody>
                      </Table>
                    </Box>
                  )}

                  {detailTab === 3 && (
                    <Box mt={2}>
                      <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
                        <TextField label="New hostname" value={newDomain} onChange={(e) => setNewDomain(e.target.value)} size="small" fullWidth />
                        <Button variant="contained" onClick={() => {
                          if (newDomain) setDomain.mutate({ domain: newDomain, is_primary: false } as any, { onSuccess: () => setNewDomain('') })
                        }}>Add</Button>
                      </Stack>
                      <Table size="small">
                        <TableHead><TableRow><th>Hostname</th><th>TLS</th><th>Primary</th></TableRow></TableHead>
                        <TableBody>
                          {list(domains.data).map((x: any) => (
                            <TableRow key={x.id}>
                              <TableCell>{x.domain}</TableCell>
                              <TableCell><Chip size="small" label={x.tls_status} color={x.tls_status === 'issued' ? 'success' : 'default'} /></TableCell>
                              <TableCell>{x.is_primary ? 'Yes' : '—'}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </Box>
                  )}

                  {detailTab === 4 && (
                    <Box mt={2}>
                      <Stack direction="row" spacing={1}>
                        <TextField label="Reason" value={supportReason} onChange={(e) => setSupportReason(e.target.value)} size="small" fullWidth />
                        <Button variant="contained" onClick={() => openSupport.mutate({ institution_id: selected, reason: supportReason } as any)}>Open session</Button>
                      </Stack>
                      <Alert severity="info" sx={{ mt: 2 }}>
                        Support sessions are time-boxed, read-only and written to the audit ledger.
                      </Alert>
                    </Box>
                  )}

                  {detailTab === 5 && (
                    <Box mt={2}>
                      <Button size="small" onClick={() => downloadCsv(`audit-${selected}.csv`, list(auditRows.data))}>Export CSV</Button>
                      <Table size="small" sx={{ mt: 1 }}>
                        <TableHead><TableRow><th>Action</th><th>Actor</th><th>When</th><th>Detail</th></TableRow></TableHead>
                        <TableBody>
                          {list(auditRows.data).map((a: any) => (
                            <TableRow key={a.id}>
                              <TableCell>{a.action}</TableCell><TableCell>{a.actor}</TableCell>
                              <TableCell>{when(a.created_at)}</TableCell><TableCell>{detailText(a.detail)}</TableCell>
                            </TableRow>
                          ))}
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

      {/* PLANS & BILLING */}
      {tab === 2 && (
        <Stack spacing={2}>
          <Alert severity="info">Plan defines which modules a tenant may enable. Invoice and renewal data requires a billing backend.</Alert>
          <Stack direction="row" flexWrap="wrap" useFlexGap gap={2}>
            {Object.entries(plans.data ?? {}).map(([code, p]: [string, any]) => (
              <Card key={code} sx={{ minWidth: 280, flex: 1 }}>
                <CardContent>
                  <Typography variant="h6">{code.replace(/_/g, ' ')}</Typography>
                  <Typography variant="caption">{p.shipping.length} shipping modules</Typography>
                  <Stack direction="row" flexWrap="wrap" gap={0.5} mt={1}>
                    {p.shipping.map((m: string) => <Chip key={m} size="small" label={m} />)}
                  </Stack>
                </CardContent>
              </Card>
            ))}
          </Stack>
        </Stack>
      )}

      {/* SECURITY & ACCESS */}
      {tab === 3 && (
        <Stack spacing={2}>
          <Card><CardContent>
            <Typography variant="h6" gutterBottom>Capability registry</Typography>
            <Typography variant="body2" color="text.secondary" gutterBottom>
              Capabilities are the vocabulary. Persona overrides are granted inside a tenant under Tenants → Access.
            </Typography>
            <Stack direction="row" flexWrap="wrap" gap={0.5}>
              {list(capabilities.data?.capabilities).map((c: string) => <Chip key={c} size="small" label={c} />)}
            </Stack>
            <Divider sx={{ my: 2 }} />
            <Typography variant="subtitle2">Archetype templates</Typography>
            <Stack direction="row" gap={1} mt={1}>
              {Object.keys(templates.data ?? {}).map((t: string) => <Chip key={t} label={t.replace(/_/g, ' ')} />)}
            </Stack>
          </CardContent></Card>
          <Alert severity="warning">Fraud rules, session freeze and global maintenance mode are planned — backend not yet built.</Alert>
        </Stack>
      )}

      {/* NETWORK & DOMAINS */}
      {tab === 4 && (
        <Card><CardContent>
          <Typography variant="h6" gutterBottom>Tenant hostnames</Typography>
          {!selected ? <Alert severity="info">Choose a tenant under Tenants, then open its Domains tab.</Alert> : (
            <Table size="small">
              <TableHead><TableRow><th>Hostname</th><th>TLS</th><th>Primary</th></TableRow></TableHead>
              <TableBody>
                {list(domains.data).map((x: any) => (
                  <TableRow key={x.id}>
                    <TableCell>{x.domain}</TableCell>
                    <TableCell>{x.tls_status}</TableCell>
                    <TableCell>{x.is_primary ? 'Yes' : '—'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent></Card>
      )}

      {/* OPERATIONS */}
      {tab === 5 && (
        <Stack spacing={2}>
          <Card><CardContent>
            <Stack direction="row" justifyContent="space-between">
              <Typography variant="h6">SmartBoard fleet</Typography>
              <Chip label={`${list(fleet.data).filter((b: any) => b.online).length} online`} color="success" size="small" />
            </Stack>
            <Table size="small" sx={{ mt: 1 }}>
              <TableHead><TableRow><th>Board</th><th>Tenant</th><th>Version</th><th>Last heartbeat</th><th>State</th></TableRow></TableHead>
              <TableBody>
                {list(fleet.data).slice(0, 50).map((b: any) => (
                  <TableRow key={b.id}>
                    <TableCell>{b.name}</TableCell><TableCell>{b.institution_id}</TableCell>
                    <TableCell>{b.app_version ?? '—'}</TableCell><TableCell>{when(b.last_heartbeat_at)}</TableCell>
                    <TableCell><Chip size="small" label={b.online ? 'Online' : 'Offline'} color={b.online ? 'success' : 'default'} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent></Card>
          <Stack direction="row" spacing={2}>
            <Button variant="outlined" onClick={() => downloadCsv('platform-audit.csv', list(auditRows.data))}>Export audit ledger</Button>
            <Button variant="outlined" onClick={() => setTab(4)}>Open support sessions</Button>
          </Stack>
          <Alert severity="info">Release rollout and global maintenance mode are planned — backend not yet built.</Alert>
        </Stack>
      )}

      <Dialog open={onboardOpen} onClose={() => setOnboardOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle>Onboard a tenant</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Field label="Institution name" value={onboard.name} onChange={(v) => setOnboard({ ...onboard, name: v })} />
            <Field label="URL slug" value={onboard.slug} onChange={(v) => setOnboard({ ...onboard, slug: v })} />
            <Field label="Timezone" value={onboard.timezone} onChange={(v) => setOnboard({ ...onboard, timezone: v })} />
            <TextField select label="Plan" size="small" value={onboard.plan}
              onChange={(e) => setOnboard({ ...onboard, plan: e.target.value })}>
              {['campus_core', 'smart_campus', 'campus_enterprise'].map((p) => <MenuItem key={p} value={p}>{p.replace(/_/g, ' ')}</MenuItem>)}
            </TextField>
            <Alert severity="info">The plan decides which modules can be enabled. Nothing is deleted if you change it later.</Alert>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOnboardOpen(false)}>Cancel</Button>
          <Button variant="contained" onClick={() => createInstitution.mutate(onboard as any, { onSuccess: () => setOnboardOpen(false) })}>Create tenant</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
