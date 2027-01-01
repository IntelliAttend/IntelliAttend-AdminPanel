import { useState } from 'react'
import { Box, Card, Chip, Stack, Typography } from '@mui/material'
import { useAccessUsers, useEffectiveAccess } from '../hooks/useAccessConsole'
import ReorderableTable, { type ReorderableTableColumn } from '@shared/components/ReorderableTable'
import type { AccessUser } from '../types'

export default function EffectiveAccessTab({ institutionId }: { institutionId: string }) {
  const [userId, setUserId] = useState('')
  const { data: users = [] } = useAccessUsers(institutionId, {})
  const { data: eff } = useEffectiveAccess(institutionId, userId)

  const columns: ReorderableTableColumn<AccessUser>[] = [
    { id: 'name', label: 'Name', width: 200, render: (u) => u.name },
    { id: 'email', label: 'Email', width: 260, render: (u) => u.email },
    { id: 'role', label: 'Role', width: 120, render: (u) => u.role },
  ]

  return (
    <Box>
      <Card sx={{ p: 2, mb: 2 }}>
        <ReorderableTable<AccessUser>
          columns={columns}
          rows={(users ?? []).slice(0, 10)}
          rowKey={(u) => u.id}
          storageKey="access-effective-users-columns"
          onRowClick={(u) => setUserId(u.id)}
          empty={<Box sx={{ p: 2 }}>No users found.</Box>}
        />
      </Card>
      {eff && (
        <Card sx={{ p: 2 }}>
          <Typography variant="subtitle2">Roles: {(eff.roles ?? []).join(', ')}</Typography>
          <Typography variant="subtitle2">Permissions: {(eff.permissions ?? []).length}</Typography>
          <Stack direction="row" flexWrap="wrap" gap={0.5} sx={{ mt: 1 }}>
            {(eff.permissions ?? []).map((p: string) => {
              const scopes = eff.permission_scopes?.[p] ?? []
              const label = scopes.length ? `${p} (${scopes.map((s) => s.scope_type + (s.scope_id ? ':' + s.scope_id : '')).join(', ')})` : p
              return <Chip key={p} size="small" label={label} variant="outlined" />
            })}
          </Stack>
        </Card>
      )}
    </Box>
  )
}
