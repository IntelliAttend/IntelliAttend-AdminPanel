/**
 * Confidential-paper watermark and warning dialog (components only).
 *
 * Kept apart from `paperProtection.ts` so React Fast Refresh can treat the
 * component exports cleanly. Identity/institution/time come from that module.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from '@mui/material'
import { CONFIDENTIAL_PRINT_CLASS, CONFIDENTIAL_WARNING } from './paperProtection'
import { buildWatermarkImage } from './watermarkImage'

/** Minimum gap between warnings so a held key cannot spam dialogs. */
const WARNING_COOLDOWN_MS = 45_000

/**
 * Subtle repeated diagonal watermark. Purely decorative: it never captures
 * pointer events, text selection, focus or keyboard input.
 */
export function ConfidentialWatermark({ lines }: { lines: readonly string[] }) {
  const backgroundImage = useMemo(() => buildWatermarkImage(lines), [lines])

  return (
    <Box
      aria-hidden
      data-ia-watermark
      sx={{
        position: 'absolute',
        inset: 0,
        zIndex: 5,
        pointerEvents: 'none',
        userSelect: 'none',
        backgroundImage,
        backgroundRepeat: 'repeat',
        backgroundPosition: '0 0',
        opacity: 0.9,
        '@media print': { display: 'none' },
      }}
    />
  )
}

/**
 * Warning dialog + event listeners for a confidential paper surface.
 * Mount once per page (not per preview) so listeners never duplicate.
 */
export function ConfidentialPaperGuard() {
  const [open, setOpen] = useState(false)
  const lastShownAt = useRef(0)

  const notify = useCallback(() => {
    const now = Date.now()
    if (now - lastShownAt.current < WARNING_COOLDOWN_MS) return
    lastShownAt.current = now
    setOpen(true)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.classList.add(CONFIDENTIAL_PRINT_CLASS)

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat) return
      const key = event.key
      const isPrint = (event.ctrlKey || event.metaKey) && !event.altKey && key.toLowerCase() === 'p'
      if (isPrint) {
        // Block the browser print dialog on confidential surfaces. Authorized
        // Exam Cell PDF printing uses the dedicated iframe workflow instead.
        event.preventDefault()
        event.stopPropagation()
        notify()
        return
      }
      // Chrome/Edge expose the PrintScreen keydown; macOS screenshot shortcuts
      // are sometimes delivered before the OS takes over.
      if (key === 'PrintScreen' || event.code === 'PrintScreen') {
        event.preventDefault()
        notify()
        return
      }
      if (event.metaKey && event.shiftKey && (key === '3' || key === '4' || key === '5')) {
        notify()
      }
    }

    window.addEventListener('keydown', onKeyDown, true)
    return () => {
      window.removeEventListener('keydown', onKeyDown, true)
      root.classList.remove(CONFIDENTIAL_PRINT_CLASS)
    }
  }, [notify])

  return (
    <Dialog
      open={open}
      onClose={() => setOpen(false)}
      maxWidth="xs"
      fullWidth
      aria-labelledby="ia-confidential-warning-title"
    >
      <DialogTitle id="ia-confidential-warning-title" sx={{ fontWeight: 700, pb: 1 }}>
        {CONFIDENTIAL_WARNING.title}
      </DialogTitle>
      <DialogContent>
        {CONFIDENTIAL_WARNING.lines.map((line) => (
          <Typography key={line} variant="body2" color="text.secondary" sx={{ mb: 1.25 }}>
            {line}
          </Typography>
        ))}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button variant="contained" onClick={() => setOpen(false)} sx={{ textTransform: 'none' }}>
          I understand
        </Button>
      </DialogActions>
    </Dialog>
  )
}