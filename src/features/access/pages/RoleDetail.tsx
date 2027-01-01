import { useEffect, useState } from 'react'
import { Alert, Box, Button, Card, Chip, CircularProgress, Stack, Typography } from '@mui/material'
import { ArrowLeft } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMeContext } from '@hooks/useMeContext'
import { accessApi } from '../api/accessApi'
import type { InstitutionRole } from '../types'

export default function RoleDetail() {
  const navigate = useNavigate()
  const { roleKey } = useParams<{ roleKey: string }>()
  const { data: me } = useMeContext()
  const institutionId = me?.active_institution_id ?? me?.tenant_id ?? ''

  const [role, setRole] = useState<InstitutionRole | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    async function load() {
      if (!roleKey) return
      setLoading(true)
      setError(null)
      try {
        const roles = await accessApi.listRoles()
        const found = (roles ?? []).find((r: InstitutionRole) => r.role_key === roleKey) ?? null
        if (!cancelled) setRole(found)
      } catch (e: any) {
        if (!cancelled) setError(e?.message ?? 'Failed to load role')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    load()
    return () => { cancelled = true }
  }, [roleKey])

  if (loading) return <Box sx={{ p: 3 }}><CircularProgress size={24} /></Box>
  if (error) return <Box sx={{ p: 3 }}><Alert severity="error">{error}</Alert></Box>
  if (!role) return <Box sx={{ p: 3 }}><Alert severity="warning">Role not found.</Alert><Button sx={{ mt: 2 }} onClick={() => navigate('/dashboard/access/roles')}>Back to roles</Button></Box>

  const perms = role.permissions ? Object.keys(role.permissions).filter((k) => role.permissions![k]) : []

  return (
    <Box sx={{ p: 3, maxWidth: 900, mx: 'auto' }}>
      <Button startIcon={<ArrowLeft size={16} />} onClick={() => navigate('/dashboard/access/roles')} sx={{ mb: 2 }}>
        Back to roles
      </Button>

      <Stack direction="row" alignItems="center" spacing={2} sx={{ mb: 3 }}>
        <Typography variant="h5" fontWeight={700}>{role.name}</Typography>
        <Chip size="small" label={role.is_system ? 'System' : 'Custom'} color={role.is_system ? 'default' : 'primary'} />
        {role.is_active === false && <Chip size="small" label="Inactive" color="default" />}
      </Stack>

      <Card sx={{ p: 2, mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>Details</Typography>
        <Typography variant="body2">Role key: {role.role_key}</Typography>
        <Typography variant="body2">Description: {role.description || '—'}</Typography>
        <Typography variant="body2">Axis: {role.axis || '—'}</Typography>
        <Typography variant="body2">Scope: {role.scope_class}</Typography>
        <Typography variant="body2">Rank: {role.rank}</Typography>
        <Typography variant="body2">Tier floor: {role.use_static_floor ? 'static' : 'dynamic'}</Typography>
        <Typography variant="body2">Holders: {role.holders ?? 0}</Typography>
        <Typography variant="body2">Institution: {institutionId}</Typography>
      </Card>

      <Card sx={{ p: 2 }}>
        <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 1 }}>
          Permissions ({perms.length})
        </Typography>
        <Stack direction="row" flexWrap="wrap" useFlexGap gap={0.6}>
          {perms.length === 0 && <Typography variant="body2" color="text.secondary">None</Typography>}
          {perms.map((p) => (
            <Chip key={p} label={p} size="small" variant="outlined" />
          ))}
        </Stack>
      </Card>
    </Box>
  )
}
