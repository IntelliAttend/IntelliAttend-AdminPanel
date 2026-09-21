import { useState } from 'react'
import {
  Box, Typography, Card, Button, Chip, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, MenuItem, Dialog, DialogTitle,
  DialogContent, DialogActions, IconButton, Tooltip, LinearProgress, Alert, Snackbar,
} from '@mui/material'
import { Upload, Trash2, FileText, Copy, Smartphone, Users } from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import {
  useMyResources, useCollegeResources, useBulkUploadResource, usePresignedUrl,
  useDeleteResource, usePushToSession, usePushToSection, useCourses,
} from '../hooks/useResources'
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

const statusColors: Record<string, 'success' | 'warning' | 'default'> = {
  VERIFIED_SAFE: 'success',
  CLAMAV_DISABLED: 'warning',
  PENDING: 'warning',
}

const FacultyResources = () => {
  const [uploadOpen, setUploadOpen] = useState(false)
  const [pushOpen, setPushOpen] = useState<string | null>(null)
  const [pushTarget, setPushTarget] = useState<'session' | 'section'>('session')
  const [pushTargetId, setPushTargetId] = useState('')
  const [snack, setSnack] = useState<{ msg: string; severity: 'success' | 'error' } | null>(null)

  const { data: myResources, isLoading: myLoading } = useMyResources()
  const { data: collegeResources, isLoading: collegeLoading } = useCollegeResources()
  const presignedMutation = usePresignedUrl()
  const deleteMutation = useDeleteResource()
  const pushSessionMutation = usePushToSession()
  const pushSectionMutation = usePushToSection()

  const handleCopyUrl = async (resourceId: string) => {
    const result = await presignedMutation.mutateAsync(resourceId)
    if (result.success && result.url) {
      await navigator.clipboard.writeText(result.url)
      setSnack({ msg: 'URL copied to clipboard', severity: 'success' })
    } else {
      setSnack({ msg: result.error || 'Failed to generate URL', severity: 'error' })
    }
  }

  const handlePush = async (resourceId: string) => {
    if (!pushTargetId) return
    const result = pushTarget === 'session'
      ? await pushSessionMutation.mutateAsync({ resourceId, sessionId: pushTargetId })
      : await pushSectionMutation.mutateAsync({ resourceId, sectionId: pushTargetId })
    if (result.success) {
      setSnack({ msg: `Pushed to ${result.broadcast_count} device(s)`, severity: 'success' })
      setPushOpen(null)
      setPushTargetId('')
    } else {
      setSnack({ msg: result.error || 'Push failed', severity: 'error' })
    }
  }

  const handleDelete = async (resourceId: string) => {
    const result = await deleteMutation.mutateAsync(resourceId)
    if (result.success) {
      setSnack({ msg: 'Resource deleted', severity: 'success' })
    } else {
      setSnack({ msg: result.error || 'Delete failed', severity: 'error' })
    }
  }

  const UploadDialog = () => {
    const [files, setFiles] = useState<File[]>([])
    const [subjectCode, setSubjectCode] = useState('')
    const [uploading, setUploading] = useState(false)
    const [uploadProgress, setUploadProgress] = useState(0)
    const { data: courses } = useCourses()
    const bulkUploadMutation = useBulkUploadResource()

    const handleUpload = async () => {
      if (!files.length || !subjectCode) return
      setUploading(true)
      setUploadProgress(0)
      const results = await bulkUploadMutation.mutateAsync({
        files,
        scope: 'college_shared',
        subjectCode,
      })
      const successCount = results.filter((r) => r.success).length
      const failCount = results.length - successCount
      setUploading(false)
      if (successCount > 0) {
        setSnack({
          msg: `Uploaded ${successCount} file(s) to ${subjectCode}${failCount > 0 ? ` (${failCount} failed)` : ''}`,
          severity: 'success',
        })
      } else {
        setSnack({ msg: 'All uploads failed', severity: 'error' })
      }
      setUploadOpen(false)
      setFiles([])
      setSubjectCode('')
    }

    return (
      <Dialog open={uploadOpen} onClose={() => setUploadOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Upload College Resources</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <Alert severity="info" sx={{ borderRadius: 2 }}>
              Select a subject, then choose files. All files will be tagged as that subject's college resources.
            </Alert>
            <TextField
              select label="Subject *" size="small" value={subjectCode}
              onChange={(e) => setSubjectCode(e.target.value)}
              helperText="All uploaded files will be tagged with this subject"
            >
              <MenuItem value="">Select a subject...</MenuItem>
              {courses?.map((c) => (
                <MenuItem key={c.code} value={c.code}>
                  {c.short_name || c.code} — {c.name}
                </MenuItem>
              ))}
            </TextField>
            <Button variant="outlined" component="label" sx={{ py: 3, borderStyle: 'dashed' }}>
              <Stack alignItems="center" spacing={1}>
                <Upload size={32} />
                <Typography variant="body2">
                  {files.length > 0 ? `${files.length} file(s) selected` : 'Click to select files (bulk upload)'}
                </Typography>
                {files.length > 0 && (
                  <Stack direction="row" spacing={1} flexWrap="wrap">
                    {files.slice(0, 5).map((f, i) => (
                      <Chip key={i} label={f.name} size="small" onDelete={() => setFiles(files.filter((_, j) => j !== i))} />
                    ))}
                    {files.length > 5 && <Chip label={`+${files.length - 5} more`} size="small" />}
                  </Stack>
                )}
              </Stack>
              <input
                type="file"
                hidden
                multiple
                accept=".pdf,.ppt,.pptx,.doc,.docx,.xls,.xlsx,.txt,.csv"
                onChange={(e) => setFiles(Array.from(e.target.files || []))}
              />
            </Button>
            {uploading && (
              <Box>
                <LinearProgress variant="determinate" value={uploadProgress} sx={{ borderRadius: 1 }} />
                <Typography variant="caption" color="text.secondary">Uploading {files.length} files...</Typography>
              </Box>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setUploadOpen(false); setFiles([]); setSubjectCode('') }}>Cancel</Button>
          <Button variant="contained" onClick={handleUpload} disabled={!files.length || !subjectCode || uploading}>
            {uploading ? 'Uploading...' : `Upload ${files.length} File(s)`}
          </Button>
        </DialogActions>
      </Dialog>
    )
  }

  const ResourceTable = ({
    resources, isLoading, title, scope,
  }: {
    resources?: ResourceItem[]; isLoading: boolean; title: string; scope: string
  }) => (
    <Card sx={{ mb: 3 }}>
      <Box sx={{ p: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h6" sx={{ fontWeight: 700 }}>{title}</Typography>
        <Chip label={scopeLabels[scope] || scope} size="small" variant="outlined" />
      </Box>
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 700 }}>File</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Type</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Size</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Date</TableCell>
              <TableCell sx={{ fontWeight: 700 }} align="right">Actions</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading && (
              <TableRow>
                <TableCell colSpan={6}><LinearProgress /></TableCell>
              </TableRow>
            )}
            {!isLoading && resources?.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} align="center">
                  <Typography variant="body2" color="text.secondary" sx={{ py: 4 }}>
                    No resources yet
                  </Typography>
                </TableCell>
              </TableRow>
            )}
            {resources?.map((r) => (
              <TableRow key={r.id} hover>
                <TableCell>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <FileText size={16} />
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{r.file_name}</Typography>
                  </Stack>
                </TableCell>
                <TableCell><Typography variant="caption">{r.mime_type}</Typography></TableCell>
                <TableCell><Typography variant="caption">{formatSize(r.file_size)}</Typography></TableCell>
                <TableCell>
                  <Chip
                    label={r.security_status}
                    size="small"
                    color={statusColors[r.security_status] || 'default'}
                    variant="outlined"
                  />
                </TableCell>
                <TableCell>
                  <Typography variant="caption">
                    {r.created_at ? new Date(r.created_at).toLocaleDateString() : '-'}
                  </Typography>
                </TableCell>
                <TableCell align="right">
                  <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                    <Tooltip title="Copy download URL">
                      <IconButton size="small" onClick={() => handleCopyUrl(r.id)}>
                        <Copy size={16} />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Push to SmartBoard">
                      <IconButton size="small" color="primary" onClick={() => setPushOpen(r.id)}>
                        <Smartphone size={16} />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Delete">
                      <IconButton size="small" color="error" onClick={() => handleDelete(r.id)}>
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
  )

  return (
    <Box>
      <Reveal as="div" delay={0.05} y={9}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 4 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>Resources</Typography>
          <Typography variant="body1" color="text.secondary">
            Upload teaching materials and push them to SmartBoards in real time.
          </Typography>
        </Box>
        <Button variant="contained" startIcon={<Upload size={18} />} onClick={() => setUploadOpen(true)}>
          Upload Resource
        </Button>
      </Box>
      </Reveal>

      <Reveal as="div" delay={0.12} y={9}>
      <ResourceTable
        resources={myResources}
        isLoading={myLoading}
        title="My Private Resources"
        scope="faculty_private"
      />
      </Reveal>
      <Reveal as="div" delay={0.19} y={9}>
      <ResourceTable
        resources={collegeResources}
        isLoading={collegeLoading}
        title="College Shared Resources"
        scope="college_shared"
      />
      </Reveal>

      <UploadDialog />

      {/* Push Dialog */}
      <Dialog open={Boolean(pushOpen)} onClose={() => { setPushOpen(null); setPushTargetId('') }} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Push Resource to SmartBoard</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              select label="Target" size="small" value={pushTarget}
              onChange={(e) => setPushTarget(e.target.value as 'session' | 'section')}
            >
              <MenuItem value="session">
                <Stack direction="row" spacing={1} alignItems="center">
                  <Smartphone size={16} /><span>Active Session</span>
                </Stack>
              </MenuItem>
              <MenuItem value="section">
                <Stack direction="row" spacing={1} alignItems="center">
                  <Users size={16} /><span>Section</span>
                </Stack>
              </MenuItem>
            </TextField>
            <TextField
              label={pushTarget === 'session' ? 'Session ID' : 'Section ID'}
              size="small" value={pushTargetId}
              onChange={(e) => setPushTargetId(e.target.value)}
              placeholder={pushTarget === 'session' ? 'e.g. 550e8400-e29b-...' : 'e.g. SEC-A1'}
              helperText="Enter the ID from the Sessions page"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setPushOpen(null); setPushTargetId('') }}>Cancel</Button>
          <Button variant="contained" onClick={() => pushOpen && handlePush(pushOpen)} disabled={!pushTargetId}>
            Push to Board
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

export default FacultyResources
