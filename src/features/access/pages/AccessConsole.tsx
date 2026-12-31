import { useState } from 'react'
import { Box, Tabs, Tab, Typography, Alert, CircularProgress } from '@mui/material'
import { useMeContext } from '@hooks/useMeContext'
import { useRoles, useRoleTemplates, usePermissionCatalog } from '../hooks/useAccessConsole'

export default function AccessConsole() {
  const { data: me, isLoading } = useMeContext()
  const perms = me?.permissions ?? []
  const institutionId = me?.active_institution_id ?? me?.tenant_id ?? ''
  const canRoles = perms.includes('role:manage')
  const canUsers = perms.includes('access:assign') || perms.includes('user:manage') || perms.includes('user:view')
  const canEffective = perms.includes('access:assign')
  const canAudit = perms.includes('role:manage')

  const [tab, setTab] = useState(0)

  if (isLoading) return <Box p={3}><CircularProgress /></Box>
  if (!canRoles && !canUsers && !canEffective && !canAudit) {
    return <Box p={3}><Alert severity="error">Access denied.</Alert></Box>
  }

  const tabs: { label: string; ok: boolean }[] = [
    { label: 'Roles', ok: canRoles },
    { label: 'Users & Assignments', ok: canUsers },
    { label: 'Effective Access', ok: canEffective },
    { label: 'Audit Log', ok: canAudit },
  ]

  return (
    <Box p={3}>
      <Typography variant="h5" gutterBottom>Access Console</Typography>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
        {tabs.map((t, i) => (
          <Tab key={t.label} label={t.label} disabled={!t.ok} value={i} />
        ))}
      </Tabs>
      {tab === 0 && canRoles && <RolesPanel institutionId={institutionId} />}
      {tab === 1 && canUsers && <UsersPanel />}
      {tab === 2 && canEffective && <EffectivePanel />}
      {tab === 3 && canAudit && <AuditPanel />}
    </Box>
  )
}

function RolesPanel({ institutionId }: { institutionId: string }) {
  const { data: roles } = useRoles(institutionId)
  const { data: templates } = useRoleTemplates(institutionId)
  const { data: catalog } = usePermissionCatalog(institutionId)
  return (
    <Box>
      <Typography variant="body2">Roles: {roles?.length ?? 0}</Typography>
      <Typography variant="body2">Templates: {templates?.templates?.length ?? 0}</Typography>
      <Typography variant="body2">Modules: {catalog?.modules?.length ?? 0}</Typography>
    </Box>
  )
}

function UsersPanel() {
  return <Typography variant="body2">Users & Assignments</Typography>
}

function EffectivePanel() {
  return <Typography variant="body2">Effective Access</Typography>
}

function AuditPanel() {
  return <Typography variant="body2">Audit Log</Typography>
}
