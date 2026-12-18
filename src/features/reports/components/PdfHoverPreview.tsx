import React, { useCallback, useRef, useState } from 'react'
import { Box, CircularProgress, IconButton, Tooltip, Typography, useTheme, alpha } from '@mui/material'
import { ExternalLink, FileText, X } from 'lucide-react'

interface PdfHoverPreviewProps {
  /** Builds a preview (blob) URL for the PDF. Called lazily on first hover. */
  buildUrl: () => Promise<string | void>
  /** Cache key for the URL — reuse the same data to avoid regenerating on every hover. */
  cacheKey?: string
  /** Label shown in the preview panel header. */
  label?: string
  /** Trigger element (e.g. a Button). Hovering it opens the panel. */
  children: React.ReactElement<any>
  /** Pixel width of the fixed panel on the right edge of the screen. */
  panelWidth?: number
}

const HOVER_OPEN_DELAY = 350
const HOVER_CLOSE_DELAY = 300

export function PdfHoverPreview({
  buildUrl,
  cacheKey = 'pdf',
  label = 'PDF Overview',
  children,
  panelWidth = 420,
}: PdfHoverPreviewProps) {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [url, setUrl] = useState<string>('')
  const [error, setError] = useState(false)
  const urlCache = useRef<Record<string, string>>({})
  const openTimer = useRef<number | null>(null)
  const closeTimer = useRef<number | null>(null)

  const clearTimers = () => {
    if (openTimer.current) window.clearTimeout(openTimer.current)
    if (closeTimer.current) window.clearTimeout(closeTimer.current)
    openTimer.current = null
    closeTimer.current = null
  }

  const openPanel = useCallback(
    (immediate = false) => {
      clearTimers()
      const show = () => {
        setOpen(true)
        setError(false)
        if (urlCache.current[cacheKey]) {
          setUrl(urlCache.current[cacheKey])
          return
        }
        if (loading) return
        setLoading(true)
        setUrl('')
        buildUrl()
          .then((u) => {
            if (u) {
              urlCache.current[cacheKey] = u
              setUrl(u)
            } else {
              setError(true)
            }
          })
          .catch(() => setError(true))
          .finally(() => setLoading(false))
      }
      if (immediate) {
        show()
      } else {
        openTimer.current = window.setTimeout(show, HOVER_OPEN_DELAY)
      }
    },
    [buildUrl, cacheKey, loading],
  )

  const closePanel = useCallback(() => {
    if (openTimer.current) window.clearTimeout(openTimer.current)
    openTimer.current = null
    closeTimer.current = window.setTimeout(() => setOpen(false), HOVER_CLOSE_DELAY)
  }, [])

  const closeNow = useCallback(() => {
    clearTimers()
    setOpen(false)
  }, [])

  return (
    <>
      <span
        onMouseEnter={(ev: React.MouseEvent) => {
          openPanel()
          children.props.onMouseEnter?.(ev)
        }}
        onMouseLeave={(ev: React.MouseEvent) => {
          closePanel()
          children.props.onMouseLeave?.(ev)
        }}
        style={{ display: 'contents' }}
      >
        {children}
      </span>

      <Box
        onMouseEnter={() => {
          if (closeTimer.current) window.clearTimeout(closeTimer.current)
          closeTimer.current = null
          setOpen(true)
        }}
        onMouseLeave={closePanel}
        sx={{
          position: 'fixed',
          right: 20,
          top: '50%',
          transform: 'translateY(-50%)',
          width: panelWidth,
          height: '68vh',
          display: open ? 'flex' : 'none',
          flexDirection: 'column',
          zIndex: 1300,
          bgcolor: isDark ? '#16181d' : '#ffffff',
          border: `1px solid ${isDark ? alpha('#fff', 0.14) : alpha(theme.palette.primary.main, 0.18)}`,
          borderRadius: 3,
          boxShadow: isDark
            ? '0 24px 60px rgba(0,0,0,0.55)'
            : '0 24px 60px rgba(15,23,42,0.22)',
          overflow: 'hidden',
          animation: open ? 'pdfPreviewIn .18s ease-out' : undefined,
          '@keyframes pdfPreviewIn': {
            from: { opacity: 0, transform: 'translateY(-47%)' },
            to: { opacity: 1, transform: 'translateY(-50%)' },
          },
        }}
      >
        {/* Header */}
        <Box
          sx={{
            px: 2,
            py: 1.2,
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            borderBottom: `1px solid ${isDark ? alpha('#fff', 0.08) : '#e2e8f0'}`,
            bgcolor: isDark ? '#1c1f26' : '#f8fafc',
          }}
        >
          <FileText size={15} color={theme.palette.primary.main} />
          <Typography variant="subtitle2" sx={{ fontWeight: 700, flex: 1, color: 'text.primary' }}>
            {label}
          </Typography>
          {url && (
            <Tooltip title="Open in new tab">
              <IconButton aria-label="Open in new tab"
                size="small"
                onClick={() => window.open(url, '_blank', 'noopener,noreferrer')}
                sx={{ color: 'text.secondary', '&:hover': { color: theme.palette.primary.main } }}
              >
                <ExternalLink size={14} />
              </IconButton>
            </Tooltip>
          )}
          <IconButton size="small" onClick={closeNow} sx={{ color: 'text.secondary' }}>
            <X size={14} />
          </IconButton>
        </Box>

        {/* Body */}
        <Box sx={{ flex: 1, minHeight: 0, position: 'relative', display: 'flex', alignItems: 'stretch' }}>
          {loading ? (
            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1.5, py: 8 }}>
              <CircularProgress size={28} />
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                Generating PDF preview…
              </Typography>
            </Box>
          ) : error ? (
            <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', p: 3 }}>
              <Typography variant="body2" sx={{ color: 'text.secondary', textAlign: 'center' }}>
                Could not generate preview. Hover again or download directly.
              </Typography>
            </Box>
          ) : url ? (
            <iframe
              src={url}
              title={label}
              style={{ width: '100%', height: '100%', border: 'none', background: '#525659' }}
            />
          ) : (
            <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', py: 8 }}>
              <Typography variant="caption" sx={{ color: 'text.secondary' }}>
                Hover the trigger to preview the PDF.
              </Typography>
            </Box>
          )}
        </Box>
      </Box>
    </>
  )
}