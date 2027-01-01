import { useState } from 'react'
import { Box, Button, Chip, Stack } from '@mui/material'
import { useAuditLog } from '../hooks/useAccessConsole'
import ReorderableTable, { type ReorderableTableColumn } from '@shared/components/ReorderableTable'

export default function AuditLogTab({ institutionId }: { institutionId: string }) {
  const [offset, setOffset] = useState(0)
  const limit = 50
  const { data: entries = [] } = useAuditLog(institutionId, { limit, offset })
  const columns: ReorderableTableColumn<any>[] = [
    { id: 'created_at', label: 'Created At', width: 180, render: (e) => e.created_at },
    { id: 'actor_email', label: 'Actor Email', width: 220, render: (e) => e.actor_email },
    { id: 'action', label: 'Action', width: 140, render: (e) => <Chip size="small" label={e.action} /> },
    { id: 'detail', label: 'Detail', width: 420, render: (e) => (
      e.detail && typeof e.detail === 'object' ? (
        <Stack direction="row" flexWrap="wrap" gap={0.5}>
          {Object.entries(e.detail).map(([k, v]) => (
            <Chip key={k} size="small" label={`${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`} variant="outlined" />
          ))}
        </Stack>
      ) : String(e.detail ?? '')
    ) },
  ]
  return (
    <Box>
      <ReorderableTable
        columns={columns}
        rows={entries ?? []}
        rowKey={(e) => String(e.id)}
        storageKey="access-audit-columns"
        empty={<Box sx={{ p: 2 }}>No audit entries.</Box>}
        footer={
          <Box sx={{ display: 'flex', gap: 1, mt: 2 }}>
            <Button size="small" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}>Prev</Button>
            <Button size="small" onClick={() => setOffset(offset + limit)}>Next</Button>
          </Box>
        }
      />
    </Box>
  )
}
