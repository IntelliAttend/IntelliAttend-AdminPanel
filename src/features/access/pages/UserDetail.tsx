import { useEffect, useMemo, useState } from 'react'
import { Avatar, Box, Button, Chip, CircularProgress, Stack, Switch, Typography } from '@mui/material'
import { ArrowLeft, Shield, User, Users, KeyRound } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMeContext } from '@hooks/useMeContext'
import { PageHeader } from '@features/platform/ui'
import { AdmissionSectionCard, AdmissionTab } from '@features/admissions/components/AdmissionSectionCard'
import { AdmissionEditContext } from '@features/admissions/components/AdmissionEditContext'
import { accessApi } from '../api/accessApi'
import MultiRoleEditorDrawer from '../components/MultiRoleEditorDrawer'
import type { AccessUser, EffectiveAccessResponse, PermissionCatalogResponse } from '../types'

function useSimpleEdit() {
  const [editing, setEditing] = useState<Set<string>>(new Set())
  return useMemo(() => ({
    canEdit: () => true,
    isEditing: (key: string) => editing.has(key),
    toggle: (key: string) => setEditing((prev) => {
      const next = new Set(prev)
      if (next.has(key)) { next.delete(key) } else { next.add(key) }
      return next
    }),
    hasEditing: () => editing.size > 0,
  }), [editing])
}

