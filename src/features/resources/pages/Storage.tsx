import { useState } from 'react'
import {
  Box, Typography, Card, Button, Chip, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, MenuItem, IconButton, Tooltip,
  LinearProgress, Alert, Snackbar, Dialog, DialogTitle, DialogContent, DialogActions,
} from '@mui/material'
import {
  Database, Trash2, FileText, RefreshCw, Download, Eye, Filter, Info,
} from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import {
  useAdminAllResources, useAdminRestore, useAdminHardDelete, useAdminPresignedUrl,
} from '../hooks/useAdminResources'
import type { ResourceItem } from '../types'

const formatSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

const scopeLabels: Record<string, string> = {
  faculty_private: 'Private',
  college_shared: 'College',
}

const scopeColors: Record<string, 'primary' | 'secondary' | 'default'> = {
  faculty_private: 'primary',
  college_shared: 'secondary',
}

const Storage = () => {
  const [scopeFilter, setScopeFilter] = useState<string>('')
  const [activeFilter, setActiveFilter] = useState<string>('')
  const [subjectFilter, setSubjectFilter] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<ResourceItem | null>(null)
  const [previewTarget, setPreviewTarget] = useState<ResourceItem | null>(null)
  const [snack, setSnack] = useState<{ msg: string; severity: 'success' | 'error' } | null>(null)

  const params = {
    scope: scopeFilter || undefined,
    is_active: activeFilter === '' ? undefined : activeFilter === 'true',
    subject_code: subjectFilter || undefined,
  }

  const { data: resources, isLoading, refetch } = useAdminAllResources(params)
  const restoreMutation = useAdminRestore()
  const hardDeleteMutation = useAdminHardDelete()
  const presignedMutation = useAdminPresignedUrl()

  const handleRestore = async (id: string) => {
    const result = await restoreMutation.mutateAsync(id)
    if (result.success) {
      setSnack({ msg: 'Resource restored', severity: 'success' })
    } else {
      setSnack({ msg: result.error || 'Restore failed', severity: 'error' })
    }
  }

  const handleHardDelete = async () => {
    if (!deleteTarget) return
    const result = await hardDeleteMutation.mutateAsync(deleteTarget.id)
    if (result.success) {
      setSnack({ msg: 'Permanently deleted', severity: 'success' })
      setDeleteTarget(null)
    } else {
      setSnack({ msg: result.error || 'Delete failed', severity: 'error' })
    }
  }

  const handleDownload = async (resource: ResourceItem) => {
    const result = await presignedMutation.mutateAsync(resource.id)
    if (result.success && result.url) {
      window.open(result.url, '_blank')
    } else {
      setSnack({ msg: result.error || 'Failed to get URL', severity: 'error' })
    }
  }

  const activeCount = resources?.filter((r) => r.is_active).length ?? 0
  const deletedCount = resources?.filter((r) => !r.is_active).length ?? 0

  return (
    <Box>
      <Reveal as="div" delay={0.05} y={9}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 4 }}>
        <Box>
          <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 1 }}>
            <Database size={28} />
            <Typography variant="h4" sx={{ fontWeight: 700 }}>Storage</Typography>
          </Stack>
          <Typography variant="body1" color="text.secondary">
            Manage all uploaded resources across the institution. Restore or permanently delete files.
          </Typography>
        </Box>
        <Button variant="outlined" startIcon={<RefreshCw size={16} />} onClick={() => refetch()}>
          Refresh
        </Button>
      </Box>
      </Reveal>

      {/* Stats */}
      <Reveal as="div" delay={0.12} y={9}>
      <Stack direction="row" spacing={2} sx={{ mb: 3 }}>
        <Card sx={{ p: 2, flex: 1 }}>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>{resources?.length ?? 0}</Typography>
          <Typography variant="body2" color="text.secondary">Total Resources</Typography>
        </Card>
        <Card sx={{ p: 2, flex: 1 }}>
          <Typography variant="h4" sx={{ fontWeight: 700, color: 'success.main' }}>{activeCount}</Typography>
          <Typography variant="body2" color="text.secondary">Active</Typography>
        </Card>
        <Card sx={{ p: 2, flex: 1 }}>
          <Typography variant="h4" sx={{ fontWeight: 700, color: 'error.main' }}>{deletedCount}</Typography>
          <Typography variant="body2" color="text.secondary">Deleted</Typography>
        </Card>
      </Stack>
      </Reveal>

      {/* Filters */}
      <Reveal as="div" delay={0.19} y={9}>
      <Card sx={{ mb: 3, p: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ xs: 'stretch', sm: 'center' }}>
          <Filter size={18} />
          <TextField
            select label="Scope" size="small" value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value)} sx={{ minWidth: 140 }}
          >
            <MenuItem value="">All Scopes</MenuItem>
            <MenuItem value="faculty_private">Private</MenuItem>
            <MenuItem value="college_shared">College Shared</MenuItem>
          </TextField>
          <TextField
            select label="Status" size="small" value={activeFilter}
            onChange={(e) => setActiveFilter(e.target.value)} sx={{ minWidth: 140 }}
          >
            <MenuItem value="">All Status</MenuItem>
            <MenuItem value="true">Active</MenuItem>
            <MenuItem value="false">Deleted</MenuItem>
          </TextField>
          <TextField
            label="Subject Code" size="small" value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)} sx={{ minWidth: 140 }}
            placeholder="e.g. R22A0513"
          />
        </Stack>
      </Card>
      </Reveal>

      {/* Table */}
      <Reveal as="div" delay={0.26} y={9}>
      <Card>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>File</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Scope</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Subject</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Faculty</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Size</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Board</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Date</TableCell>
                <TableCell sx={{ fontWeight: 700 }} align="right">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading && (
                <TableRow>
                  <TableCell colSpan={9}><LinearProgress /></TableCell>
                </TableRow>
              )}
              {!isLoading && resources?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={9} align="center">
                    <Typography variant="body2" color="text.secondary" sx={{ py: 4 }}>
                      No resources found
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
              {resources?.map((r) => (
                <TableRow
                  key={r.id} hover
                  sx={{ opacity: r.is_active ? 1 : 0.5 }}
                >
                  <TableCell>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <FileText size={16} />
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{r.file_name}</Typography>
                    </Stack>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={scopeLabels[r.scope] || r.scope}
                      size="small" variant="outlined"
                      color={scopeColors[r.scope] || 'default'}
                    />
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>
                      {r.subject_code || '-'}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption">
                      {r.faculty_id.split('@')[0]}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption">{formatSize(r.file_size)}</Typography>
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={r.is_active ? 'Active' : 'Deleted'}
                      size="small"
                      color={r.is_active ? 'success' : 'error'}
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell>
                    <Chip
                      label={r.board_visible ? 'Visible' : 'Hidden'}
                      size="small" variant="outlined"
                      color={r.board_visible ? 'primary' : 'default'}
                    />
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption">
                      {r.created_at ? new Date(r.created_at).toLocaleDateString() : '-'}
                    </Typography>
                  </TableCell>
                  <TableCell align="right">
                    <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                      <Tooltip title="Open file">
                        <IconButton size="small" color="primary" onClick={() => handleDownload(r)}>
                          <Eye size={16} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Details">
                        <IconButton size="small" onClick={() => setPreviewTarget(r)}>
                          <Info size={16} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Download">
                        <IconButton size="small" color="primary" onClick={() => handleDownload(r)}>
                          <Download size={16} />
                        </IconButton>
                      </Tooltip>
                      {!r.is_active && (
                        <Tooltip title="Restore">
                          <IconButton size="small" color="success" onClick={() => handleRestore(r.id)}>
                            <RefreshCw size={16} />
                          </IconButton>
                        </Tooltip>
                      )}
                      <Tooltip title="Permanent Delete">
                        <IconButton size="small" color="error" onClick={() => setDeleteTarget(r)}>
                          <Trash2 size={16} />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
      </Reveal>

      {/* Preview Dialog */}
      <Dialog open={Boolean(previewTarget)} onClose={() => setPreviewTarget(null)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Resource Details</DialogTitle>
        <DialogContent dividers>
          {previewTarget && (
            <Stack spacing={2}>
              <Box><strong>File:</strong> {previewTarget.file_name}</Box>
              <Box><strong>Size:</strong> {formatSize(previewTarget.file_size)}</Box>
              <Box><strong>Type:</strong> {previewTarget.mime_type}</Box>
              <Box><strong>Scope:</strong> {scopeLabels[previewTarget.scope] || previewTarget.scope}</Box>
              <Box><strong>Subject:</strong> {previewTarget.subject_code || 'N/A'}</Box>
              <Box><strong>Faculty:</strong> {previewTarget.faculty_id}</Box>
              <Box><strong>Status:</strong> {previewTarget.is_active ? 'Active' : 'Deleted'}</Box>
              <Box><strong>Security:</strong> {previewTarget.security_status}</Box>
              <Box><strong>SHA256:</strong> <code style={{ fontSize: 11 }}>{previewTarget.sha256_hash}</code></Box>
              <Box><strong>Created:</strong> {previewTarget.created_at ? new Date(previewTarget.created_at).toLocaleString() : '-'}</Box>
            </Stack>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreviewTarget(null)}>Close</Button>
        </DialogActions>
      </Dialog>

      {/* Hard Delete Confirmation */}
      <Dialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, color: 'error.main' }}>Permanent Delete</DialogTitle>
        <DialogContent dividers>
          <Alert severity="error" sx={{ mb: 2 }}>
            This action cannot be undone. The file will be permanently removed from Cloudflare R2 storage and the database.
          </Alert>
          {deleteTarget && (
            <Box>
              <strong>{deleteTarget.file_name}</strong> ({formatSize(deleteTarget.file_size)})
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteTarget(null)}>Cancel</Button>
          <Button variant="contained" color="error" onClick={handleHardDelete}>
            Delete Permanently
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(snack)} autoHideDuration={4000}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={snack?.severity || 'info'} variant="filled" sx={{ borderRadius: 2 }}>
          {snack?.msg}
        </Alert>
      </Snackbar>
    </Box>
  )
}

export default Storage
