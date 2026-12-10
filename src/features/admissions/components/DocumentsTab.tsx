import { Alert, Box, Button, Card, Chip, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography } from '@mui/material'
import { useState } from 'react'
import apiClient from '@config/apiClient'
import { useAdmissionChecklist, useVerifyDocument } from '../hooks/useAdmissions'
import type { StudentDocument } from '../types'

interface Props {
  admissionId?: string
  value: StudentDocument[]
  onChange: (next: StudentDocument[]) => void
  onSave: () => void
  saving: boolean
}

const DOC_TYPES = ['Birth Certificate', 'Transfer Certificate', 'Student Aadhaar', 'Passport Photo', 'Previous Report Card', 'Fee Particulars', 'Mother Aadhaar', 'Father Aadhaar', 'Others']

const EMPTY: StudentDocument = {
  received_on: null, document_title: '', doc_type: '', received_by: '', doc_location: '',
  collected_by: '', remarks: '', attachment_key: null, attachment_name: null, size_bytes: null,
  returned_on: null, returned_by: '', signature_thumb_taken: false,
}

export default function DocumentsTab({ admissionId, value, onChange, onSave, saving }: Props) {
  const checklist = useAdmissionChecklist(admissionId)
  const verifyDocument = useVerifyDocument()
  const [dialogOpen, setDialogOpen] = useState(false)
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
    setDialogOpen(false)
  }

  const startEdit = (i: number) => {
    setForm({ ...value[i] })
    setEditingIndex(i)
    setDialogOpen(true)
  }

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Documents</Typography>

      {admissionId && checklist.data && (
        <Card variant="outlined" sx={{ p: 2, mb: 3 }}>
          <Stack direction="row" alignItems="center" spacing={1} sx={{ mb: 1 }}>
            <Typography variant="subtitle2" fontWeight={700}>Mandatory document checklist</Typography>
            <Chip size="small" color={checklist.data.complete ? 'success' : 'warning'}
              label={checklist.data.complete ? 'Complete — approval unlocked' : 'Incomplete — approval blocked'} />
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
            Reflects saved documents. Approval requires every mandatory document present and verified.
          </Typography>
          <Stack spacing={0.75}>
            {checklist.data.required.map((req) => (
              <Stack key={req.key} direction="row" spacing={1} alignItems="center" flexWrap="wrap">
                <Typography variant="body2" sx={{ minWidth: 180 }}>{req.label}</Typography>
                <Chip size="small" color={req.present ? 'success' : 'default'} label={req.present ? 'Present' : 'Missing'} />
                <Chip size="small" color={req.verified ? 'success' : 'warning'} label={req.verified ? `Verified${req.verified_by ? ` by ${req.verified_by}` : ''}` : 'Not verified'} />
                <Box sx={{ flex: 1 }} />
                {req.present && req.document_id && (
                  <Button size="small" variant="outlined" disabled={verifyDocument.isPending}
                    onClick={() => verifyDocument.mutate(
                      { admissionId: admissionId as string, documentId: req.document_id as string, verified: !req.verified },
                      { onError: (e: any) => setError(String(e?.response?.data?.detail ?? 'Verify failed')) },
                    )}>
                    {req.verified ? 'Unverify' : 'Verify'}
                  </Button>
                )}
              </Stack>
            ))}
          </Stack>
        </Card>
      )}

      {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
      <Box sx={{ mb: 2, display: 'flex', justifyContent: 'flex-end', gap: 1 }}>
        <Button variant="contained" size="small" onClick={() => { setForm(EMPTY); setEditingIndex(null); setDialogOpen(true) }}>Add document</Button>
        <Button variant="outlined" size="small" onClick={onSave} disabled={saving}>{saving ? 'Saving...' : 'Save documents'}</Button>
      </Box>

      {dialogOpen && (
        <Card sx={{ p: 3, mb: 3 }}>
          <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 2 }}>{editingIndex !== null ? 'Edit document' : 'Manage document'}</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 1.5 }}>
            <TextField size="small" label="Received on" type="date" value={form.received_on ?? ''} onChange={(e) => setForm({ ...form, received_on: e.target.value || null })} InputLabelProps={{ shrink: true }} />
            <TextField size="small" select label="Document title" SelectProps={{ native: true }} value={form.document_title ?? ''} onChange={(e) => setForm({ ...form, document_title: e.target.value, doc_type: e.target.value })}>
              <option value="">Select</option>
              {DOC_TYPES.map((d) => <option key={d} value={d}>{d}</option>)}
            </TextField>
            <TextField size="small" label="Received by" value={form.received_by ?? ''} onChange={(e) => setForm({ ...form, received_by: e.target.value })} />
            <TextField size="small" label="Doc location (BIN)" value={form.doc_location ?? ''} onChange={(e) => setForm({ ...form, doc_location: e.target.value })} />
            <TextField size="small" label="Collected by" value={form.collected_by ?? ''} onChange={(e) => setForm({ ...form, collected_by: e.target.value })} />
            <TextField size="small" label="Remarks" value={form.remarks ?? ''} onChange={(e) => setForm({ ...form, remarks: e.target.value })} />
            <TextField size="small" label="Returned on" type="date" value={form.returned_on ?? ''} onChange={(e) => setForm({ ...form, returned_on: e.target.value || null })} InputLabelProps={{ shrink: true }} />
            <TextField size="small" label="Returned by" value={form.returned_by ?? ''} onChange={(e) => setForm({ ...form, returned_by: e.target.value })} />
          </Box>
          <Box sx={{ mt: 2, display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
            <Button size="small" component="label" variant="outlined" disabled={uploading || !admissionId}>
              {uploading ? 'Uploading...' : (form.attachment_name ? `Attached: ${form.attachment_name}` : 'Browse document')}
              <input hidden type="file" onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadFile(f, (meta) => setForm((prev) => ({ ...prev, ...meta }))) }} />
            </Button>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <input type="checkbox" checked={!!form.signature_thumb_taken} onChange={(e) => setForm({ ...form, signature_thumb_taken: e.target.checked })} />
              <Typography variant="body2">Have you taken the student's signature and Thumb Impression</Typography>
            </label>
          </Box>
          <Box sx={{ mt: 2, display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
            <Button size="small" onClick={() => { setDialogOpen(false); setEditingIndex(null); setForm(EMPTY) }}>Cancel</Button>
            <Button size="small" variant="contained" onClick={addDoc}>{editingIndex !== null ? 'Save' : 'OK'}</Button>
          </Box>
        </Card>
      )}

      <Card>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Received on</TableCell>
              <TableCell>Document title</TableCell>
              <TableCell>Received by</TableCell>
              <TableCell>Doc location</TableCell>
              <TableCell>Collected by</TableCell>
              <TableCell>Attachment</TableCell>
              <TableCell>Returned on</TableCell>
              <TableCell>Sig/Thumb</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {value.length === 0 ? (
              <TableRow><TableCell colSpan={9} align="center"><Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>No documents yet.</Typography></TableCell></TableRow>
            ) : value.map((d, i) => (
              <TableRow key={d.id ?? i}>
                <TableCell>{d.received_on ?? ''}</TableCell>
                <TableCell>{d.document_title ?? ''}</TableCell>
                <TableCell>{d.received_by ?? ''}</TableCell>
                <TableCell>{d.doc_location ?? ''}</TableCell>
                <TableCell>{d.collected_by ?? ''}</TableCell>
                <TableCell>{d.attachment_url ? <a href={d.attachment_url} target="_blank" rel="noreferrer">{d.attachment_name ?? 'file'}</a> : (d.attachment_name ?? '')}</TableCell>
                <TableCell>{d.returned_on ?? ''}</TableCell>
                <TableCell>{d.signature_thumb_taken ? 'Yes' : 'No'}</TableCell>
                <TableCell>
                  <Button size="small" onClick={() => startEdit(i)}>Edit</Button>
                  <Button size="small" color="error" onClick={() => remove(i)}>Remove</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </Box>
  )
}
