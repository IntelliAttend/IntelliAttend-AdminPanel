import {
  Box, Typography, Card, Chip, Stack, IconButton, Tooltip, Snackbar, Alert,
  alpha, useTheme, CircularProgress,
} from '@mui/material'
import {
  FileText, Download, FileImage, FileVideo, FileAudio, FileArchive,
  FileCode, FileSpreadsheet, Presentation, File, X, ExternalLink,
  Maximize2, Minimize2,
} from 'lucide-react'
import { useState, useRef, useCallback, useEffect } from 'react'
import { motion } from 'framer-motion'
import { renderAsync } from 'docx-preview'
import JSZip from 'jszip'
import { useStudentResources, useStudentPresignedUrl } from '../hooks/useStudent'
import type { StudentResourceItem } from '../types'

const brandTeal = '#0d9488'

const formatSize = (b: number) =>
  b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(1)} MB`

const getFileIcon = (mimeType: string) => {
  const m = mimeType.toLowerCase()
  if (m.includes('pdf')) return <FileText size={20} color="#ef4444" />
  if (m.includes('image')) return <FileImage size={20} color="#8b5cf6" />
  if (m.includes('video')) return <FileVideo size={20} color="#f59e0b" />
  if (m.includes('audio')) return <FileAudio size={20} color="#06b6d4" />
  if (m.includes('zip') || m.includes('rar') || m.includes('archive') || m.includes('compressed'))
    return <FileArchive size={20} color="#f97316" />
  if (m.includes('spreadsheet') || m.includes('csv') || m.includes('excel'))
    return <FileSpreadsheet size={20} color="#10b981" />
  if (m.includes('presentation') || m.includes('powerpoint'))
    return <Presentation size={20} color="#f59e0b" />
  if (m.includes('code') || m.includes('json') || m.includes('xml') || m.includes('javascript'))
    return <FileCode size={20} color="#0284c7" />
  if (m.includes('word') || m.includes('document'))
    return <FileText size={20} color="#0284c7" />
  return <File size={20} color="#94a3b8" />
}

const getFileTypeLabel = (mimeType: string) => {
  const m = mimeType.toLowerCase()
  if (m.includes('pdf')) return 'PDF'
  if (m.includes('image')) return 'Image'
  if (m.includes('video')) return 'Video'
  if (m.includes('audio')) return 'Audio'
  if (m.includes('zip') || m.includes('rar') || m.includes('archive')) return 'Archive'
  if (m.includes('spreadsheet') || m.includes('csv') || m.includes('excel')) return 'Spreadsheet'
  if (m.includes('presentation') || m.includes('powerpoint')) return 'Presentation'
  if (m.includes('word') || m.includes('document')) return 'Document'
  if (m.includes('text')) return 'Text'
  return 'File'
}

const getFileColor = (mimeType: string) => {
  const m = mimeType.toLowerCase()
  if (m.includes('pdf')) return '#ef4444'
  if (m.includes('image')) return '#8b5cf6'
  if (m.includes('video')) return '#f59e0b'
  if (m.includes('audio')) return '#06b6d4'
  if (m.includes('zip') || m.includes('rar') || m.includes('archive')) return '#f97316'
  if (m.includes('spreadsheet') || m.includes('csv') || m.includes('excel')) return '#10b981'
  if (m.includes('presentation') || m.includes('powerpoint')) return '#f59e0b'
  if (m.includes('word') || m.includes('document')) return '#0284c7'
  return '#64748b'
}

const isDocxMime = (m: string) =>
  m.includes('wordprocessingml.document') || m.includes('msword')

const isPagesMime = (m: string) => m.includes('pages')

const canPreviewInline = (mimeType: string): boolean => {
  const m = mimeType.toLowerCase()
  return m.includes('pdf') || m.includes('image') || m.includes('text') || m.includes('json') || m.includes('xml') || m.includes('javascript') || isDocxMime(m)
}

// ── Try extracting preview PDF from a .pages ZIP archive ──────────────
async function extractPagesPreview(blob: Blob): Promise<string | null> {
  try {
    const zip = await JSZip.loadAsync(blob)
    const candidates = [
      'index/Preview.pdf', 'Index/Preview.pdf', 'preview.pdf', 'Preview.pdf',
      'index/Preview.jpg', 'Index/Preview.jpg', 'preview.jpg', 'Preview.jpg',
      'index/Preview.png', 'Index/Preview.png', 'preview.png', 'Preview.png',
      'Metadata/Preview.pdf', 'Metadata/Preview.jpg', 'Metadata/Preview.png',
    ]
    for (const name of candidates) {
      const file = zip.file(name)
      if (file) {
        const data = await file.async('blob')
        const ext = name.split('.').pop()?.toLowerCase()
        const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg'
          : ext === 'png' ? 'image/png'
          : 'application/pdf'
        return URL.createObjectURL(new Blob([data], { type: mime }))
      }
    }
    const indexFile = zip.file('index/Document.iwa')
    if (indexFile) {
      return null
    }
    return null
  } catch {
    return null
  }
}

// ── Right-side panel / fullscreen Preview Content ─────────────────────
const PreviewContent = ({ resource }: { resource: StudentResourceItem }) => {
  const presignedMutation = useStudentPresignedUrl()
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [textContent, setTextContent] = useState<string | null>(null)
  const [docxBuffer, setDocxBuffer] = useState<ArrayBuffer | null>(null)
  const [pagesPreviewUrl, setPagesPreviewUrl] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const docxContainerRef = useRef<HTMLDivElement>(null)
  const m = resource.mime_type.toLowerCase()
  const isPdf = m.includes('pdf')
  const isImage = m.includes('image')
  const isText = m.includes('text') || m.includes('json') || m.includes('xml') || m.includes('javascript')
  const isDocx = isDocxMime(m)
  const isPages = isPagesMime(m)
  const canPreview = canPreviewInline(resource.mime_type)

  useEffect(() => {
    if (!canPreview && !isPages) return
    let cancelled = false
    setLoading(true)
    setError(false)
    setPreviewUrl(null)
    setTextContent(null)
    setDocxBuffer(null)
    setPagesPreviewUrl(null)

    presignedMutation.mutateAsync(resource.id).then(async (r) => {
      if (cancelled) return
      if (!r.success || !r.url) {
        setError(true)
        setLoading(false)
        return
      }
      setPreviewUrl(r.url)

      if (isDocx) {
        try {
          const res = await fetch(r.url)
          if (!res.ok) throw new Error('Failed to fetch')
          const buf = await res.arrayBuffer()
          if (cancelled) return
          setDocxBuffer(buf)
          setLoading(false)
        } catch {
          if (!cancelled) { setError(true); setLoading(false) }
        }
      } else if (isPages) {
        try {
          const res = await fetch(r.url)
          if (!res.ok) throw new Error('Failed to fetch')
          const blob = await res.blob()
          if (cancelled) return
          const url = await extractPagesPreview(blob)
          if (cancelled) return
          if (url) {
            setPagesPreviewUrl(url)
          } else {
            setError(true)
          }
          setLoading(false)
        } catch {
          if (!cancelled) { setError(true); setLoading(false) }
        }
      } else if (isText) {
        try {
          const res = await fetch(r.url)
          if (!res.ok) throw new Error('Failed to fetch')
          const txt = await res.text()
          if (!cancelled) { setTextContent(txt.slice(0, 4000)); setLoading(false) }
        } catch {
          if (!cancelled) { setError(true); setLoading(false) }
        }
      } else {
        setLoading(false)
      }
    }).catch(() => {
      if (!cancelled) { setError(true); setLoading(false) }
    })

    return () => { cancelled = true }
  }, [resource.id, resource.mime_type])

  useEffect(() => {
    if (!docxBuffer || !isDocx || !docxContainerRef.current) return
    let cancelled = false
    const el = docxContainerRef.current
    el.innerHTML = ''
    renderAsync(docxBuffer, el, undefined, {
      className: 'docx-preview',
      inWrapper: true,
      ignoreFonts: false,
      breakPages: true,
      ignoreLastRenderedPageBreak: false,
    }).catch(() => {
      if (!cancelled) { el.innerHTML = ''; setError(true) }
    })
    return () => { cancelled = true; el.innerHTML = '' }
  }, [docxBuffer, isDocx])

  useEffect(() => {
    return () => {
      if (pagesPreviewUrl) URL.revokeObjectURL(pagesPreviewUrl)
    }
  }, [pagesPreviewUrl])

  if (loading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
        <CircularProgress size={32} sx={{ color: brandTeal }} />
      </Box>
    )
  }

  if (error) {
    const fileColor = getFileColor(resource.mime_type)
    const typeLabel = getFileTypeLabel(resource.mime_type)
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', py: 4, px: 3 }}>
        <Box sx={{ mb: 1.5, display: 'inline-flex', p: 2, borderRadius: 2, bgcolor: alpha(fileColor, 0.08) }}>
          {getFileIcon(resource.mime_type)}
        </Box>
        <Typography variant="body2" sx={{ fontSize: '0.85rem', color: 'text.secondary', fontWeight: 500 }}>
          Preview unavailable
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem', display: 'block', mt: 0.5, textAlign: 'center' }}>
          This file format cannot be previewed directly in the browser.
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', display: 'block', mt: 0.25 }}>
          {typeLabel} &middot; {formatSize(resource.file_size)}
        </Typography>
      </Box>
    )
  }

  if (isPdf && previewUrl) {
    return <iframe src={previewUrl} title={resource.file_name} style={{ width: '100%', height: '100%', border: 'none' }} />
  }

  if (isImage && previewUrl) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', p: 2 }}>
        <Box component="img" src={previewUrl} alt={resource.file_name} sx={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
      </Box>
    )
  }

  if (isText && textContent !== null) {
    return (
      <Box sx={{ width: '100%', height: '100%', overflow: 'auto', p: 2.5 }}>
        <Box component="pre" sx={{ fontFamily: 'monospace', fontSize: '0.78rem', lineHeight: 1.6, color: 'text.primary', m: 0, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
          {textContent}
        </Box>
      </Box>
    )
  }

  if (isDocx) {
    return (
      <Box
        ref={docxContainerRef}
        sx={{
          width: '100%',
          height: '100%',
          overflow: 'auto',
          p: 2,
          display: docxBuffer ? 'block' : 'none',
          '& .docx-preview': { width: '100%' },
          '& .docx-wrapper': { width: '100%', maxWidth: '100%' },
          img: { maxWidth: '100%', height: 'auto' },
        }}
      />
    )
  }

  if (isPages) {
    if (pagesPreviewUrl) {
      return (
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', p: 2 }}>
          <Box component="img" src={pagesPreviewUrl} alt={resource.file_name} sx={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
        </Box>
      )
    }
    const fileColor = getFileColor(resource.mime_type)
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', py: 4, px: 3 }}>
        <Box sx={{ mb: 1.5, display: 'inline-flex', p: 2, borderRadius: 2, bgcolor: alpha(fileColor, 0.08) }}>
          {getFileIcon(resource.mime_type)}
        </Box>
        <Typography variant="body2" sx={{ fontSize: '0.85rem', color: 'text.secondary', fontWeight: 500 }}>
          Preview unavailable
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem', display: 'block', mt: 0.5, textAlign: 'center' }}>
          This Pages document cannot be previewed in the browser.
        </Typography>
      </Box>
    )
  }

  const fileColor = getFileColor(resource.mime_type)
  const typeLabel = getFileTypeLabel(resource.mime_type)
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', py: 4, px: 3 }}>
      <Box sx={{ mb: 1.5, display: 'inline-flex', p: 2, borderRadius: 2, bgcolor: alpha(fileColor, 0.08) }}>
        {getFileIcon(resource.mime_type)}
      </Box>
      <Typography variant="body2" sx={{ fontSize: '0.85rem', color: 'text.secondary', fontWeight: 500 }}>
        Preview unavailable
      </Typography>
      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem', display: 'block', mt: 0.5, textAlign: 'center' }}>
        This file format cannot be previewed directly in the browser.
      </Typography>
      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', display: 'block', mt: 0.25 }}>
        {typeLabel} &middot; {formatSize(resource.file_size)}
      </Typography>
    </Box>
  )
}

// ── Panel Header (shared by normal + fullscreen) ─────────────────────
const PreviewPanelHeader = ({
  resource,
  isDark,
  border,
  isFullscreen,
  onDownload,
  onOpenExternal,
  onToggleFullscreen,
  onClose,
}: {
  resource: StudentResourceItem
  isDark: boolean
  border: string
  isFullscreen: boolean
  onDownload: (e: React.MouseEvent) => void
  onOpenExternal: (e: React.MouseEvent) => void
  onToggleFullscreen: () => void
  onClose: () => void
}) => (
  <Box sx={{ px: 2.5, py: 1.5, borderBottom: '1px solid', borderColor: border, display: 'flex', alignItems: 'center', gap: 1.5, bgcolor: isDark ? '#161616' : '#f8fafc', flexShrink: 0 }}>
    <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: alpha(getFileColor(resource.mime_type), 0.1), color: getFileColor(resource.mime_type), display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      {getFileIcon(resource.mime_type)}
    </Box>
    <Box sx={{ minWidth: 0, flex: 1 }}>
      <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.85rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
        {resource.file_name}
      </Typography>
      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
        {getFileTypeLabel(resource.mime_type)} &middot; {formatSize(resource.file_size)}
        {resource.faculty_id && ` · ${resource.faculty_id}`}
        {resource.created_at && ` · ${new Date(resource.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`}
      </Typography>
    </Box>
    <Tooltip title="Download" arrow>
      <IconButton size="small" onClick={onDownload} sx={{ color: 'text.secondary' }}>
        <Download size={16} />
      </IconButton>
    </Tooltip>
    <Tooltip title="Open in new tab" arrow>
      <IconButton size="small" onClick={onOpenExternal} sx={{ color: 'text.secondary' }}>
        <ExternalLink size={16} />
      </IconButton>
    </Tooltip>
    <Tooltip title={isFullscreen ? 'Exit full screen' : 'Full screen'} arrow>
      <IconButton size="small" onClick={onToggleFullscreen} sx={{ color: 'text.secondary' }}>
        {isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
      </IconButton>
    </Tooltip>
    <IconButton onClick={onClose} size="small" sx={{ color: 'text.secondary' }}>
      <X size={18} />
    </IconButton>
  </Box>
)

const StudentResources = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { data: resources, isLoading } = useStudentResources()
  const presignedMutation = useStudentPresignedUrl()
  const [snack, setSnack] = useState<{ msg: string; severity: 'success' | 'error' } | null>(null)
  const [selectedResource, setSelectedResource] = useState<StudentResourceItem | null>(null)
  const [hoveredResource, setHoveredResource] = useState<StudentResourceItem | null>(null)
  const [isPreviewFullscreen, setIsPreviewFullscreen] = useState(false)
  const [openExternalUrl, setOpenExternalUrl] = useState<string | null>(null)
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isOverPreviewPanelRef = useRef(false)

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const previewResource = selectedResource ?? hoveredResource

  // ── Lock body scroll when fullscreen ──
  useEffect(() => {
    if (isPreviewFullscreen) {
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => { document.body.style.overflow = '' }
  }, [isPreviewFullscreen])

  // ── Cleanup blob URLs for .pages "Open in new tab" ──
  useEffect(() => {
    return () => {
      if (openExternalUrl) URL.revokeObjectURL(openExternalUrl)
    }
  }, [openExternalUrl])

  const handleDownload = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation()
    e.preventDefault()
    if (!selectedResource) return
    const r = await presignedMutation.mutateAsync(selectedResource.id)
    if (r.success && r.url) {
      const a = document.createElement('a')
      a.href = r.url
      a.download = selectedResource.file_name
      a.style.display = 'none'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setSnack({ msg: 'Download started...', severity: 'success' })
    } else {
      setSnack({ msg: r.error || 'Failed to get URL', severity: 'error' })
    }
  }, [presignedMutation, selectedResource])

  const handleRowDownload = useCallback(async (e: React.MouseEvent, resourceId: string) => {
    e.stopPropagation()
    e.preventDefault()
    const r = await presignedMutation.mutateAsync(resourceId)
    if (r.success && r.url) {
      const a = document.createElement('a')
      a.href = r.url
      a.download = ''
      a.style.display = 'none'
      document.body.appendChild(a)
      a.click()
      document.body.removeChild(a)
      setSnack({ msg: 'Download started...', severity: 'success' })
    } else {
      setSnack({ msg: r.error || 'Failed to get URL', severity: 'error' })
    }
  }, [presignedMutation])

  const handleOpenExternal = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation()
    if (!selectedResource) return
    const r = await presignedMutation.mutateAsync(selectedResource.id)
    if (!r.success || !r.url) {
      setSnack({ msg: r.error || 'Failed to get URL', severity: 'error' })
      return
    }
    if (isPagesMime(selectedResource.mime_type)) {
      try {
        const res = await fetch(r.url)
        if (!res.ok) throw new Error('Failed to fetch')
        const blob = await res.blob()
        const previewUrl = await extractPagesPreview(blob)
        if (previewUrl) {
          if (openExternalUrl) URL.revokeObjectURL(openExternalUrl)
          setOpenExternalUrl(previewUrl)
          window.open(previewUrl, '_blank')
          setSnack({ msg: 'Opening preview...', severity: 'success' })
        } else {
          setSnack({ msg: 'Could not extract preview from Pages file', severity: 'error' })
        }
      } catch {
        setSnack({ msg: 'Failed to open Pages file', severity: 'error' })
      }
    } else {
      window.open(r.url, '_blank')
      setSnack({ msg: 'Opening file...', severity: 'success' })
    }
  }, [presignedMutation, selectedResource, openExternalUrl])

  const handleRowClick = useCallback((resource: StudentResourceItem) => {
    setSelectedResource(resource)
    setHoveredResource(null)
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
  }, [])

  const handleClosePreview = useCallback(() => {
    setSelectedResource(null)
    setIsPreviewFullscreen(false)
    setHoveredResource(null)
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
  }, [])

  const handleMouseEnter = useCallback((resource: StudentResourceItem) => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
    hoverTimerRef.current = setTimeout(() => {
      setHoveredResource(resource)
    }, 150)
  }, [])

  const handleMouseLeave = useCallback(() => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
    hoverTimerRef.current = setTimeout(() => {
      if (!isOverPreviewPanelRef.current) {
        setHoveredResource(null)
      }
    }, 100)
  }, [])

  const toggleFullscreen = useCallback(() => {
    setIsPreviewFullscreen((prev) => !prev)
  }, [])

  const handlePreviewPanelMouseEnter = useCallback(() => {
    isOverPreviewPanelRef.current = true
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
  }, [])

  const handlePreviewPanelMouseLeave = useCallback(() => {
    isOverPreviewPanelRef.current = false
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
    hoverTimerRef.current = setTimeout(() => {
      setHoveredResource(null)
    }, 100)
  }, [])

  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current)
    }
  }, [])

  const hasPreview = previewResource !== null

  const previewContent = previewResource ? (
    <PreviewContent resource={previewResource} />
  ) : null

  return (
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3, position: 'relative' }}
    >
      {/* ── Page Header ──────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>
            Learning Resources
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontSize: '0.84rem' }}>
            Materials shared by your faculty.
          </Typography>
        </Box>
        {resources && resources.length > 0 && (
          <Chip
            label={`${resources.length} file${resources.length !== 1 ? 's' : ''}`}
            size="small"
            sx={{
              height: 24,
              fontSize: '0.72rem',
              fontWeight: 600,
              bgcolor: alpha(brandTeal, 0.1),
              color: brandTeal,
              border: 'none',
            }}
          />
        )}
      </Box>

      {/* ── Split View: Resources List + Preview Panel ───────────────── */}
      <Box sx={{ display: 'flex', gap: 0, alignItems: 'stretch', minHeight: 500, position: 'relative' }}>
        {/* Left: Resources List */}
        <Card
          sx={{
            flex: hasPreview ? '1 1 0%' : '1 1 100%',
            minWidth: 0,
            borderRadius: 2.5,
            boxShadow: 'none',
            border: '1px solid',
            borderColor: border,
            overflow: 'hidden',
            bgcolor: isDark ? '#121212' : '#ffffff',
            transition: 'flex 0.3s ease',
          }}
        >
          <Box
            sx={{
              px: 2.5,
              py: 1.75,
              borderBottom: '1px solid',
              borderColor: border,
              bgcolor: headerBg,
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.92rem' }}>
              Shared Materials
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {resources && resources.length > 0
                ? 'Click a file to preview'
                : 'No resources uploaded yet'}
            </Typography>
          </Box>

          {isLoading && (
            <Box sx={{ py: 6, display: 'flex', justifyContent: 'center' }}>
              <CircularProgress size={28} sx={{ color: brandTeal }} />
            </Box>
          )}

          {!isLoading && (!resources || resources.length === 0) && (
            <Box sx={{ py: 8, textAlign: 'center' }}>
              <Box
                sx={{
                  p: 2,
                  borderRadius: 3,
                  bgcolor: isDark ? alpha('#fff', 0.04) : '#f8fafc',
                  display: 'inline-flex',
                  mb: 1.5,
                }}
              >
                <FileText size={32} color="#94a3b8" />
              </Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
                No resources available
              </Typography>
              <Typography variant="caption" color="text.secondary">
                Materials shared by your faculty will appear here.
              </Typography>
            </Box>
          )}

          {!isLoading && resources && resources.length > 0 && (
            <Stack spacing={0}>
              {resources.map((resource, index) => {
                const fileColor = getFileColor(resource.mime_type)
                const isSelected = selectedResource?.id === resource.id
                return (
                  <Box
                    key={resource.id}
                    component={motion.div}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: index * 0.03 }}
                    onClick={() => handleRowClick(resource)}
                    onMouseEnter={() => handleMouseEnter(resource)}
                    onMouseLeave={handleMouseLeave}
                    sx={{
                      px: 2.5,
                      py: 2,
                      display: 'flex',
                      alignItems: 'center',
                      gap: 2,
                      borderBottom: index < resources.length - 1 ? '1px solid' : 'none',
                      borderColor: border,
                      transition: 'all 0.15s ease',
                      cursor: 'pointer',
                      bgcolor: isSelected
                        ? alpha(brandTeal, 0.06)
                        : 'transparent',
                      borderLeft: isSelected ? `3px solid ${brandTeal}` : '3px solid transparent',
                      '&:hover': {
                        bgcolor: isSelected
                          ? alpha(brandTeal, 0.08)
                          : isDark ? alpha('#fff', 0.03) : alpha('#000', 0.015),
                      },
                    }}
                  >
                    <Box
                      sx={{
                        p: 1.25,
                        borderRadius: 2,
                        bgcolor: alpha(fileColor, 0.1),
                        color: fileColor,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      {getFileIcon(resource.mime_type)}
                    </Box>

                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography
                        variant="body2"
                        sx={{
                          fontWeight: 600,
                          fontSize: '0.88rem',
                          color: 'text.primary',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          lineHeight: 1.3,
                        }}
                      >
                        {resource.file_name}
                      </Typography>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5, flexWrap: 'wrap' }}>
                        <Chip
                          label={getFileTypeLabel(resource.mime_type)}
                          size="small"
                          sx={{
                            height: 20,
                            fontSize: '0.66rem',
                            fontWeight: 600,
                            bgcolor: alpha(fileColor, 0.1),
                            color: fileColor,
                            border: 'none',
                          }}
                        />
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                          {formatSize(resource.file_size)}
                        </Typography>
                        <Box sx={{ width: 3, height: 3, borderRadius: '50%', bgcolor: 'text.disabled', display: { xs: 'none', sm: 'block' } }} />
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', display: { xs: 'none', sm: 'block' } }}>
                          {resource.faculty_id}
                        </Typography>
                        <Box sx={{ width: 3, height: 3, borderRadius: '50%', bgcolor: 'text.disabled', display: { xs: 'none', sm: 'block' } }} />
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', display: { xs: 'none', sm: 'block' } }}>
                          {resource.created_at
                            ? new Date(resource.created_at).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })
                            : '-'}
                        </Typography>
                      </Box>
                      <Box sx={{ display: { xs: 'flex', sm: 'none' }, alignItems: 'center', gap: 1, mt: 0.5, flexWrap: 'wrap' }}>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                          {resource.faculty_id}
                        </Typography>
                        <Box sx={{ width: 3, height: 3, borderRadius: '50%', bgcolor: 'text.disabled' }} />
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                          {resource.created_at
                            ? new Date(resource.created_at).toLocaleDateString('en-US', {
                                month: 'short',
                                day: 'numeric',
                                year: 'numeric',
                              })
                            : '-'}
                        </Typography>
                      </Box>
                    </Box>

                    <Tooltip title="Download file" arrow>
                      <IconButton
                        size="small"
                        onClick={(e) => handleRowDownload(e, resource.id)}
                        disabled={presignedMutation.isPending}
                        sx={{
                          p: 1,
                          borderRadius: 1.5,
                          bgcolor: alpha(brandTeal, 0.1),
                          color: brandTeal,
                          flexShrink: 0,
                          transition: 'all 0.15s ease',
                          '&:hover': {
                            bgcolor: brandTeal,
                            color: '#ffffff',
                          },
                          '&.Mui-disabled': {
                            bgcolor: alpha(brandTeal, 0.05),
                            color: alpha(brandTeal, 0.4),
                          },
                        }}
                      >
                        <Download size={18} />
                      </IconButton>
                    </Tooltip>
                  </Box>
                )
              })}
            </Stack>
          )}
        </Card>

        {/* Right: Preview Panel — single stable container, CSS fullscreen toggle */}
        {hasPreview && previewResource && (
          <motion.div
            initial={{ width: 0, opacity: 0 }}
            animate={{ width: isPreviewFullscreen ? '100vw' : '48%', opacity: 1 }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            style={{
              overflow: 'hidden',
              flexShrink: 0,
              ...(isPreviewFullscreen && {
                position: 'fixed',
                top: 0,
                left: 0,
                zIndex: 10000,
                height: '100vh',
              }),
            }}
            onMouseEnter={handlePreviewPanelMouseEnter}
            onMouseLeave={handlePreviewPanelMouseLeave}
          >
            <Box
              sx={{
                width: '100%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                borderLeft: isPreviewFullscreen ? 'none' : '1px solid',
                borderColor: border,
                bgcolor: isDark ? '#1a1a1a' : '#ffffff',
                overflow: 'hidden',
              }}
            >
              <PreviewPanelHeader
                resource={previewResource}
                isDark={isDark}
                border={border}
                isFullscreen={isPreviewFullscreen}
                onDownload={handleDownload}
                onOpenExternal={handleOpenExternal}
                onToggleFullscreen={toggleFullscreen}
                onClose={handleClosePreview}
              />
              <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden', bgcolor: isDark ? '#111' : '#f1f5f9' }}>
                {previewContent}
              </Box>
            </Box>
          </motion.div>
        )}
      </Box>

      {/* ── Snackbar ──────────────────────────────────────────────────── */}
      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={4000}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          severity={snack?.severity || 'info'}
          variant="filled"
          sx={{ borderRadius: 2 }}
        >
          {snack?.msg}
        </Alert>
      </Snackbar>
    </Box>
  )
}

export default StudentResources
