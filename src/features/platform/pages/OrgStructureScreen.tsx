/**
 * Organization Structure — per-tenant authority topology.
 *
 * Three panes, one job each:
 *   left   — the recursive unit tree (inheritance flows downward)
 *   middle — composable role bundles built from atomic capabilities
 *   right  — scoped bindings: who holds which bundle at which node
 *
 * No job titles are hardcoded here. "Principal", "HOD" etc. are only names
 * an operator may choose to give a bundle.
 */
import { useMemo, useState } from 'react'
import {
  Box, Button, Checkbox, Chip, Divider, FormControlLabel, IconButton,
  MenuItem, Stack, Switch, TextField, Tooltip, Typography,
} from '@mui/material'
import {
  useApplyOrgPreset, useAssignOrgBundle, useDeleteOrgUnit, useLinkOrgUnitResource,
  usePlatformOrgPresets, usePlatformOrgStructure, usePlatformUsers,
  useRevokeOrgBundle, useSaveRoleBundle, useSetModuleSeat, useTransferOrgBundle,
} from '../api/usePlatform'
import { CAPABILITY_TO_MODULE, MODULE_GROUPS, groupBy } from '../catalogGroups'
import { EmptyState, ErrorState, InlineLoader, Panel, SectionLabel, ToolbarRow } from '../ui'

const list = (data: any): any[] =>
  Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : []

function TreeBranch({
  unit, units, selected, onSelect, onDelete, depth = 0,
}: {
  unit: any
  units: any[]
  selected: string | null
  onSelect: (id: string) => void
  onDelete: (id: string) => void
  depth?: number
}) {
  const children = units.filter((u: any) => u.parent_id === unit.id)
  const active = selected === unit.id
  return (
    <Box>
      <Stack
        direction="row"
        alignItems="center"
        spacing={1}
        onClick={() => onSelect(unit.id)}
        sx={{
          pl: 1 + depth * 2, pr: 1, py: 0.75, borderRadius: 1.5, cursor: 'pointer',
          bgcolor: active ? 'action.selected' : 'transparent',
          border: '1px solid', borderColor: active ? 'primary.main' : 'transparent',
          '&:hover': { bgcolor: 'action.hover' },
        }}
      >
        <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: active ? 'primary.main' : 'text.disabled', flexShrink: 0 }} />
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="body2" fontWeight={active ? 700 : 500} noWrap>{unit.name}</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', fontSize: 9.5 }}>
            {unit.kind}
          </Typography>
        </Box>
        {unit.kind !== 'root' && (
          <Tooltip title="Delete node (must be empty)">
            <IconButton
              size="small"
              onClick={(e) => { e.stopPropagation(); onDelete(unit.id) }}
              sx={{ opacity: 0.5, '&:hover': { opacity: 1, color: 'error.main' } }}
            >
              <span style={{ fontSize: 13 }}>×</span>
            </IconButton>
          </Tooltip>
        )}
      </Stack>
      {children.map((child: any) => (
        <TreeBranch
          key={child.id} unit={child} units={units} selected={selected}
          onSelect={onSelect} onDelete={onDelete} depth={depth + 1}
        />
      ))}
    </Box>
  )
}

