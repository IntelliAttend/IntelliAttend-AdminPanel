import { useEffect, useState } from 'react'
import { alpha, Box, Button, Card, Chip, CircularProgress, Stack, Typography, useTheme } from '@mui/material'
import { ArrowLeft } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { useMeContext } from '@hooks/useMeContext'
import { PageHeader } from '@features/platform/ui'
import { Reveal } from '@shared/components/Reveal'
import { accessApi } from '../api/accessApi'
import type { InstitutionRole } from '../types'

export default function RoleDetail() {
  const navigate = useNavigate()
  const { roleKey } = useParams<{ roleKey: string }>()
  const { data: me } = useMeContext()
  const institutionId = me?.active_institution_id ?? me?.tenant_id ?? ''
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'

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
  if (error) return <Box sx={{ p: 3 }}><Typography color="error">{error}</Typography></Box>
  if (!role) return <Box sx={{ p: 3 }}><Typography>Role not found.</Typography><Button sx={{ mt: 2 }} onClick={() => navigate('/dashboard/access/roles')}>Back to roles</Button></Box>

  const perms = role.permissions ? Object.keys(role.permissions).filter((k) => role.permissions![k]) : []

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
      <Reveal>
        <PageHeader
          title={role.name}
          subtitle={role.role_key}
          breadcrumb="Administration / Access / Roles"
          actions={(
            <Button variant="outlined" startIcon={<ArrowLeft size={16} />} onClick={() => navigate('/dashboard/access/roles')}>
              Back to roles
            </Button>
          )}
        />
      </Reveal>

      <Reveal delay={0.04}>
        <Card sx={{ p: 2, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, mb: 2 }}>
          <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
            <Chip size="small" label={role.is_system ? 'System' : 'Custom'} color={role.is_system ? 'default' : 'primary'} />
            {role.is_active === false && <Chip size="small" label="Inactive" color="default" />}
          </Stack>
          <Stack spacing={0.5}>
            <Typography variant="body2"><strong>Description:</strong> {role.description || '—'}</Typography>
            <Typography variant="body2"><strong>Axis:</strong> {role.axis || '—'}</Typography>
            <Typography variant="body2"><strong>Scope:</strong> {role.scope_class}</Typography>
            <Typography variant="body2"><strong>Rank:</strong> {role.rank}</Typography>
            <Typography variant="body2"><strong>Tier floor:</strong> {role.use_static_floor ? 'static' : 'dynamic'}</Typography>
            <Typography variant="body2"><strong>Holders:</strong> {role.holders ?? 0}</Typography>
            <Typography variant="body2"><strong>Institution:</strong> {institutionId}</Typography>
          </Stack>
        </Card>
      </Reveal>

      <Reveal delay={0.08}>
        <Card sx={{ p: 2, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border }}>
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
      </Reveal>
    </Box>
  )
}
