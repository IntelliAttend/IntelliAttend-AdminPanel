import { useEffect, useRef, useState } from 'react'
import {
  Alert, Box, Button, CircularProgress, IconButton, LinearProgress, Tooltip, Typography, alpha, useTheme,
} from '@mui/material'
import { FileText, Maximize, Minimize, RotateCcw, X } from 'lucide-react'
import * as pdfjsLib from 'pdfjs-dist'
import workerSrc from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { PageFlip } from 'page-flip'
import { getOrFetchResourceUrl, type GetPresignedUrl, type PreviewResource } from './ResourcePreview'

pdfjsLib.GlobalWorkerOptions.workerSrc = workerSrc

const DEFAULT_ASPECT = 0.72
const FLIP_COOLDOWN = 900

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)

const hardCoverGradient = 'linear-gradient(135deg, #16213e, #1a1a2e)'
const softCoverGradient = 'linear-gradient(135deg, #0f3460, #16213e)'

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max)

const formatBytes = (b: number) =>
  b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(1)} MB`

const typeLabelOf = (mime: string, name: string): string => {
  const ext = (name.split('.').pop() || '').toLowerCase()
  if (ext === 'pdf' || mime.includes('pdf')) return 'PDF Document'
  if (ext === 'pptx' || ext === 'ppt' || mime.includes('presentation')) return 'Presentation'
  if (ext === 'docx' || ext === 'doc' || mime.includes('word')) return 'Word Document'
  if (ext === 'zip' || ext === 'rar' || ext === '7z' || mime.includes('zip')) return 'Archive'
  return (ext || 'file').toUpperCase()
}

function ensurePdfFlipBookStyles() {
  if (typeof document === 'undefined') return
  if (document.getElementById('pfb-styles')) return
  const style = document.createElement('style')
  style.id = 'pfb-styles'
  style.textContent = `
    .pfb-book { margin: 0 auto; cursor: ew-resize; position: relative; z-index: 1; }
    .pfb-book .pfb-page { background: #faf8f4; color: #444; overflow: hidden; cursor: default; position: relative; }
    .pfb-book .pfb-page::after {
      content: ''; position: absolute; inset: 0; pointer-events: none; z-index: 10;
      background: linear-gradient(90deg, rgba(0,0,0,0.03) 0%, transparent 2%, transparent 98%, rgba(0,0,0,0.03) 100%);
    }
    .pfb-cover-inner {
      width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center;
      justify-content: center; color: #fff; text-align: center; padding: 40px 32px;
      position: relative; overflow: hidden; box-sizing: border-box;
    }
    .pfb-deco-top { position: absolute; top: 18px; left: 22px; right: 22px; height: 1px; background: linear-gradient(90deg, transparent, rgba(255,255,255,0.25), transparent); }
    .pfb-deco-bottom { position: absolute; bottom: 18px; left: 22px; right: 22px; height: 1px; background: linear-gradient(90deg, transparent, rgba(255,255,255,0.25), transparent); }
    .pfb-emblem {
      width: 64px; height: 64px; border-radius: 50%; background: rgba(255,255,255,0.08);
      border: 2px solid rgba(255,255,255,0.18); display: flex; align-items: center;
      justify-content: center; margin-bottom: 20px; font-size: 30px; line-height: 1;
    }
    .pfb-divider { width: 48px; height: 2px; background: linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent); margin-bottom: 18px; }
    .pfb-divider.small { width: 32px; height: 1px; background: linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent); margin: 16px 0; }
    .pfb-cover-title { font-family: 'Playfair Display', Georgia, serif; font-size: 26px; font-weight: 900; margin: 0 0 8px; line-height: 1.25; max-width: 80%; }
    .pfb-cover-author { font-family: 'Inter', Arial, sans-serif; font-size: 12px; opacity: 0.75; letter-spacing: 0.5px; margin: 0; }
    .pfb-cover-cat {
      display: inline-block; padding: 5px 18px; border-radius: 100px; font-family: 'Inter', Arial, sans-serif;
      font-size: 9px; font-weight: 600; letter-spacing: 1.4px; text-transform: uppercase;
      background: rgba(255,255,255,0.1); color: rgba(255,255,255,0.85); border: 1px solid rgba(255,255,255,0.18);
    }
    .pfb-page-img-wrap { width: 100%; height: 100%; display: flex; flex-direction: column; background: #fff; }
    .pfb-page-img { width: 100%; flex: 1; min-height: 0; object-fit: contain; object-position: top center; background: #fff; }
    .pfb-page-num { text-align: center; padding: 6px 0; font-family: 'Lora', Georgia, serif; font-size: 10px; color: #b0b0b0; background: #fff; border-top: 1px solid #f0f0f0; flex-shrink: 0; }
  `
  document.head.appendChild(style)
}

const cleanFileName = (name: string) => {
  const base = name.replace(/\.pdf$/i, '').replace(/[-_]+/g, ' ').trim()
  return base.replace(/\b\w/g, (c) => c.toUpperCase()) || name
}

function buildPageNodes(container: HTMLElement, title: string, category: string, images: string[]) {
  const emoji = '📄'
  const bookEmoji = '📚'

  const cover = document.createElement('div')
  cover.className = 'pfb-page'
  cover.innerHTML = `
    <div class="pfb-cover-inner" style="background: ${softCoverGradient}">
      <div class="pfb-deco-top"></div>
      <div class="pfb-emblem"><span>${emoji}</span></div>
      <div class="pfb-divider"></div>
      <h2 class="pfb-cover-title">${escapeHtml(title)}</h2>
      <p class="pfb-cover-author">Uploaded by you</p>
      <div class="pfb-divider small"></div>
      <span class="pfb-cover-cat">${escapeHtml(category)}</span>
      <div class="pfb-deco-bottom"></div>
    </div>`
  container.appendChild(cover)

  images.forEach((src, index) => {
    const page = document.createElement('div')
    page.className = 'pfb-page'
    page.innerHTML = `
      <div class="pfb-page-img-wrap">
        <img class="pfb-page-img" src="${escapeHtml(src)}" alt="PDF page ${index + 1}">
        <div class="pfb-page-num">${index + 1}</div>
      </div>`
    container.appendChild(page)
  })

  const back = document.createElement('div')
  back.className = 'pfb-page'
  back.innerHTML = `
    <div class="pfb-cover-inner" style="background: ${hardCoverGradient}">
      <div class="pfb-deco-top"></div>
      <div class="pfb-emblem"><span>${bookEmoji}</span></div>
      <div class="pfb-divider"></div>
      <h2 class="pfb-cover-title">The End</h2>
      <p class="pfb-cover-author">Thank you for reading</p>
      <div class="pfb-divider small"></div>
      <span class="pfb-cover-cat">${escapeHtml(category)}</span>
      <div class="pfb-deco-bottom"></div>
    </div>`
  container.appendChild(back)
}

export interface PdfFlipBookProps {
  resource: PreviewResource
  getPresignedUrl: GetPresignedUrl
  onClose?: () => void
}

export default function PdfFlipBook({ resource, getPresignedUrl, onClose }: PdfFlipBookProps) {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'

  const stageRef = useRef<HTMLDivElement | null>(null)
  const bookElRef = useRef<HTMLDivElement | null>(null)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const onCloseRef = useRef(onClose)
  const statusRef = useRef<'loading' | 'ready' | 'error'>('loading')
  const lastImagesRef = useRef<string[]>([])
  const lastAspectRef = useRef(DEFAULT_ASPECT)

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [progress, setProgress] = useState({ current: 0, total: 0 })
  const [reloadKey, setReloadKey] = useState(0)
  const [isFullscreen, setIsFullscreen] = useState(false)

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  // QE-008/perf: Playfair Display + Lora are only used by this component's
  // injected cover/page styles — load them on mount instead of pulling
  // them in the render-blocking initial stylesheet for every user.
  useEffect(() => {
    const id = 'pfb-display-fonts'
    if (document.getElementById(id)) return
    const link = document.createElement('link')
    link.id = id
    link.rel = 'stylesheet'
    link.href =
      'https://fonts.googleapis.com/css2?family=Playfair+Display:wght@500;700;900&family=Lora:ital,wght@0,400;0,600;1,400&display=swap'
    document.head.appendChild(link)
  }, [])

  useEffect(() => {
    const onChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement))
      // Re-run the book layout after the fullscreen transition. build() is
      // a no-op re-download (it short-circuits to the cached page images), so
      // this simply re-measures the stage at its new fullscreen size and lays
      // the book out from scratch — guarantees it isn't left blank.
      setReloadKey((k) => k + 1)
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
      } else {
        await rootRef.current?.requestFullscreen?.()
      }
    } catch (err) {
      console.error('[fullscreen]', err)
    }
  }

  useEffect(() => {
    ensurePdfFlipBookStyles()

    let alive = true
    let pageFlip: PageFlip | null = null
    let hoverTimer: ReturnType<typeof setInterval> | null = null
    let hoverZone: 'left' | 'right' | null = null
    let flippedZone: 'left' | 'right' | null = null
    let lastFlipTime = 0
    let resizeRaf: number | null = null
    const abort = new AbortController()
    const stage = stageRef.current
    const bookEl = bookElRef.current

    const isAnimatingFlip = () => {
      if (!pageFlip) return false
      const state = pageFlip.getState()
      return state === 'user_fold' || state === 'flipping'
    }

    const maybeHoverFlip = () => {
      if (!alive || !pageFlip || !hoverZone || hoverZone === flippedZone) return
      if (isAnimatingFlip()) return
      const now = Date.now()
      if (now - lastFlipTime < FLIP_COOLDOWN) return
      const current = pageFlip.getCurrentPageIndex()
      const total = pageFlip.getPageCount()
      if (hoverZone === 'right' && current < total - 1) {
        lastFlipTime = now
        flippedZone = 'right'
        pageFlip.flipNext('bottom')
      } else if (hoverZone === 'left' && current > 0) {
        lastFlipTime = now
        flippedZone = 'left'
        pageFlip.flipPrev('bottom')
      } else {
        flippedZone = hoverZone
      }
    }

    const onMouseMove = (event: MouseEvent) => {
      if (!alive || !pageFlip) return
      const rect = bookEl!.getBoundingClientRect()
      hoverZone = event.clientX - rect.left < rect.width / 2 ? 'left' : 'right'
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (!alive) return
      if (event.key === 'Escape') {
        // In fullscreen the browser handles Esc (exits fullscreen) — don't close
        // on the same press, otherwise the reader closes unexpectedly.
        if (document.fullscreenElement) return
        onCloseRef.current?.()
        return
      }
      if (!pageFlip || isAnimatingFlip()) return
      if (event.key === 'ArrowRight') pageFlip.flipNext('bottom')
      else if (event.key === 'ArrowLeft') pageFlip.flipPrev('bottom')
    }

    const initBook = (imageUrls: string[], aspect: number) => {
      if (!alive || !stage || !bookEl) return
      const sw = stage.clientWidth
      const sh = stage.clientHeight
      if (sw < 200 || sh < 120) return

      if (pageFlip) {
        try { pageFlip.destroy() } catch { /* ignore */ }
        pageFlip = null
      }
      bookEl.innerHTML = ''

      const targetW = sw
      const targetH = sh
      let pageWidth = Math.round(Math.min(targetW, targetH / aspect))
      pageWidth = Math.max(pageWidth, 200)
      let bookHeight = Math.round(pageWidth * aspect)
      // Size nudge: make the book bigger than the exact fit — +320px page
      // width / +105px page height — clamped to the stage so it never clips.
      pageWidth = Math.min(pageWidth + 320, Math.round(targetW))
      bookHeight = Math.min(bookHeight + 105, Math.round(targetH))

      buildPageNodes(bookEl, cleanFileName(resource.file_name), 'PDF Upload', imageUrls)

      try {
        pageFlip = new PageFlip(bookEl, {
          width: pageWidth,
          height: bookHeight,
          size: 'fixed',
          drawShadow: true,
          flippingTime: 700,
          usePortrait: true,
          startZIndex: 0,
          autoSize: false,
          maxShadowOpacity: 0.4,
          showCover: true,
          showPageCorners: false,
          mobileScrollSupport: true,
        })
        pageFlip.loadFromHTML(bookEl.querySelectorAll('.pfb-page'))
        hoverZone = null
        flippedZone = null
        if (alive) {
          statusRef.current = 'ready'
          setStatus('ready')
        }
      } catch (err) {
        console.error('Failed to initialise flip book:', err)
        if (alive) {
          statusRef.current = 'error'
          setStatus('error')
        }
      }
    }

    const build = async () => {
      // Already rendered page images (e.g. after a fullscreen toggle)? Don't
      // re-download the PDF — just lay the book out at the current stage size.
      if (lastImagesRef.current.length > 0 && statusRef.current === 'ready') {
        initBook(lastImagesRef.current, lastAspectRef.current)
        return
      }
      statusRef.current = 'loading'
      setStatus('loading')
      setProgress({ current: 0, total: 0 })
      try {
        const url = await getOrFetchResourceUrl(resource.id, getPresignedUrl)
        if (!alive) return
        if (!url) throw new Error('Could not resolve the file URL')

        const res = await fetch(url, { signal: abort.signal })
        if (!res.ok) throw new Error('Failed to download the PDF')
        const arrayBuffer = await res.arrayBuffer()
        if (!alive) return

        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
        const totalPages = pdf.numPages

        const images: string[] = []
        let aspect = DEFAULT_ASPECT

        for (let i = 1; i <= totalPages; i++) {
          if (!alive) {
            void pdf.cleanup().catch(() => { /* ignore */ })
            return
          }
          setProgress({ current: i - 1, total: totalPages })

          const page = await pdf.getPage(i)
          const base = page.getViewport({ scale: 1 })
          const scale = clamp(1600 / Math.max(base.width, base.height), 1, 2.5)
          const viewport = page.getViewport({ scale })
          if (i === 1) aspect = clamp(viewport.height / viewport.width, 0.5, 1.5)

          const canvas = document.createElement('canvas')
          canvas.width = Math.floor(viewport.width)
          canvas.height = Math.floor(viewport.height)
          const ctx = canvas.getContext('2d')
          if (ctx) {
            await page.render({ canvas, canvasContext: ctx, viewport }).promise
            if (alive) images.push(canvas.toDataURL('image/jpeg', 0.9))
          }
        }

        try { await pdf.cleanup() } catch { /* ignore */ }
        if (!alive || images.length === 0) return

        lastImagesRef.current = images
        lastAspectRef.current = aspect
        initBook(images, aspect)
      } catch (err) {
        if (alive) {
          console.error('Failed to build PDF flip book:', err)
          statusRef.current = 'error'
          setStatus('error')
        }
      }
    }

    bookEl?.addEventListener('mousemove', onMouseMove)
    window.addEventListener('keydown', onKeyDown)
    hoverTimer = setInterval(maybeHoverFlip, 250)

    const observer = new ResizeObserver(() => {
      if (resizeRaf !== null) cancelAnimationFrame(resizeRaf)
      resizeRaf = requestAnimationFrame(() => {
        if (alive && statusRef.current === 'ready' && lastImagesRef.current.length > 0) {
          initBook(lastImagesRef.current, lastAspectRef.current)
        }
      })
    })
    if (stage) observer.observe(stage)

    build()

    return () => {
      alive = false
      abort.abort()
      if (hoverTimer !== null) clearInterval(hoverTimer)
      window.removeEventListener('keydown', onKeyDown)
      bookEl?.removeEventListener('mousemove', onMouseMove)
      if (resizeRaf !== null) cancelAnimationFrame(resizeRaf)
      observer.disconnect()
      if (pageFlip) {
        try { pageFlip.destroy() } catch { /* ignore */ }
        pageFlip = null
      }
      if (bookEl) bookEl.innerHTML = ''
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resource.id, getPresignedUrl, reloadKey])

  return (
    <Box
      ref={rootRef}
      sx={{
        position: isFullscreen ? 'fixed' : 'relative',
        top: isFullscreen ? 0 : undefined,
        left: isFullscreen ? 0 : undefined,
        width: isFullscreen ? '100vw' : '100%',
        height: isFullscreen ? '100vh' : '100%',
        zIndex: isFullscreen ? 1300 : undefined,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        bgcolor: isDark ? '#0d1117' : '#f8fafc',
      }}
    >
      <Box
        sx={{
          flexShrink: 0,
          px: 2,
          py: 1,
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          borderBottom: '1px solid',
          borderColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
          bgcolor: isDark ? '#141414' : '#ffffff',
        }}
      >
        <Box
          sx={{
            p: 0.85,
            borderRadius: 1.5,
            bgcolor: alpha('#ef4444', 0.1),
            color: '#ef4444',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <FileText size={18} />
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Tooltip title={resource.file_name} arrow placement="top-start">
            <Typography
              variant="body2"
              noWrap
              sx={{ fontWeight: 700, fontSize: '0.9rem' }}
            >
              {resource.file_name}
            </Typography>
          </Tooltip>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
            {typeLabelOf(resource.mime_type, resource.file_name)} &middot; {formatBytes(resource.file_size)}
          </Typography>
        </Box>
        <Tooltip title={isFullscreen ? 'Exit full screen' : 'Full screen'} arrow>
          <IconButton size="small" onClick={toggleFullscreen} sx={{ color: 'text.secondary' }}>
            {isFullscreen ? <Minimize size={18} /> : <Maximize size={18} />}
          </IconButton>
        </Tooltip>
        <Tooltip title="Close (Esc)" arrow>
          <IconButton
            size="small"
            onClick={() => onCloseRef.current?.()}
            aria-label="Close preview"
            sx={{ color: 'text.secondary', '&:hover': { color: 'error.main' } }}
          >
            <X size={18} />
          </IconButton>
        </Tooltip>
      </Box>
      <Box
        ref={stageRef}
        sx={{
          flex: 1,
          minHeight: 0,
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          px: 2,
          py: 1,
        }}
      >
        <Box sx={{ display: status === 'ready' ? 'block' : 'none', maxWidth: '100%', maxHeight: '100%' }}>
          <div ref={bookElRef} className="pfb-book" />
        </Box>

        {(status === 'loading' || status === 'error') && (
          <Box
            sx={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              bgcolor: isDark ? alpha('#0d1117', 0.92) : alpha('#f8fafc', 0.92),
              zIndex: 20,
            }}
          >
            {status === 'loading' && (
              <Box sx={{ width: 340, maxWidth: '80%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5 }}>
                <CircularProgress size={30} thickness={4} />
                <Typography variant="body2" sx={{ fontWeight: 600, color: isDark ? '#e5e7eb' : '#334155' }}>
                  Preparing your book…
                </Typography>
                <LinearProgress
                  variant="determinate"
                  value={progress.total ? (progress.current / progress.total) * 100 : 0}
                  sx={{ width: '100%', height: 6, borderRadius: 3 }}
                />
                <Typography variant="caption" sx={{ color: isDark ? '#94a3b8' : '#94a3b8' }}>
                  {progress.total ? `Rendering page ${Math.min(progress.current + 1, progress.total)} of ${progress.total}` : 'Loading PDF…'}
                </Typography>
              </Box>
            )}
            {status === 'error' && (
              <Box sx={{ width: 380, maxWidth: '85%', display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                <Alert severity="error" variant="outlined" sx={{ borderRadius: 2, fontSize: '0.82rem' }}>
                  Could not open this PDF as a book. It may be damaged or the download failed.
                </Alert>
                <Box sx={{ display: 'flex', justifyContent: 'center', gap: 1.5, mt: 0.5 }}>
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<RotateCcw size={14} />}
                    onClick={() => setReloadKey((k) => k + 1)}
                  >
                    Try again
                  </Button>
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<X size={14} />}
                    onClick={() => onCloseRef.current?.()}
                  >
                    Close
                  </Button>
                </Box>
              </Box>
            )}
          </Box>
        )}
      </Box>
    </Box>
  )
}