function ResourceLink({
  unit, institutionId, notify, fail,
}: {
  unit: any
  institutionId: string
  notify: (m: string) => void
  fail: (e: any) => void
}) {
  const link = useLinkOrgUnitResource(institutionId)
  // Backend returns typed FK columns (campus_id/department_id/program_id/section_id),
  // not legacy resource_type/resource_id pairs.
  const typedLink = [
    ['campus', unit?.campus_id],
    ['department', unit?.department_id],
    ['program', unit?.program_id],
    ['section', unit?.section_id],
  ].find(([, value]) => Boolean(value))
  const [type, setType] = useState(typedLink ? String(typedLink[0]) : '')
  const [id, setId] = useState(typedLink ? String(typedLink[1]) : '')
  if (!unit || unit.kind === 'root') return null
  return (
    <Box sx={{ mt: 1.5, pt: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
      <SectionLabel note="optional — enables row-level filtering">Business resource</SectionLabel>
      <Stack direction="row" spacing={1}>
        <TextField size="small" label="Type" placeholder="department" value={type}
          onChange={(e) => setType(e.target.value)} sx={{ width: 120 }} />
        <TextField size="small" label="Resource ID" placeholder="dept-cs" value={id}
          onChange={(e) => setId(e.target.value)} sx={{ flex: 1 }} />
      </Stack>
      <Button size="small" variant="text" sx={{ mt: 1 }} disabled={link.isPending || !type.trim() || !id.trim()}
        onClick={() => link.mutate(
          { unit_id: unit.id, resource_type: type, resource_id: id },
          { onSuccess: () => notify('Node linked — scoped queries now filter by this subtree.'), onError: fail },
        )}
      >Save link</Button>
    </Box>
  )
}

export default function OrgStructureScreen({
  institutionId, tenantName, notify, fail,
}: {
  institutionId: string
  tenantName: string
  notify: (message: string) => void
  fail: (e: any) => void
}) {
  const structure = usePlatformOrgStructure(institutionId)
  const presets = usePlatformOrgPresets()
  const users = usePlatformUsers(institutionId)
  const applyPreset = useApplyOrgPreset(institutionId)
  const saveBundle = useSaveRoleBundle(institutionId)
  const assign = useAssignOrgBundle(institutionId)
  const revoke = useRevokeOrgBundle(institutionId)
  const deleteUnit = useDeleteOrgUnit(institutionId)

  const [preset, setPreset] = useState('departmental_college')
  const [selectedUnitId, setSelectedUnitId] = useState<string | null>(null)
  const [selectedBundle, setSelectedBundle] = useState<string | null>(null)
  const [draftCaps, setDraftCaps] = useState<string[]>([])
  const [bundleCode, setBundleCode] = useState('')
  const [bundleName, setBundleName] = useState('')
  const [userId, setUserId] = useState('')
  const [inherit, setInherit] = useState(true)
  const transfer = useTransferOrgBundle(institutionId)
  const setSeat = useSetModuleSeat(institutionId)
  const [seatUser, setSeatUser] = useState('')
  const [transferUserId, setTransferUserId] = useState('')
  const [transferFrom, setTransferFrom] = useState('')
  const [transferTo, setTransferTo] = useState('')
  const [transferReason, setTransferReason] = useState('')

  const units = list(structure.data?.units)
  const bundles = list(structure.data?.bundles)
  const assignments = list(structure.data?.assignments)
  const capabilities: string[] = structure.data?.capabilities ?? []
  const userRows = list(users.data)

  // Derived rather than stored: no effect-driven state cascade.
  const selectedUnit = selectedUnitId ?? units.find((u: any) => u.kind === 'root')?.id ?? units[0]?.id ?? null
  const activeBundle = useMemo(
    () => bundles.find((b: any) => b.id === selectedBundle) ?? null,
    [bundles, selectedBundle],
  )

  const selectBundle = (b: any) => {
    setSelectedBundle(b.id)
    setDraftCaps(b.capabilities ?? [])
    setBundleCode(b.code)
    setBundleName(b.name)
  }

  const capabilityGroups = useMemo(
    () => groupBy(
      capabilities.map((code) => ({ code })),
      (x: any) => CAPABILITY_TO_MODULE[x.code] ?? 'other',
      MODULE_GROUPS,
    ),
    [capabilities],
  )

  if (structure.isLoading) return <InlineLoader label="Loading organization structure…" />
  if (structure.error) return <ErrorState message="Could not load the organization structure." onRetry={() => structure.refetch()} />
  if (!units.length) {
    return (
      <EmptyState
        title="No organization structure yet"
        message="Apply a preset to create the institution tree, starter role bundles and its root administrator."
        action={
          <Stack spacing={1} alignItems="flex-start">
            <Button variant="contained" size="small" disabled={!userRows.length} onClick={() => applyPreset.mutate(
              { preset, root_admin_user_id: userRows[0]?.id ?? '' },
              { onSuccess: () => notify('Preset applied.'), onError: fail },
            )}>Apply preset</Button>
            {!userRows.length && (
              <Typography variant="caption" color="text.secondary">
                Issue credentials (handover) first — a preset needs a root administrator account.
              </Typography>
            )}
          </Stack>
        }
      />
    )
  }

  const unitName = (id: string) => units.find((u: any) => u.id === id)?.name ?? id.slice(0, 8)
  const bundleNameOf = (id: string) => bundles.find((b: any) => b.id === id)?.name ?? id.slice(0, 8)

  return (
    <Stack spacing={2}>
      <ToolbarRow>
        <TextField
          select size="small" label="Onboarding preset" value={preset}
          onChange={(e) => setPreset(e.target.value)} sx={{ minWidth: 220 }}
        >
          {(presets.data?.presets ?? []).map((p: any) => (
            <MenuItem key={p.code} value={p.code}>{p.label}</MenuItem>
          ))}
        </TextField>
        <Button
          variant="outlined" size="small" disabled={!userRows.length}
          onClick={() => applyPreset.mutate(
            { preset, root_admin_user_id: userRows[0]?.id ?? '' },
            { onSuccess: () => notify('Preset applied — existing nodes were preserved.'), onError: fail },
          )}
        >Apply preset</Button>
        <Typography variant="caption" color="text.secondary">
          {!userRows.length
            ? 'Issue credentials (handover) first — a preset needs a root administrator account.'
            : 'Presets seed defaults; they never overwrite your edits.'}
        </Typography>
      </ToolbarRow>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1.35fr 1.15fr' }, gap: 2, alignItems: 'start' }}>
        {/* LEFT — tree */}
        <Panel title="Organization tree" subtitle={`${units.length} nodes · authority flows downward`} dense>
          <Stack spacing={0.25} sx={{ maxHeight: 520, overflowY: 'auto' }}>
            {units.filter((u: any) => !u.parent_id).map((u: any) => (
              <TreeBranch
                key={u.id} unit={u} units={units} selected={selectedUnit}
                onSelect={setSelectedUnitId}
                onDelete={(id) => deleteUnit.mutate(id, {
                  onSuccess: () => notify('Node deleted.'),
                  onError: (e: any) => fail(e?.response?.data?.detail ?? e),
                })}
              />
            ))}
          </Stack>
          {selectedUnit && (
            <Box sx={{ mt: 1.5, pt: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
              <Typography variant="caption" color="text.secondary">Selected node</Typography>
              <Typography variant="body2" fontWeight={700}>
                {units.find((u: any) => u.id === selectedUnit)?.name}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Data scope: {assignments.filter((a: any) => a.scope_node_id === selectedUnit).length}
                {' '}{assignments.filter((a: any) => a.scope_node_id === selectedUnit).length === 1 ? 'binding' : 'bindings'} here
              </Typography>
              <ResourceLink
                key={selectedUnit}
                unit={units.find((u: any) => u.id === selectedUnit)}
                institutionId={institutionId}
                notify={notify}
                fail={fail}
              />
            </Box>
          )}
        </Panel>

        {/* MIDDLE — bundles */}
        <Panel title="Role bundles" subtitle="Composable capability sets — not fixed titles" dense>
          <Stack direction="row" spacing={1} sx={{ mb: 1.5 }}>
            {bundles.map((b: any) => (
              <Chip
                key={b.id} size="small" label={b.name}
                color={selectedBundle === b.id ? 'primary' : 'default'}
                variant={selectedBundle === b.id ? 'filled' : 'outlined'}
                onClick={() => selectBundle(b)}
              />
            ))}
          </Stack>
          <Divider sx={{ mb: 1.5 }} />
          {!activeBundle ? (
            <EmptyState title="Select a bundle" message="Choose a bundle above to inspect or edit its capabilities." icon="◇" />
          ) : (
            <Stack spacing={1.5}>
              <Stack direction="row" spacing={1}>
                <TextField label="Code" size="small" value={bundleCode}
                  onChange={(e) => setBundleCode(e.target.value)} sx={{ flex: 1 }} />
                <TextField label="Name" size="small" value={bundleName}
                  onChange={(e) => setBundleName(e.target.value)} sx={{ flex: 1.4 }} />
              </Stack>
              <Box sx={{ maxHeight: 300, overflowY: 'auto', pr: 0.5 }}>
                {capabilityGroups.map((g) => (
                  <Box key={g.id} sx={{ mb: 1 }}>
                    <SectionLabel>{g.label}</SectionLabel>
                    <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.25}>
                      {g.items.map((x: any) => (
                        <FormControlLabel
                          key={x.code}
                          sx={{ m: 0, mr: 1 }}
                          control={
                            <Checkbox
                              size="small"
                              checked={draftCaps.includes(x.code)}
                              onChange={(e) => setDraftCaps(e.target.checked
                                ? [...draftCaps, x.code]
                                : draftCaps.filter((c) => c !== x.code))}
                            />
                          }
                          label={<Typography variant="caption">{x.code}</Typography>}
                        />
                      ))}
                    </Stack>
                  </Box>
                ))}
              </Box>
              <Button
                variant="contained" size="small" disabled={saveBundle.isPending || !bundleCode.trim()}
                onClick={() => saveBundle.mutate(
                  { code: bundleCode, name: bundleName, capabilities: draftCaps },
                  { onSuccess: () => notify('Bundle saved.'), onError: fail },
                )}
              >Save bundle ({draftCaps.length} capabilities)</Button>
            </Stack>
          )}
        </Panel>

        {/* RIGHT — assignments */}
        <Panel title="Scoped bindings" subtitle={`${assignments.length} active assignments`} dense>
          <Stack spacing={1.5}>
            <TextField
              select size="small" label="Person" value={userId} onChange={(e) => setUserId(e.target.value)}
              fullWidth
            >
              {userRows.map((u: any) => (
                <MenuItem key={u.id} value={u.id}>{u.name || u.email} · {u.email}</MenuItem>
              ))}
            </TextField>
            <Stack direction="row" spacing={1}>
              <TextField select size="small" label="Bundle" value={selectedBundle ?? ''}
                onChange={(e) => {
                  const b = bundles.find((x: any) => x.id === e.target.value)
                  if (b) selectBundle(b)
                }} sx={{ flex: 1 }}>
                {bundles.map((b: any) => <MenuItem key={b.id} value={b.id}>{b.name}</MenuItem>)}
              </TextField>
            </Stack>
            <Stack direction="row" alignItems="center" justifyContent="space-between">
              <Typography variant="caption" color="text.secondary">Applies to descendants</Typography>
              <Switch size="small" checked={inherit} onChange={(e) => setInherit(e.target.checked)} />
            </Stack>
            <Button
              variant="contained" size="small"
              disabled={!userId || !selectedBundle || !selectedUnit || assign.isPending}
              onClick={() => assign.mutate(
                { user_id: userId, scope_node_id: selectedUnit, bundle_id: selectedBundle, inherit },
                { onSuccess: () => notify('Binding saved — tokens issued before this change are invalidated on revoke.'), onError: fail },
              )}
            >Bind at selected node</Button>
            <Divider />
            <Box sx={{ maxHeight: 300, overflowY: 'auto' }}>
              {assignments.length === 0 ? (
                <EmptyState title="No bindings" message="Bind a person to a bundle at a node to grant scoped authority." icon="◎" />
              ) : assignments.map((a: any) => (
                <Stack key={a.id} direction="row" alignItems="center" spacing={1} sx={{ py: 0.75 }}>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" noWrap>{userRows.find((u: any) => u.id === a.user_id)?.name ?? a.user_id.slice(0, 8)}</Typography>
                    <Typography variant="caption" color="text.secondary" noWrap>
                      {bundleNameOf(a.bundle_id)} @ {unitName(a.scope_node_id)} {a.inherit ? '↳' : '•'}
                    </Typography>
                  </Box>
                  <Tooltip title="Transfer to another node">
                    <IconButton size="small" onClick={() => {
                      setTransferUserId(a.user_id); setTransferFrom(a.scope_node_id)
                      setTransferTo(''); setTransferReason('')
                    }}><span style={{ fontSize: 12 }}>→</span></IconButton>
                  </Tooltip>
                  <IconButton size="small" onClick={() => revoke.mutate(a.id, {
                    onSuccess: () => notify('Binding revoked — access ends immediately.'),
                    onError: (e: any) => fail(e?.response?.data?.detail ?? e),
                  })}><span style={{ fontSize: 12 }}>×</span></IconButton>
                </Stack>
              ))}
            </Box>
            {transferUserId && (
              <Box sx={{ mt: 1.5, pt: 1.5, borderTop: '1px solid', borderColor: 'divider' }}>
                <SectionLabel note="current token is invalidated immediately">Transfer binding</SectionLabel>
                <TextField select size="small" fullWidth label="To node" value={transferTo}
                  onChange={(e) => setTransferTo(e.target.value)} sx={{ mb: 1 }}>
                  {units.map((u: any) => <MenuItem key={u.id} value={u.id}>{u.name}</MenuItem>)}
                </TextField>
                <TextField size="small" fullWidth label="Reason" value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)} sx={{ mb: 1 }} />
                <Button size="small" variant="contained" disabled={!transferTo || !transferReason.trim() || transfer.isPending}
                  onClick={() => transfer.mutate(
                    {
                      user_id: transferUserId, from_unit_id: transferFrom, to_unit_id: transferTo,
                      bundle_id: selectedBundle ?? '', reason: transferReason,
                    },
                    {
                      onSuccess: () => { setTransferUserId(''); notify('Transferred — user must sign in again.') },
                      onError: (e: any) => fail(e?.response?.data?.detail ?? e),
                    },
                  )}
                >Confirm transfer</Button>
              </Box>
            )}
            <Divider />
            <Box>
              <SectionLabel note="requires the plan's seat_licensing flag">Module seat licence</SectionLabel>
              <TextField select size="small" fullWidth label="Person" value={seatUser}
                onChange={(e) => setSeatUser(e.target.value)} sx={{ mb: 1 }}>
                {userRows.map((u: any) => <MenuItem key={u.id} value={u.id}>{u.name || u.email}</MenuItem>)}
              </TextField>
              <Button size="small" variant="outlined" fullWidth disabled={!seatUser || setSeat.isPending}
                onClick={() => setSeat.mutate(
                  { user_id: seatUser, module_code: 'examinations', enabled: true },
                  { onSuccess: () => notify('Examination seat assigned.'), onError: (e: any) => fail(e?.response?.data?.detail ?? e) },
                )}
              >Assign examination seat</Button>
            </Box>
          </Stack>
        </Panel>
      </Box>

      <Box sx={{ color: 'text.secondary' }}>
        <Typography variant="caption">
          Tenant: {tenantName} · Capabilities are clamped by the tenant's bought modules.
          Authority at a parent flows to descendants; siblings and parents are never inherited upward.
        </Typography>
      </Box>
    </Stack>
  )
}
