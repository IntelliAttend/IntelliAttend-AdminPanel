/** Super Admin Organizations panel: Organizations → Units → Domains → Members. */
import { useMemo, useState } from 'react'
import {
  Box, Button, Checkbox, Chip, Divider, FormControlLabel, IconButton,
  MenuItem, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material'
import { EmptyState, ErrorState, LoadingRows, Panel } from '../ui'
import {
  useAddOrgDomain, useAddOrgMember, useCreateOrganization, useCreateOrgInstitution,
  usePlatformOrgDomains, usePlatformOrgMembers, usePlatformOrganizations,
  useRemoveOrgDomain, useRemoveOrgMember, useUpdateOrgMember,
} from '../api/usePlatform'

const ORG_ROLES = ['org_owner', 'org_admin', 'org_finance_viewer']
const UNIT_TYPES = ['academic', 'central']
const INSTITUTION_TYPES = ['k12', 'college', 'central']

const list = (data: any): any[] =>
  Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : []

function PanelState({ loading, error, empty, onRetry, children, emptyTitle, emptyMessage }: {
  loading?: boolean; error?: any; empty?: boolean; onRetry?: () => void; children: React.ReactNode
  emptyTitle?: string; emptyMessage?: string
}) {
  if (loading) return <LoadingRows rows={4} columns={4} />
  if (error) return <ErrorState message="Could not load this section from the server." onRetry={onRetry} />
  if (empty) return <EmptyState title={emptyTitle ?? 'Nothing here yet'} message={emptyMessage ?? ''} />
  return <>{children}</>
}

function Field({ label, value, onChange, select, options }: {
  label: string; value: any; onChange: (v: any) => void; select?: boolean; options?: string[]
}) {
  if (select) return (
    <TextField select label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value)} size="small" fullWidth>
      {(options ?? []).map((o) => <MenuItem key={o} value={o}>{o}</MenuItem>)}
    </TextField>
  )
  return <TextField label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value)} size="small" fullWidth />
}

