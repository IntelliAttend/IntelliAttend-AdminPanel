/**
 * Roles & Authority — the super admin's role designer.
 *
 * Cloudflare-style model: a role is a named permission group, an assignment is
 * that group applied to a person at a scope. Effective access is the union of
 * assignments, clamped by the modules the tenant bought.
 */

import { useEffect, useState } from 'react'
import {
  Alert, Box, Button, Chip, Divider, FormControlLabel, MenuItem,
  Stack, Switch, TextField, Typography,
} from '@mui/material'
import { Panel, SectionLabel, StatusChip } from '../ui'
import { ConfirmDestructiveDialog } from '@shared/components/ConfirmDestructiveDialog'
import {
  useAssignRole, useDeleteRole, useEffectiveAccess, usePlatformCapabilities,
  usePlatformPermissions, usePlatformRoles, usePlatformUsers, useSaveRole,
  useSaveRoleCapabilities, useUnassignRole,
} from '../api/usePlatform'

const AXES = ['academic', 'infra', 'faculty', 'student', 'hod', 'oversight', 'operational']
const SCOPES = ['self', 'class', 'department', 'program', 'campus', 'institution', 'platform']

const EMPTY = {
  role_key: '', name: '', description: '', axis: 'academic',
  scope_class: 'department', rank: 0, use_static_floor: false,
  permissions: {} as Record<string, boolean>,
  capabilities: {} as Record<string, boolean>,
}

