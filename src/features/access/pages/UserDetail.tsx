import { useEffect, useState } from 'react'
import { Alert, Box, Button, Card, Chip, CircularProgress, Stack, Typography } from '@mui/material'
import { ArrowLeft } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMeContext } from '@hooks/useMeContext'
import { accessApi } from '../api/accessApi'
import type { AccessUser, EffectiveAccessResponse } from '../types'

export default function UserDetail() {
  const navigate = useNavigate()
  const { userId } = useParams<{ userId: string }>()
  const { data: me } = useMeContext()
  const institutionId = me?.active_institution_id ?? me?.tenant_id ?? ''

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
  if (error) return <Box sx={{ p: 3 }}><Alert severity="error">{error}</Alert></Box>
  if (!user) return <Box sx={{ p: 3 }}><Alert severity="warning">User not found.</Alert><Button sx={{ mt: 2 }} onClick={() => navigate('/dashboard/access/users')}>Back to users</Button></Box>

  return (
    <Box sx={{ p: 3, maxWidth: 900, mx: 'auto' }}>
      <Button startIcon={<ArrowLeft size={16} />} onClick={() => navigate('/dashboard/access/users')} sx={{ mb: 2 }}>
        Back to users
      </Button>

      <Stack direction="row" alignItems="center" spacing={2} sx={{ mb: 3 }}>
        <Typography variant="h5" fontWeight={700}>{user.name}</Typography>
        <Chip size="small" label={user.is_active === false ? 'Inactive' : 'Active'} color={user.is_active === false ? 'default' : 'success'} />
      </Stack>

      <Card sx={{ p: 2, mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>Identity</Typography>
        <Typography variant="body2">Email: {user.email}</Typography>
        <Typography variant="body2">User ID: {user.id}</Typography>
        <Typography variant="body2">Role: {user.role}</Typography>
        <Typography variant="body2">Institution: {institutionId}</Typography>
      </Card>

      {effective && (
        <Card sx={{ p: 2, mb: 2 }}>
          <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
            Effective access ({effective.permissions?.length ?? 0} permissions)
          </Typography>
          <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.6}>
            {(effective.permissions ?? []).map((p) => (
              <Chip key={p} label={p} size="small" variant="outlined" />
            ))}
          </Stack>
          <Box sx={{ mt: 2 }}>
            <Typography variant="subtitle2" fontWeight={700}>Roles</Typography>
            <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.6} sx={{ mt: 0.5 }}>
              {(effective.roles ?? []).map((r) => (
                <Chip key={r} label={r} size="small" color="primary" variant="outlined" />
              ))}
            </Stack>
          </Box>
          <Box sx={{ mt: 2 }}>
            <Typography variant="subtitle2" fontWeight={700}>Scopes</Typography>
            <Typography variant="body2" color="text.secondary">
              {JSON.stringify(effective.permission_scopes ?? {})}
            </Typography>
          </Box>
        </Card>
      )}
    </Box>
  )
}
