import { useEffect, useState } from 'react'
import { alpha, Avatar, Box, Button, Card, Chip, CircularProgress, Stack, Typography, useTheme } from '@mui/material'
import { ArrowLeft } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMeContext } from '@hooks/useMeContext'
import { PageHeader } from '@features/platform/ui'
import { Reveal } from '@shared/components/Reveal'
import { accessApi } from '../api/accessApi'
import type { AccessUser, EffectiveAccessResponse } from '../types'

export default function UserDetail() {
  const navigate = useNavigate()
  const { userId } = useParams<{ userId: string }>()
  const { data: me } = useMeContext()
  const institutionId = me?.active_institution_id ?? me?.tenant_id ?? ''
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'

  const [user, setUser] = useState<AccessUser | null>(null)
  const [effective, setEffective] = useState<EffectiveAccessResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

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
        } catch {
          // effective access may be restricted; ignore
        }
      } catch (e: any) {
        if (!cancelled) setError(e?.message ?? 'Failed to load user')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [userId])

  if (loading) return <Box sx={{ p: 3 }}><CircularProgress size={24} /></Box>
  if (error) return <Box sx={{ p: 3 }}><Typography color="error">{error}</Typography></Box>
  if (!user) return <Box sx={{ p: 3 }}><Typography>User not found.</Typography><Button sx={{ mt: 2 }} onClick={() => navigate('/dashboard/access/users')}>Back to users</Button></Box>

  const initials = (user.name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?'

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
      <Reveal>
        <PageHeader
          title={user.name}
          subtitle={user.email}
          breadcrumb="Administration / Access / Users"
          actions={(
            <Button variant="outlined" startIcon={<ArrowLeft size={16} />} onClick={() => navigate('/dashboard/access/users')}>
              Back to users
            </Button>
          )}
        />
      </Reveal>

      <Reveal delay={0.04}>
        <Card sx={{ p: 2, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, mb: 2 }}>
          <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
            <Avatar sx={{ width: 56, height: 56, bgcolor: 'primary.main', fontWeight: 700 }}>{initials}</Avatar>
            <Box>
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
        </Card>
      </Reveal>

      {effective && (
        <Reveal delay={0.08}>
          <Card sx={{ p: 2, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, mb: 2 }}>
            <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
              Effective access ({effective.permissions?.length ?? 0} permissions)
            </Typography>
            <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.6} sx={{ mb: 2 }}>
              {(effective.permissions ?? []).map((p) => (
                <Chip key={p} label={p} size="small" variant="outlined" />
              ))}
            </Stack>
            <Typography variant="subtitle2" fontWeight={700}>Roles</Typography>
            <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.6} sx={{ mt: 0.5, mb: 2 }}>
              {(effective.roles ?? []).map((r) => (
                <Chip key={r} label={r} size="small" color="primary" variant="outlined" />
              ))}
            </Stack>
            <Typography variant="subtitle2" fontWeight={700}>Permission scopes</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontFamily: 'monospace', fontSize: '0.75rem' }}>
              {JSON.stringify(effective.permission_scopes ?? {}, null, 2)}
            </Typography>
          </Card>
        </Reveal>
      )}
    </Box>
  )
}
