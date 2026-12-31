import { useState } from 'react'
import { Box, Table, TableBody, TableCell, TableHead, TableRow, Button, Chip, Stack } from '@mui/material'
import { useAuditLog } from '../hooks/useAccessConsole'

export default function AuditLogTab({ institutionId }: { institutionId: string }) {
  const [offset, setOffset] = useState(0)
  const limit = 50
  const { data: entries = [] } = useAuditLog(institutionId, { limit, offset })
  return (
    <Box>
      <Table size="small">
        <TableHead>
          <TableRow>
            <TableCell>Created At</TableCell><TableCell>Actor Email</TableCell><TableCell>Action</TableCell><TableCell>Detail</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {(entries ?? []).map((e: any) => (
            <TableRow key={e.id}>
              <TableCell>{e.created_at}</TableCell>
              <TableCell>{e.actor_email}</TableCell>
              <TableCell><Chip size="small" label={e.action} /></TableCell>
              <TableCell>
                {e.detail && typeof e.detail === 'object' ? (
                  <Stack direction="row" flexWrap="wrap" gap={0.5}>
                    {Object.entries(e.detail).map(([k, v]) => (
                      <Chip key={k} size="small" label={`${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`} variant="outlined" />
                    ))}
                  </Stack>
                ) : String(e.detail ?? '')}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
        <Button size="small" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}>Prev</Button>
        <Button size="small" onClick={() => setOffset(offset + limit)}>Next</Button>
      </Box>
    </Box>
  )
}
