import { useState } from 'react'
import { Box, Table, TableBody, TableCell, TableHead, TableRow, Button, Chip } from '@mui/material'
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
            <TableCell>Timestamp</TableCell><TableCell>Actor</TableCell><TableCell>Action</TableCell><TableCell>Target</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {(entries ?? []).map((e: any) => (
            <TableRow key={e.id}>
              <TableCell>{e.timestamp}</TableCell>
              <TableCell>{e.actor}</TableCell>
              <TableCell><Chip size="small" label={e.action} /></TableCell>
              <TableCell>{e.target}</TableCell>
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
