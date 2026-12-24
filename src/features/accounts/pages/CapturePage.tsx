import React, { useRef, useState } from 'react'
import { Alert, Box, Button, CircularProgress, Paper, Stack, Typography } from '@mui/material'
import { Camera, Check, Copy } from 'lucide-react'
import { useCaptureArtifact, type CaptureCodeResult } from '@shared/hooks/useArtifacts'

/** Phone-friendly capture screen for office/faculty staff.
 * Uploads an image to R2 and returns a short one-time code to enter on the
 * desktop voucher screen, which binds the artifact to that voucher.
 */
const CapturePage: React.FC = () => {
  const capture = useCaptureArtifact()
  const inputRef = useRef<HTMLInputElement>(null)
  const [result, setResult] = useState<CaptureCodeResult | null>(null)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleFile = async (file: File | undefined) => {
    if (!file) return
    setError(null)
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
            disabled={capture.isPending}
            onClick={() => inputRef.current?.click()}
            sx={{ py: 1.6, borderRadius: 2, fontWeight: 700 }}
          >
            {capture.isPending ? 'Uploading…' : 'Capture / Choose Image'}
          </Button>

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
