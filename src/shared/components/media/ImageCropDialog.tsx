/** WhatsApp / LinkedIn-style "Move and scale" crop modal driven by locked presets. */
import { useCallback, useEffect, useMemo, useState } from 'react'
import Cropper, { type Area } from 'react-easy-crop'
import 'react-easy-crop/react-easy-crop.css'
import {
  Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle,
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
    <Dialog open={open} onClose={(_, reason) => { if (!pending && reason !== 'backdropClick') onCancel() }}
      maxWidth="sm" fullWidth aria-label="Move and scale"
      PaperProps={{ sx: { bgcolor: '#0f172a', color: '#fff', borderRadius: 2 } }}>
      <DialogTitle sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', pb: 1 }}>
        <Stack direction="row" spacing={1} alignItems="center">
          <Typography variant="subtitle1" fontWeight={700}>Move and scale</Typography>
          <Typography variant="caption" sx={{ px: 1, py: 0.25, borderRadius: 3, bgcolor: 'rgba(255,255,255,0.12)' }}>
            {config.label} · {config.aspectLabel}
          </Typography>
        </Stack>
        <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.65)' }}>
          {config.outputWidth} × {config.outputHeight}
        </Typography>
      </DialogTitle>
      <DialogContent sx={{ px: 2, pb: 1 }}>
        {error && <Alert severity="error" sx={{ mb: 1.5 }}>{error}</Alert>}
        <Box sx={{ position: 'relative', width: '100%', height: 340, bgcolor: '#020617', borderRadius: 1, overflow: 'hidden' }}>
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
                containerStyle: { background: '#020617' },
                cropAreaStyle: { border: '1.5px solid rgba(255,255,255,0.85)' },
              }}
            />
          )}
          {config.visualGuide === 'circle-safe-zone' && (
            <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}>
              <Box sx={{ height: '78%', aspectRatio: '1', borderRadius: '50%', border: '1.5px dashed rgba(255,255,255,0.6)' }} />
            </Box>
          )}
          {config.visualGuide === 'head-shoulders' && (
            <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', pointerEvents: 'none' }}>
              <Box sx={{ width: '52%', height: '62%', borderRadius: '45% 45% 30% 30%', border: '1.5px dashed rgba(255,255,255,0.55)' }} />
            </Box>
          )}
          {config.visualGuide === 'baseline' && (
            <Box sx={{ position: 'absolute', left: '15%', right: '15%', bottom: '22%', borderBottom: '1.5px dashed rgba(255,255,255,0.6)', pointerEvents: 'none' }} />
          )}
        </Box>
        {config.visualGuide === 'circle-safe-zone' && (
          <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.7)', display: 'block', mt: 1 }}>
            Keep the emblem inside the dashed ring for circular avatars and receipts.
          </Typography>
        )}
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mt: 2 }}>
          <Tooltip title="Zoom out"><span><IconButton size="small" onClick={() => setZoom((z) => Math.max(config.minZoom, +(z - 0.15).toFixed(2)))} sx={{ color: '#fff' }}><ZoomOut size={17} /></IconButton></span></Tooltip>
          <Slider size="small" min={config.minZoom} max={3} step={0.05} value={zoom}
            onChange={(_, v) => setZoom(v as number)} aria-label="Zoom" sx={{ flex: 1 }} />
          <Tooltip title="Zoom in"><span><IconButton size="small" onClick={() => setZoom((z) => Math.min(3, +(z + 0.15).toFixed(2)))} sx={{ color: '#fff' }}><ZoomIn size={17} /></IconButton></span></Tooltip>
          <Tooltip title="Rotate 90°"><IconButton size="small" onClick={() => setRotation((r) => (r + 90) % 360)} sx={{ color: '#fff' }}><RotateCw size={17} /></IconButton></Tooltip>
          {config.allowFitPadding && (
            <Tooltip title="Fit with padding (never cut off crest edges)">
              <Button size="small" variant="outlined" startIcon={<Maximize size={14} />} onClick={fit}
                sx={{ color: '#fff', borderColor: 'rgba(255,255,255,0.4)', textTransform: 'none' }}>
                Fit
              </Button>
            </Tooltip>
          )}
          <Tooltip title="Reset"><IconButton size="small" onClick={fit} sx={{ color: '#fff' }}><RotateCcw size={17} /></IconButton></Tooltip>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 2, pb: 2 }}>
        <Button onClick={onCancel} disabled={pending} sx={{ color: '#fff', textTransform: 'none' }}>Cancel</Button>
        <Button variant="contained" onClick={() => void choose()} disabled={pending || !pixels || !imageSrc}
          sx={{ textTransform: 'none', minWidth: 110 }}>
          {pending ? 'Applying…' : 'Choose'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}
