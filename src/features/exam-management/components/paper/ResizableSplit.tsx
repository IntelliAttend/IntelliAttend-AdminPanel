/**
 * VS Code-style horizontal split with a draggable divider.
 *
 * Renders exactly two children (left, right) and lets the user drag the divider
 * to change how much width each side gets. The chosen percentage is clamped to
 * sensible bounds and persisted so it survives re-renders, navigation and
 * reloads. On small screens the panes stack and the divider is hidden.
 */
import { Children, useRef, useState, type ReactNode } from 'react'
import { Box, alpha } from '@mui/material'

const STORAGE_PREFIX = 'ia.paper-editor.split.'

function readStoredPercent(key: string, fallback: number, min: number, max: number): number {
  try {
    const raw = window.localStorage.getItem(STORAGE_PREFIX + key)
    const value = raw === null ? Number.NaN : Number(raw)
    if (Number.isFinite(value)) return Math.min(max, Math.max(min, value))
  } catch {
    // Ignore unavailable storage.
  }
  return fallback
}

export default function ResizableSplit({
  children,
  storageKey,
  defaultLeft = 60,
  minLeft = 30,
  maxLeft = 78,
}: {
  children: ReactNode
  storageKey: string
  /** Initial left width as a percentage. */
  defaultLeft?: number
  minLeft?: number
  maxLeft?: number
}) {
  const [leftPercent, setLeftPercent] = useState(() =>
    readStoredPercent(storageKey, defaultLeft, minLeft, maxLeft),
  )
  const containerRef = useRef<HTMLDivElement>(null)
  const draggingRef = useRef(false)
  const latestPercentRef = useRef(leftPercent)

  const persist = (value: number) => {
    try {
      window.localStorage.setItem(STORAGE_PREFIX + storageKey, String(Math.round(value)))
    } catch {
      // Ignore unavailable storage.
    }
  }

  const handlePointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    draggingRef.current = true
    try {
      event.currentTarget.setPointerCapture(event.pointerId)
    } catch {
      // Pointer capture is best-effort (synthetic or unsupported pointers).
    }
    event.preventDefault()
  }

  const handlePointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current || !containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    if (rect.width <= 0) return
    const percent = ((event.clientX - rect.left) / rect.width) * 100
    const clamped = Math.min(maxLeft, Math.max(minLeft, percent))
    latestPercentRef.current = clamped
    setLeftPercent(clamped)
  }

  const finishDrag = (event: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return
    draggingRef.current = false
    try {
      event.currentTarget.releasePointerCapture(event.pointerId)
    } catch {
      // Capture may already be released.
    }
    persist(latestPercentRef.current)
  }

  const [left, right] = Children.toArray(children)

  return (
    <Box
      ref={containerRef}
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: `${leftPercent}% 12px minmax(0, 1fr)` },
        columnGap: 0,
        rowGap: { xs: 1.5, md: 0 },
        alignItems: 'stretch',
        flex: 1,
        minHeight: 0,
        overflow: { xs: 'visible', md: 'hidden' },
      }}
    >
      <Box
        sx={{
          minWidth: 0,
          minHeight: { md: 0 },
          display: 'flex',
          flexDirection: 'column',
          overflow: { xs: 'visible', md: 'hidden' },
        }}
      >
        {left}
      </Box>

      <Box
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize editing panel and paper preview"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishDrag}
        onPointerCancel={finishDrag}
        sx={{
          display: { xs: 'none', md: 'flex' },
          position: 'relative',
          cursor: 'col-resize',
          touchAction: 'none',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'background-color 0.15s ease',
          '&:hover': { bgcolor: (t) => alpha(t.palette.primary.main, 0.06) },
          '&:active': { bgcolor: (t) => alpha(t.palette.primary.main, 0.1) },
          '&::before': {
            content: '""',
            position: 'absolute',
            top: 8,
            bottom: 8,
            left: '50%',
            width: '2px',
            transform: 'translateX(-50%)',
            borderRadius: '2px',
            bgcolor: 'divider',
            transition: 'background-color 0.15s ease, width 0.15s ease',
          },
          '&:hover::before': {
            bgcolor: 'primary.main',
            width: '3px',
          },
          '&:active::before': {
            bgcolor: 'primary.main',
            width: '3px',
          },
        }}
      />

      <Box
        sx={{
          minWidth: 0,
          minHeight: { md: 0 },
          display: 'flex',
          flexDirection: 'column',
          overflow: { xs: 'visible', md: 'hidden' },
        }}
      >
        {right}
      </Box>
    </Box>
  )
}
