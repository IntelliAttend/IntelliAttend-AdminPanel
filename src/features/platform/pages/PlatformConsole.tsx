/**
 * Platform Console — Cloudflare-style control plane.
 * Each screen has one job, real state, and an explicit empty/error state.
 */
import { useEffect, useMemo, useState } from 'react'
import {
  Alert, Autocomplete, Box, Button, Card, CardContent, Checkbox, Chip, Dialog,
  DialogActions, DialogContent, DialogTitle, Divider, FormControlLabel, IconButton, InputAdornment,
  Menu, MenuItem, Snackbar, Stack, Switch, Tab, Table, TableBody, TableCell,
  TableHead, TableRow, Tabs, TextField, Tooltip, Typography,
} from '@mui/material'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import {
  useArchetype, useLifecycleMachine, useOpenSupport, usePlatformAuditRows,
  usePlatformCapabilities, usePlatformClients, usePlatformDashboard,
  usePlatformDomains, usePlatformFunctions, usePlatformFleet,
  usePlatformInstitution, usePlatformInstitutions, usePlatformMatrix,
  usePlatformPersonas, usePlatformSupport, usePlatformSubscription,
  usePlatformTemplates, usePlatformUsage, useCloseSupport,
  useSetCapability, useSetCapabilityTemplate, useSetClient, useSetDomain, useSetFunction,
  useSetModule, useSetPersonaPresence,
  useTenantLifecycle, useTransition, useUpdatePlatformProfile, usePlatformUsers,
  useTenantRooms, useAssignBoardRoom, useSetBoardStatus, useSeedStarterKit,
  useIssueBoardCommand, useBoardCommandHistory,
  useFirmwareReleases, useStageFirmwareRelease, useActivateFirmwareRelease,
  useSetFirmwareRollout, useRollbackFirmware,
} from '../api/usePlatform'
import { CAPABILITY_TO_MODULE, CLIENT_GROUPS, MODULE_GROUPS, groupBy } from '../catalogGroups'
import apiClient from '@config/apiClient'
import { EmptyState, ErrorState, InlineLoader, LoadingRows, PageHeader, Panel, StatCard, StatusChip } from '../ui'
import OrgStructureScreen from './OrgStructureScreen'
import ReadinessPanel from '../components/ReadinessPanel'
import RolesScreen from './RolesScreen'
import GroupsTokensScreen from './GroupsTokensScreen'
import AutomationsScreen from './AutomationsScreen'
import PlanEditorScreen from './PlanEditorScreen'
import OrganizationsScreen from './OrganizationsScreen'

const list = (data: any): any[] =>
  Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : []

const human = (code: unknown) =>
  String(code ?? '—').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())

const when = (v: any) => {
  if (!v) return '—'
  const d = new Date(v)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString()
}

const STATUS_COLORS: Record<string, 'success' | 'warning' | 'error' | 'info' | 'default'> = {
  active: 'success', provisioning: 'info', configuring: 'info', validating: 'info',
  suspended: 'warning', exiting: 'warning', archived: 'error',
}

const FIELD_GROUPS: Array<{ title: string; fields: string[] }> = [
  { title: 'Identity', fields: ['name', 'legal_name', 'display_name', 'institution_type', 'timezone'] },
  { title: 'Affiliation', fields: ['affiliation_board', 'affiliation_code'] },
  { title: 'Location & contact', fields: ['address_line1', 'city', 'state', 'postal_code', 'country', 'contact_email', 'contact_phone'] },
]

const AUDIT_LABELS: Record<string, string> = {
  plan: 'Plan', granted: 'Granted', roles: 'Roles', lifecycle_state: 'Lifecycle state',
  module: 'Module', with_dependencies: 'With dependencies', client: 'App', function: 'Function',
  domain: 'Hostname', is_primary: 'Primary', persona: 'Persona', capability: 'Capability',
  allowed: 'Allowed', reason: 'Reason', session_id: 'Session', action: 'Action',
  enabled: 'Enabled', name: 'Name', slug: 'Slug', archetype: 'Archetype',
}

function detailText(detail: any): string {
  if (!detail || typeof detail !== 'object') return '—'
  return Object.entries(detail).map(([k, v]) => {
    const value = Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? human(JSON.stringify(v)) : String(v)
    return `${AUDIT_LABELS[k] ?? human(k)}: ${value}`
  }).join(' · ') || '—'
}

function PanelState({ loading, error, empty, onRetry, children, emptyTitle, emptyMessage }: {
  loading?: boolean; error?: any; empty?: boolean; onRetry?: () => void; children: React.ReactNode
  emptyTitle?: string; emptyMessage?: string
}) {
  if (loading) return <LoadingRows rows={4} columns={4} />
  if (error) return <ErrorState message="Could not load this section from the server." onRetry={onRetry} />
  if (empty) return <EmptyState
    title={emptyTitle ?? 'Nothing here yet'}
    message={emptyMessage ?? 'Data will appear here once the institution is configured.'}
  />
  return <>{children}</>
}

function heartbeatAge(iso: string | null | undefined): string {
  if (!iso) return 'Never'
  const mins = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000))
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 48) return `${hours}h ago`
  return `${Math.floor(hours / 24)}d ago`
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url; a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

function Field({ label, value, onChange, type = 'text', select, options }: {
  label: string; value: any; onChange: (v: any) => void; type?: string;
  select?: boolean; options?: string[]
}) {
  if (select) return (
    <TextField select label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value)} size="small" fullWidth>
      {(options ?? []).map((o) => <MenuItem key={o} value={o}>{human(o)}</MenuItem>)}
    </TextField>
  )
  return <TextField label={label} type={type} value={value ?? ''} onChange={(e) => onChange(e.target.value)} size="small" fullWidth />
}

