import { Alert, Box, Button, Stack, Typography, alpha, useTheme } from '@mui/material'
import { Camera, Images, Trash2, Upload } from 'lucide-react'
import { useState } from 'react'
import apiClient from '@config/apiClient'
import { useAdmissionEdit } from './AdmissionEditContext'
import { AdmissionEmptyState, AdmissionSectionCard, AdmissionTab } from './AdmissionSectionCard'
import type { StudentFamilyPhoto } from '../types'

interface Props {
  admissionId?: string
  value: StudentFamilyPhoto[]
  onChange: (next: StudentFamilyPhoto[]) => void
  onSave: () => void
  saving: boolean
  readOnly?: boolean
}

export default function FamilyPhotoTab({ admissionId, value, onChange, onSave, saving, readOnly = false }: Props) {
  const theme = useTheme()
  const editState = useAdmissionEdit()
  const editing = (key: string) => Boolean(editState?.isEditing(key))
  const isDark = theme.palette.mode === 'dark'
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

  const uploadButton = (label = 'Upload photo') => (
    <Button
      variant="outlined"
      size="small"
      component="label"
      startIcon={<Upload size={14} />}
      disabled={uploading || !admissionId}
      sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600 }}
    >
      {uploading ? 'Uploading...' : label}
      <input hidden type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.currentTarget.value = '' }} />
    </Button>
  )

  return (
    <AdmissionTab title="Family photo" onSave={readOnly ? undefined : onSave} saving={saving} saveLabel="Save photos" actions={editing('family_photos') ? uploadButton() : undefined}>
      {error && <Alert severity="error" onClose={() => setError(null)} sx={{ borderRadius: 2 }}>{error}</Alert>}

      <AdmissionSectionCard
        icon={Camera}
        title="Family photos"
        subtitle="Upload family photographs for the student record; preview appears after save/reload."
        tint="#ec4899"
        editKey="family_photos" editArea="family_photos"
      >
        {value.length === 0 ? (
          <AdmissionEmptyState
            icon={Images}
            title="No photos uploaded yet"
            hint={readOnly ? 'No family photographs recorded.' : 'Upload a family photograph (under 5MB).'}
            action={editing('family_photos') ? uploadButton() : undefined}
          />
        ) : (
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' }, gap: 1.5 }}>
            {value.map((p, i) => (
              <Box key={p.id ?? i} sx={{
                borderRadius: 2.25, border: '1px solid', borderColor: 'divider', overflow: 'hidden',
                bgcolor: 'background.paper',
              }}>
                {p.url ? (
                  <img src={p.url} alt={p.attachment_name ?? 'Family photo'} style={{ width: '100%', height: 170, objectFit: 'cover', display: 'block' }} />
                ) : (
                  <Box sx={{
                    width: '100%', height: 170, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    bgcolor: isDark ? alpha('#fff', 0.04) : '#f8fafc',
                  }}>
                    <Typography variant="caption" color="text.secondary" sx={{ px: 2, textAlign: 'center' }}>
                      {p.attachment_name ?? 'Uploaded — save to refresh preview'}
                    </Typography>
                  </Box>
                )}
                <Stack direction="row" alignItems="center" spacing={1} sx={{ px: 1.25, py: 1 }}>
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography variant="caption" noWrap title={p.attachment_name ?? ''} sx={{ display: 'block', fontWeight: 600 }}>
                      {p.attachment_name || 'Family photo'}
                    </Typography>
                    {p.caption && (
                      <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', fontSize: '0.66rem' }}>
                        {p.caption}
                      </Typography>
                    )}
                  </Box>
                  {editing('family_photos') && <Button
                    size="small"
                    color="error"
                    startIcon={<Trash2 size={13} />}
                    onClick={() => remove(i)}
                    sx={{ textTransform: 'none', fontWeight: 600, flexShrink: 0 }}
                  >
                    Remove
                  </Button>}
                </Stack>
              </Box>
            ))}
          </Box>
        )}
      </AdmissionSectionCard>
    </AdmissionTab>
  )
}
