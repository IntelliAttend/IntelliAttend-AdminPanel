import { useState } from 'react'
import { Box, Button, Chip, CircularProgress, Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material'
import { useInvitations, useInvitationMutations } from '../hooks/useAccessConsole'

export default function InvitationsPanel({ institutionId }: { institutionId: string }) {
  const [limit] = useState(50)
  const [offset, setOffset] = useState(0)
  const { data = [], isLoading } = useInvitations(institutionId, { limit, offset })
  const mutations = useInvitationMutations(institutionId)

  const statusOf = (inv: any) => {
    if (inv.revoked_at) return 'Revoked'
    if (inv.accepted_at) return 'Accepted'
    if (new Date(inv.expires_at) < new Date()) return 'Expired'
    return 'Pending'
  }

  if (isLoading) return <CircularProgress />

  return (
    <Box>
      <Button variant="contained" onClick={() => { /* open invite modal handled by parent */ }}>Invite Staff</Button>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Email</TableCell>
            <TableCell>Role</TableCell>
            <TableCell>Status</TableCell>
            <TableCell>Expires</TableCell>
            <TableCell>Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {(data ?? []).map((inv: any) => (
            <TableRow key={inv.id}>
              <TableCell>{inv.email}</TableCell>
              <TableCell>{inv.role_key}</TableCell>
              <TableCell><Chip label={statusOf(inv)} size="small" /></TableCell>
              <TableCell>{inv.expires_at}</TableCell>
              <TableCell>
                {statusOf(inv) === 'Pending' && (
                  <Button size="small" color="error" onClick={() => mutations.revoke.mutate(inv.id)}>Revoke</Button>
                )}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Button onClick={() => setOffset(Math.max(0, offset - limit))}>Prev</Button>
      <Button onClick={() => setOffset(offset + limit)}>Next</Button>
    </Box>
  )
}
