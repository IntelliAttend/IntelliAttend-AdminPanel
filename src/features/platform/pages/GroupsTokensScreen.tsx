/**
 * Groups & Tokens — Cloudflare-style policies for institutions.
 * A group bundles people + scoped roles; an API token is a revocable actor
 * with a role set and an optional org scope.
 */

import { useState } from 'react'
import {
  Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  Divider, MenuItem, Stack, Table, TableBody, TableCell, TableHead, TableRow,
  TextField, Typography,
} from '@mui/material'
import { Panel, SectionLabel, StatusChip } from '../ui'
import {
  useCreateToken, useDeleteGroup, useGroupMember, useGroupRole,
  usePlatformGroups, usePlatformRoles, usePlatformTokens, usePlatformUsers,
  useRevokeToken, useSaveGroup,
} from '../api/usePlatform'

const SCOPES = ['institution', 'campus', 'department', 'section', 'program']

export default function GroupsTokensScreen({
  institutionId, notify, fail,
}: {
  institutionId: string
  notify: (text: string) => void
  fail: (detail: unknown) => void
}) {
  const groups = usePlatformGroups(institutionId || null)
  const tokens = usePlatformTokens(institutionId || null)
  const users = usePlatformUsers(institutionId || null)
  const roles = usePlatformRoles(institutionId || null)
  const saveGroup = useSaveGroup(institutionId)
  const deleteGroup = useDeleteGroup(institutionId)
  const addMember = useGroupMember(institutionId)
  const removeMember = useGroupMember(institutionId, true)
  const addRole = useGroupRole(institutionId)
  const removeRole = useGroupRole(institutionId, true)
  const createToken = useCreateToken(institutionId)
  const revokeToken = useRevokeToken(institutionId)

  const [groupKey, setGroupKey] = useState('')
  const [groupName, setGroupName] = useState('')
  const [description, setDescription] = useState('')
  const [selectedGroup, setSelectedGroup] = useState<string | null>(null)
  const [memberId, setMemberId] = useState('')
  const [roleKey, setRoleKey] = useState('')
  const [scopeType, setScopeType] = useState('department')
  const [scopeId, setScopeId] = useState('')
  const [tokenName, setTokenName] = useState('')
  const [tokenRoles, setTokenRoles] = useState<string[]>([])
  const [tokenScope, setTokenScope] = useState('institution')
  const [tokenScopeId, setTokenScopeId] = useState('')
  const [expiresDays, setExpiresDays] = useState('')
  const [newToken, setNewToken] = useState<string | null>(null)

  const groupRows: any[] = groups.data?.items ?? []
  const tokenRows: any[] = tokens.data?.items ?? []
  const userRows: any[] = users.data?.users ?? users.data?.items ?? users.data ?? []
  const roleRows: any[] = roles.data?.items ?? []
  const group = groupRows.find((g) => g.id === selectedGroup)

  return (
    <Stack spacing={2}>
      <Panel title="User groups" subtitle="Bundle people and scoped roles into one policy">
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
          <Box sx={{ minWidth: 220 }}>
            <SectionLabel note="click to inspect">Groups ({groupRows.length})</SectionLabel>
            <Stack spacing={0.5}>
              {groupRows.map((g) => (
                <Chip key={g.id} size="small" label={g.name}
                  color={selectedGroup === g.id ? 'primary' : 'default'}
                  onClick={() => setSelectedGroup(g.id)} />
              ))}
            </Stack>
            <Divider sx={{ my: 1.5 }} />
            <Stack spacing={1}>
              <TextField size="small" label="Group key" value={groupKey}
                onChange={(e) => setGroupKey(e.target.value)} />
              <TextField size="small" label="Name" value={groupName}
                onChange={(e) => setGroupName(e.target.value)} />
              <TextField size="small" label="Description" value={description}
                onChange={(e) => setDescription(e.target.value)} />
              <Button size="small" variant="contained" disabled={saveGroup.isPending || !groupKey || !groupName}
                onClick={() => saveGroup.mutate(
                  { group_key: groupKey, name: groupName, description: description || null } as Record<string, unknown>,
                  {
                    onSuccess: (out: any) => { setSelectedGroup(out.group_id); setGroupKey(''); setGroupName(''); notify('Group created.') },
                    onError: (e: any) => fail(e?.response?.data?.detail ?? e),
                  },
                )}>Create group</Button>
            </Stack>
          </Box>
          <Box sx={{ flex: 1 }}>
            {!group ? (
              <Alert severity="info">Create or select a group to manage its members and roles.</Alert>
            ) : (
              <Stack spacing={2}>
                <Stack direction="row" justifyContent="space-between" alignItems="center">
                  <Typography variant="subtitle2" fontWeight={700}>{group.name}</Typography>
                  <Button size="small" color="error" disabled={deleteGroup.isPending}
                    onClick={() => deleteGroup.mutate(group.id, {
                      onSuccess: () => { setSelectedGroup(null); notify('Group deleted.') },
                      onError: (e: any) => fail(e?.response?.data?.detail ?? e),
                    })}>Delete</Button>
                </Stack>
                <Box>
                  <SectionLabel>Members</SectionLabel>
                  <Stack direction="row" spacing={1} sx={{ mb: 1 }}>
                    <TextField select size="small" label="Person" value={memberId} sx={{ minWidth: 220 }}
                      onChange={(e) => setMemberId(e.target.value)}>
                      {userRows.map((u: any) => <MenuItem key={u.id} value={u.id}>{u.name || u.email}</MenuItem>)}
                    </TextField>
                    <Button size="small" disabled={!memberId || addMember.isPending}
                      onClick={() => addMember.mutate(
                        { group_id: group.id, user_id: memberId },
                        { onSuccess: () => notify('Member added — tokens invalidated.'), onError: (e: any) => fail(e?.response?.data?.detail ?? e) },
                      )}>Add</Button>
                  </Stack>
                  <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.5}>
                    {group.members.map((m: any) => (
                      <Chip key={m.user_id} size="small" label={m.name}
                        onDelete={() => removeMember.mutate(
                          { group_id: group.id, user_id: m.user_id },
                          { onError: (e: any) => fail(e?.response?.data?.detail ?? e) },
                        )} />
                    ))}
                  </Stack>
                </Box>
                <Divider />
                <Box>
                  <SectionLabel>Scoped roles</SectionLabel>
                  <Stack direction="row" spacing={1} sx={{ mb: 1 }} flexWrap="wrap" useFlexGap>
                    <TextField select size="small" label="Role" value={roleKey} sx={{ minWidth: 180 }}
                      onChange={(e) => setRoleKey(e.target.value)}>
                      {roleRows.map((r: any) => <MenuItem key={r.role_key} value={r.role_key}>{r.name}</MenuItem>)}
                    </TextField>
                    <TextField select size="small" label="Scope" value={scopeType} sx={{ minWidth: 140 }}
                      onChange={(e) => setScopeType(e.target.value)}>
                      {SCOPES.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
                    </TextField>
                    <TextField size="small" label="Scope id" value={scopeId}
                      onChange={(e) => setScopeId(e.target.value)} />
                    <Button size="small" disabled={!roleKey || addRole.isPending}
                      onClick={() => addRole.mutate(
                        { group_id: group.id, role_key: roleKey,
                          scope_type: scopeType === 'institution' ? null : scopeType,
                          scope_id: scopeId || null },
                        { onSuccess: () => notify('Role added to group.'), onError: (e: any) => fail(e?.response?.data?.detail ?? e) },
                      )}>Add</Button>
                  </Stack>
                  <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.5}>
                    {group.roles.map((r: any, i: number) => (
                      <Chip key={`${r.role_key}-${i}`} size="small"
                        label={`${r.role_key} @ ${r.scope_type ?? 'default'}${r.scope_id ? `:${r.scope_id}` : ''}`}
                        onDelete={() => removeRole.mutate(
                          { group_id: group.id, role_key: r.role_key, scope_type: r.scope_type, scope_id: r.scope_id },
                          { onError: (e: any) => fail(e?.response?.data?.detail ?? e) },
                        )} />
                    ))}
                  </Stack>
                </Box>
              </Stack>
            )}
          </Box>
        </Stack>
      </Panel>

      <Panel title="API tokens" subtitle="Revocable scoped actors for integrations">
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{ mb: 2 }} flexWrap="wrap" useFlexGap>
          <TextField size="small" label="Name" value={tokenName}
            onChange={(e) => setTokenName(e.target.value)} />
          <TextField select size="small" label="Scope" value={tokenScope}
            onChange={(e) => setTokenScope(e.target.value)} sx={{ minWidth: 140 }}>
            {SCOPES.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
          </TextField>
          <TextField size="small" label="Scope id" value={tokenScopeId}
            onChange={(e) => setTokenScopeId(e.target.value)} />
          <TextField size="small" label="Expires in days" value={expiresDays}
            onChange={(e) => setExpiresDays(e.target.value)} sx={{ width: 150 }} />
          <Button size="small" variant="contained" disabled={!tokenName || tokenRoles.length === 0 || createToken.isPending}
            onClick={() => createToken.mutate({
              name: tokenName, role_keys: tokenRoles,
              scope_type: tokenScope === 'institution' ? null : tokenScope,
              scope_id: tokenScopeId || null,
              expires_days: expiresDays ? Number(expiresDays) : null,
            } as Record<string, unknown>, {
              onSuccess: (out: any) => { setNewToken(out.token); setTokenName(''); notify('Token created.') },
              onError: (e: any) => fail(e?.response?.data?.detail ?? e),
            })}>Create token</Button>
        </Stack>
        <SectionLabel note="click to include in the token">Roles for the token</SectionLabel>
        <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.5} sx={{ mb: 2 }}>
          {roleRows.map((r: any) => (
            <Chip key={r.role_key} size="small"
              color={tokenRoles.includes(r.role_key) ? 'primary' : 'default'}
              label={r.name} onClick={() => setTokenRoles((prev) =>
                prev.includes(r.role_key) ? prev.filter((k) => k !== r.role_key) : [...prev, r.role_key])} />
          ))}
        </Stack>
        <Table size="small">
          <TableHead><TableRow>
            <TableCell>Name</TableCell><TableCell>Prefix</TableCell>
            <TableCell>Roles</TableCell><TableCell>State</TableCell><TableCell />
          </TableRow></TableHead>
          <TableBody>
            {tokenRows.map((t: any) => (
              <TableRow key={t.token_id}>
                <TableCell>{t.name}</TableCell>
                <TableCell><Typography variant="caption" fontFamily="monospace">{t.token_prefix}…</Typography></TableCell>
                <TableCell>{t.role_keys.join(', ')}</TableCell>
                <TableCell><StatusChip status={t.revoked ? 'revoked' : 'active'} /></TableCell>
                <TableCell>
                  <Button size="small" color="error" disabled={t.revoked || revokeToken.isPending}
                    onClick={() => revokeToken.mutate({ token_id: t.token_id }, {
                      onSuccess: () => notify('Token revoked.'), onError: (e: any) => fail(e?.response?.data?.detail ?? e),
                    })}>Revoke</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Panel>

      <Dialog aria-labelledby="dialog-title-1" open={!!newToken} onClose={() => setNewToken(null)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-1">API token — shown once</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mb: 2 }}>
            Copy this now. Only a hash is stored; the token cannot be retrieved again.
          </Alert>
          <TextField fullWidth label="Token" value={newToken ?? ''} InputProps={{ readOnly: true }}
            InputLabelProps={{ shrink: true }} />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => navigator.clipboard?.writeText(newToken ?? '')}>Copy</Button>
          <Button variant="contained" onClick={() => setNewToken(null)}>Done</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}