export default function RolesScreen({
  institutionId, notify, fail,
}: {
  institutionId: string
  notify: (text: string) => void
  fail: (detail: unknown) => void
}) {
  const roles = usePlatformRoles(institutionId || null)
  const users = usePlatformUsers(institutionId || null)
  const permissions = usePlatformPermissions()
  const capabilityCatalog = usePlatformCapabilities()
  const save = useSaveRole(institutionId)
  const saveCapabilities = useSaveRoleCapabilities(institutionId)
  const remove = useDeleteRole(institutionId)
  const assign = useAssignRole(institutionId)
  const unassign = useUnassignRole(institutionId)
  const effective = useEffectiveAccess(institutionId)

  const [draft, setDraft] = useState({ ...EMPTY })
  const [selected, setSelected] = useState<string | null>(null)
  const [userId, setUserId] = useState('')
  const [assignRoleKey, setAssignRoleKey] = useState('')
  const [scopeType, setScopeType] = useState('department')
  const [scopeId, setScopeId] = useState('')
  const [viewUserId, setViewUserId] = useState('')
  const [pendingDeleteRole, setPendingDeleteRole] = useState<string | null>(null)

  const roleRows: any[] = roles.data?.items ?? []
  const userRows: any[] = users.data?.users ?? users.data?.items ?? users.data ?? []
  const byModule: Record<string, string[]> = permissions.data?.by_module ?? {}

  useEffect(() => {
    if (selected) return
    const found = roleRows.find((r) => r.role_key === selected)
    if (found) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDraft({
        role_key: found.role_key, name: found.name, description: found.description ?? '',
        axis: found.axis ?? 'academic', scope_class: found.scope_class,
        rank: found.rank, use_static_floor: found.use_static_floor,
        permissions: found.permissions ?? {},
        capabilities: found.capabilities ?? {},
      })
    }
  }, [selected, roleRows])

  const setField = (key: string, value: any) => setDraft((d) => ({ ...d, [key]: value }))

  const saveRole = () => {
    save.mutate(draft as Record<string, unknown>, {
      onSuccess: () => { notify(`Role ${draft.name} saved.`); setSelected(draft.role_key) },
      onError: (e: any) => fail(e?.response?.data?.detail ?? e),
    })
  }

  const togglePermission = (code: string) => {
    const next = { ...draft.permissions }
    next[code] = !next[code]
    setField('permissions', next)
  }

  const allAssignments = roleRows.flatMap((r) =>
    Array.from({ length: r.holders ?? 0 }, () => r.role_key))

  return (
    <Stack spacing={2}>
      <Panel title="Role designer" subtitle="Define a role by name, reach and exact permissions">
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          <Box sx={{ minWidth: 220 }}>
            <SectionLabel note="click a role to edit">Roles ({roleRows.length})</SectionLabel>
            <Stack spacing={0.5}>
              {roleRows.map((r) => (
                <Chip key={r.role_key} size="small"
                  label={`${r.name}${r.is_system ? ' · system' : ''}`}
                  color={selected === r.role_key ? 'primary' : 'default'}
                  onClick={() => setSelected(r.role_key)} />
              ))}
            </Stack>
            <Button size="small" sx={{ mt: 1 }} onClick={() => {
              setSelected(null); setDraft({ ...EMPTY })
            }}>New role</Button>
          </Box>
          <Box sx={{ flex: 1 }}>
            <Stack spacing={1.5}>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                <TextField size="small" label="Role key" value={draft.role_key}
                  disabled={!!selected} onChange={(e) => setField('role_key', e.target.value)} />
                <TextField size="small" label="Display name" value={draft.name}
                  onChange={(e) => setField('name', e.target.value)} />
              </Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                <TextField select size="small" label="UI axis" value={draft.axis}
                  onChange={(e) => setField('axis', e.target.value)}>
                  {AXES.map((a) => <MenuItem key={a} value={a}>{a}</MenuItem>)}
                </TextField>
                <TextField select size="small" label="Default reach" value={draft.scope_class}
                  onChange={(e) => setField('scope_class', e.target.value)}>
                  {SCOPES.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
                </TextField>
                <TextField size="small" type="number" label="Rank" value={draft.rank}
                  onChange={(e) => setField('rank', Number(e.target.value))} />
              </Stack>
              <FormControlLabel control={
                <Switch checked={draft.use_static_floor}
                  onChange={(e) => setField('use_static_floor', e.target.checked)} />
              } label="Inherit hardcoded role permissions (legacy)" />
              <TextField size="small" fullWidth label="Description" value={draft.description}
                onChange={(e) => setField('description', e.target.value)} />
              <Divider />
              <Typography variant="caption" color="text.secondary">
                Permissions — {Object.values(draft.permissions).filter(Boolean).length} granted,
                {' '}{Object.values(draft.permissions).filter((v) => v === false).length} withheld
              </Typography>
              <Box sx={{ maxHeight: 300, overflowY: 'auto' }}>
                {Object.entries(byModule).map(([module, codes]) => (
                  <Box key={module} sx={{ mb: 1 }}>
                    <Typography variant="caption" fontWeight={700}>{module}</Typography>
                    <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.25}>
                      {codes.map((code) => {
                        const grant = draft.permissions[code]
                        return (
                          <Chip key={code} size="small" variant="outlined"
                            color={grant === true ? 'success' : grant === false ? 'error' : 'default'}
                            label={code} onClick={() => togglePermission(code)} />
                        )
                      })}
                    </Stack>
                  </Box>
                ))}
              </Box>
              {selected && (
                <>
                  <Divider />
                  <Typography variant="caption" color="text.secondary">
                    Capability switches for this role — click to cycle: default → OFF → ON
                  </Typography>
                  <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.4}>
                    {(capabilityCatalog.data?.capabilities ?? []).map((code: string) => {
                      const value = draft.capabilities[code]
                      return (
                        <Chip key={code} size="small"
                          color={value === false ? 'error' : value === true ? 'success' : 'default'}
                          label={`${code}${value === false ? ' OFF' : value === true ? ' ON' : ''}`}
                          onClick={() => setField('capabilities', {
                            ...draft.capabilities,
                            [code]: value === undefined ? false : value === false ? true : undefined,
                          })} />
                      )
                    })}
                  </Stack>
                  <Button size="small" variant="outlined" disabled={saveCapabilities.isPending}
                    onClick={() => saveCapabilities.mutate(
                      { role_key: selected, capabilities: draft.capabilities },
                      {
                        onSuccess: () => notify('Capability switches saved.'),
                        onError: (e: any) => fail(e?.response?.data?.detail ?? e),
                      },
                    )}>Save capability switches</Button>
                </>
              )}
              <Stack direction="row" spacing={1}>
                <Button variant="contained" size="small" disabled={save.isPending || !draft.role_key || !draft.name}
                  onClick={saveRole}>Save role</Button>
                {selected && !roleRows.find((r) => r.role_key === selected)?.is_system && (
                  <Button color="error" size="small" disabled={remove.isPending}
                    onClick={() => setPendingDeleteRole(selected!)}>Delete</Button>
                )}
              </Stack>
            </Stack>
          </Box>
        </Stack>
      </Panel>

      <Panel title="Assignments" subtitle="One person may hold several roles at different scopes">
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{ mb: 2 }}>
          <TextField select size="small" label="Person" value={userId} sx={{ minWidth: 240 }}
            onChange={(e) => setUserId(e.target.value)}>
            {userRows.map((u: any) => <MenuItem key={u.id} value={u.id}>{u.name || u.email}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="Role" value={assignRoleKey} sx={{ minWidth: 200 }}
            onChange={(e) => setAssignRoleKey(e.target.value)}>
            {roleRows.map((r) => <MenuItem key={r.role_key} value={r.role_key}>{r.name}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="Scope" value={scopeType} sx={{ minWidth: 150 }}
            onChange={(e) => setScopeType(e.target.value)}>
            {['institution', 'campus', 'department', 'section', 'program'].map((s) => (
              <MenuItem key={s} value={s}>{s}</MenuItem>
            ))}
          </TextField>
          <TextField size="small" label="Scope id (optional)" value={scopeId}
            onChange={(e) => setScopeId(e.target.value)} />
          <Button variant="contained" size="small" disabled={!userId || !assignRoleKey || assign.isPending}
            onClick={() => assign.mutate({
              user_id: userId, role_key: assignRoleKey,
              scope_type: scopeType === 'institution' ? null : scopeType,
              scope_id: scopeId || null,
            } as Record<string, unknown>, {
              onSuccess: () => notify('Role assigned — current tokens are invalidated.'),
              onError: (e: any) => fail(e?.response?.data?.detail ?? e),
            })}>Assign</Button>
        </Stack>
        {roleRows.map((r) => (
          <Box key={r.role_key} sx={{ mb: 0.5 }}>
            <StatusChip status={r.name} />
            <Typography variant="caption" color="text.secondary">
              {' '}{r.holders} holder(s) · {r.scope_class} · axis {r.axis ?? 'legacy'}
            </Typography>
          </Box>
        ))}
        {allAssignments.length === 0 && (
          <Alert severity="info">No assignments yet.</Alert>
        )}
      </Panel>

      <Panel title="Verify effective access" subtitle="Exactly what one person may do — from the server resolver">
        <Stack direction="row" spacing={1.5} sx={{ mb: 2 }}>
          <TextField select size="small" label="Person" value={viewUserId} sx={{ minWidth: 300 }}
            onChange={(e) => setViewUserId(e.target.value)}>
            {userRows.map((u: any) => <MenuItem key={u.id} value={u.id}>{u.name || u.email}</MenuItem>)}
          </TextField>
          <Button size="small" variant="outlined" disabled={!viewUserId || effective.isPending}
            onClick={() => effective.mutate({ user_id: viewUserId }, {
              onError: (e: any) => fail(e?.response?.data?.detail ?? e),
            })}>Inspect</Button>
        </Stack>
        {effective.data && (
          <Stack spacing={1}>
            <Typography variant="body2">
              {effective.data.email} · axis <strong>{effective.data.axis ?? 'legacy'}</strong>
              {' '}· reach <strong>{effective.data.scope_class ?? 'legacy'}</strong>
            </Typography>
            <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.4}>
              {(effective.data.permissions ?? []).map((p: string) => (
                <Chip key={p} size="small" label={p} />
              ))}
            </Stack>
            <Button size="small" color="error" disabled={unassign.isPending}
              onClick={() => {
                const role = effective.data.roles?.[0]?.role_key
                if (!role) return
                unassign.mutate({ user_id: viewUserId, role_key: role } as Record<string, unknown>, {
                  onSuccess: () => notify('Role removed — tokens invalidated.'),
                  onError: (e: any) => fail(e?.response?.data?.detail ?? e),
                })
              }}>Remove first role</Button>
          </Stack>
        )}
      </Panel>

      {/* UI-007: confirm destructive role deletion */}
      <ConfirmDestructiveDialog
        open={pendingDeleteRole !== null}
        title="Delete role"
        targetName={pendingDeleteRole || ''}
        consequence="All assignments of this role will be removed and its tokens invalidated."
        confirmLabel="Delete role"
        requireTypedName
        loading={remove.isPending}
        onCancel={() => setPendingDeleteRole(null)}
        onConfirm={async () => {
          const key = pendingDeleteRole
          if (!key) return
          setPendingDeleteRole(null)
          await remove.mutateAsync(key, {
            onSuccess: () => { setSelected(null); notify('Role deleted.') },
            onError: (e: any) => fail(e?.response?.data?.detail ?? e),
          })
        }}
      />
    </Stack>
  )
}
