/** "Move and scale" crop modal using the unified IntelliAttend light/navy/teal theme. */
import { useCallback, useEffect, useMemo, useState } from 'react'
import Cropper, { type Area } from 'react-easy-crop'
import 'react-easy-crop/react-easy-crop.css'
import {
  Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  IconButton, Slider, Stack, Tooltip, Typography,
} from '@mui/material'
import { RotateCw, RotateCcw, ZoomIn, ZoomOut, Maximize } from 'lucide-react'
import { cropImageToFile, type CropAreaPixels } from './cropImageToFile'
import { MEDIA_PRESETS, type MediaPresetKey } from './presets'

interface Props {
  open: boolean
  preset: MediaPresetKey
  source: string | File | null
  busy?: boolean
  onCancel: () => void
  onConfirm: (file: File) => Promise<unknown> | unknown
}

const GUIDE_COLOR = 'rgba(20, 184, 166, 0.8)'

export default function ImageCropDialog({ open, preset, source, busy = false, onCancel, onConfirm }: Props) {
  const config = MEDIA_PRESETS[preset]
  const [objectUrl, setObjectUrl] = useState<string | null>(null)
  const [crop, setCrop] = useState({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [rotation, setRotation] = useState(0)
  const [pixels, setPixels] = useState<CropAreaPixels | null>(null)
  const [exporting, setExporting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!source || !(source instanceof File)) {
      setObjectUrl(null)
      return
    }
    const url = URL.createObjectURL(source)
    setObjectUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [source])

  useEffect(() => {
    if (!open) return
    setCrop({ x: 0, y: 0 })
    setZoom(config.allowFitPadding ? config.minZoom : 1)
    setRotation(0)
    setPixels(null)
    setError(null)
  }, [open, source, config.allowFitPadding, config.minZoom])

  const imageSrc = useMemo(
    () => (source instanceof File ? objectUrl : source),
    [source, objectUrl],
  )

  const onCropComplete = useCallback((_area: Area, croppedPixels: Area) => {
    setPixels(croppedPixels)
  }, [])

  const fit = () => {
    setCrop({ x: 0, y: 0 })
    setZoom(config.minZoom)
    setRotation(0)
  }

  const choose = async () => {
    if (!imageSrc || !pixels || exporting || busy) return
    setExporting(true)
    setError(null)
    try {
      const file = await cropImageToFile(imageSrc, { preset: config, crop: pixels, rotation })
      await onConfirm(file)
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Could not process this image.')
    } finally {
      setExporting(false)
    }
  }

  const pending = exporting || busy

  return (
    <Dialog
      open={open}
      onClose={(_, reason) => { if (!pending && reason !== 'backdropClick') onCancel() }}
      maxWidth="sm"
      fullWidth
      aria-label="Move and scale"
      PaperProps={{ sx: { borderRadius: 2, border: '1px solid', borderColor: 'divider' } }}
    >
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, pb: 1.5 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography variant="subtitle1" fontWeight={700}>Move and scale</Typography>
          <Chip size="small" label={`${config.label} · ${config.aspectLabel}`}
            sx={{ bgcolor: 'primary.light', color: 'primary.dark', fontWeight: 600 }} />
        </Stack>
        <Typography variant="caption" color="text.secondary">
          {config.outputWidth} × {config.outputHeight}
        </Typography>
      </DialogTitle>
      <DialogContent sx={{ px: 3, pb: 1 }}>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Box sx={{
          position: 'relative', width: '100%', height: 340, borderRadius: 2,
          bgcolor: 'background.default', border: '1px solid', borderColor: 'divider', overflow: 'hidden',
        }}>
          {imageSrc && (
            <Cropper
              image={imageSrc}
              crop={crop}
              zoom={zoom}
              rotation={rotation}
              aspect={config.aspect}
              minZoom={config.minZoom}
              maxZoom={3}
              cropShape={config.cropShape}
              restrictPosition={config.restrictPosition}
              objectFit={config.allowFitPadding ? 'contain' : 'cover'}
              showGrid={false}
              zoomWithScroll
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={onCropComplete}
              mediaProps={{ onError: () => setError('Could not load this image. Try a PNG, JPG or WebP under 5 MB.') }}
              style={{
                containerStyle: { background: 'rgba(15, 23, 42, 0.52)' },
                cropAreaStyle: { border: `2px solid ${GUIDE_COLOR}` },
              }}
            />
          )}
          {config.visualGuide === 'circle-safe-zone' && (
            <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}>
              <Box sx={{ height: '78%', aspectRatio: '1', borderRadius: '50%', border: `1.5px dashed ${GUIDE_COLOR}` }} />
            </Box>
          )}
          {config.visualGuide === 'head-shoulders' && (
            <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}>
              <Box sx={{ width: '52%', height: '62%', borderRadius: '45% 45% 30% 30%', border: `1.5px dashed ${GUIDE_COLOR}` }} />
            </Box>
          )}
          {config.visualGuide === 'baseline' && (
            <Box sx={{ position: 'absolute', left: '15%', right: '15%', bottom: '22%', borderBottom: `1.5px dashed ${GUIDE_COLOR}`, pointerEvents: 'none' }} />
          )}
        </Box>
        {config.visualGuide === 'circle-safe-zone' && (
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
            Keep the emblem inside the dashed ring for circular avatars and receipts.
          </Typography>
        )}
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mt: 1.5 }}>
          <Tooltip title="Zoom out"><span><IconButton size="small" onClick={() => setZoom((z) => Math.max(config.minZoom, +(z - 0.15).toFixed(2)))}><ZoomOut size={17} /></IconButton></span></Tooltip>
          <Slider size="small" min={config.minZoom} max={3} step={0.05} value={zoom}
            onChange={(_, v) => setZoom(v as number)} aria-label="Zoom" sx={{ flex: 1 }} />
          <Tooltip title="Zoom in"><span><IconButton size="small" onClick={() => setZoom((z) => Math.min(3, +(z + 0.15).toFixed(2)))}><ZoomIn size={17} /></IconButton></span></Tooltip>
          <Tooltip title="Rotate 90°"><IconButton size="small" onClick={() => setRotation((r) => (r + 90) % 360)}><RotateCw size={17} /></IconButton></Tooltip>
          {config.allowFitPadding && (
            <Tooltip title="Fit with padding (never cut off crest edges)">
              <Button size="small" variant="outlined" startIcon={<Maximize size={14} />} onClick={fit}>
                Fit
              </Button>
            </Tooltip>
          )}
          <Tooltip title="Reset"><IconButton size="small" onClick={fit}><RotateCcw size={17} /></IconButton></Tooltip>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onCancel} disabled={pending} sx={{ color: 'text.primary' }}>Cancel</Button>
        <Button variant="contained" color="primary" onClick={() => void choose()} disabled={pending || !pixels || !imageSrc}
          sx={{ minWidth: 110 }}>
          {pending ? 'Applying…' : 'Choose'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
