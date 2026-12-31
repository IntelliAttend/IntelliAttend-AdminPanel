import { useState } from 'react'
import { Box, TextField, Typography, Chip, Stack } from '@mui/material'
import { useAccessUsers, useEffectiveAccess } from '../hooks/useAccessConsole'

export default function EffectiveAccessTab({ institutionId }: { institutionId: string }) {
  const [search, setSearch] = useState('')
  const [userId, setUserId] = useState('')
  const { data: users = [] } = useAccessUsers(institutionId, { search })
  const { data: eff } = useEffectiveAccess(institutionId, userId)
  return (
    <Box>
      <TextField size="small" placeholder="Search user" value={search} onChange={(e) => setSearch(e.target.value)} sx={{ mb: 2 }} />
      <Stack direction="row" spacing={1} flexWrap="wrap" sx={{ mb: 2 }}>
        {(users ?? []).slice(0, 10).map((u: any) => (
          <Chip key={u.id} label={u.name} onClick={() => setUserId(u.id)} color={userId === u.id ? 'primary' : 'default'} />
        ))}
      </Stack>
      {eff && (
        <Box>
          <Typography variant="subtitle2">Roles: {(eff.roles ?? []).join(', ')}</Typography>
          <Typography variant="subtitle2">Permissions: {(eff.permissions ?? []).length}</Typography>
          <Stack direction="row" flexWrap="wrap" gap={0.5} sx={{ mt: 1 }}>
            {(eff.permissions ?? []).map((p: string) => {
              const scopes = eff.permission_scopes?.[p] ?? []
              const label = scopes.length ? `${p} (${scopes.map((s) => s.scope_type + (s.scope_id ? ':' + s.scope_id : '')).join(', ')})` : p
              return <Chip key={p} size="small" label={label} variant="outlined" />
            })}
          </Stack>
          <Typography variant="subtitle2" sx={{ mt: 1 }}>Capabilities:</Typography>
          <Stack direction="row" flexWrap="wrap" gap={0.5}>
          </Stack>
        </Box>
      )}
    </Box>
  )
}
