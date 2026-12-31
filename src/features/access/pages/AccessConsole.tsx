import { useState } from 'react'
import { Box, Tabs, Tab, Typography, Alert, CircularProgress } from '@mui/material'
import { useMeContext } from '@hooks/useMeContext'
import RolesTab from '../components/RolesTab'
import UsersTab from '../components/UsersTab'
import EffectiveAccessTab from '../components/EffectiveAccessTab'
import AuditLogTab from '../components/AuditLogTab'

export default function AccessConsole() {
  const { data: me, isLoading } = useMeContext()
  const perms = me?.permissions ?? []
  const canRoles = perms.includes('role:manage')
  const canUsers = perms.includes('access:assign') || perms.includes('user:manage') || perms.includes('user:view')
  const canEffective = perms.includes('access:assign')
  const canAudit = perms.includes('role:manage')

  const [tab, setTab] = useState(0)
  const institutionId = me?.active_institution_id ?? me?.tenant_id ?? ''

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
      {tab === 0 && canRoles && <RolesTab institutionId={institutionId} />}
      {tab === 1 && canUsers && <UsersTab institutionId={institutionId} />}
      {tab === 2 && canEffective && <EffectiveAccessTab institutionId={institutionId} />}
      {tab === 3 && canAudit && <AuditLogTab institutionId={institutionId} />}
    </Box>
  )
}
