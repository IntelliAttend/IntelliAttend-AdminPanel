import React, { useState } from 'react'
import {
  Alert, Box, Button, Card, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  MenuItem, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  TextField, Typography, alpha, useTheme,
} from '@mui/material'
import { Plus } from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import {
  useAuthorityDocumentAction, useAuthorityDocuments, useCreateAuthorityDocument,
  type AuthorityDocument, type AuthorityDocumentPayload,
} from '@hooks/useApi'

const today = new Date().toISOString().slice(0, 10)
const types = ['holiday', 'exam_series', 'timetable', 'substitute', 'event', 'fee_schedule', 'result', 'other']
const channels = ['whatsapp', 'email', 'portal', 'manual', 'pdf']

const emptyForm: AuthorityDocumentPayload = {
  document_type: 'exam_series', title: '', declared_on: today, source_channel: 'whatsapp',
  source_ref: '', effective_from: '', effective_to: '', notes: '',
}

const AuthorityDocuments: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const brand = '#0d9488'

  const [open, setOpen] = useState(false)
  const [form, setForm] = useState<AuthorityDocumentPayload>(emptyForm)
  const [fileHash, setFileHash] = useState('')
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')

  const { data: documents = [] } = useAuthorityDocuments()
  const createMutation = useCreateAuthorityDocument()
  const validateMutation = useAuthorityDocumentAction('validate')
  const publishMutation = useAuthorityDocumentAction('publish')
  const rejectMutation = useAuthorityDocumentAction('reject')

  const setField = (field: keyof AuthorityDocumentPayload, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }))

  const onFile = async (file?: File) => {
    if (!file) return
    const buffer = await file.arrayBuffer()
    const digest = await crypto.subtle.digest('SHA-256', buffer)
    setFileHash(Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join(''))
    setFileName(file.name)
    setForm((prev) => ({ ...prev, source_ref: prev.source_ref || file.name }))
  }

  const save = async () => {
    setError('')
    if (!form.title?.trim()) { setError('Title is required'); return }
    try {
      await createMutation.mutateAsync({
        ...form,
        file_hash: fileHash || null,
        effective_from: form.effective_from || null,
        effective_to: form.effective_to || null,
      })
      setOpen(false)
      setForm({ ...emptyForm })
      setFileHash('')
      setFileName('')
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to record notice')
    }
  }

  const act = async (mutation: typeof validateMutation, doc: AuthorityDocument) => {
    setError('')
    try {
      await mutation.mutateAsync({ id: doc.id })
    } catch (err: any) {
      setError(err?.response?.data?.detail || `Failed to ${doc.id}`)
    }
  }

  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Reveal as="div" delay={0.05} y={9}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700 }}>Authority Documents</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.84rem' }}>
              Official notices enter as documents. Publishing is blocked until clash checks pass.
            </Typography>
          </Box>
          <Button variant="contained" startIcon={<Plus size={14} />} onClick={() => setOpen(true)}
            sx={{ textTransform: 'none', borderRadius: 2, bgcolor: brand, '&:hover': { bgcolor: '#0f766e' } }}>
            Record notice
          </Button>
        </Box>
      </Reveal>

      {error && <Alert severity="error" sx={{ fontSize: '0.78rem' }}>{error}</Alert>}

      <Reveal as="div" delay={0.09} y={9}>
        <Card sx={{ borderRadius: 2.5, border: `1px solid ${border}`, bgcolor: isDark ? '#121212' : '#fff', overflow: 'hidden' }}>
          {documents.length === 0 ? (
            <Box sx={{ p: 5, textAlign: 'center', color: 'text.secondary' }}>
              <Typography sx={{ fontSize: '0.82rem' }}>No authority documents recorded yet.</Typography>
            </Box>
          ) : (
            <TableContainer>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>NOTICE</TableCell>
                    <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>SOURCE</TableCell>
                    <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>STATUS</TableCell>
                    <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary' }}>ACTION</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {documents.map((doc) => (
                    <TableRow key={doc.id} hover>
                      <TableCell>
                        <Typography sx={{ fontSize: '0.8rem', fontWeight: 600 }}>{doc.title}</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.66rem' }}>
                          {doc.document_type} · {doc.declared_on} · v{doc.version_no}
                          {doc.supersedes_id ? ` · supersedes #${doc.supersedes_id}` : ''}
                        </Typography>
                      </TableCell>
                      <TableCell sx={{ fontSize: '0.74rem' }}>
                        {doc.source_channel}
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                          {doc.source_ref || doc.file_hash?.slice(0, 10) || '—'}
                        </Typography>
                      </TableCell>
                      <TableCell>
                        <Chip size="small" label={doc.status} sx={{ fontSize: '0.62rem', height: 20, bgcolor: alpha(brand, 0.12), color: brand }} />
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                          {doc.status === 'received' && (
                            <Button size="small" onClick={() => act(validateMutation, doc)} sx={{ fontSize: '0.68rem' }}>Validate</Button>
                          )}
                          {(doc.status === 'received' || doc.status === 'validated') && (
                            <Button size="small" variant="contained" onClick={() => act(publishMutation, doc)} sx={{ fontSize: '0.68rem', bgcolor: brand }}>Publish</Button>
                          )}
                          {doc.status !== 'published' && doc.status !== 'superseded' && (
                            <Button size="small" color="error" onClick={() => act(rejectMutation, doc)} sx={{ fontSize: '0.68rem' }}>Reject</Button>
                          )}
                        </Box>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Card>
      </Reveal>

      <Dialog aria-labelledby="dialog-title-1" open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle id="dialog-title-1" sx={{ fontSize: '0.95rem', fontWeight: 600 }}>Record official notice</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ mt: 1 }}>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField select label="Type" value={form.document_type} onChange={(e) => setField('document_type', e.target.value)} fullWidth size="small">
                {types.map((t) => <MenuItem key={t} value={t}>{t}</MenuItem>)}
              </TextField>
              <TextField select label="Channel" value={form.source_channel} onChange={(e) => setField('source_channel', e.target.value)} fullWidth size="small">
                {channels.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
              </TextField>
            </Box>
            <TextField label="Title" value={form.title} onChange={(e) => setField('title', e.target.value)} fullWidth size="small" />
            <Box sx={{ display: 'flex', gap: 1 }}>
              <TextField label="Declared on" type="date" value={form.declared_on} onChange={(e) => setField('declared_on', e.target.value)} fullWidth size="small" InputLabelProps={{ shrink: true }} />
              <TextField label="Effective from" type="date" value={form.effective_from || ''} onChange={(e) => setField('effective_from', e.target.value)} fullWidth size="small" InputLabelProps={{ shrink: true }} />
              <TextField label="Effective to" type="date" value={form.effective_to || ''} onChange={(e) => setField('effective_to', e.target.value)} fullWidth size="small" InputLabelProps={{ shrink: true }} />
            </Box>
            <TextField label="Source reference" value={form.source_ref || ''} onChange={(e) => setField('source_ref', e.target.value)} fullWidth size="small" />
            <Button variant="outlined" component="label" sx={{ textTransform: 'none', fontSize: '0.78rem' }}>
              {fileName || 'Attach notice file (SHA-256 recorded)'}
              <input hidden type="file" onChange={(e) => onFile(e.target.files?.[0])} />
            </Button>
            {fileHash && <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace', fontSize: '0.62rem' }}>{fileHash}</Typography>}
            <TextField label="Notes" value={form.notes || ''} onChange={(e) => setField('notes', e.target.value)} fullWidth size="small" multiline minRows={2} />
            {error && <Alert severity="error" sx={{ fontSize: '0.76rem' }}>{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)} sx={{ fontSize: '0.78rem' }}>Cancel</Button>
          <Button variant="contained" onClick={save} disabled={createMutation.isPending} sx={{ fontSize: '0.78rem', bgcolor: brand }}>Record</Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

export default AuthorityDocuments