export default function PlatformConsole() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [tab, setTab] = useState(() => (searchParams.get('tab') === 'tenants' ? 1 : 0))
  const [density, setDensity] = useState<'comfortable' | 'compact'>('comfortable')
  // Tenant context lives in the URL (?tenant=) so reloads, section switches
  // and shared links keep the same tenant instead of silently resetting.
  const [selected, setSelected] = useState(() => searchParams.get('tenant') ?? '')
  useEffect(() => {
    const fromUrl = searchParams.get('tenant') ?? ''
    if (fromUrl !== selected) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelected(fromUrl)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])
  const selectTenant = (id: string) => {
    setSelected(id)
    setSearchParams(id ? { tenant: id } : {}, { replace: true })
  }
  const [detailTab, setDetailTab] = useState(0)
  const [query, setQuery] = useState('')
  const [debouncedQuery, setDebouncedQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState('')
  const [form, setForm] = useState<Record<string, any>>({})
  const [newDomain, setNewDomain] = useState('')
  const [domainError, setDomainError] = useState('')
  const [supportReason, setSupportReason] = useState('')
  const [operatorEmail, setOperatorEmail] = useState('')
  const [operatorRole, setOperatorRole] = useState('admin')
  const [provisionedCreds, setProvisionedCreds] = useState<{ email: string; temporary_password: string } | null>(null)
  const [provisioning, setProvisioning] = useState(false)
  // One-time credentials must never linger on screen after dismiss or tab switch.
  useEffect(() => {
    const clearIfHidden = () => { if (document.hidden) setProvisionedCreds(null) }
    document.addEventListener('visibilitychange', clearIfHidden)
    return () => document.removeEventListener('visibilitychange', clearIfHidden)
  }, [])
  useEffect(() => setProvisionedCreds(null), [selected, detailTab, tab])
  const [supportInfo, setSupportInfo] = useState<any>(null)
  const [featureClient, setFeatureClient] = useState('student_mobile')
  const [matrixTemplate, setMatrixTemplate] = useState('departmental')
  const [capabilitySearch, setCapabilitySearch] = useState('')
  const [fleetSearch, setFleetSearch] = useState('')
  const [fleetPage, setFleetPage] = useState(0)
  const [fleetMenuAnchor, setFleetMenuAnchor] = useState<null | HTMLElement>(null)
  const [fleetBoard, setFleetBoard] = useState<any>(null)
  const [assignBoard, setAssignBoard] = useState<any>(null)
  const [assignRoomId, setAssignRoomId] = useState('')
  const [boardStatusTarget, setBoardStatusTarget] = useState<{ board: any; status: string } | null>(null)
  const assignBoardRoom = useAssignBoardRoom()
  const setBoardStatus = useSetBoardStatus()
  const assignRooms = useTenantRooms(assignBoard?.institution_id ?? null)
  const issueBoardCommand = useIssueBoardCommand()
  const [commandTarget, setCommandTarget] = useState<{ board: any; command: string } | null>(null)
  const [commandDelay, setCommandDelay] = useState(60)
  const [commandReason, setCommandReason] = useState('')
  const [historyBoard, setHistoryBoard] = useState<any>(null)
  const commandHistory = useBoardCommandHistory(historyBoard?.id ?? null)
  const firmware = useFirmwareReleases()
  const stageFirmware = useStageFirmwareRelease()
  const activateFirmware = useActivateFirmwareRelease()
  const setFirmwareRollout = useSetFirmwareRollout()
  const rollbackFirmware = useRollbackFirmware()
  const [fwUploadOpen, setFwUploadOpen] = useState(false)
  const [fwVersion, setFwVersion] = useState('')
  const [fwFlutterVersion, setFwFlutterVersion] = useState('')
  const [fwNotes, setFwNotes] = useState('')
  const [fwForce, setFwForce] = useState(true)
  const [fwRollout, setFwRollout] = useState(10)
  const [fwFile, setFwFile] = useState<File | null>(null)
  const [fwRamp, setFwRamp] = useState(10)
  const [fwConfirm, setFwConfirm] = useState<{ release: any; action: 'activate' | 'rollback' } | null>(null)
  const fwReleases: any[] = list(firmware.data?.items)
  const fwActive = fwReleases.find((r: any) => r.status === 'active')
  useEffect(() => {
    if (fwActive) setFwRamp(fwActive.rollout_percentage)
  }, [fwActive?.id, fwActive?.rollout_percentage]) // eslint-disable-line react-hooks/exhaustive-deps
  const [auditSearch, setAuditSearch] = useState('')
  const [toast, setToast] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)
  const [confirm, setConfirm] = useState<{ action: string; reason: string; requiresReason?: boolean; label?: string } | null>(null)

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query), 250)
    return () => clearTimeout(t)
  }, [query])

  const notify = (message: string, severity: 'success' | 'error' = 'success') => setToast({ message, severity })
  const fail = (e: unknown) => notify(apiErrorDetail(e, 'Request failed.'), 'error')
  const ok = (message: string) => notify(message)

  // Full-trail CSV from the server export endpoint (not the 100-row screen
  // fetch, which silently dropped evidence).
  const downloadAuditExport = async (institutionId?: string) => {
    try {
      const resp = await apiClient.get('/api/v1/platform/audit/export', {
        params: institutionId ? { institution_id: institutionId } : {},
        responseType: 'blob',
      })
      saveBlob(resp.data as Blob, institutionId ? `tenant-audit-${institutionId}.csv` : 'platform-audit.csv')
      ok('Audit export downloaded.')
    } catch (e) { fail(e) }
  }

  const dashboard = usePlatformDashboard()
  const institutions = usePlatformInstitutions(debouncedQuery, statusFilter)
  const institutionsAll = usePlatformInstitutions()
  const tenantUsers = usePlatformUsers(selected || null)
  const detail = usePlatformInstitution(selected || null)
  const lifecycle = useTenantLifecycle(selected || null)
  const machine = useLifecycleMachine()
  const capabilities = usePlatformCapabilities()
  const templates = usePlatformTemplates()
  const fleet = usePlatformFleet()
  const support = usePlatformSupport()
  const auditRows = usePlatformAuditRows(selected)
  const subscription = usePlatformSubscription(selected || null)
  const domains = usePlatformDomains(selected || null)
  const usage = usePlatformUsage(selected || null)
  const clients = usePlatformClients(selected || null)
  const functions = usePlatformFunctions(selected || null, featureClient)
  const matrix = usePlatformMatrix(selected || null, matrixTemplate)
  const personas = usePlatformPersonas(selected || null)

  const seedStarterKit = useSeedStarterKit()
  const transition = useTransition(selected)
  const archetype = useArchetype(selected)
  const updateProfile = useUpdatePlatformProfile(selected)
  const setModule = useSetModule(selected)
  const setClient = useSetClient(selected)
  const setFunction = useSetFunction(selected)
  const setCapability = useSetCapability(selected)
  const setDomain = useSetDomain(selected)
  const setPersonaPresence = useSetPersonaPresence(selected)
  const setCapabilityTemplate = useSetCapabilityTemplate(selected)

  const openSupport = useOpenSupport()
  const closeSupport = useCloseSupport()

  const inst = detail.data
  const d = dashboard.data ?? {}
  const busyAny = dashboard.isLoading
  const tenantName = inst?.display_name || inst?.name || selected

  const saveProfile = () => {
    const payload: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(form)) {
      if (key === 'fiscal_year_start_month') {
        if (value === '' || Number(value) < 1 || Number(value) > 12) { fail({ message: 'Fiscal month must be 1–12' }); return }
        payload[key] = Number(value)
      } else if (key === 'institution_type' && value && !['k12', 'college', 'university', 'coaching'].includes(value)) {
        fail({ message: 'Invalid institution type' }); return
      } else if (key === 'contact_email' && value && !/^\S+@\S+\.\S+$/.test(value)) {
        fail({ message: 'Invalid contact email' }); return
      } else {
        payload[key] = value
      }
    }
    updateProfile.mutate(payload, { onSuccess: () => { setForm({}); ok('Institution identity saved.') }, onError: fail })
  }

  const doTransition = (action: string, requiresReason = false, label?: string) =>
    setConfirm({ action, reason: '', requiresReason, label })
  const submitTransition = () => {
    if (!confirm) return
    transition.mutate(
      { action: confirm.action, reason: confirm.reason || null },
      { onSuccess: () => { setConfirm(null); ok(`${human(confirm.action)} completed.`) }, onError: fail },
    )
  }

  const activeSupport = useMemo(() => {
    const rows = list(support.data)
    const opened = [...rows].reverse().find((s: any) => s.action === 'SUPPORT_OPENED' && s.tenant === selected)
    if (!opened) return null
    const closedAfter = rows.some((s: any) => s.action === 'SUPPORT_CLOSED' && s.tenant === selected && new Date(s.at) > new Date(opened.at))
    return closedAfter ? null : opened
  }, [support.data, selected])

  const filteredFleet = list(fleet.data).filter((b: any) =>
    !fleetSearch || `${b.name} ${b.board_id} ${b.institution_id}`.toLowerCase().includes(fleetSearch.toLowerCase()))
  const FLEET_PAGE_SIZE = 25
  const fleetPageCount = Math.max(1, Math.ceil(filteredFleet.length / FLEET_PAGE_SIZE))
  const clampedFleetPage = Math.min(fleetPage, fleetPageCount - 1)
  const fleetPageRows = filteredFleet.slice(
    clampedFleetPage * FLEET_PAGE_SIZE, (clampedFleetPage + 1) * FLEET_PAGE_SIZE,
  )
  const filteredAudit = list(auditRows.data).filter((a: any) =>
    !auditSearch || `${a.action} ${a.actor} ${detailText(a.detail)}`.toLowerCase().includes(auditSearch.toLowerCase()))
  const matrixEntries = Object.entries((matrix.data?.matrix ?? {}) as Record<string, any>)
    .flatMap(([persona, caps]: [string, any]) =>
      Object.entries((caps ?? {}) as Record<string, boolean>)
        .filter(([cap]) => !capabilitySearch || `${persona} ${cap}`.toLowerCase().includes(capabilitySearch.toLowerCase()))
        .map(([cap, allowed]) => ({ persona, cap, allowed })))

  // G-15: a slow/failed dashboard query must not block the Organizations,
  // Tenants or Subscription tabs from rendering.
  if (busyAny && tab === 0) return <InlineLoader label="Loading platform console…" />

  const sections = [
    { label: 'Overview', icon: '◫', note: 'Fleet health' },
    { label: 'Tenants', icon: '▤', note: 'Institutions' },
    { label: 'Plans & Entitlements', icon: '◈', note: 'Modules & quotas' },
    { label: 'Security & Access', icon: '◇', note: 'Capabilities' },
    { label: 'Network & Domains', icon: '◎', note: 'Hostnames' },
    { label: 'Operations', icon: '⌁', note: 'Fleet & audit' },
    { label: 'Organization', icon: '⑂', note: 'Authority' },
  { label: 'Roles & Authority', icon: '◈', note: 'Custom roles' },
  { label: 'Groups & Tokens', icon: '⌘', note: 'Policies & integrations' },
  { label: 'Automations', icon: '▶', note: 'Rules & schedules' },
  { label: 'Organizations', icon: '⌂', note: 'Groups & units' },
  ]

  return (
    <Box sx={{ maxWidth: 1500, p: { xs: 2, md: 3 } }}>
      <PageHeader
        breadcrumb="PLATFORM / CONTROL PLANE"
        title="Platform Console"
        subtitle="Configure tenants, entitlements, authority and platform health from one control plane."
        actions={
          <Stack direction="row" spacing={1} alignItems="center">
            <Autocomplete
              size="small"
              sx={{ width: 260 }}
              options={list(institutionsAll.data)}
              getOptionLabel={(o: any) => `${o.name} (${o.slug ?? o.id})`}
              isOptionEqualToValue={(o: any, v: any) => String(o.id) === String(v?.id)}
              value={list(institutionsAll.data).find((i: any) => String(i.id) === selected) ?? null}
              onChange={(_, option: any) => {
                if (!option) return
                selectTenant(option.id); setForm({}); setDetailTab(0); setSupportInfo(null); setTab(1)
              }}
              renderInput={(params) => <TextField {...params} label="Tenant context" placeholder="Search tenants…" />}
            />
            <Button variant="contained" size="small"
              onClick={() => navigate(selected
                ? `/dashboard/infrastructure/platform/setup?mode=update&institution=${selected}`
                : '/dashboard/infrastructure/platform/setup?mode=new')}
            >
              Setup & Customize
            </Button>
            <TextField
              select size="small" value={density} onChange={(e) => setDensity(e.target.value as any)}
              sx={{ width: 140 }}
            >
              <MenuItem value="comfortable">Comfortable</MenuItem>
              <MenuItem value="compact">Compact</MenuItem>
            </TextField>
          </Stack>
        }
      />

      {selected && (
        <Alert severity="info" sx={{ mb: 2 }}>
          Tenant context: <strong>{list(institutionsAll.data).find((i: any) => String(i.id) === selected)?.name ?? selected}</strong>
          {' '}({selected}) — the sections below (Access, Domains, Organization, Groups…) apply to this tenant.
        </Alert>
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '210px minmax(0,1fr)' }, gap: 2.5 }}>
        <Box
          component="nav"
          aria-label="Platform sections"
          sx={{
            position: { md: 'sticky' }, top: { md: 16 }, alignSelf: 'start',
            border: '1px solid', borderColor: 'divider', borderRadius: 2,
            bgcolor: 'background.paper', p: 1,
          }}
        >
          <Stack spacing={0.5}>
            {sections.map((s, i) => (
              <Button
                key={s.label}
                fullWidth
                onClick={() => setTab(i)}
                aria-current={tab === i ? 'page' : undefined}
                sx={{
                  justifyContent: 'flex-start', gap: 1.25, px: 1.25, py: 1,
                  borderRadius: 1.5, textTransform: 'none',
                  bgcolor: tab === i ? 'action.selected' : 'transparent',
                  borderLeft: '3px solid',
                  borderColor: tab === i ? 'primary.main' : 'transparent',
                  color: tab === i ? 'primary.main' : 'text.primary',
                  '&:hover': { bgcolor: 'action.hover' },
                }}
              >
                <Box sx={{ width: 18, textAlign: 'center', fontSize: 15 }}>{s.icon}</Box>
                <Box sx={{ textAlign: 'left', minWidth: 0 }}>
                  <Typography variant="body2" fontWeight={tab === i ? 700 : 500} noWrap>{s.label}</Typography>
                  <Typography variant="caption" color="text.secondary" noWrap>{s.note}</Typography>
                </Box>
              </Button>
            ))}
          </Stack>
        </Box>

        <Box sx={{ minWidth: 0 }}>

      {/* 1. OVERVIEW */}
      {tab === 0 && (
        <PanelState loading={dashboard.isLoading} error={dashboard.error} onRetry={() => dashboard.refetch()}>
          <Stack spacing={2.5}>
            <Stack direction="row" flexWrap="wrap" useFlexGap gap={1.5}>
              {[
                ['Active tenants', d.live_tenants, 'good'], ['Suspended', d.suspended, 'warn'],
                ['Archived', d.archived, 'neutral'], ['Shipping modules', d.modules_shipping, 'neutral'],
                ['Users', d.users_total, 'neutral'],
                ['Boards online', `${d.boards_online ?? 0} / ${d.boards_total ?? 0}`, (d.boards_online ?? 0) > 0 ? 'good' : 'warn'],
                ['Sessions today', d.sessions_today, 'neutral'],
              ].map(([label, value, tone]) => (
                <StatCard
                  key={String(label)}
                  label={String(label)}
                  value={value as any}
                  tone={tone as any}
                  onClick={() => setTab(1)}
                />
              ))}
            </Stack>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
              <Panel title="Needs attention" subtitle="Items that require an operator decision" sx={{ flex: 1 }}>
                {(list(d.attention).length === 0 && list(d.expiring).length === 0) && (
                  <EmptyState title="All clear" message="No exceptions need attention right now." icon="✓" />
                )}
                {list(d.attention).map((a: any, i: number) => (
                  <Alert key={i} severity={a.kind === 'fleet' ? 'warning' : 'info'} sx={{ mb: 1 }}
                    action={<Button size="small" color="inherit" onClick={() => setTab(a.kind === 'fleet' ? 5 : 1)}>Open</Button>}>
                    {a.text ?? `${human(a.kind)} — ${a.tenant ?? 'platform'}`}
                  </Alert>
                ))}
                {list(d.expiring).map((x: any, i: number) => (
                  <Alert key={`e${i}`} severity="warning">Module {human(x.module ?? x.code)} expires {when(x.expires_at)}.</Alert>
                ))}
              </Panel>
              <Panel
                title="Recent platform activity"
                subtitle="Most recent audited operator actions"
                sx={{ flex: 1 }}
                actions={<Tooltip title="Refresh"><IconButton size="small" onClick={() => dashboard.refetch()}><span>↻</span></IconButton></Tooltip>}
              >
                {list(d.recent_activity).length === 0 ? (
                  <EmptyState title="No activity yet" message="Operator actions will appear here as they happen." icon="◷" />
                ) : list(d.recent_activity).slice(0, 8).map((a: any, i: number) => (
                  <Stack key={i} direction="row" spacing={1} alignItems="baseline" sx={{ py: 0.35 }}>
                    <StatusChip status={a.action?.replace(/_/g, ' ')} />
                    <Typography variant="body2" sx={{ flex: 1, minWidth: 0 }} noWrap>
                      {a.tenant ?? a.institution_id ?? 'platform'} · {a.actor ?? ''}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>{when(a.at ?? a.created_at)}</Typography>
                  </Stack>
                ))}
              </Panel>
            </Stack>
          </Stack>
        </PanelState>
      )}

      {/* 2. TENANTS */}
      {tab === 1 && (
        <Stack direction="row" spacing={2} alignItems="flex-start">
          <Box sx={{ flex: 1 }}>
            <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
              <TextField label="Search tenants" value={query} onChange={(e) => setQuery(e.target.value)} size="small"
                fullWidth InputProps={{ startAdornment: <InputAdornment position="start">⌕</InputAdornment> }} />
              <TextField select label="Status" size="small" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} sx={{ width: 140 }}>
                <MenuItem value="">All</MenuItem>
                {['active', 'provisioning', 'configuring', 'validating', 'suspended', 'archived'].map((s) => <MenuItem key={s} value={s}>{human(s)}</MenuItem>)}
              </TextField>
            </Stack>
            <PanelState loading={institutions.isLoading} error={institutions.error} empty={list(institutions.data).length === 0}
              onRetry={() => institutions.refetch()}>
              <Table size={density === 'compact' ? 'small' : 'medium'}>
                <TableHead><TableRow><th>Tenant</th><th>Plan</th><th>Status</th><th>Users</th><th>Boards</th></TableRow></TableHead>
                <TableBody>
                  {list(institutions.data).map((i: any) => (
                    <TableRow key={i.id} hover selected={selected === i.id}
                      onClick={() => { selectTenant(i.id); setForm({}); setDetailTab(0); setSupportInfo(null) }}>
                      <TableCell>{i.name}<br /><Typography variant="caption">{i.address}</Typography></TableCell>
                      <TableCell>{human(i.plan_code)}</TableCell>
                      <TableCell><Chip size="small" label={human(i.status)} color={STATUS_COLORS[i.status] ?? 'default'} /></TableCell>
                      <TableCell>{i.user_count}</TableCell><TableCell>{i.board_count}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </PanelState>
            <Button variant="contained" size="small" sx={{ mt: 2 }} onClick={() => navigate('/dashboard/infrastructure/platform/setup')}>Add tenant (guided setup)</Button>
          </Box>

          <Box sx={{ flex: 2 }}>
            {!selected ? <Alert severity="info">Select a tenant to manage it.</Alert> : (
              <PanelState loading={detail.isLoading} error={detail.error} onRetry={() => detail.refetch()}>
                <Card>
                  <CardContent>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
                      <div>
                        <Typography variant="h6">{tenantName}</Typography>
                        <Typography variant="caption">Plan: {human(subscription.data?.plan_code)} · State: {human(lifecycle.data?.state ?? inst?.status)}</Typography>
                      </div>
                      <Stack direction="row" spacing={1} flexWrap="wrap">
                        {list(lifecycle.data?.legal_actions ?? lifecycle.data?.next_actions ?? []).map((a: any) => {
                          const code = String(typeof a === 'string' ? a : a?.action ?? a?.code ?? a ?? '')
                          if (!code || code === 'undefined' || code === 'null') return null
                          const blockers: string[] = lifecycle.data?.readiness?.blockers ?? []
                          const readinessBlocked = Boolean(a?.requires_readiness) && blockers.length > 0
                          return <Button key={code} size="small" color={code.includes('archive') || code.includes('suspend') ? 'error' : 'primary'}
                            title={readinessBlocked ? `Blocked: ${blockers.join(', ')}` : undefined}
                            onClick={() => doTransition(code, Boolean(a?.requires_reason), a?.label)}>{a?.label ?? human(code)}</Button>
                        })}
                      </Stack>
                    </Stack>

                    {activeSupport && (
                      <Alert severity="info" sx={{ mt: 2 }} action={
                        <Button size="small" onClick={() => closeSupport.mutate({ session_id: activeSupport.id },
                          { onSuccess: () => ok('Support access closed.'), onError: fail })}>Close now</Button>
                      }>Support access recorded · {when(activeSupport.at)} · audit-only</Alert>
                    )}
                    {supportInfo && <Alert severity="success" sx={{ mt: 2 }}>Session {supportInfo.session_id} · expires {when(supportInfo.expires_at)}</Alert>}

                    <Tabs value={detailTab} onChange={(_, v) => setDetailTab(v)} sx={{ mt: 1 }} variant="scrollable">
                      <Tab label="Overview" /><Tab label="Subscription" /><Tab label="Access" />
                      <Tab label="Domains" /><Tab label="Support" /><Tab label="Audit" /><Tab label="Authority" /><Tab label="Users" />
                    </Tabs>

                    {/* 2a. OVERVIEW */}
                    {detailTab === 0 && (
                      <Stack spacing={2} mt={2}>
                        <Stack direction="row" flexWrap="wrap" gap={1}>
                          {Object.entries(usage.data ?? {}).filter(([k]) => k !== 'institution_id').map(([k, v]) => (
                            <Chip key={k} label={`${human(k)}: ${v}`} size="small" />
                          ))}
                        </Stack>
                        <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 2 }}>
                          <ReadinessPanel
                            lifecycle={lifecycle.data?.readiness}
                            seeding={seedStarterKit.isPending}
                            onSeed={() => seedStarterKit.mutate(selected, {
                              onSuccess: () => ok('Starter structure seeded — review it with the tenant.'),
                              onError: fail,
                            })}
                          />
                        </Box>
                        {FIELD_GROUPS.map((group) => (
                          <Box key={group.title}>
                            <Typography variant="subtitle2" gutterBottom>{group.title}</Typography>
                            <Stack direction="row" flexWrap="wrap" gap={1.5}>
                              {group.fields.map((key) => (
                                <Box key={key} sx={{ width: key === 'address_line1' ? '100%' : 230 }}>
                                  {key === 'institution_type' ? (
                                    <Field label="Institution type" select value={form[key] ?? inst?.[key]}
                                      options={['k12', 'college', 'university', 'coaching']} onChange={(v) => setForm({ ...form, [key]: v })} />
                                  ) : key === 'timezone' ? (
                                    <Field label="Timezone" value={form[key] ?? inst?.[key]} onChange={(v) => setForm({ ...form, [key]: v })} />
                                  ) : (
                                    <Field label={human(key)} type={key === 'contact_email' ? 'email' : 'text'}
                                      value={form[key] ?? inst?.[key]} onChange={(v) => setForm({ ...form, [key]: v })} />
                                  )}
                                </Box>
                              ))}
                            </Stack>
                          </Box>
                        ))}
                        <Stack direction="row" spacing={1}>
                          <Field label="Progression model" select value={form.progression_rule ?? inst?.progression_rule ?? 'annual_grade'}
                            options={['annual_grade', 'credit_based']} onChange={(v) => setForm({ ...form, progression_rule: v })} />
                          <TextField label="Fiscal month" type="number" size="small" value={form.fiscal_year_start_month ?? inst?.fiscal_year_start_month ?? 7}
                            inputProps={{ min: 1, max: 12 }} onChange={(e) => setForm({ ...form, fiscal_year_start_month: e.target.value })} />
                        </Stack>
                        <Button variant="contained" disabled={updateProfile.isPending} onClick={saveProfile}>Save identity</Button>
                      </Stack>
                    )}

                    {/* 2b. SUBSCRIPTION */}
                    {detailTab === 1 && (
                      <PanelState loading={subscription.isLoading} error={subscription.error} onRetry={() => subscription.refetch()} empty={!list(subscription.data?.modules).length}>
                        {groupBy(list(subscription.data?.modules), (m: any) => m.code, MODULE_GROUPS).map((group) => (
                          <Box key={group.id} sx={{ mt: 2 }}>
                            <Typography variant="subtitle2" color="primary">{group.label}</Typography>
                            {group.description && (
                              <Typography variant="caption" color="text.secondary" display="block">{group.description}</Typography>
                            )}
                            <Table size={density === 'compact' ? 'small' : 'medium'}>
                              <TableHead><TableRow><th>Module</th><th>Unlocks</th><th>Depends on</th><th>Enabled</th></TableRow></TableHead>
                              <TableBody>
                                {group.items.map((m: any) => (
                                  <TableRow key={m.code}>
                                    <TableCell>{m.name ?? human(m.code)}</TableCell>
                                    <TableCell>{m.label}</TableCell>
                                    <TableCell>{m.requires?.length ? m.requires.map(human).join(', ') : '—'}</TableCell>
                                    <TableCell><Switch checked={!!m.enabled} onChange={(e) => {
                                      const next = e.target.checked
                                      setModule.mutate({ module_code: m.code, enabled: next,
                                        with_dependencies: next, plan_code: subscription.data?.plan_code,
                                        reason: `Super Admin ${next ? 'enabled' : 'disabled'} module ${m.code} via Platform Console` },
                                        { onSuccess: () => ok(`${m.name ?? human(m.code)} ${next ? 'enabled' : 'disabled'}.`), onError: fail })
                                    }} /></TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          </Box>
                        ))}
                        <Alert severity="info" sx={{ mt: 2 }}>
                          Reserved (not shipped): {list(subscription.data?.reserved).map(human).join(', ') || 'none'}
                        </Alert>
                      </PanelState>
                    )}

                    {/* 2c. ACCESS */}
                    {detailTab === 2 && (
                      <Box mt={2}>
                        <Typography variant="subtitle2" gutterBottom>Apps & devices</Typography>
                        <PanelState loading={clients.isLoading} error={clients.error} empty={!list(clients.data).length} onRetry={() => clients.refetch()}>
                          {groupBy(list(clients.data), (c: any) => c.code, CLIENT_GROUPS).map((group) => (
                            <Box key={group.id} sx={{ mb: 2 }}>
                              <Typography variant="subtitle2" color="primary">{group.label}</Typography>
                              {group.description && (
                                <Typography variant="caption" color="text.secondary" display="block">{group.description}</Typography>
                              )}
                              <Table size={density === 'compact' ? 'small' : 'medium'}>
                                <TableHead><TableRow><th>App</th><th>Priority</th><th>Enabled</th></TableRow></TableHead>
                                <TableBody>
                                  {group.items.map((c: any) => (
                                    <TableRow key={c.code}>
                                      <TableCell>{c.name ?? human(c.code)}</TableCell><TableCell>{c.priority}</TableCell>
                                      <TableCell><Switch checked={!!c.enabled} onChange={(e) => setClient.mutate(
                                        { client_code: c.code, enabled: e.target.checked },
                                        { onSuccess: () => ok('App access updated.'), onError: fail })} /></TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </Box>
                          ))}
                        </PanelState>
                        <Divider sx={{ my: 2 }} />
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                          <Typography variant="subtitle2">Function switches</Typography>
                          <TextField select size="small" value={featureClient} sx={{ width: 230 }} onChange={(e) => setFeatureClient(e.target.value)}>
                            {list(clients.data).map((c: any) => <MenuItem key={c.code} value={c.code}>{c.name ?? human(c.code)}</MenuItem>)}
                          </TextField>
                        </Stack>
                        <PanelState loading={functions.isLoading} error={functions.error} empty={!list(functions.data).length} onRetry={() => functions.refetch()}>
                          {groupBy(list(functions.data), (fn: any) => fn.module, MODULE_GROUPS).map((group) => (
                            <Box key={group.id} sx={{ mb: 2 }}>
                              <Typography variant="caption" color="primary" fontWeight={700}>{group.label}</Typography>
                              <Table size={density === 'compact' ? 'small' : 'medium'}>
                                <TableHead><TableRow><th>Function</th><th>Module</th><th>Enabled</th></TableRow></TableHead>
                                <TableBody>
                                  {group.items.map((fn: any) => (
                                    <TableRow key={fn.code}>
                                      <TableCell>{fn.label ?? human(fn.code)}</TableCell><TableCell>{human(fn.module)}</TableCell>
                                      <TableCell><Switch size="small" checked={!!fn.enabled} onChange={(e) => setFunction.mutate(
                                        { client_code: featureClient, function_code: fn.code, enabled: e.target.checked },
                                        { onSuccess: () => ok('Function switch updated.'), onError: fail })} /></TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </Box>
                          ))}
                        </PanelState>
                        <Divider sx={{ my: 2 }} />
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 1 }}>
                          <Typography variant="subtitle2">Capability template</Typography>
                          <TextField select size="small" value={matrixTemplate} sx={{ width: 200 }} onChange={(e) => setMatrixTemplate(e.target.value)}>
                            {Object.keys(templates.data ?? {}).map((t: string) => <MenuItem key={t} value={t}>{human(t)}</MenuItem>)}
                          </TextField>
                          <TextField label="Find capability" size="small" value={capabilitySearch} onChange={(e) => setCapabilitySearch(e.target.value)} />
                        </Stack>
                        <PanelState loading={matrix.isLoading} error={matrix.error} empty={!matrixEntries.length}>
                          <Table size={density === 'compact' ? 'small' : 'medium'}>
                            <TableHead><TableRow><th>Persona</th><th>Capability</th><th>Allowed</th></TableRow></TableHead>
                            <TableBody>
                              {matrixEntries.map(({ persona, cap, allowed }) => (
                                <TableRow key={`${persona}-${cap}`}>
                                  <TableCell>{human(persona)}</TableCell><TableCell>{human(cap)}</TableCell>
                                  <TableCell><Switch size="small" checked={!!allowed} onChange={(e) => setCapability.mutate(
                                    { persona, capability: cap, allowed: e.target.checked },
                                    { onSuccess: () => ok('Capability updated.'), onError: fail })} /></TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </PanelState>
                      </Box>
                    )}

                    {/* 2d. DOMAINS */}
                    {detailTab === 3 && (
                      <Box mt={2}>
                        <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
                          <TextField label="New hostname" placeholder="campus.intelliattend.app" value={newDomain} error={!!domainError}
                            helperText={domainError} onChange={(e) => { setNewDomain(e.target.value); setDomainError('') }} fullWidth />
                          <Button variant="contained" onClick={() => {
                            if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(newDomain.toLowerCase())) { setDomainError('Use a valid hostname, e.g. campus.intelliattend.app'); return }
                            setDomain.mutate({ domain: newDomain, is_primary: false },
                              { onSuccess: () => { setNewDomain(''); ok('Hostname added.') }, onError: fail })
                          }}>Add</Button>
                        </Stack>
                        <PanelState loading={domains.isLoading} error={domains.error} empty={!list(domains.data).length} onRetry={() => domains.refetch()}>
                          <Table size={density === 'compact' ? 'small' : 'medium'}>
                            <TableHead><TableRow><th>Hostname</th><th>TLS</th><th>Verified</th><th>Primary</th></TableRow></TableHead>
                            <TableBody>
                              {list(domains.data).map((x: any) => (
                                <TableRow key={x.id}>
                                  <TableCell>{x.domain}</TableCell>
                                  <TableCell><Chip size="small" label={human(x.tls_status)} color={x.tls_status === 'issued' ? 'success' : 'default'} /></TableCell>
                                  <TableCell>{when(x.verified_at)}</TableCell>
                                  <TableCell>{x.is_primary ? 'Yes' : <Button size="small" onClick={() => setDomain.mutate(
                                    { domain: x.domain, is_primary: true },
                                    { onSuccess: () => ok('Primary hostname set.'), onError: fail })}>Make primary</Button>}</TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </PanelState>
                      </Box>
                    )}

                    {/* 2e. SUPPORT */}
                    {detailTab === 4 && (
                      <Box mt={2}>
                        <Stack direction="row" spacing={1}>
                          <TextField label="Reason" value={supportReason} onChange={(e) => setSupportReason(e.target.value)} fullWidth />
                          <Button variant="contained" disabled={!supportReason.trim() || openSupport.isPending} onClick={async () => {
                            try {
                              const res: any = await openSupport.mutateAsync({ institution_id: selected, reason: supportReason })
                              setSupportInfo(res); setSupportReason(''); ok('Support access recorded.')
                            } catch (e) { fail(e) }
                          }}>Record access</Button>
                        </Stack>
                        <Alert severity="info" sx={{ mt: 2 }}>
                          This records audited, time-boxed support access. A live read-only session requires the WS ticket (not yet built).
                        </Alert>
                      </Box>
                    )}

                    {/* 2f. AUDIT */}
                    {detailTab === 5 && (
                      <Box mt={2}>
                        <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
                          <TextField label="Find in audit" size="small" value={auditSearch} onChange={(e) => setAuditSearch(e.target.value)} fullWidth />
                          <Button size="small" onClick={() => void downloadAuditExport(selected)}>Export CSV</Button>
                        </Stack>
                        <PanelState loading={auditRows.isLoading} error={auditRows.error} empty={!filteredAudit.length} onRetry={() => auditRows.refetch()}>
                          <Table size={density === 'compact' ? 'small' : 'medium'}>
                            <TableHead><TableRow><th>Action</th><th>Actor</th><th>When</th><th>Detail</th></TableRow></TableHead>
                            <TableBody>
                              {filteredAudit.map((a: any) => (
                                <TableRow key={a.id}>
                                  <TableCell>{human(a.action)}</TableCell><TableCell>{a.actor}</TableCell>
                                  <TableCell>{when(a.created_at)}</TableCell><TableCell>{detailText(a.detail)}</TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </PanelState>
                      </Box>
                    )}

                    {/* 2g. AUTHORITY — per-tenant role topology with roll-up */}
                    {detailTab === 6 && (
                      <PanelState loading={personas.isLoading} error={personas.error} onRetry={() => personas.refetch()}>
                        <Box mt={2}>
                          <Alert severity="info" sx={{ mb: 2 }}>
                            Define which authority roles exist here. Mark a role absent and its rights move
                            to the nearest active authority — ultimately the Principal. Fine-tune individual
                            rights in the <strong>Access</strong> tab.
                          </Alert>

                          <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
                            <TextField select size="small" label="Authority preset" sx={{ width: 230 }}
                              value={personas.data?.template ?? 'departmental'}
                              onChange={(e) => setCapabilityTemplate.mutate({ template: e.target.value },
                                { onSuccess: () => ok('Authority preset applied.'), onError: fail })}>
                              {['solo_operator', 'departmental', 'committee'].map((t) => (
                                <MenuItem key={t} value={t}>{human(t)}</MenuItem>
                              ))}
                            </TextField>
                            <Typography variant="caption" color="text.secondary">
                              A preset seeds default rights; your switches below override it.
                            </Typography>
                          </Stack>

                          <Typography variant="subtitle2" gutterBottom>Who exists in this institution</Typography>
                          <Table size="small" sx={{ mb: 3 }}>
                            <TableHead>
                              <TableRow>
                                <th>Authority</th><th>Reports to</th><th>Rights</th>
                                <th>Inherits from</th><th>Present</th>
                              </TableRow>
                            </TableHead>
                            <TableBody>
                              {(personas.data?.personas ?? []).map((p: any) => (
                                <TableRow key={p.persona}>
                                  <TableCell>
                                    <Typography variant="body2" fontWeight={600}>{human(p.persona)}</Typography>
                                  </TableCell>
                                  <TableCell>{p.parent ? human(p.parent) : '—'}</TableCell>
                                  <TableCell>{p.right_count}</TableCell>
                                  <TableCell>
                                    {p.inherited_from?.length
                                      ? p.inherited_from.map((x: string) => <Chip key={x} size="small" label={human(x)} sx={{ mr: 0.5 }} color="info" />)
                                      : '—'}
                                  </TableCell>
                                  <TableCell>
                                    <Switch size="small" checked={!!p.present} disabled={!!p.locked}
                                      onChange={(e) => setPersonaPresence.mutate(
                                        { persona: p.persona, present: e.target.checked },
                                        { onSuccess: () => ok(`${human(p.persona)} ${e.target.checked ? 'added' : 'removed'}.`), onError: fail },
                                      )} />
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>

                          <Typography variant="subtitle2" gutterBottom>Effective rights by authority</Typography>
                          <Stack spacing={1.5}>
                            {(personas.data?.personas ?? []).map((p: any) => {
                              const groups = groupBy(
                                (p.rights ?? []).map((code: string) => ({ code })),
                                (x: any) => CAPABILITY_TO_MODULE[x.code] ?? 'other',
                                MODULE_GROUPS,
                              )
                              return (
                                <Box key={p.persona} sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1.5 }}>
                                  <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}>
                                    <Typography variant="subtitle2">{human(p.persona)}</Typography>
                                    {!p.present && <Chip size="small" label="absent" color="default" />}
                                    <Typography variant="caption" color="text.secondary">({p.right_count} rights)</Typography>
                                  </Stack>
                                  {groups.length === 0
                                    ? <Typography variant="caption" color="text.secondary">No rights</Typography>
                                    : groups.map((g) => (
                                      <Box key={g.id} sx={{ mb: 0.5 }}>
                                        <Typography variant="caption" color="text.secondary">{g.label}</Typography>
                                        <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.5}>
                                          {g.items.map((x: any) => <Chip key={x.code} size="small" label={human(x.code)} />)}
                                        </Stack>
                                      </Box>
                                    ))}
                                </Box>
                              )
                            })}
                          </Stack>
                        </Box>
                      </PanelState>
                    )}

                    {/* 2h. USERS — people in this tenant (parity with the retired legacy detail page) */}
                    {detailTab === 7 && (
                      <PanelState loading={tenantUsers.isLoading} error={tenantUsers.error} onRetry={() => tenantUsers.refetch()}>
                        <Box mt={2}>
                          <Typography variant="subtitle2" gutterBottom>
                            People in {tenantName} ({list(tenantUsers.data).length})
                          </Typography>
                          {list(tenantUsers.data).length === 0 ? (
                            <EmptyState title="No people yet" message="Accounts appear here after handover or operator provisioning." icon="👤" />
                          ) : (
                            <Table size="small">
                              <TableHead>
                                <TableRow>
                                  <th>Name</th><th>Email</th><th>Role</th><th>Status</th>
                                </TableRow>
                              </TableHead>
                              <TableBody>
                                {list(tenantUsers.data).map((u: any) => (
                                  <TableRow key={u.id}>
                                    <TableCell>{u.name || '—'}</TableCell>
                                    <TableCell>{u.email}</TableCell>
                                    <TableCell>{human(u.role)}</TableCell>
                                    <TableCell><StatusChip status={u.status ?? 'active'} /></TableCell>
                                  </TableRow>
                                ))}
                              </TableBody>
                            </Table>
                          )}
                        </Box>
                        <Divider sx={{ my: 2 }} />
                        <Typography variant="subtitle2" gutterBottom>Provision operational user</Typography>
                        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'flex-end' }}>
                          <Field label="Work email" value={operatorEmail} onChange={setOperatorEmail} />
                          <Field label="Role" select options={['admin', 'accountant']}
                            value={operatorRole} onChange={setOperatorRole} />
                          <Button variant="contained" size="small" disabled={!operatorEmail.trim() || provisioning}
                            onClick={async () => {
                              setProvisioning(true)
                              try {
                                const res = await apiClient.post('/api/v1/platform/setup/operators', {
                                  institution_id: selected,
                                  name: operatorEmail.split('@')[0],
                                  email: operatorEmail.trim(),
                                  responsibilities: [{ role: operatorRole }],
                                })
                                setProvisionedCreds(res.data)
                                setOperatorEmail('')
                                ok('Operator provisioned — copy the one-time password now.')
                                void tenantUsers.refetch()
                              } catch (e) { fail(e) } finally { setProvisioning(false) }
                            }}>
                            {provisioning ? 'Provisioning…' : 'Provision Operator'}
                          </Button>
                        </Stack>
                      </PanelState>
                    )}
                  </CardContent>
                </Card>
              </PanelState>
            )}
          </Box>
        </Stack>
      )}

      {/* 3. PLANS & BILLING */}
      {tab === 2 && <PlanEditorScreen notify={ok} fail={fail} />}

      {/* 4. SECURITY & ACCESS */}
      {tab === 3 && (
        <Stack spacing={2}>
          <PanelState loading={capabilities.isLoading} error={capabilities.error} onRetry={() => capabilities.refetch()}>
            <Card><CardContent>
              <Typography variant="h6" gutterBottom>Capability registry</Typography>
              {groupBy(
                Object.entries((capabilities.data?.capability_module ?? {}) as Record<string, string>)
                  .map(([cap, mod]: [string, string]) => ({ cap, mod: String(mod) })),
                (x: any) => x.mod,
                MODULE_GROUPS,
              ).map((group) => (
                <Box key={group.id} sx={{ mb: 1.5 }}>
                  <Typography variant="subtitle2" color="primary">{group.label}</Typography>
                  <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.5}>
                    {group.items.map((x: any) => <Chip key={x.cap} size="small" label={human(x.cap)} />)}
                  </Stack>
                </Box>
              ))}
            </CardContent></Card>
          </PanelState>
          <PanelState loading={templates.isLoading} error={templates.error}>
            <Card><CardContent>
              <Typography variant="h6" gutterBottom>Archetype templates</Typography>
              <Stack direction="row" flexWrap="wrap" gap={1}>
                {Object.entries(templates.data ?? {}).map(([name, content]: [string, any]) => (
                  <Card key={name} variant="outlined" sx={{ minWidth: 200 }}>
                    <CardContent>
                      <Typography variant="subtitle2">{human(name)}</Typography>
                      <Typography variant="caption">{Object.keys(content ?? {}).length} personas</Typography>
                      <Button size="small" disabled={!selected || archetype.isPending} onClick={() => archetype.mutate({ archetype: name },
                        { onSuccess: () => ok('Archetype applied.'), onError: fail })}>Apply to {tenantName || 'tenant'}</Button>
                    </CardContent>
                  </Card>
                ))}
              </Stack>
            </CardContent></Card>
          </PanelState>
          {list(machine.data?.states ?? []).length > 0 && (
            <Alert severity="info">Lifecycle: {list(machine.data.states).map(human).join(' → ')}</Alert>
          )}
        </Stack>
      )}

      {/* 5. NETWORK & DOMAINS */}
      {tab === 4 && (!selected ? (
        <Alert severity="info" action={<Button size="small" onClick={() => setTab(1)}>Go to Tenants</Button>}>
          Select a tenant in the Tenants tab to view and manage its hostnames.
        </Alert>
      ) : (
        <PanelState loading={domains.isLoading} error={domains.error} empty={!list(domains.data).length}>
          <Card><CardContent>
            <Typography variant="h6" gutterBottom>Hostnames for {tenantName || 'selected tenant'}</Typography>
            <Table size={density === 'compact' ? 'small' : 'medium'}>
              <TableHead><TableRow><th>Hostname</th><th>TLS</th><th>Primary</th></TableRow></TableHead>
              <TableBody>
                {list(domains.data).map((x: any) => (
                  <TableRow key={x.id}>
                    <TableCell>{x.domain}</TableCell>
                    <TableCell><Chip size="small" label={human(x.tls_status)} color={x.tls_status === 'issued' ? 'success' : 'default'} /></TableCell>
                    <TableCell>{x.is_primary ? 'Yes' : <Button size="small" onClick={() => setDomain.mutate(
                      { domain: x.domain, is_primary: true }, { onSuccess: () => ok('Primary hostname set.'), onError: fail })}>Make primary</Button>}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Button size="small" sx={{ mt: 2 }} onClick={() => { setTab(1); setDetailTab(3) }}>Manage hostnames</Button>
          </CardContent></Card>
        </PanelState>
      ))}

      {/* 6. OPERATIONS */}
      {tab === 5 && (
        <Stack spacing={2}>
          <Card><CardContent>
            <Stack direction="row" justifyContent="space-between" alignItems="center">
              <Typography variant="h6">SmartBoard fleet</Typography>
              <Chip label={`${list(fleet.data).filter((b: any) => b.online).length} online of ${list(fleet.data).length}`}
                color={list(fleet.data).some((b: any) => b.online) ? 'success' : 'default'} size="small" />
            </Stack>
            <TextField label="Find board" size="small" value={fleetSearch} onChange={(e) => { setFleetSearch(e.target.value); setFleetPage(0) }} sx={{ my: 2, width: 320 }} />
            <PanelState loading={fleet.isLoading} error={fleet.error} empty={!filteredFleet.length} onRetry={() => fleet.refetch()}>
              <Table size={density === 'compact' ? 'small' : 'medium'}>
                <TableHead><TableRow><th>Board</th><th>Tenant</th><th>Room</th><th>Version</th><th>Last heartbeat</th><th>State</th><th /></TableRow></TableHead>
                <TableBody>
                  {fleetPageRows.map((b: any) => (
                    <TableRow key={b.id}>
                      <TableCell>
                        <Typography variant="body2" fontFamily="monospace" fontWeight={600}>{b.serial ?? b.board_id}</Typography>
                        {b.device_name && b.device_name !== (b.serial ?? b.board_id) && (
                          <Typography variant="caption" color="text.secondary">{b.device_name}</Typography>
                        )}
                      </TableCell>
                      <TableCell>{b.institution_id}</TableCell>
                      <TableCell>{b.room_label ?? '—'}</TableCell>
                      <TableCell>{b.app_version ?? '—'}</TableCell>
                      <TableCell title={b.last_heartbeat_at ? when(b.last_heartbeat_at) : undefined}>{heartbeatAge(b.last_heartbeat_at)}</TableCell>
                      <TableCell><Chip size="small" label={b.online ? 'online' : (b.status ?? 'offline')} color={b.online ? 'success' : 'default'} /></TableCell>
                      <TableCell>
                        <IconButton size="small" aria-label={`Actions for board ${b.serial ?? b.board_id}`}
                          aria-haspopup="menu"
                          onClick={(e) => { setFleetBoard(b); setFleetMenuAnchor(e.currentTarget) }}>
                          ⋯
                        </IconButton>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </PanelState>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1.5 }}>
              <Typography variant="caption" color="text.secondary">
                {filteredFleet.length} boards · page {clampedFleetPage + 1} of {fleetPageCount}
              </Typography>
              <Button size="small" disabled={clampedFleetPage <= 0} onClick={() => setFleetPage(clampedFleetPage - 1)}>Previous</Button>
              <Button size="small" disabled={clampedFleetPage >= fleetPageCount - 1} onClick={() => setFleetPage(clampedFleetPage + 1)}>Next</Button>
            </Stack>
          </CardContent></Card>

          <Card><CardContent>
            <Stack direction="row" justifyContent="space-between" alignItems="center" flexWrap="wrap" gap={1}>
              <Typography variant="h6">Firmware rollout</Typography>
              <Button variant="contained" size="small" onClick={() => setFwUploadOpen(true)}>Upload release</Button>
            </Stack>
            <PanelState loading={firmware.isLoading} error={firmware.error} onRetry={() => firmware.refetch()}>
              {fwActive ? (
                <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" sx={{ mb: 2 }}>
                  <Chip size="small" color="success" label={`Active: v${fwActive.version} · ${fwActive.rollout_percentage}% rollout`} />
                  <TextField select size="small" label="Rollout %" value={fwRamp}
                    onChange={(e) => setFwRamp(Number(e.target.value))} sx={{ width: 140 }}>
                    {[0, 10, 25, 50, 75, 100].map((p) => <MenuItem key={p} value={p}>{p}%</MenuItem>)}
                  </TextField>
                  <Button size="small" variant="outlined" disabled={setFirmwareRollout.isPending || fwRamp === fwActive.rollout_percentage}
                    onClick={() => setFirmwareRollout.mutate(
                      { releaseId: fwActive.id, rolloutPercentage: fwRamp },
                      { onSuccess: () => ok(`Rollout set to ${fwRamp}%.`), onError: fail },
                    )}>Apply rollout</Button>
                  <Typography variant="caption" color="text.secondary">
                    Ramp gradually — boards pull the manifest on their update check, cohorted by %.
                  </Typography>
                </Stack>
              ) : (
                <Alert severity="info" sx={{ mb: 2 }}>No active firmware release. Stage one, then activate it at a small percentage first.</Alert>
              )}
              {fwReleases.length === 0 ? (
                <EmptyState title="No releases staged" message="Upload an installer to stage the first firmware release." icon="⬆" />
              ) : (
                <Table size="small">
                  <TableHead><TableRow><th>Version</th><th>Status</th><th>Rollout</th><th>Notes</th><th>Staged</th><th /></TableRow></TableHead>
                  <TableBody>
                    {fwReleases.map((r: any) => (
                      <TableRow key={r.id}>
                        <TableCell>{r.version}{r.flutter_version ? <Typography variant="caption" color="text.secondary"> ({r.flutter_version})</Typography> : null}</TableCell>
                        <TableCell><StatusChip status={r.status} /></TableCell>
                        <TableCell>{r.rollout_percentage}%</TableCell>
                        <TableCell>{r.release_notes || '—'}</TableCell>
                        <TableCell>{when(r.created_at)}</TableCell>
                        <TableCell>
                          <Stack direction="row" spacing={0.5}>
                            {r.status !== 'active' && (
                              <Button size="small" onClick={() => setFwConfirm({ release: r, action: 'activate' })}>Activate</Button>
                            )}
                            {r.status === 'active' && (
                              <Button size="small" color="error" onClick={() => setFwConfirm({ release: r, action: 'rollback' })}>Roll back</Button>
                            )}
                          </Stack>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </PanelState>
          </CardContent></Card>

          <Dialog open={fwUploadOpen} onClose={() => setFwUploadOpen(false)} fullWidth maxWidth="sm">
            <DialogTitle>Stage firmware release</DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ mt: 0.5 }}>
                <Alert severity="info">
                  Staging only stores the installer — boards see nothing until you activate the release at a chosen rollout %.
                </Alert>
                <TextField label="Version (e.g. 1.0.0.2)" value={fwVersion} onChange={(e) => setFwVersion(e.target.value)} />
                <TextField label="Flutter version (optional, e.g. 1.0.0+2)" value={fwFlutterVersion} onChange={(e) => setFwFlutterVersion(e.target.value)} />
                <TextField label="Release notes" value={fwNotes} multiline minRows={2} onChange={(e) => setFwNotes(e.target.value)} />
                <TextField select label="Initial rollout %" value={fwRollout} onChange={(e) => setFwRollout(Number(e.target.value))}>
                  {[0, 10, 25, 50, 75, 100].map((p) => <MenuItem key={p} value={p}>{p}%</MenuItem>)}
                </TextField>
                <FormControlLabel control={<Checkbox checked={fwForce} onChange={(e) => setFwForce(e.target.checked)} />} label="Force update" />
                <Button variant="outlined" component="label">
                  {fwFile ? fwFile.name : 'Choose installer (.exe)'}
                  <input hidden type="file" accept=".exe" onChange={(e) => setFwFile(e.target.files?.[0] ?? null)} />
                </Button>
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setFwUploadOpen(false)}>Cancel</Button>
              <Button variant="contained" disabled={!fwVersion.trim() || !fwFile || stageFirmware.isPending}
                onClick={() => {
                  const form = new FormData()
                  form.append('version', fwVersion.trim())
                  form.append('flutter_version', fwFlutterVersion)
                  form.append('release_notes', fwNotes)
                  form.append('force', String(fwForce))
                  form.append('rollout_percentage', String(fwRollout))
                  form.append('file', fwFile as File)
                  stageFirmware.mutate(form, {
                    onSuccess: () => { ok('Release staged — activate it when ready.'); setFwUploadOpen(false); setFwFile(null) },
                    onError: fail,
                  })
                }}>Stage release</Button>
            </DialogActions>
          </Dialog>

          <Dialog open={!!fwConfirm} onClose={() => setFwConfirm(null)} fullWidth maxWidth="xs">
            <DialogTitle>
              {fwConfirm?.action === 'rollback' ? 'Roll back firmware?' : `Activate v${fwConfirm?.release?.version}?`}
            </DialogTitle>
            <DialogContent>
              <Alert severity={fwConfirm?.action === 'rollback' ? 'warning' : 'info'}>
                {fwConfirm?.action === 'rollback'
                  ? `Boards stop receiving v${fwConfirm?.release?.version} and return to the previous release (or the rollout halts at 0% if there is none).`
                  : `Boards in the first ${fwConfirm?.release?.rollout_percentage}% of the rollout will offer v${fwConfirm?.release?.version} on their next update check. Ramp gradually after watching the fleet.`}
              </Alert>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setFwConfirm(null)}>Cancel</Button>
              {fwConfirm?.action === 'activate' ? (
                <Button variant="contained" disabled={activateFirmware.isPending}
                  onClick={() => activateFirmware.mutate(
                    { releaseId: fwConfirm.release.id, rolloutPercentage: fwConfirm.release.rollout_percentage },
                    { onSuccess: () => { ok('Firmware release activated.'); setFwConfirm(null) }, onError: fail },
                  )}>Activate</Button>
              ) : (
                <Button variant="contained" color="error" disabled={rollbackFirmware.isPending}
                  onClick={() => fwConfirm && rollbackFirmware.mutate(fwConfirm.release.id, {
                    onSuccess: (out: any) => {
                      ok(out.restored_version ? `Rolled back to v${out.restored_version}.` : 'Rollout halted at 0%.')
                      setFwConfirm(null)
                    },
                    onError: fail,
                  })}>Roll back</Button>
              )}
            </DialogActions>
          </Dialog>

          <Stack direction="row" spacing={2}>
            <Button variant="outlined" onClick={() => void downloadAuditExport()}>Export global audit</Button>
            <Button variant="outlined" onClick={() => { setTab(1); setDetailTab(4) }}>Open support sessions</Button>
          </Stack>
          <Alert severity="info">Release rollout and global maintenance mode are planned — backend not yet built.</Alert>

          <Menu anchorEl={fleetMenuAnchor} open={!!fleetMenuAnchor}
            onClose={() => { setFleetMenuAnchor(null); setFleetBoard(null) }}>
            <MenuItem onClick={() => {
              setAssignBoard(fleetBoard); setAssignRoomId(fleetBoard?.room_id ?? '')
              setFleetMenuAnchor(null)
            }}>Assign room…</MenuItem>
            <MenuItem onClick={() => {
              setBoardStatusTarget({
                board: fleetBoard,
                status: fleetBoard?.status === 'deactivated' ? 'active' : 'deactivated',
              })
              setFleetMenuAnchor(null)
            }}>{fleetBoard?.status === 'deactivated' ? 'Activate board' : 'Deactivate board'}</MenuItem>
            <MenuItem disabled={fleetBoard?.status === 'deactivated'}
              onClick={() => { setCommandTarget({ board: fleetBoard, command: 'restart' }); setCommandDelay(60); setCommandReason(''); setFleetMenuAnchor(null) }}>
              Restart board…
            </MenuItem>
            <MenuItem disabled={fleetBoard?.status === 'deactivated'}
              onClick={() => { setCommandTarget({ board: fleetBoard, command: 'shutdown' }); setCommandDelay(60); setCommandReason(''); setFleetMenuAnchor(null) }}>
              Shut down board…
            </MenuItem>
            <MenuItem disabled={fleetBoard?.status === 'deactivated'}
              onClick={() => { setCommandTarget({ board: fleetBoard, command: 'cancel_shutdown' }); setCommandDelay(60); setCommandReason(''); setFleetMenuAnchor(null) }}>
              Cancel pending shutdown/restart
            </MenuItem>
            <MenuItem onClick={() => { setHistoryBoard(fleetBoard); setFleetMenuAnchor(null) }}>
              Command history
            </MenuItem>
          </Menu>

          <Dialog open={!!assignBoard} onClose={() => setAssignBoard(null)} fullWidth maxWidth="xs">
            <DialogTitle>Assign room — {assignBoard?.serial ?? assignBoard?.board_id}</DialogTitle>
            <DialogContent>
              <TextField select fullWidth label="Room" value={assignRoomId} disabled={assignRooms.isLoading}
                helperText={assignRooms.isLoading ? 'Loading rooms…'
                  : list(assignRooms.data).length === 0 ? 'No active rooms in this tenant yet — create rooms in the tenant first.'
                  : `Current: ${assignBoard?.room_label ?? 'Unassigned'}`}
                onChange={(e) => setAssignRoomId(e.target.value)}>
                <MenuItem value="">Unassign (no room)</MenuItem>
                {list(assignRooms.data).map((r: any) => (
                  <MenuItem key={r.id} value={r.id}>{r.label}</MenuItem>
                ))}
              </TextField>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setAssignBoard(null)}>Cancel</Button>
              <Button variant="contained" disabled={assignBoardRoom.isPending || assignRooms.isLoading}
                onClick={() => assignBoardRoom.mutate(
                  { profileId: assignBoard.id, roomId: assignRoomId || null },
                  {
                    onSuccess: () => { ok('Board room updated.'); setAssignBoard(null) },
                    onError: fail,
                  },
                )}>Assign</Button>
            </DialogActions>
          </Dialog>

          <Dialog open={!!boardStatusTarget} onClose={() => setBoardStatusTarget(null)} fullWidth maxWidth="xs">
            <DialogTitle>
              {boardStatusTarget?.status === 'active' ? 'Activate' : 'Deactivate'} board — {boardStatusTarget?.board?.serial ?? boardStatusTarget?.board?.board_id}?
            </DialogTitle>
            <DialogContent>
              <Alert severity={boardStatusTarget?.status === 'active' ? 'info' : 'warning'}>
                {boardStatusTarget?.status === 'active'
                  ? 'The board becomes eligible for sessions and content pushes in its tenant again.'
                  : 'The board stops receiving sessions and content pushes. Its profile and history are kept.'}
              </Alert>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setBoardStatusTarget(null)}>Cancel</Button>
              <Button variant="contained"
                color={boardStatusTarget?.status === 'active' ? 'primary' : 'error'}
                disabled={setBoardStatus.isPending}
                onClick={() => boardStatusTarget && setBoardStatus.mutate(
                  { profileId: boardStatusTarget.board.id, status: boardStatusTarget.status },
                  {
                    onSuccess: () => { ok(`Board ${boardStatusTarget.status === 'active' ? 'activated' : 'deactivated'}.`); setBoardStatusTarget(null) },
                    onError: fail,
                  },
                )}>
                Confirm {boardStatusTarget?.status === 'active' ? 'activate' : 'deactivate'}
              </Button>
            </DialogActions>
          </Dialog>

          <Dialog open={!!commandTarget} onClose={() => setCommandTarget(null)} fullWidth maxWidth="xs">
            <DialogTitle>
              {{ restart: 'Restart', shutdown: 'Shut down', cancel_shutdown: 'Cancel pending shutdown/restart' }[commandTarget?.command ?? ''] ?? 'Command'} board — {commandTarget?.board?.serial ?? commandTarget?.board?.board_id}?
            </DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ mt: 0.5 }}>
                <Alert severity="info">
                  The command is recorded first, then delivered over the board&apos;s live connection.
                  If the board is offline it stays queued and is delivered on reconnect.
                </Alert>
                <TextField select label="Countdown (seconds)" value={commandDelay}
                  onChange={(e) => setCommandDelay(Number(e.target.value))}>
                  {[30, 60, 120, 300].map((s) => <MenuItem key={s} value={s}>{s}s</MenuItem>)}
                </TextField>
                <TextField label="Reason (optional)" value={commandReason} multiline minRows={2}
                  onChange={(e) => setCommandReason(e.target.value)} />
              </Stack>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setCommandTarget(null)}>Cancel</Button>
              <Button variant="contained" color={commandTarget?.command === 'shutdown' ? 'error' : 'primary'}
                disabled={issueBoardCommand.isPending}
                onClick={() => commandTarget && issueBoardCommand.mutate(
                  {
                    profileId: commandTarget.board.id,
                    command: commandTarget.command,
                    delaySeconds: commandDelay,
                    reason: commandReason,
                  },
                  {
                    onSuccess: (out: any) => {
                      ok(out.ws_delivered ? 'Command sent to the board.' : 'Board is offline — command queued for reconnect.')
                      setCommandTarget(null)
                    },
                    onError: fail,
                  },
                )}>
                Issue command
              </Button>
            </DialogActions>
          </Dialog>

          <Dialog open={!!historyBoard} onClose={() => setHistoryBoard(null)} fullWidth maxWidth="sm">
            <DialogTitle>Command history — {historyBoard?.serial ?? historyBoard?.board_id}</DialogTitle>
            <DialogContent>
              <PanelState loading={commandHistory.isLoading} error={commandHistory.error}
                empty={!list(commandHistory.data?.items).length}
                onRetry={() => commandHistory.refetch()}>
                <Stack spacing={1}>
                  {list(commandHistory.data?.items).map((c: any) => (
                    <Box key={c.id} sx={{ border: 1, borderColor: 'divider', borderRadius: 1, p: 1.25 }}>
                      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                        <Typography variant="body2" fontWeight={600}>{human(c.command)}</Typography>
                        <StatusChip status={c.status} />
                        <Typography variant="caption" color="text.secondary">
                          {when(c.created_at)} · countdown {c.delay_seconds}s{c.reason ? ` · ${c.reason}` : ''}
                        </Typography>
                      </Stack>
                      <Typography variant="caption" color="text.secondary">
                        Issued by {c.issued_by || 'platform'}
                        {c.delivered_at ? ` · delivered ${when(c.delivered_at)}` : ' · not yet delivered'}
                        {c.ack_at ? ` · ${c.status} ${when(c.ack_at)}` : ''}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              </PanelState>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setHistoryBoard(null)}>Close</Button>
            </DialogActions>
          </Dialog>
        </Stack>
      )}

      {/* 7. ORGANIZATION */}
      {tab === 6 && (
        !selected ? (
          <EmptyState
            title="Select a tenant first"
            message="Open the Tenants section and choose an institution to configure its authority structure."
            icon="⑂"
          />
        ) : (
          <OrgStructureScreen
            institutionId={selected}
            tenantName={tenantName || selected}
            notify={ok}
            fail={fail}
          />
        )
      )}

      {/* 8. ROLES & AUTHORITY */}
      {tab === 7 && (
        !selected ? (
          <EmptyState
            title="Select a tenant first"
            message="Choose an institution to define its roles and assignments."
            icon="◈"
          />
        ) : (
          <RolesScreen institutionId={selected} notify={ok} fail={fail} />
        )
      )}

      {/* 9. GROUPS & TOKENS */}
      {tab === 8 && (
        !selected ? (
          <EmptyState
            title="Select a tenant first"
            message="Choose an institution to manage its groups and API tokens."
            icon="⌘"
          />
        ) : (
          <GroupsTokensScreen institutionId={selected} notify={ok} fail={fail} />
        )
      )}

      {/* 10. AUTOMATIONS */}
      {tab === 9 && (
        !selected ? (
          <EmptyState
            title="Select a tenant first"
            message="Choose an institution to oversee its automations."
            icon="▶"
          />
        ) : (
          <AutomationsScreen institutionId={selected} tenantName={tenantName} notify={ok} fail={fail} />
        )
      )}

      {/* 11. ORGANIZATIONS */}
      {tab === 10 && (
        <OrganizationsScreen
          institutions={list(institutionsAll.data)}
          onManageUnit={(id) => {
            selectTenant(id); setForm({}); setDetailTab(0); setSupportInfo(null); setTab(1)
          }}
          notify={ok}
          fail={fail}
        />
      )}
        </Box>
      </Box>

      {/* LIFECYCLE CONFIRM */}
      <Dialog open={!!confirm} onClose={() => setConfirm(null)} fullWidth maxWidth="xs">
        <DialogTitle>{confirm?.label ?? human(confirm?.action ?? '')}?</DialogTitle>
        <DialogContent>
          {confirm?.action?.includes('suspend') && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              All users of this tenant will immediately lose access. Data is preserved and can be reactivated.
            </Alert>
          )}
          {confirm?.action?.includes('archive') && (
            <Alert severity="warning" sx={{ mb: 2 }}>
              The tenant becomes read-only and disappears from the active list. It can be restored later.
            </Alert>
          )}
          <TextField label={confirm?.requiresReason ? 'Reason (required)' : 'Reason (optional)'} value={confirm?.reason ?? ''} multiline minRows={2} fullWidth
            onChange={(e) => setConfirm(confirm ? { ...confirm, reason: e.target.value } : null)} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm(null)}>Cancel</Button>
          <Button variant="contained" color={confirm?.action?.includes('suspend') || confirm?.action?.includes('archive') ? 'error' : 'primary'}
            disabled={transition.isPending || (confirm?.requiresReason === true && !confirm.reason.trim())}
            onClick={submitTransition}>Confirm {confirm?.label ?? human(confirm?.action ?? '')}</Button>
        </DialogActions>
      </Dialog>

      {/* ONE-TIME OPERATOR CREDENTIALS — cleared on dismiss / tab switch */}
      <Dialog open={!!provisionedCreds} onClose={() => setProvisionedCreds(null)} fullWidth maxWidth="xs">
        <DialogTitle>One-time operator credentials</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5}>
            <Typography variant="body2">Email: <strong>{provisionedCreds?.email}</strong></Typography>
            <Typography variant="body2">Temporary password: <code data-testid="one-time-password">{provisionedCreds?.temporary_password}</code></Typography>
            <Typography variant="caption" color="text.secondary">
              Copy it now — this password is shown once and cleared when you close this dialog.
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button size="small" onClick={() => {
            navigator.clipboard?.writeText(provisionedCreds?.temporary_password ?? '')
              .then(() => ok('One-time password copied.'))
              .catch(fail)
          }}>Copy password</Button>
          <Button variant="contained" onClick={() => setProvisionedCreds(null)}>Done</Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={!!toast} autoHideDuration={4000} onClose={() => setToast(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        <Alert severity={toast?.severity ?? 'success'} onClose={() => setToast(null)}>{toast?.message}</Alert>
      </Snackbar>
    </Box>
  )
}