export default function OrganizationsScreen({ institutions, onManageUnit, notify, fail }: {
  institutions: any[]
  onManageUnit: (institutionId: string) => void
  notify: (message: string) => void
  fail: (e: unknown) => void
}) {
  const orgs = usePlatformOrganizations()
  const [selectedOrg, setSelectedOrg] = useState<string>('')
  const org = useMemo(
    () => list(orgs.data).find((o) => o.id === selectedOrg) ?? list(orgs.data)[0] ?? null,
    [orgs.data, selectedOrg],
  )
  const orgId = org?.id ?? null

  const domains = usePlatformOrgDomains(orgId)
  const members = usePlatformOrgMembers(orgId)
  const createOrg = useCreateOrganization()
  const createUnit = useCreateOrgInstitution(orgId)
  const addDomain = useAddOrgDomain(orgId)
  const removeDomain = useRemoveOrgDomain(orgId)
  const addMember = useAddOrgMember(orgId)
  const updateMember = useUpdateOrgMember(orgId)
  const removeMember = useRemoveOrgMember(orgId)

  const [newOrg, setNewOrg] = useState({ name: '', slug: '', plan: '' })
  const [newUnit, setNewUnit] = useState<{
    name: string; slug: string; unit_type: 'academic' | 'central'; institution_type: string; plan: string
  }>({
    name: '', slug: '', unit_type: 'academic', institution_type: 'k12', plan: '',
  })
  const [newDomain, setNewDomain] = useState('')
  const [newDomainPrimary, setNewDomainPrimary] = useState(false)
  const [newMember, setNewMember] = useState({ email: '', org_role: 'org_admin', firebase_uid: '' })

  const units = useMemo(
    () => institutions.filter((i) => orgId && i.organization_id === orgId),
    [institutions, orgId],
  )

  const run = async (p: Promise<any>, message: string) => {
    try { await p; notify(message) } catch (e) { fail(e) }
  }

  return (
    <Stack spacing={2.5}>
      <Panel title="Organizations" subtitle="Tier 2 groups of academic and central units">
        <PanelState loading={orgs.isLoading} error={orgs.error} onRetry={() => orgs.refetch()}>
          <Stack spacing={2}>
            <Table size="small">
              <TableHead>
                <TableRow><TableCell>Organization</TableCell><TableCell>Slug</TableCell><TableCell>Plan</TableCell><TableCell>Status</TableCell></TableRow>
              </TableHead>
              <TableBody>
                {list(orgs.data).map((o) => (
                  <TableRow key={o.id} hover selected={o.id === orgId} onClick={() => setSelectedOrg(o.id)} sx={{ cursor: 'pointer' }}>
                    <TableCell><strong>{o.name}</strong></TableCell>
                    <TableCell>{o.slug}</TableCell>
                    <TableCell>{o.plan ?? '—'}</TableCell>
                    <TableCell><Chip size="small" label={o.status ?? 'active'} color={o.status === 'active' ? 'success' : 'default'} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Divider />
            <Typography variant="subtitle2">Create Organization</Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'flex-end' }}>
              <Field label="Name" value={newOrg.name} onChange={(v) => setNewOrg({ ...newOrg, name: v })} />
              <Field label="Slug" value={newOrg.slug} onChange={(v) => setNewOrg({ ...newOrg, slug: v })} />
              <Field label="Plan (optional)" value={newOrg.plan} onChange={(v) => setNewOrg({ ...newOrg, plan: v })} />
              <Button variant="contained" disabled={!newOrg.name.trim() || !newOrg.slug.trim() || createOrg.isPending}
                onClick={() => run(createOrg.mutateAsync(newOrg).then(() => setNewOrg({ name: '', slug: '', plan: '' })), 'Organization created')}>
                Create
              </Button>
            </Stack>
          </Stack>
        </PanelState>
      </Panel>

      {org && (
        <>
          <Panel title={`Units — ${org.name}`} subtitle="Academic wings and central head office">
            <Stack spacing={2}>
              <PanelState empty={units.length === 0} emptyTitle="No units attached" emptyMessage="Create an academic wing or a central unit below.">
                <Table size="small">
                  <TableHead>
                    <TableRow><TableCell>Unit</TableCell><TableCell>Type</TableCell><TableCell>Slug</TableCell><TableCell>Status</TableCell><TableCell align="right" /></TableRow>
                  </TableHead>
                  <TableBody>
                    {units.map((u) => (
                      <TableRow key={u.id} hover>
                        <TableCell><strong>{u.name}</strong></TableCell>
                        <TableCell><Chip size="small" label={u.unit_type ?? 'academic'} color={(u.unit_type ?? 'academic') === 'central' ? 'secondary' : 'primary'} /></TableCell>
                        <TableCell>{u.slug}</TableCell>
                        <TableCell>{u.status ?? '—'}</TableCell>
                        <TableCell align="right">
                          <Button size="small" variant="outlined" onClick={() => onManageUnit(u.id)}>Manage Unit</Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </PanelState>
              <Divider />
              <Typography variant="subtitle2">Create / Attach Unit</Typography>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} flexWrap="wrap" useFlexGap>
                <Box sx={{ minWidth: 170, flex: 1 }}><Field label="Unit name" value={newUnit.name} onChange={(v) => setNewUnit({ ...newUnit, name: v })} /></Box>
                <Box sx={{ minWidth: 140, flex: 1 }}><Field label="Slug" value={newUnit.slug} onChange={(v) => setNewUnit({ ...newUnit, slug: v })} /></Box>
                <Box sx={{ minWidth: 140 }}><Field label="Unit type" select options={UNIT_TYPES} value={newUnit.unit_type} onChange={(v) => setNewUnit({ ...newUnit, unit_type: v })} /></Box>
                <Box sx={{ minWidth: 140 }}><Field label="Institution type" select options={INSTITUTION_TYPES} value={newUnit.institution_type} onChange={(v) => setNewUnit({ ...newUnit, institution_type: v })} /></Box>
                <Box sx={{ minWidth: 140 }}><Field label="Plan (optional)" value={newUnit.plan} onChange={(v) => setNewUnit({ ...newUnit, plan: v })} /></Box>
                <Button variant="contained" disabled={!newUnit.name.trim() || !newUnit.slug.trim() || createUnit.isPending}
                  onClick={() => run(createUnit.mutateAsync({
                    ...newUnit, ...(newUnit.plan.trim() ? {} : { plan: undefined }),
                  }).then(() => setNewUnit({
                    name: '', slug: '', unit_type: 'academic', institution_type: 'k12', plan: '',
                  })), 'Unit created')}>
                  Attach Unit
                </Button>
              </Stack>
            </Stack>
          </Panel>

          <Stack direction={{ xs: 'column', lg: 'row' }} spacing={2.5} alignItems="flex-start">
            <Box sx={{ flex: 1, width: '100%', minWidth: 0 }}>
              <Panel title="Organization Domains" subtitle="Hostnames mapped to this organization">
                <PanelState loading={domains.isLoading} error={domains.error} onRetry={() => domains.refetch()}
                  empty={list(domains.data).length === 0} emptyTitle="No domains yet">
                  <Table size="small">
                    <TableHead><TableRow><TableCell>Domain</TableCell><TableCell>Primary</TableCell><TableCell align="right" /></TableRow></TableHead>
                    <TableBody>
                      {list(domains.data).map((d) => (
                        <TableRow key={d.id}>
                          <TableCell>{d.domain}</TableCell>
                          <TableCell>{d.is_primary ? <Chip size="small" label="Primary" color="primary" /> : '—'}</TableCell>
                          <TableCell align="right">
                            <IconButton size="small" aria-label={`Remove ${d.domain}`} onClick={() => run(removeDomain.mutateAsync(d.id), 'Domain removed')}>✕</IconButton>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </PanelState>
                <Divider sx={{ my: 2 }} />
                <Stack direction="row" spacing={1.5} alignItems="center">
                  <Field label="Domain" value={newDomain} onChange={setNewDomain} />
                  <FormControlLabel control={<Checkbox size="small" checked={newDomainPrimary} onChange={(e) => setNewDomainPrimary(e.target.checked)} />} label="Primary" />
                  <Button variant="outlined" disabled={!newDomain.trim() || addDomain.isPending}
                    onClick={() => run(addDomain.mutateAsync({ domain: newDomain.trim(), is_primary: newDomainPrimary }).then(() => { setNewDomain(''); setNewDomainPrimary(false) }), 'Domain added')}>
                    Add
                  </Button>
                </Stack>
              </Panel>
            </Box>

            <Box sx={{ flex: 1, width: '100%', minWidth: 0 }}>
              <Panel title="Organization Members" subtitle="org_owner · org_admin · org_finance_viewer">
                <PanelState loading={members.isLoading} error={members.error} onRetry={() => members.refetch()}
                  empty={list(members.data).length === 0} emptyTitle="No members yet">
                  <Table size="small">
                    <TableHead><TableRow><TableCell>Email</TableCell><TableCell>Role</TableCell><TableCell align="right" /></TableRow></TableHead>
                    <TableBody>
                      {list(members.data).map((m) => (
                        <TableRow key={m.id}>
                          <TableCell>{m.email}</TableCell>
                          <TableCell>
                            <TextField select size="small" value={m.org_role ?? ''} sx={{ minWidth: 175 }}
                              onChange={(e) => run(updateMember.mutateAsync({ memberId: m.id, org_role: e.target.value }), 'Role updated')}>
                              {ORG_ROLES.map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}
                            </TextField>
                          </TableCell>
                          <TableCell align="right">
                            <IconButton size="small" aria-label={`Revoke ${m.email}`} onClick={() => run(removeMember.mutateAsync(m.id), 'Member revoked')}>✕</IconButton>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </PanelState>
                <Divider sx={{ my: 2 }} />
                <Stack spacing={1.5}>
                  <Field label="Email" value={newMember.email} onChange={(v) => setNewMember({ ...newMember, email: v })} />
                  <Stack direction="row" spacing={1.5}>
                    <Field label="Role" select options={ORG_ROLES} value={newMember.org_role} onChange={(v) => setNewMember({ ...newMember, org_role: v })} />
                    <Button variant="outlined" disabled={!newMember.email.trim() || addMember.isPending}
                      onClick={() => run(addMember.mutateAsync({
                        email: newMember.email.trim(), org_role: newMember.org_role,
                        ...(newMember.firebase_uid.trim() ? { firebase_uid: newMember.firebase_uid.trim() } : {}),
                      }).then(() => setNewMember({ email: '', org_role: 'org_admin', firebase_uid: '' })), 'Member added')}>
                      Add
                    </Button>
                  </Stack>
                  <Field label="Firebase UID (optional)" value={newMember.firebase_uid} onChange={(v) => setNewMember({ ...newMember, firebase_uid: v })} />
                </Stack>
              </Panel>
            </Box>
          </Stack>
        </>
      )}
    </Stack>
  )
}
