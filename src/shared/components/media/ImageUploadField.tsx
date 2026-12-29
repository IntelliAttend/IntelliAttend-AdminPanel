/** Drop-in upload field: pick/drop → locked-preset crop → inline upload, no page refresh. */
import { useRef, useState, type DragEvent, type ReactNode } from 'react'
import { Alert, Box, Button, Stack, Typography } from '@mui/material'
import { MAX_UPLOAD_BYTES, MEDIA_PRESETS, type MediaPresetKey } from './presets'
import ImageCropDialog from './ImageCropDialog'

interface Props {
  preset: MediaPresetKey
  value?: string | null
  fallback?: ReactNode
  uploading?: boolean
  removing?: boolean
  onUpload: (file: File) => Promise<unknown> | unknown
  onRemove?: () => Promise<unknown> | unknown
  hint?: string
  previewSx?: Record<string, unknown>
}

export default function ImageUploadField({
  preset, value, fallback, uploading = false, removing = false,
  onUpload, onRemove, hint, previewSx,
}: Props) {
  const config = MEDIA_PRESETS[preset]
  const inputRef = useRef<HTMLInputElement>(null)
  const [source, setSource] = useState<string | File | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)

  const acceptFile = (file: File | undefined) => {
    if (!file) return
    setError(null)
    if (!config.accept.split(',').includes(file.type) || file.size > MAX_UPLOAD_BYTES) {
      setError('Use a PNG, JPG or WebP image under 5 MB.')
      return
    }
    setSource(file)
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragging(false)
    acceptFile(e.dataTransfer.files?.[0])
  }

  const confirm = async (file: File) => {
    try {
      await onUpload(file)
      setSource(null)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not upload image.')
      throw e
    }
  }

  return (
    <Stack spacing={1}>
      <Box
        onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        <Box sx={{
          width: preset === 'banner' ? 140 : 76,
          height: preset === 'banner' ? 52 : 76,
          borderRadius: preset === 'banner' ? 1 : '50%',
          overflow: 'hidden', flexShrink: 0,
          border: dragging ? '2px dashed' : '1px solid',
          borderColor: dragging ? 'primary.main' : 'divider',
          display: 'grid', placeItems: 'center',
          ...previewSx,
        }}>
          {value ? (
            <Box component="img" src={value} alt={config.label} crossOrigin="anonymous"
              sx={{ width: '100%', height: '100%', objectFit: 'contain' }} />
          ) : fallback}
        </Box>
        <Box>
          <input ref={inputRef} type="file" accept={config.accept} hidden
            onChange={(e) => { acceptFile(e.target.files?.[0]); e.target.value = '' }} />
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Button size="small" variant="outlined" disabled={uploading || removing}
              onClick={() => inputRef.current?.click()}>
              {value ? `Replace ${config.label.toLowerCase()}` : `Upload ${config.label.toLowerCase()}`}
            </Button>
            {value && (
              <Button size="small" variant="text" disabled={uploading || removing}
                onClick={() => setSource(value)}>
                Adjust
              </Button>
            )}
            {value && onRemove && (
              <Button size="small" color="error" disabled={uploading || removing}
                onClick={() => void onRemove()}>
                Remove
              </Button>
            )}
          </Stack>
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5 }}>
            {hint ?? `Drag & drop or browse · ${config.aspectLabel} · ${config.outputWidth}×${config.outputHeight} · ≤ 5 MB`}
          </Typography>
        </Box>
      </Box>
      {error && <Alert severity="error">{error}</Alert>}
      <ImageCropDialog
        open={Boolean(source)}
        preset={preset}
        source={source}
        busy={uploading}
        onCancel={() => setSource(null)}
        onConfirm={confirm}
      />
    </Stack>
  )
}
