import { Alert, Box, Button, Chip, Grid, IconButton, MenuItem, Stack, Switch, Tooltip, Typography, alpha, useTheme } from '@mui/material'
import { useState, type ReactNode } from 'react'
import { FileText, FileUp, Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react'
import apiClient from '@config/apiClient'
import { useAdmissionEdit } from './AdmissionEditContext'
import { AdmissionEmptyState, AdmissionSectionCard, AdmissionTab, AdmissionDateField, AdmissionTextField } from './AdmissionSectionCard'
import { useAdmissionChecklist, useVerifyDocument } from '../hooks/useAdmissions'
import type { StudentDocument } from '../types'

interface Props {
  admissionId?: string
  value: StudentDocument[]
  onChange: (next: StudentDocument[]) => void
  onSave: () => void
  saving: boolean
  readOnly?: boolean
}

const DOC_TYPES = ['Birth Certificate', 'Transfer Certificate', 'Student Aadhaar', 'Passport Photo', 'Previous Report Card', 'Fee Particulars', 'Mother Aadhaar', 'Father Aadhaar', 'Others']

const EMPTY: StudentDocument = {
  received_on: null, document_title: '', doc_type: '', received_by: '', doc_location: '',
  collected_by: '', remarks: '', attachment_key: null, attachment_name: null, size_bytes: null,
  returned_on: null, returned_by: '', signature_thumb_taken: false,
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', fontSize: '0.68rem', fontWeight: 600 }}>
        {label}
      </Typography>
      <Typography variant="body2" noWrap sx={{ fontWeight: 600, fontSize: '0.8rem' }}>{children}</Typography>
    </Box>
  )
}