export default function UserDetail() {
  const navigate = useNavigate()
  const { userId } = useParams<{ userId: string }>()
  const { data: me } = useMeContext()
  const institutionId = me?.active_institution_id ?? me?.tenant_id ?? ''

  const edit = useSimpleEdit()
  const [user, setUser] = useState<AccessUser | null>(null)
  const [effective, setEffective] = useState<EffectiveAccessResponse | null>(null)
  const [assignments, setAssignments] = useState<any[]>([])
  const [catalog, setCatalog] = useState<PermissionCatalogResponse | null>(null)
  const [toggles, setToggles] = useState<Record<string, boolean>>({})
  const [initialToggles, setInitialToggles] = useState<Record<string, boolean>>({})
  const [togglesReady, setTogglesReady] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editingUser, setEditingUser] = useState<any>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (!userId) return
      setLoading(true)
      setError(null)
      try {
        const users = await accessApi.listUsers({ limit: 200 })
        const found = (users ?? []).find((u: AccessUser) => u.id === userId) ?? null
        if (!cancelled) setUser(found)
        try {
          const eff = await accessApi.getEffectiveAccess(userId)
          if (!cancelled) setEffective(eff)
        } catch { /* ignore */ }
        try {
          const assigns = await accessApi.listAssignments({ limit: 200 })
          if (!cancelled) setAssignments((assigns ?? []).filter((a: any) => a.user_id === userId))
        } catch { /* ignore */ }
        try {
          const cat = await accessApi.getPermissionCatalog()
          if (!cancelled) setCatalog(cat)
        } catch { /* ignore */ }
      } catch (e: any) {
        if (!cancelled) setError(e?.message ?? 'Failed to load user')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [userId, institutionId])

  const allPermissions = useMemo(() => {
    const set = new Set<string>()
    for (const m of catalog?.modules ?? []) {
      for (const group of Object.values(m.matrix ?? {})) {
        for (const item of group) set.add(item.permission)
      }
      for (const item of m.domain_actions ?? []) set.add(item.permission)
    }
    // include effective permissions too
    for (const p of effective?.permissions ?? []) set.add(p)
    return Array.from(set).sort()
  }, [catalog, effective])

  const grouped: Record<string, string[]> = {}
  for (const p of allPermissions) {
    const mod = p.includes(':') ? p.split(':')[0] : 'general'
    if (!grouped[mod]) grouped[mod] = []
    grouped[mod].push(p)
  }

  useEffect(() => {
    if (togglesReady || !effective || allPermissions.length === 0) return
    const initial: Record<string, boolean> = {}
    for (const p of allPermissions) initial[p] = (effective.permissions ?? []).includes(p)
    setInitialToggles(initial)
    setToggles(initial)
    setTogglesReady(true)
  }, [effective, allPermissions, togglesReady])

  async function handleSave() {
    if (!userId) return
    setSaving(true)
    try {
      const diff: Record<string, boolean> = {}
      for (const p of allPermissions) {
        if (toggles[p] !== initialToggles[p]) diff[p] = toggles[p]
      }
      if (Object.keys(diff).length > 0) {
        await accessApi.setUserCapabilityOverrides(userId, diff)
      }
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <Box sx={{ p: 3 }}><CircularProgress size={24} /></Box>
  if (error) return <Box sx={{ p: 3 }}><Typography color="error">{error}</Typography></Box>
  if (!user) return <Box sx={{ p: 3 }}><Typography>User not found.</Typography><Button sx={{ mt: 2 }} onClick={() => navigate('/dashboard/access/users')}>Back to users</Button></Box>

  const initials = (user.name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?'

  return (
    <AdmissionEditContext.Provider value={edit}>
      <AdmissionTab
        title={user.name}
        subtitle={user.email}
        onSave={handleSave}
        saving={saving}
        saveLabel="Save permission changes"
      >
        <PageHeader
          title=""
          subtitle=""
          breadcrumb="Administration / Access / Users"
          actions={(
            <Stack direction="row" spacing={1}>
              <Button variant="outlined" startIcon={<ArrowLeft size={16} />} onClick={() => navigate('/dashboard/access/users')}>
                Back to users
              </Button>
              <Button variant="contained" startIcon={<Shield size={16} />} onClick={() => setEditingUser(user)}>
                Manage Roles
              </Button>
            </Stack>
          )}
        />

        <AdmissionSectionCard icon={User} title="Identity" subtitle={user.email} tint="#2563eb" editKey="identity">
          <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
            <Avatar sx={{ width: 56, height: 56, bgcolor: 'primary.main', fontWeight: 700 }}>{initials}</Avatar>
            <Box sx={{ flex: 1 }}>
              <Typography variant="h6" fontWeight={700}>{user.name}</Typography>
              <Typography variant="body2" color="text.secondary">{user.email}</Typography>
              <Stack direction="row" spacing={1} sx={{ mt: 0.5 }}>
                <Chip size="small" label={user.is_active === false ? 'Inactive' : 'Active'} color={user.is_active === false ? 'default' : 'success'} />
                <Chip size="small" label={user.role} variant="outlined" />
              </Stack>
            </Box>
          </Stack>
          <Stack spacing={0.5}>
            <Typography variant="body2"><strong>User ID:</strong> {user.id}</Typography>
            <Typography variant="body2"><strong>Institution:</strong> {institutionId}</Typography>
          </Stack>
        </AdmissionSectionCard>

        <AdmissionSectionCard icon={Users} title="Roles & Assignments" subtitle="Institution roles granted to this user" tint="#0d9488" editKey="roles">
          {assignments.length === 0 && <Typography variant="body2" color="text.secondary">No role assignments.</Typography>}
          <Stack spacing={1}>
            {assignments.map((a: any) => (
              <Stack key={a.id} direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <Chip size="small" label={a.role_key ?? a.persona} color="primary" variant="outlined" />
                <Typography variant="caption" color="text.secondary">
                  scope: {a.scope_type ?? 'institution'}{a.scope_id ? ` / ${a.scope_id}` : ''}
                  {a.campus_ids?.length ? ` · campuses: ${a.campus_ids.join(', ')}` : ''}
                </Typography>
              </Stack>
            ))}
          </Stack>
        </AdmissionSectionCard>

        {effective && Object.keys(grouped).sort().map((mod) => (
          <AdmissionSectionCard key={mod} icon={KeyRound} title={mod} subtitle={`${grouped[mod].length} permissions`} tint="#7c3aed" editKey={`access-${mod}`}>
            <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.6}>
              {grouped[mod].map((p) => (
                <Stack key={p} direction="row" alignItems="center" spacing={0.5}>
                  <Switch
                    size="small"
                    checked={!!toggles[p]}
                    onChange={(e) => setToggles((prev) => ({ ...prev, [p]: e.target.checked }))}
                  />
                  <Typography variant="caption">{p}</Typography>
                </Stack>
              ))}
            </Stack>
          </AdmissionSectionCard>
        ))}

        <MultiRoleEditorDrawer
          open={!!editingUser}
          user={editingUser}
          onClose={() => setEditingUser(null)}
          institutionId={institutionId}
        />
      </AdmissionTab>
    </AdmissionEditContext.Provider>
  )
}
