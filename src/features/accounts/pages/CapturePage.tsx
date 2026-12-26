import React, { useEffect, useRef, useState } from 'react'
import { Alert, Box, Button, CircularProgress, Paper, Stack, Typography } from '@mui/material'
import { Aperture, Camera, Check, Copy, Video, VideoOff } from 'lucide-react'
import { useCaptureArtifact, type CaptureCodeResult } from '@shared/hooks/useArtifacts'

/** Phone-friendly capture screen for office/faculty staff.
 * Two complementary paths, both uploading to POST /api/v1/artifacts/capture:
 *  1. Native camera / file picker (`capture="environment"`) — the most reliable
 *     path on iPhone Safari and Android Chrome, needs no in-page permission UI.
 *  2. Live in-browser camera (`getUserMedia` + canvas snapshot) for devices where
 *     an in-page preview is preferred, with explicit permission/dependency errors
 *     and a fallback to (1).
 * The returned one-time code is entered on the desktop voucher screen to bind
 * the R2 artifact to that voucher.
 */
const CapturePage: React.FC = () => {
  const capture = useCaptureArtifact()
  const inputRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const [result, setResult] = useState<CaptureCodeResult | null>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [startingCamera, setStartingCamera] = useState(false)
  const [cameraActive, setCameraActive] = useState(false)

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setCameraActive(false)
    if (videoRef.current) videoRef.current.srcObject = null
  }

  useEffect(() => () => stopCamera(), [])

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current
      void videoRef.current.play().catch(() => {
        setCameraError('Could not start the camera preview. Use "Capture / Choose Image" instead.')
      })
    }
  }, [cameraActive])

  const startCamera = async () => {
    setCameraError(null)
    setError(null)
    setResult(null)
    setCopied(false)
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        'Live camera preview is not available in this browser. Use "Capture / Choose Image" to open your device camera or photo library.',
      )
      return
    }
    setStartingCamera(true)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      })
      streamRef.current = stream
      setCameraActive(true)
    } catch (err) {
      const name = err instanceof DOMException ? err.name : ''
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraError(
          'Camera permission denied. Allow camera access in your browser settings, or use "Capture / Choose Image".',
        )
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraError('No camera found on this device. Use "Capture / Choose Image" instead.')
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setCameraError('Camera is in use by another app. Close it and retry, or use "Capture / Choose Image".')
      } else {
        setCameraError('Could not start the live camera. Use "Capture / Choose Image" instead.')
      }
    } finally {
      setStartingCamera(false)
    }
  }

  const takePhoto = () => {
    const video = videoRef.current
    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError('Camera preview is not ready yet. Try again in a moment.')
      return
    }
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) {
      setCameraError('Could not capture the photo. Use "Capture / Choose Image" instead.')
      return
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setCameraError('Could not capture the photo. Try again or use "Capture / Choose Image".')
          return
        }
        const file = new File([blob], `camera-capture-${Date.now()}.jpg`, { type: 'image/jpeg' })
        stopCamera()
        void handleFile(file)
      },
      'image/jpeg',
      0.9,
    )
  }

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    setError(null)
    setCameraError(null)
    setResult(null)
    setCopied(false)
    try {
      setResult(await capture.mutateAsync(file))
    } catch {
      setError('Upload failed. Check the file type/size (PDF, JPG, PNG, WEBP up to 10 MB) and try again.')
    }
  }

  return (
    <Box sx={{ maxWidth: 520, mx: 'auto', p: 2, pt: 4 }}>
      <Paper sx={{ p: 3, borderRadius: 3 }}>
        <Stack spacing={2} alignItems="center" sx={{ textAlign: 'center' }}>
          <Camera size={38} color="#0d9488" />
          <Typography variant="h5" sx={{ fontWeight: 700 }}>Capture Voucher Document</Typography>
          <Typography variant="body2" color="text.secondary">
            Take a photo or choose a file. We will give you a short one-time code to type into the voucher screen on your computer.
          </Typography>

          <input
            ref={inputRef}
            type="file"
            accept="image/*,.pdf"
            capture="environment"
            hidden
            onChange={(e) => { void handleFile(e.target.files?.[0]); e.target.value = '' }}
          />
          <Button
            variant="contained"
            size="large"
            fullWidth
            startIcon={capture.isPending ? <CircularProgress size={18} color="inherit" /> : <Camera size={18} />}
            disabled={capture.isPending || cameraActive}
            onClick={() => inputRef.current?.click()}
            sx={{ py: 1.6, borderRadius: 2, fontWeight: 700 }}
          >
            {capture.isPending ? 'Uploading…' : 'Capture / Choose Image'}
          </Button>

          {!cameraActive ? (
            <Button
              variant="outlined"
              size="large"
              fullWidth
              startIcon={startingCamera ? <CircularProgress size={18} /> : <Video size={18} />}
              disabled={startingCamera || capture.isPending}
              onClick={() => { void startCamera() }}
              sx={{ py: 1.2, borderRadius: 2, fontWeight: 600 }}
            >
              {startingCamera ? 'Requesting camera…' : 'Use Live Camera (preview & snap)'}
            </Button>
          ) : (
            <Box sx={{ width: '100%' }}>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                style={{ width: '100%', borderRadius: 12, background: '#0f172a', display: 'block' }}
              />
              <Stack direction="row" spacing={1.5} sx={{ mt: 1.5 }}>
                <Button
                  variant="contained"
                  fullWidth
                  startIcon={<Aperture size={18} />}
                  disabled={capture.isPending}
                  onClick={takePhoto}
                >
                  Take Photo
                </Button>
                <Button
                  variant="outlined"
                  fullWidth
                  startIcon={<VideoOff size={18} />}
                  onClick={stopCamera}
                >
                  Stop Camera
                </Button>
              </Stack>
            </Box>
          )}

          <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.5 }}>
            On iPhone and Android, “Capture / Choose Image” opens the rear camera directly. “Use Live Camera” shows an in-browser preview when camera permission is granted.
          </Typography>

          {cameraError && <Alert severity="warning" sx={{ width: '100%', textAlign: 'left' }}>{cameraError}</Alert>}
          {error && <Alert severity="error" sx={{ width: '100%', textAlign: 'left' }}>{error}</Alert>}

          {result && (
            <Box sx={{ width: '100%', mt: 1, p: 2, borderRadius: 2, bgcolor: 'action.hover' }}>
              <Typography variant="caption" color="text.secondary">ENTER THIS CODE ON THE VOUCHER SCREEN</Typography>
              <Typography
                sx={{ fontSize: '2.2rem', fontWeight: 800, letterSpacing: '0.25em', fontFamily: 'monospace', my: 1 }}
              >
                {result.code}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
                Single-use · expires {new Date(result.expires_at).toLocaleTimeString()} · {result.file_name}
              </Typography>
              <Button
                size="small"
                variant="outlined"
                startIcon={copied ? <Check size={15} /> : <Copy size={15} />}
                onClick={() => { void navigator.clipboard?.writeText(result.code); setCopied(true) }}
              >
                {copied ? 'Copied' : 'Copy code'}
              </Button>
            </Box>
          )}
        </Stack>
      </Paper>
    </Box>
  )
}

export default CapturePage