export default function DocumentsTab({ admissionId, value, onChange, onSave, saving, readOnly = false }: Props) {
  const theme = useTheme()
  const editState = useAdmissionEdit()
  const editing = (key: string) => Boolean(editState?.isEditing(key))
  const isDark = theme.palette.mode === 'dark'
  const checklist = useAdmissionChecklist(admissionId)
  const verifyDocument = useVerifyDocument()
  const [editorOpen, setEditorOpen] = useState(false)
  const [form, setForm] = useState<StudentDocument>(EMPTY)
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const remove = (i: number) => onChange(value.filter((_, idx) => idx !== i))

  const uploadFile = async (file: File, onDone: (meta: Partial<StudentDocument>) => void) => {
    if (!admissionId) {
      setError('Save the admission first before uploading files.')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      setError('Document must be under 10MB.')
      return
    }
    setUploading(true)
    setError(null)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const { data } = await apiClient.post(`/api/v1/admissions/${admissionId}/documents/upload`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      onDone({ attachment_key: data.attachment_key, attachment_name: data.attachment_name, size_bytes: data.size_bytes })
    } catch (err: any) {
      const msg = err?.response?.data?.detail || err?.message || 'Upload failed'
      setError(String(msg))
    } finally {
      setUploading(false)
    }
  }

  const addDoc = () => {
    if (editingIndex !== null) {
      onChange(value.map((d, i) => (i === editingIndex ? { ...form } : d)))
    } else {
      onChange([...value, { ...form }])
    }
    setForm(EMPTY)
    setEditingIndex(null)
    setEditorOpen(false)
  }

  const startEdit = (i: number) => {
    setForm({ ...value[i] })
    setEditingIndex(i)
    setEditorOpen(true)
  }

  const startAdd = () => {
    setForm(EMPTY)
    setEditingIndex(null)
    setEditorOpen(true)
  }

  return (
    <AdmissionTab title="Documents" onSave={readOnly ? undefined : onSave} saving={saving} saveLabel="Save documents">
      {error && <Alert severity="error" onClose={() => setError(null)} sx={{ borderRadius: 2 }}>{error}</Alert>}

      {admissionId && checklist.data && (
        <AdmissionSectionCard
          icon={ShieldCheck}
          title="Mandatory document checklist"
          subtitle="Approval requires every mandatory document present and verified."
          tint="#0d9488"
          editKey="documents" editArea="documents"
          action={(
            <Chip
              size="small"
              label={checklist.data.complete ? 'Complete — approval unlocked' : 'Incomplete — approval blocked'}
              sx={{
                height: 24, fontWeight: 700, fontSize: '0.68rem',
                bgcolor: checklist.data.complete ? alpha('#10b981', 0.14) : alpha('#f59e0b', 0.16),
                color: checklist.data.complete ? '#0f766e' : '#b45309',
              }}
            />
          )}
        >
          <Stack spacing={1}>
            {checklist.data.required.map((req) => (
              <Box key={req.key} sx={{
                display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap',
                px: 1.5, py: 1, borderRadius: 1.75, border: '1px solid', borderColor: 'divider',
              }}>
                <Typography variant="body2" sx={{ minWidth: 170, fontWeight: 600, flex: '1 1 170px' }}>{req.label}</Typography>
                <Chip
                  size="small"
                  label={req.present ? 'Present' : 'Missing'}
                  sx={{
                    height: 22, fontSize: '0.66rem', fontWeight: 700,
                    bgcolor: req.present ? alpha('#10b981', 0.14) : alpha('#000', isDark ? 0.18 : 0.05),
                    color: req.present ? '#0f766e' : 'text.secondary',
                  }}
                />
                <Chip
                  size="small"
                  label={req.verified ? `Verified${req.verified_by ? ` by ${req.verified_by}` : ''}` : 'Not verified'}
                  sx={{
                    height: 22, fontSize: '0.66rem', fontWeight: 700,
                    bgcolor: req.verified ? alpha('#0d9488', 0.14) : alpha('#f59e0b', 0.16),
                    color: req.verified ? '#0f766e' : '#b45309',
                  }}
                />
                <Box sx={{ flex: 1 }} />
                {req.present && req.document_id && editing('documents') && (
                  <Button
                    size="small"
                    variant="outlined"
                    disabled={verifyDocument.isPending}
                    onClick={() => verifyDocument.mutate(
                      { admissionId: admissionId as string, documentId: req.document_id as string, verified: !req.verified },
                      { onError: (e: any) => setError(String(e?.response?.data?.detail ?? 'Verify failed')) },
                    )}
                    sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
                  >
                    {req.verified ? 'Unverify' : 'Verify'}
                  </Button>
                )}
              </Box>
            ))}
          </Stack>
        </AdmissionSectionCard>
      )}

      {editorOpen && editing('documents') && (
        <AdmissionSectionCard
          icon={editingIndex !== null ? Pencil : FileUp}
          title={editingIndex !== null ? 'Edit document' : 'Add document'}
          subtitle="Record document details and upload a scanned copy if available."
          tint="#0ea5e9"
        >
          <Grid container spacing={2}>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionDateField size="small" label="Received on" value={form.received_on ?? ''} onChange={(next) => setForm({ ...form, received_on: next || null })}  readOnly={readOnly} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField
                select
                size="small"
                label="Document title"
                fullWidth
                value={form.document_title ?? ''}
                onChange={(e) => setForm({ ...form, document_title: e.target.value, doc_type: e.target.value })}
               readOnly={readOnly}>
                <MenuItem value="">Select document</MenuItem>
                {DOC_TYPES.map((d) => <MenuItem key={d} value={d}>{d}</MenuItem>)}
              </AdmissionTextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField size="small" label="Received by" fullWidth value={form.received_by ?? ''} onChange={(e) => setForm({ ...form, received_by: e.target.value })}  readOnly={readOnly} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField size="small" label="Doc location (BIN)" fullWidth value={form.doc_location ?? ''} onChange={(e) => setForm({ ...form, doc_location: e.target.value })}  readOnly={readOnly} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField size="small" label="Collected by" fullWidth value={form.collected_by ?? ''} onChange={(e) => setForm({ ...form, collected_by: e.target.value })}  readOnly={readOnly} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField size="small" label="Remarks" fullWidth value={form.remarks ?? ''} onChange={(e) => setForm({ ...form, remarks: e.target.value })}  readOnly={readOnly} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionDateField size="small" label="Returned on" value={form.returned_on ?? ''} onChange={(next) => setForm({ ...form, returned_on: next || null })}  readOnly={readOnly} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <AdmissionTextField size="small" label="Returned by" fullWidth value={form.returned_by ?? ''} onChange={(e) => setForm({ ...form, returned_by: e.target.value })}  readOnly={readOnly} />
            </Grid>
          </Grid>

          <Box sx={{ mt: 2, display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
            <Button size="small" component="label" variant="outlined" startIcon={<FileUp size={14} />} disabled={uploading || !admissionId} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}>
              {uploading ? 'Uploading...' : (form.attachment_name ? `Attached: ${form.attachment_name}` : 'Browse document')}
              <input hidden type="file" onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadFile(f, (meta) => setForm((prev) => ({ ...prev, ...meta }))) }} />
            </Button>
            <Stack direction="row" spacing={0.75} alignItems="center">
              <Switch
                size="small"
                checked={!!form.signature_thumb_taken}
                onChange={(e) => setForm({ ...form, signature_thumb_taken: e.target.checked })}
                slotProps={{ input: { 'aria-label': 'Student signature and thumb impression taken' } }}
              />
              <Typography variant="body2" color="text.secondary">Student signature &amp; thumb impression taken</Typography>
            </Stack>
          </Box>

          <Box sx={{ mt: 2, display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
            <Button size="small" onClick={() => { setEditorOpen(false); setEditingIndex(null); setForm(EMPTY) }}>Cancel</Button>
            <Button size="small" variant="contained" onClick={addDoc} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}>
              {editingIndex !== null ? 'Save document' : 'Add document'}
            </Button>
          </Box>
        </AdmissionSectionCard>
      )}

      <AdmissionSectionCard
        icon={FileText}
        title="Document files"
        subtitle={`${value.length} document${value.length === 1 ? '' : 's'} recorded`}
        tint="#8b5cf6"
        editKey="documents" editArea="documents"
        action={(!editing('documents') ? undefined : ((
          <Button size="small" variant="outlined" startIcon={<Plus size={14} />} onClick={startAdd} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}>
            Add document
          </Button>
        )))}
      >
        {value.length === 0 ? (
          <AdmissionEmptyState
            icon={FileUp}
            title="No documents yet"
            hint={readOnly ? 'No documents recorded.' : 'Add a document to track receipt, storage and return.'}
            action={(!editing('documents') ? undefined : (<Button size="small" variant="outlined" startIcon={<Plus size={14} />} onClick={startAdd} sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}>Add document</Button>))}
          />
        ) : (
          <Stack spacing={1.5}>
            {value.map((d, i) => (
              <Box key={d.id ?? i} sx={{ p: 1.5, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ mb: 1.25 }}>
                  <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
                    <Box sx={{
                      width: 28, height: 28, borderRadius: 1.5, flexShrink: 0, display: 'grid', placeItems: 'center',
                      bgcolor: alpha('#8b5cf6', isDark ? 0.22 : 0.1), color: '#8b5cf6',
                    }}>
                      <FileText size={14} />
                    </Box>
                    <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>
                      {d.document_title || 'Untitled document'}
                    </Typography>
                  </Stack>
                  <Stack direction="row" spacing={0.25}>
                    {editing('documents') && (<Tooltip title="Edit document">
                      <IconButton size="small" aria-label={`Edit document ${d.document_title || i + 1}`} onClick={() => startEdit(i)}>
                        <Pencil size={14} />
                      </IconButton>
                    </Tooltip>)}
                    {editing('documents') && (<Tooltip title="Remove document">
                      <IconButton size="small" aria-label={`Remove document ${d.document_title || i + 1}`} onClick={() => remove(i)} sx={{ color: 'text.secondary', '&:hover': { color: 'error.main' } }}>
                        <Trash2 size={14} />
                      </IconButton>
                    </Tooltip>)}
                  </Stack>
                </Stack>
                <Grid container spacing={1.5} rowSpacing={1}>
                  <Grid size={{ xs: 12, sm: 6, md: 3 }}><Detail label="Received on">{d.received_on || '—'}</Detail></Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 3 }}><Detail label="Received by">{d.received_by || '—'}</Detail></Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 3 }}><Detail label="Location">{d.doc_location || '—'}</Detail></Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 3 }}><Detail label="Collected by">{d.collected_by || '—'}</Detail></Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 3 }}><Detail label="Returned on">{d.returned_on || '—'}</Detail></Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 3 }}><Detail label="Sig / thumb">{d.signature_thumb_taken ? 'Taken' : 'Not taken'}</Detail></Grid>
                  <Grid size={{ xs: 12, sm: 6, md: 6 }}>
                    <Detail label="Attachment">
                      {d.attachment_url ? (
                        <a href={d.attachment_url} target="_blank" rel="noreferrer" style={{ color: '#0d9488' }}>
                          {d.attachment_name ?? 'View file'}
                        </a>
                      ) : (d.attachment_name || '—')}
                    </Detail>
                  </Grid>
                  {d.remarks && <Grid size={{ xs: 12 }}><Detail label="Remarks">{d.remarks}</Detail></Grid>}
                </Grid>
              </Box>
            ))}
          </Stack>
        )}
      </AdmissionSectionCard>
    </AdmissionTab>
  )
}
