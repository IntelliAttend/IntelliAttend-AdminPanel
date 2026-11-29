/**
 * Cloudflare R2 operator view.
 *
 * Read-only on purpose: the backend is the only holder of R2 credentials and
 * every action here resolves to a super-admin-gated API call.
 */
import { useState } from 'react'
import {
  Alert, Box, Button, Chip, Stack, Table, TableBody, TableCell,
  TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material'
import { RefreshCw } from 'lucide-react'
import { useR2Objects, useR2Presigned, useR2Status } from '../api/usePlatform'
import { EmptyState, ErrorState, InlineLoader, PageHeader, Panel } from '../ui'

const humanBytes = (bytes: number): string => {
  if (!Number.isFinite(bytes) || bytes < 0) return '—'
  if (bytes < 1024) return `${bytes} B`
  const units = ['KB', 'MB', 'GB', 'TB']
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  return `${value.toFixed(1)} ${units[unit]}`
}

const when = (value: string | null): string => {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleString()
}

const statusColor = (status: string | undefined) =>
  status === 'ok' ? 'success' : status === 'error' ? 'error' : 'warning'

export default function R2StorageScreen() {
  const [draftPrefix, setDraftPrefix] = useState('')
  const [prefix, setPrefix] = useState('')
  const [tokens, setTokens] = useState<Array<string | null>>([null])
  const [notice, setNotice] = useState<string | null>(null)
  const token = tokens[tokens.length - 1]

  const status = useR2Status()
  const objects = useR2Objects(prefix, token)
  const presigned = useR2Presigned()

  const openObject = (key: string) => {
    setNotice(null)
    presigned.mutate(key, {
      onSuccess: (result) => {
        window.open(result.url, '_blank', 'noopener,noreferrer')
      },
      onError: () => setNotice('Could not create a download link for this object.'),
    })
  }

  const applyPrefix = () => {
    setPrefix(draftPrefix.trim())
    setTokens([null])
  }

  return (
    <Box>
      <PageHeader
        title="Cloudflare R2"
        breadcrumb="Infrastructure / Platform"
        subtitle="Object storage health and bucket inventory. Credentials stay on the server; downloads use short-lived links."
        actions={
          <Button
            size="small"
            variant="outlined"
            startIcon={<RefreshCw size={16} />}
            onClick={() => { void status.refetch(); void objects.refetch() }}
          >
            Refresh
          </Button>
        }
      />

      {notice && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setNotice(null)}>{notice}</Alert>}

      <Panel title="Connection" subtitle={status.data ? `Bucket: ${status.data.bucket}` : undefined} sx={{ mb: 2 }}>
        {status.isPending && <InlineLoader label="Checking object storage…" />}
        {status.isError && <ErrorState message="Could not read the R2 health check." onRetry={() => void status.refetch()} />}
        {status.data && (
          <Stack spacing={1}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Chip
                size="small"
                variant="outlined"
                color={statusColor(status.data.status)}
                label={status.data.status}
              />
              <Typography variant="body2" color="text.secondary">
                {status.data.configured ? 'Configured' : 'Not configured — uploads degrade locally'}
              </Typography>
            </Stack>
            {status.data.error_code && (
              <Typography variant="caption" color="error">{status.data.error_code}</Typography>
            )}
            <Typography variant="caption" color="text.secondary">
              Checked {when(status.data.checked_at)}
            </Typography>
          </Stack>
        )}
      </Panel>

      <Panel
        title="Objects"
        subtitle="Read-only inventory. Use a link to inspect an object."
        actions={
          <Stack direction="row" spacing={1}>
            <TextField
              size="small"
              placeholder="Prefix, e.g. mrcet_001/"
              value={draftPrefix}
              onChange={(event) => setDraftPrefix(event.target.value)}
              onKeyDown={(event) => { if (event.key === 'Enter') applyPrefix() }}
              aria-label="Object key prefix"
            />
            <Button size="small" variant="contained" onClick={applyPrefix}>Filter</Button>
          </Stack>
        }
      >
        {objects.isPending && <InlineLoader label="Listing objects…" />}
        {objects.isError && <ErrorState message="Could not list objects." onRetry={() => void objects.refetch()} />}
        {objects.data && !objects.data.available && (
          <Alert severity="warning">
            Object storage is unavailable{objects.data.error_code ? ` (${objects.data.error_code})` : ''}.
          </Alert>
        )}
        {objects.data?.available && objects.data.items.length === 0 && (
          <EmptyState title="No objects" message="No objects match this prefix." />
        )}
        {objects.data && objects.data.items.length > 0 && (
          <>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Key</TableCell>
                  <TableCell align="right">Size</TableCell>
                  <TableCell>Modified</TableCell>
                  <TableCell align="right">Action</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {objects.data.items.map((object) => (
                  <TableRow key={object.key} hover>
                    <TableCell sx={{ fontFamily: 'monospace', wordBreak: 'break-all' }}>{object.key}</TableCell>
                    <TableCell align="right">{humanBytes(object.size)}</TableCell>
                    <TableCell>{when(object.last_modified)}</TableCell>
                    <TableCell align="right">
                      <Tooltip title="Open with a short-lived signed link">
                        <span>
                          <Button
                            size="small"
                            onClick={() => openObject(object.key)}
                            disabled={presigned.isPending}
                          >
                            Open
                          </Button>
                        </span>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Stack direction="row" spacing={1} sx={{ mt: 2 }}>
              <Button
                size="small"
                disabled={tokens.length === 1}
                onClick={() => setTokens((current) => current.slice(0, -1))}
              >
                Previous
              </Button>
              <Typography variant="caption" color="text.secondary" sx={{ alignSelf: 'center' }}>
                Page {tokens.length}
              </Typography>
              <Button
                size="small"
                disabled={!objects.data.truncated || !objects.data.next_token}
                onClick={() => {
                  const next = objects.data?.next_token
                  if (next) setTokens((current) => [...current, next])
                }}
              >
                Next
              </Button>
            </Stack>
          </>
        )}
      </Panel>
    </Box>
  )
}
