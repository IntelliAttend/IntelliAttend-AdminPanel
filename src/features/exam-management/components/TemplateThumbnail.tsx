/**
 * A live miniature of one template.
 *
 * It reuses the designer's `PaperPreview`, so a card shows the template's real
 * header, logos, institution block and body layout instead of a generic sketch.
 * The page keeps its true physical size and is scaled to fit the frame. A small
 * error boundary falls back only when a design genuinely cannot be rendered.
 */
import { Component, type ReactNode, useEffect, useMemo, useRef, useState } from 'react'
import { Box, Typography, alpha, useTheme } from '@mui/material'
import { useMeContext } from '@hooks/useMeContext'
import PaperPreview from './designer/PaperPreview'
import { PX_PER_MM, designPageDimensions, normaliseDesign } from '../design/designSchema'
import { designDefaults } from '../design/institutionDefaults'
import { normaliseOrientation, normalisePaperSize, paperAspect } from '../types'
import type { PageDesign } from '../types'

class ThumbnailBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? <ThumbnailFallback /> : this.props.children
  }
}

function ThumbnailFallback() {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  return (
    <Box
      sx={{
        width: '100%',
        maxWidth: 190,
        aspectRatio: '1 / 1.414',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        bgcolor: 'background.paper',
        borderRadius: 0.75,
        border: `1px dashed ${isDark ? alpha('#fff', 0.14) : '#dbe3ee'}`,
      }}
    >
      <Typography variant="caption" sx={{ fontSize: '0.6rem', color: 'text.disabled' }}>
        Preview unavailable
      </Typography>
    </Box>
  )
}

function TemplatePreview({ design, compact }: { design: PageDesign | undefined; compact: boolean }) {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { data: me } = useMeContext()
  const institution = me?.institution ?? null
  const defaults = useMemo(() => designDefaults(institution), [institution])
  const normalised = useMemo(() => normaliseDesign(design, defaults), [design, defaults])

  const frameRef = useRef<HTMLDivElement | null>(null)
  const [zoom, setZoom] = useState(0.24)

  useEffect(() => {
    const frame = frameRef.current
    if (!frame) return
    const dims = designPageDimensions(normalised)
    const pageWidth = dims.width * PX_PER_MM
    const pageHeight = dims.height * PX_PER_MM
    const fit = () => {
      const width = frame.clientWidth
      const height = frame.clientHeight
      if (width <= 0 || height <= 0 || pageWidth <= 0 || pageHeight <= 0) return
      setZoom(Math.min(width / pageWidth, height / pageHeight))
    }
    fit()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(fit)
    observer.observe(frame)
    return () => observer.disconnect()
  }, [normalised])

  const aspect = paperAspect(design)
  const size = normalisePaperSize(design?.page?.size)
  const orientation = normaliseOrientation(design?.page?.orientation)

  return (
    <Box
      // The preview is decorative: keep it out of the tab order and the
      // accessibility tree so the card's own button stays the single control.
      inert
      aria-hidden="true"
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        py: compact ? 1 : 2,
        px: 1,
        bgcolor: isDark ? alpha('#fff', 0.03) : '#f8fafc',
        borderRadius: 1.5,
        border: `1px solid ${isDark ? alpha('#fff', 0.06) : '#eef2f7'}`,
      }}
    >
      <Box
        sx={{
          width: '100%',
          maxWidth: compact ? 150 : 190,
          aspectRatio: `${1 / aspect}`,
          bgcolor: 'background.paper',
          borderRadius: 0.75,
          boxShadow: isDark ? '0 2px 10px rgba(0,0,0,0.5)' : '0 2px 10px rgba(15,23,42,0.08)',
          border: `1px solid ${isDark ? alpha('#fff', 0.08) : '#e2e8f0'}`,
          overflow: 'hidden',
          display: 'flex',
          position: 'relative',
        }}
      >
        <Box ref={frameRef} sx={{ flex: 1, minWidth: 0, display: 'flex', overflow: 'hidden' }}>
          <PaperPreview
            design={normalised}
            zoom={zoom}
            pageCount={1}
            selection="page"
            onSelect={() => undefined}
            showGuides={false}
            readOnly
            thumbnail
          />
        </Box>
        <Typography
          variant="caption"
          sx={{
            position: 'absolute',
            right: 4,
            bottom: 2,
            px: 0.5,
            borderRadius: 0.5,
            fontSize: '0.5rem',
            fontWeight: 700,
            lineHeight: 1,
            color: 'text.disabled',
            bgcolor: isDark ? alpha('#000', 0.35) : alpha('#fff', 0.72),
            pointerEvents: 'none',
          }}
        >
          {size} · {orientation === 'landscape' ? 'L' : 'P'}
        </Typography>
      </Box>
    </Box>
  )
}

export default function TemplateThumbnail({
  design,
  compact = false,
}: {
  design: PageDesign | undefined
  compact?: boolean
}) {
  return (
    <ThumbnailBoundary>
      <TemplatePreview design={design} compact={compact} />
    </ThumbnailBoundary>
  )
}