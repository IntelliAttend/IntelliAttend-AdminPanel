import { Alert, Box, Button, Card, Stack, Typography } from '@mui/material'
import { useState } from 'react'
import apiClient from '@config/apiClient'
import type { StudentFamilyPhoto } from '../types'

interface Props {
  admissionId?: string
  value: StudentFamilyPhoto[]
  onChange: (next: StudentFamilyPhoto[]) => void
  onSave: () => void
  saving: boolean
}

export default function FamilyPhotoTab({ admissionId, value, onChange, onSave, saving }: Props) {
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const upload = async (file: File) => {
    if (!admissionId) {
      setError('Save the admission first before uploading files.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Document must be under 5MB.')
      return
    }
    setUploading(true)
    setError(null)
    try {
      const fd = new FormData()
      fd.append('file', file)
      const { data } = await apiClient.post(`/api/v1/admissions/${admissionId}/family-photos/upload`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })
      onChange([...value, {
        attachment_key: data.attachment_key,
        attachment_name: data.attachment_name,
        content_type: data.content_type,
        size_bytes: data.size_bytes,
        sha256: data.sha256,
        caption: null,
        url: null,
      }])
    } catch (err: any) {
      setError(String(err?.response?.data?.detail || err?.message || 'Upload failed'))
    } finally {
      setUploading(false)
    }
  }

  const remove = (i: number) => onChange(value.filter((_, idx) => idx !== i))

  return (
    <Box sx={{ p: { xs: 2, md: 3 } }}>
      <Typography variant="h6" fontWeight={700} sx={{ mb: 2 }}>Family photo</Typography>
      <Card sx={{ p: 3 }}>
        {error && <Alert severity="error" sx={{ mb: 2 }} onClose={() => setError(null)}>{error}</Alert>}
        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
          {value.length === 0 && <Typography color="text.secondary">No photos uploaded yet.</Typography>}
          {value.map((p, i) => (
            <Box key={p.id ?? i} sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1, p: 1, width: 220 }}>
              {p.url ? (
                <img src={p.url} alt={p.attachment_name ?? 'Family photo'} style={{ width: '100%', height: 160, objectFit: 'cover', borderRadius: 4 }} />
              ) : (
                <Box sx={{ width: '100%', height: 160, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: 'action.hover', borderRadius: 1 }}>
                  <Typography variant="caption" color="text.secondary">{p.attachment_name ?? 'Uploaded (save to refresh preview)'}</Typography>
                </Box>
              )}
              <Typography variant="caption" display="block" sx={{ mt: 0.5 }} noWrap>{p.attachment_name}</Typography>
              <Button size="small" color="error" onClick={() => remove(i)}>Remove</Button>
            </Box>
          ))}
        </Stack>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" component="label" disabled={uploading || !admissionId}>
            {uploading ? 'Uploading...' : 'Upload photo'}
            <input hidden type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.currentTarget.value = '' }} />
          </Button>
          <Button variant="contained" onClick={onSave} disabled={saving}>{saving ? 'Saving...' : 'Save photos'}</Button>
        </Stack>
        <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
          Photos are stored in Cloudflare R2 (tenant-scoped). Preview uses presigned URL after save/reload.
        </Typography>
      </Card>
    </Box>
  )
}
