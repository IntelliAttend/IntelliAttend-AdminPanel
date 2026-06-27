import { useState } from 'react'
import { Box, Typography, Card, Button, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Dialog, DialogTitle, DialogContent, DialogActions, IconButton, Tooltip, TextField, MenuItem, Snackbar, Alert, LinearProgress } from '@mui/material'
import { Upload, Trash2, FileText, Copy, Smartphone, CheckCircle2, XCircle } from 'lucide-react'
import { useFacultyResources, useFacultyCollegeResources, useFacultyUploadResource, useFacultyDeleteResource, useFacultyPresignedUrl, useFacultyPushToSession, useFacultyPushToSection } from '../hooks/useFaculty'
import type { ResourceItem } from '../types'

const formatSize = (b: number) => b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(1)} MB`

interface ResourceTableProps {
  data?: ResourceItem[]
  loading: boolean
  title: string
  onCopyUrl: (id: string) => void
  onPush: (id: string) => void
  onDelete: (id: string) => void
}

const ResourceTable = ({ data, loading, title, onCopyUrl, onPush, onDelete }: ResourceTableProps) => (
  <Card sx={{ mb: 3 }}>
    <Typography variant="h6" sx={{ fontWeight: 700, p: 2 }}>{title}</Typography>
    <TableContainer>
      <Table>
        <TableHead>
          <TableRow><TableCell sx={{ fontWeight: 700 }}>File</TableCell><TableCell sx={{ fontWeight: 700 }}>Type</TableCell><TableCell sx={{ fontWeight: 700 }}>Size</TableCell><TableCell sx={{ fontWeight: 700 }}>Date</TableCell><TableCell sx={{ fontWeight: 700 }} align="right">Actions</TableCell></TableRow>
        </TableHead>
        <TableBody>
          {loading && <TableRow><TableCell colSpan={5}><LinearProgress /></TableCell></TableRow>}
          {!loading && (!data || data.length === 0) && <TableRow><TableCell colSpan={5} align="center"><Typography variant="body2" color="text.secondary" sx={{ py: 4 }}>No resources yet</Typography></TableCell></TableRow>}
          {data?.map((r) => (
            <TableRow key={r.id} hover>
              <TableCell><Stack direction="row" spacing={1} alignItems="center"><FileText size={16} /><Typography variant="body2" sx={{ fontWeight: 600 }}>{r.file_name}</Typography></Stack></TableCell>
              <TableCell><Typography variant="caption">{r.mime_type}</Typography></TableCell>
              <TableCell><Typography variant="caption">{formatSize(r.file_size)}</Typography></TableCell>
              <TableCell><Typography variant="caption">{r.created_at ? new Date(r.created_at).toLocaleDateString() : '-'}</Typography></TableCell>
              <TableCell align="right">
                <Stack direction="row" spacing={0.5} justifyContent="flex-end">
                  <Tooltip title="Copy URL"><IconButton size="small" onClick={() => onCopyUrl(r.id)}><Copy size={16} /></IconButton></Tooltip>
                  <Tooltip title="Push to Board"><IconButton size="small" color="primary" onClick={() => onPush(r.id)}><Smartphone size={16} /></IconButton></Tooltip>
                  <Tooltip title="Delete"><IconButton size="small" color="error" onClick={() => onDelete(r.id)}><Trash2 size={16} /></IconButton></Tooltip>
                </Stack>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  </Card>
)

const FacultyResources = () => {
  const [uploadOpen, setUploadOpen] = useState(false)
  const [pushOpen, setPushOpen] = useState<string | null>(null)
  const [pushTargetId, setPushTargetId] = useState('')
  const [pushToSession, setPushToSession] = useState(true)
  const [snack, setSnack] = useState<{ msg: string; severity: 'success' | 'error' } | null>(null)

  const { data: myResources, isLoading: myLoading } = useFacultyResources('faculty_private')
  const { data: collegeResources, isLoading: collegeLoading } = useFacultyCollegeResources()
  const uploadMutation = useFacultyUploadResource()
  const deleteMutation = useFacultyDeleteResource()
  const presignedMutation = useFacultyPresignedUrl()
  const pushSessionMutation = useFacultyPushToSession()
  const pushSectionMutation = useFacultyPushToSection()

  const handleCopyUrl = async (id: string) => {
    const r = await presignedMutation.mutateAsync(id)
    if (r.success && r.url) { await navigator.clipboard.writeText(r.url); setSnack({ msg: 'URL copied', severity: 'success' }) }
    else setSnack({ msg: r.error || 'Failed', severity: 'error' })
  }

  const handlePush = async (resourceId: string) => {
    if (!pushTargetId) return
    const r = pushToSession
      ? await pushSessionMutation.mutateAsync({ resourceId, sessionId: pushTargetId })
      : await pushSectionMutation.mutateAsync({ resourceId, sectionId: pushTargetId })
    if (r.success) { setSnack({ msg: `Pushed to ${r.broadcast_count} device(s)`, severity: 'success' }); setPushOpen(null); setPushTargetId('') }
    else setSnack({ msg: r.error || 'Push failed', severity: 'error' })
  }

  const handleDelete = async (id: string) => {
    const d = await deleteMutation.mutateAsync(id)
    setSnack({ msg: d.success ? 'Deleted' : d.error || 'Failed', severity: d.success ? 'success' : 'error' })
  }

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 4 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>My Resources</Typography>
          <Typography variant="body1" color="text.secondary">Upload materials and push them to your SmartBoard.</Typography>
        </Box>
        <Button variant="contained" startIcon={<Upload size={18} />} onClick={() => setUploadOpen(true)}>Upload</Button>
      </Box>

      <ResourceTable data={myResources} loading={myLoading} title="My Private Resources" onCopyUrl={handleCopyUrl} onPush={(id) => setPushOpen(id)} onDelete={handleDelete} />
      <ResourceTable data={collegeResources} loading={collegeLoading} title="College Shared Resources" onCopyUrl={handleCopyUrl} onPush={(id) => setPushOpen(id)} onDelete={handleDelete} />

      <Dialog open={uploadOpen} onClose={() => setUploadOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Upload Resource</DialogTitle>
        <UploadForm onClose={() => setUploadOpen(false)} onSnack={setSnack} uploadMutation={uploadMutation} />
      </Dialog>

      <Dialog open={Boolean(pushOpen)} onClose={() => { setPushOpen(null); setPushTargetId('') }} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Push to SmartBoard</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField select label="Target" size="small" value={pushToSession ? 'session' : 'section'} onChange={(e) => setPushToSession(e.target.value === 'session')}>
              <MenuItem value="session">Active Session</MenuItem>
              <MenuItem value="section">Section</MenuItem>
            </TextField>
            <TextField label={pushToSession ? 'Session ID' : 'Section ID'} size="small" value={pushTargetId} onChange={(e) => setPushTargetId(e.target.value)} placeholder={pushToSession ? 'e.g. 550e8400-...' : 'e.g. SEC-A1'} />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => { setPushOpen(null); setPushTargetId('') }}>Cancel</Button>
          <Button variant="contained" onClick={() => pushOpen && handlePush(pushOpen)} disabled={!pushTargetId}>Push</Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={Boolean(snack)} autoHideDuration={4000} onClose={() => setSnack(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity={snack?.severity || 'info'} variant="filled" sx={{ borderRadius: 2 }}>{snack?.msg}</Alert>
      </Snackbar>
    </Box>
  )
}

const UploadForm = ({ onClose, onSnack, uploadMutation }: { onClose: () => void; onSnack: (s: { msg: string; severity: 'success' | 'error' } | null) => void; uploadMutation: ReturnType<typeof useFacultyUploadResource> }) => {
  const [file, setFile] = useState<File | null>(null)
  const [scope, setScope] = useState('college_shared')
  const [allowedSections, setAllowedSections] = useState('')
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [status, setStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle')
  const [errorMsg, setErrorMsg] = useState('')

  const handleUpload = async () => {
    if (!file) return
    setProgress(0)
    setStatus('uploading')
    setUploading(true)
    const r = await uploadMutation.mutateAsync({
      file,
      scope,
      allowedSections: scope === 'college_shared' ? allowedSections : undefined,
      onProgress: setProgress,
    })
    setUploading(false)
    if (r.success) {
      setStatus('success')
      onSnack({ msg: `Uploaded${r.dedup ? ' (dedup)' : ''}`, severity: 'success' })
      setTimeout(() => onClose(), 1500)
    } else {
      setStatus('error')
      setErrorMsg(r.error || 'Upload failed')
    }
  }

  return (
    <>
      <DialogContent dividers>
        <Stack spacing={2} sx={{ pt: 1 }}>
          {status === 'success' ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              <CheckCircle2 size={48} color="#22c55e" />
              <Typography variant="h6" sx={{ fontWeight: 700, mt: 2 }}>Uploaded Successfully</Typography>
              <Typography variant="body2" color="text.secondary">{file?.name}</Typography>
            </Box>
          ) : status === 'error' ? (
            <Box sx={{ textAlign: 'center', py: 4 }}>
              <XCircle size={48} color="#ef4444" />
              <Typography variant="h6" sx={{ fontWeight: 700, mt: 2, color: 'error.main' }}>Upload Failed</Typography>
              <Typography variant="body2" color="text.secondary">{errorMsg}</Typography>
            </Box>
          ) : (
            <>
              <Button variant="outlined" component="label" sx={{ py: 3, borderStyle: 'dashed' }} disabled={status === 'uploading'}>
                <Stack alignItems="center" spacing={1}><Upload size={32} /><Typography variant="body2">{file ? file.name : 'Select file'}</Typography></Stack>
                <input type="file" hidden accept=".pdf,.ppt,.pptx,.doc,.docx,.xls,.xlsx,.txt,.csv" onChange={(e) => setFile(e.target.files?.[0] || null)} disabled={status === 'uploading'} />
              </Button>
              <TextField select label="Scope" size="small" value={scope} onChange={(e) => setScope(e.target.value)} disabled={status === 'uploading'}>
                <MenuItem value="faculty_private">Faculty Private</MenuItem>
                <MenuItem value="college_shared">College Shared</MenuItem>
              </TextField>
              {scope === 'college_shared' && <TextField label="Allowed Sections" size="small" value={allowedSections} onChange={(e) => setAllowedSections(e.target.value)} disabled={status === 'uploading'} helperText="Comma-separated section IDs" />}
              {status === 'uploading' && (
                <Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                    <Typography variant="caption" color="text.secondary">Uploading...</Typography>
                    <Typography variant="caption" fontWeight={700}>{progress}%</Typography>
                  </Box>
                  <LinearProgress variant="determinate" value={progress} sx={{ borderRadius: 1, height: 8 }} />
                </Box>
              )}
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        {status === 'error' ? (
          <Button variant="contained" onClick={() => setStatus('idle')}>Try Again</Button>
        ) : status === 'success' ? null : (
          <>
            <Button onClick={onClose} disabled={status === 'uploading'}>Cancel</Button>
            <Button variant="contained" onClick={handleUpload} disabled={!file || status === 'uploading'}>{status === 'uploading' ? `${progress}%` : 'Upload'}</Button>
          </>
        )}
        <Button onClick={onClose} sx={status === 'success' ? { mx: 'auto' } : undefined}>Close</Button>
      </DialogActions>
    </>
  )
}

export default FacultyResources
