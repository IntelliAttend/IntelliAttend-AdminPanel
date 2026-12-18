/* eslint-disable react-refresh/only-export-components */
import {
  Box, Typography, Card, IconButton, Tooltip, Button,
  alpha, useTheme, CircularProgress,
} from '@mui/material'
import {
  FileText, Download, FileImage, FileVideo, FileAudio, FileArchive,
  FileCode, FileSpreadsheet, Presentation, File, X, ExternalLink,
  Maximize2, Minimize2,
} from 'lucide-react'
import { useState, useRef, useEffect } from 'react'
import { renderAsync } from 'docx-preview'
import JSZip from 'jszip'

export const brandTeal = '#0d9488'

export const formatSize = (b: number) =>
  b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(1)} MB`

export type FileCategory = 'pdf' | 'docx' | 'text' | 'csv' | 'image' | 'video' | 'audio' | 'archive' | 'presentation' | 'pages' | 'other'

export const getFileCategory = (mimeType?: string, fileName?: string): FileCategory => {
  const m = (mimeType || '').toLowerCase()
  const ext = (fileName || '').split('.').pop()?.toLowerCase() || ''

  if (m.includes('pdf') || ext === 'pdf') return 'pdf'
  if (
    m.includes('wordprocessingml.document') ||
    m.includes('msword') ||
    ext === 'docx' ||
    ext === 'doc'
  ) return 'docx'
  if (m.includes('pages') || ext === 'pages') return 'pages'
  if (m.includes('csv') || ext === 'csv') return 'csv'
  if (
    m.includes('text') ||
    m.includes('json') ||
    m.includes('xml') ||
    m.includes('javascript') ||
    m.includes('typescript') ||
    [
      'txt', 'json', 'xml', 'js', 'ts', 'jsx', 'tsx', 'md', 'markdown',
      'log', 'py', 'java', 'c', 'cpp', 'h', 'hpp', 'cs', 'html', 'css',
      'yaml', 'yml', 'env', 'sh', 'sql', 'rs', 'go', 'php', 'rb'
    ].includes(ext)
  ) return 'text'
  if (m.includes('image') || ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp', 'ico', 'avif'].includes(ext)) return 'image'
  if (m.includes('video') || ['mp4', 'webm', 'ogg', 'mov', 'avi', 'mkv'].includes(ext)) return 'video'
  if (m.includes('audio') || ['mp3', 'wav', 'aac', 'flac', 'm4a'].includes(ext)) return 'audio'
  if (m.includes('presentation') || m.includes('powerpoint') || ['ppt', 'pptx', 'key'].includes(ext)) return 'presentation'
  if (m.includes('spreadsheet') || m.includes('excel') || ['xls', 'xlsx', 'numbers'].includes(ext)) return 'archive'
  if (
    m.includes('zip') ||
    m.includes('rar') ||
    m.includes('archive') ||
    m.includes('compressed') ||
    m.includes('tar') ||
    m.includes('gzip') ||
    ['zip', 'rar', '7z', 'tar', 'gz', 'bz2'].includes(ext)
  ) return 'archive'

  return 'other'
}

export const getFileIcon = (mimeType?: string, fileName?: string) => {
  const cat = getFileCategory(mimeType, fileName)
  switch (cat) {
    case 'pdf': return <FileText size={20} color="#ef4444" />
    case 'image': return <FileImage size={20} color="#8b5cf6" />
    case 'video': return <FileVideo size={20} color="#f59e0b" />
    case 'audio': return <FileAudio size={20} color="#06b6d4" />
    case 'docx': return <FileText size={20} color="#0284c7" />
    case 'csv': return <FileSpreadsheet size={20} color="#10b981" />
    case 'text': return <FileCode size={20} color="#0284c7" />
    case 'presentation': return <Presentation size={20} color="#f59e0b" />
    case 'archive': return <FileArchive size={20} color="#f97316" />
    case 'pages': return <FileText size={20} color="#0d9488" />
    default: return <File size={20} color="#94a3b8" />
  }
}

export const getFileTypeLabel = (mimeType?: string, fileName?: string) => {
  const cat = getFileCategory(mimeType, fileName)
  switch (cat) {
    case 'pdf': return 'PDF'
    case 'image': return 'Image'
    case 'video': return 'Video'
    case 'audio': return 'Audio'
    case 'docx': return 'Document (DOCX)'
    case 'csv': return 'CSV Spreadsheet'
    case 'text': return 'Text'
    case 'presentation': return 'Presentation'
    case 'archive': return 'Archive'
    case 'pages': return 'Pages Document'
    default: return 'File'
  }
}

export const getFileColor = (mimeType?: string, fileName?: string) => {
  const cat = getFileCategory(mimeType, fileName)
  switch (cat) {
    case 'pdf': return '#ef4444'
    case 'image': return '#8b5cf6'
    case 'video': return '#f59e0b'
    case 'audio': return '#06b6d4'
    case 'docx': return '#0284c7'
    case 'csv': return '#10b981'
    case 'text': return '#0284c7'
    case 'presentation': return '#f59e0b'
    case 'archive': return '#f97316'
    case 'pages': return '#0d9488'
    default: return '#64748b'
  }
}

export const canPreviewInline = (mimeType?: string, fileName?: string): boolean => {
  const cat = getFileCategory(mimeType, fileName)
  return cat === 'pdf' || cat === 'image' || cat === 'docx' || cat === 'text' || cat === 'csv'
}

export async function extractPagesPreview(blob: Blob): Promise<string | null> {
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
    return null
  } catch {
    return null
  }
}

export interface PreviewResource {
  id: string
  faculty_id?: string | null
  file_name: string
  file_size: number
  mime_type: string
  created_at?: string | null
}

export type GetPresignedUrl = (resourceId: string) => Promise<{ success?: boolean; url?: string; error?: string } | undefined>

interface PreviewCacheItem {
  url: string
  textContent?: string
  docxBuffer?: ArrayBuffer
  pagesPreviewUrl?: string
}

export const previewCache = new Map<string, PreviewCacheItem>()
const inFlightRequests = new Map<string, Promise<PreviewCacheItem | null>>()

export async function fetchResourcePreview(resource: PreviewResource, getPresignedUrl: GetPresignedUrl): Promise<PreviewCacheItem | null> {
  const cached = previewCache.get(resource.id)
  if (cached) return cached

  const inFlight = inFlightRequests.get(resource.id)
  if (inFlight) return inFlight

  const fetchPromise = (async () => {
    try {
      const data = await getPresignedUrl(resource.id)
      if (!data?.success || !data?.url) {
        return null
      }

      const fileUrl = data.url
      const cat = getFileCategory(resource.mime_type, resource.file_name)

      if (cat === 'docx') {
        const res = await fetch(fileUrl)
        if (!res.ok) throw new Error('Failed to fetch docx file')
        const buf = await res.arrayBuffer()
        const previewItem: PreviewCacheItem = { url: fileUrl, docxBuffer: buf }
        previewCache.set(resource.id, previewItem)
        return previewItem
      }

      if (cat === 'pages') {
        const res = await fetch(fileUrl)
        if (!res.ok) throw new Error('Failed to fetch pages file')
        const blob = await res.blob()
        const pagesThumbUrl = await extractPagesPreview(blob)
        if (!pagesThumbUrl) throw new Error('Could not extract preview from pages file')
        const previewItem: PreviewCacheItem = { url: fileUrl, pagesPreviewUrl: pagesThumbUrl }
        previewCache.set(resource.id, previewItem)
        return previewItem
      }

      if (cat === 'text' || cat === 'csv') {
        const res = await fetch(fileUrl)
        if (!res.ok) throw new Error('Failed to fetch text file')
        const txt = await res.text()
        const trimmed = txt.slice(0, 100000)
        const previewItem: PreviewCacheItem = { url: fileUrl, textContent: trimmed }
        previewCache.set(resource.id, previewItem)
        return previewItem
      }

      // For PDF, Image, etc., the presigned URL is immediately ready for native rendering
      const previewItem: PreviewCacheItem = { url: fileUrl }
      previewCache.set(resource.id, previewItem)
      return previewItem
    } catch (err) {
      console.error('Error loading preview for resource', resource.id, err)
      return null
    } finally {
      inFlightRequests.delete(resource.id)
    }
  })()

  inFlightRequests.set(resource.id, fetchPromise)
  return fetchPromise
}

export async function getOrFetchResourceUrl(resourceId: string, getPresignedUrl: GetPresignedUrl): Promise<string | null> {
  const cached = previewCache.get(resourceId)
  if (cached?.url) return cached.url
  try {
    const data = await getPresignedUrl(resourceId)
    if (data?.success && data?.url) {
      if (!previewCache.has(resourceId)) {
        previewCache.set(resourceId, { url: data.url })
      } else {
        const existing = previewCache.get(resourceId)!
        existing.url = data.url
      }
      return data.url
    }
  } catch (err) {
    console.error('Failed to get presigned URL for', resourceId, err)
  }
  return null
}

export const PreviewContent = ({ resource, getPresignedUrl }: { resource: PreviewResource; getPresignedUrl: GetPresignedUrl }) => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const docxContainerRef = useRef<HTMLDivElement>(null)
  const renderedDocxIdRef = useRef<string | null>(null)
  const [renderingDocx, setRenderingDocx] = useState(false)

  const cat = getFileCategory(resource.mime_type, resource.file_name)
  const isPdf = cat === 'pdf'
  const isImage = cat === 'image'
  const isText = cat === 'text' || cat === 'csv'
  const isDocx = cat === 'docx'
  const isPages = cat === 'pages'
  const canPreview = canPreviewInline(resource.mime_type, resource.file_name)

  const [state, setState] = useState<{
    id: string
    data: PreviewCacheItem | null
    loading: boolean
    error: boolean
  }>(() => {
    const cached = previewCache.get(resource.id)
    return {
      id: resource.id,
      data: cached || null,
      loading: !cached && (canPreview || isPages),
      error: false,
    }
  })

  // Synchronously update state on prop change if cached data is already available
  if (state.id !== resource.id) {
    const cached = previewCache.get(resource.id)
    setState({
      id: resource.id,
      data: cached || null,
      loading: !cached && (canPreview || isPages),
      error: false,
    })
  }

  useEffect(() => {
    if (!canPreview && !isPages) return
    if (previewCache.has(resource.id)) return

    let active = true
    fetchResourcePreview(resource, getPresignedUrl).then((result) => {
      if (!active) return
      if (result) {
        setState({
          id: resource.id,
          data: result,
          loading: false,
          error: false,
        })
      } else {
        setState({
          id: resource.id,
          data: null,
          loading: false,
          error: true,
        })
      }
    })

    return () => {
      active = false
    }
  }, [resource, canPreview, isPages, getPresignedUrl])

  useEffect(() => {
    if (!isDocx || !state.data?.docxBuffer || !docxContainerRef.current) return
    const el = docxContainerRef.current
    if (renderedDocxIdRef.current === resource.id && el.children.length > 0) {
      return
    }

    let active = true
    el.innerHTML = ''
    queueMicrotask(() => setRenderingDocx(true))

    renderAsync(state.data.docxBuffer.slice(0), el, undefined, {
      className: 'docx',
      inWrapper: true,
      ignoreFonts: false,
      breakPages: true,
      ignoreLastRenderedPageBreak: false,
    })
      .then(() => {
        if (active) {
          renderedDocxIdRef.current = resource.id
          setRenderingDocx(false)
        }
      })
      .catch((err) => {
        console.error('Failed to render docx:', err)
        if (active) {
          el.innerHTML = ''
          renderedDocxIdRef.current = null
          setRenderingDocx(false)
        }
      })

    return () => {
      active = false
    }
  }, [isDocx, state.data?.docxBuffer, resource.id])

  if (state.loading) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', py: 8 }}>
        <CircularProgress size={32} sx={{ color: brandTeal }} />
      </Box>
    )
  }

  if (state.error || (!state.data && !state.loading)) {
    const fileColor = getFileColor(resource.mime_type, resource.file_name)
    const typeLabel = getFileTypeLabel(resource.mime_type, resource.file_name)
    return (
      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', py: 6, px: 3 }}>
        <Box sx={{ mb: 1.5, display: 'inline-flex', p: 2, borderRadius: 2, bgcolor: alpha(fileColor, 0.08) }}>
          {getFileIcon(resource.mime_type, resource.file_name)}
        </Box>
        <Typography variant="body2" sx={{ fontSize: '0.85rem', color: 'text.secondary', fontWeight: 600 }}>
          Preview unavailable
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem', display: 'block', mt: 0.5, textAlign: 'center', maxWidth: 300 }}>
          This file format cannot be previewed directly in the browser.
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', display: 'block', mt: 0.25 }}>
          {typeLabel} &middot; {formatSize(resource.file_size)}
        </Typography>
      </Box>
    )
  }

  const currentData = state.data

  if (isPdf && currentData?.url) {
    return (
      <Box sx={{ width: '100%', height: '100%', overflow: 'hidden', position: 'relative' }}>
        <iframe
          src={currentData.url}
          title={resource.file_name}
          style={{ width: '100%', height: '100%', border: 'none', display: 'block' }}
          allow="fullscreen"
        />
      </Box>
    )
  }

  if (isImage && currentData?.url) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', p: 2, overflow: 'auto' }}>
        <Box
          component="img"
          src={currentData.url}
          alt={resource.file_name}
          sx={{
            maxWidth: '100%',
            maxHeight: '100%',
            objectFit: 'contain',
            borderRadius: 2,
            boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.6)' : '0 2px 12px rgba(0,0,0,0.08)',
          }}
        />
      </Box>
    )
  }

  if (isText && currentData?.textContent !== undefined) {
    return (
      <Box sx={{ width: '100%', height: '100%', overflow: 'auto', p: { xs: 2, sm: 3, md: 4 }, display: 'flex', justifyContent: 'center' }}>
        <Card
          variant="outlined"
          sx={{
            width: '100%',
            maxWidth: 1100,
            minHeight: 'fit-content',
            p: { xs: 2.5, sm: 3.5 },
            bgcolor: isDark ? '#141414' : '#ffffff',
            borderColor: border,
            borderRadius: 2.5,
            boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.5)' : '0 2px 12px rgba(0,0,0,0.06)',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <Box
            component="pre"
            sx={{
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace',
              fontSize: { xs: '0.8rem', sm: '0.86rem' },
              lineHeight: 1.7,
              color: 'text.primary',
              m: 0,
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
              tabSize: 2,
            }}
          >
            {currentData.textContent || '(Empty file)'}
          </Box>
        </Card>
      </Box>
    )
  }

  if (isDocx && currentData?.docxBuffer) {
    return (
      <Box
        sx={{
          width: '100%',
          height: '100%',
          overflow: 'auto',
          p: { xs: 1.5, sm: 2.5, md: 3 },
          display: 'flex',
          justifyContent: 'center',
          position: 'relative',
        }}
      >
        {renderingDocx && (
          <Box
            sx={{
              position: 'absolute',
              top: '50%',
              left: '50%',
              transform: 'translate(-50%, -50%)',
              zIndex: 3,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 1.5,
              bgcolor: isDark ? 'rgba(0,0,0,0.75)' : 'rgba(255,255,255,0.85)',
              p: 3,
              borderRadius: 2,
              backdropFilter: 'blur(4px)',
            }}
          >
            <CircularProgress size={32} sx={{ color: brandTeal }} />
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
              Rendering document...
            </Typography>
          </Box>
        )}
        <Box
          ref={docxContainerRef}
          sx={{
            width: '100%',
            maxWidth: 900,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            '& .docx-wrapper': {
              bgcolor: 'transparent !important',
              p: '0 !important',
              width: '100% !important',
              maxWidth: '100% !important',
              boxSizing: 'border-box !important',
              display: 'flex !important',
              flexDirection: 'column !important',
              alignItems: 'center !important',
            },
            '& .docx-wrapper > section.docx, & section.docx': {
              bgcolor: '#ffffff !important',
              color: '#1e293b !important',
              boxShadow: isDark ? '0 4px 24px rgba(0,0,0,0.6)' : '0 2px 16px rgba(0,0,0,0.12)',
              mb: 3,
              borderRadius: '4px',
              maxWidth: '100% !important',
              boxSizing: 'border-box !important',
            },
            '& table': {
              maxWidth: '100% !important',
            },
            '& img': {
              maxWidth: '100% !important',
              height: 'auto !important',
            },
          }}
        />
      </Box>
    )
  }

  if (isPages && currentData?.pagesPreviewUrl) {
    return (
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', p: 2, overflow: 'auto' }}>
        <Box component="img" src={currentData.pagesPreviewUrl} alt={resource.file_name} sx={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: 2 }} />
      </Box>
    )
  }

  const fileColor = getFileColor(resource.mime_type, resource.file_name)
  const typeLabel = getFileTypeLabel(resource.mime_type, resource.file_name)
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', py: 6, px: 3 }}>
      <Box sx={{ mb: 1.5, display: 'inline-flex', p: 2, borderRadius: 2, bgcolor: alpha(fileColor, 0.08) }}>
        {getFileIcon(resource.mime_type, resource.file_name)}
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

export const PreviewPanelHeader = ({
  resource,
  isDark,
  border,
  isFullscreen,
  onDownload,
  onOpenExternal,
  onToggleFullscreen,
  onClose,
}: {
  resource: PreviewResource
  isDark: boolean
  border: string
  isFullscreen: boolean
  onDownload: (e: React.MouseEvent) => void
  onOpenExternal: (e: React.MouseEvent) => void
  onToggleFullscreen: () => void
  onClose: () => void
}) => (
  <Box sx={{
    px: { xs: 2, sm: 2.5 },
    py: 1.5,
    borderBottom: '1px solid',
    borderColor: border,
    display: 'flex',
    alignItems: 'center',
    gap: 1.5,
    bgcolor: isFullscreen ? (isDark ? '#141414' : '#ffffff') : (isDark ? '#161616' : '#f8fafc'),
    flexShrink: 0,
    zIndex: 2,
    ...(isFullscreen ? { position: 'sticky', top: 0 } : {}),
  }}>
    <Box sx={{ p: 0.85, borderRadius: 1.5, bgcolor: alpha(getFileColor(resource.mime_type, resource.file_name), 0.1), color: getFileColor(resource.mime_type, resource.file_name), display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
      {getFileIcon(resource.mime_type, resource.file_name)}
    </Box>
    <Box sx={{ minWidth: 0, flex: 1 }}>
      <Tooltip title={resource.file_name} arrow placement="top-start">
        <Typography variant="body2" sx={{ fontWeight: 700, fontSize: isFullscreen ? '0.92rem' : '0.85rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {resource.file_name}
        </Typography>
      </Tooltip>
      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap' }}>
        <span>{getFileTypeLabel(resource.mime_type, resource.file_name)} &middot; {formatSize(resource.file_size)}</span>
        {resource.faculty_id && <span>&middot; {resource.faculty_id}</span>}
        {resource.created_at && <span>&middot; {new Date(resource.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>}
      </Typography>
    </Box>

    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
      {isFullscreen ? (
        <>
          <Button
            variant="outlined"
            size="small"
            startIcon={<Download size={15} />}
            onClick={onDownload}
            sx={{
              borderRadius: 2,
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '0.78rem',
              color: 'text.primary',
              borderColor: border,
              display: { xs: 'none', sm: 'inline-flex' },
              '&:hover': { borderColor: brandTeal, bgcolor: alpha(brandTeal, 0.05) },
            }}
          >
            Download
          </Button>
          <Tooltip title="Open raw file in new tab" arrow>
            <IconButton aria-label="Open raw file in new tab" size="small" onClick={onOpenExternal} sx={{ color: 'text.secondary' }}>
              <ExternalLink size={16} />
            </IconButton>
          </Tooltip>
          <Button
            variant="contained"
            size="small"
            startIcon={<Minimize2 size={15} />}
            onClick={onToggleFullscreen}
            sx={{
              fontWeight: 700,
              fontSize: '0.8rem',
              textTransform: 'none',
              borderRadius: 2,
              px: 2,
              py: 0.65,
              bgcolor: brandTeal,
              color: '#ffffff',
              boxShadow: '0 2px 8px rgba(13, 148, 136, 0.25)',
              '&:hover': {
                bgcolor: '#0f766e',
              },
            }}
          >
            Exit Fullscreen
          </Button>
          <Tooltip title="Exit Fullscreen (Esc)" arrow>
            <IconButton onClick={onClose} size="small" aria-label="Exit fullscreen" sx={{ color: 'text.secondary', ml: 0.5 }}>
              <X size={18} />
            </IconButton>
          </Tooltip>
        </>
      ) : (
        <>
          <Tooltip title="Download" arrow>
            <IconButton aria-label="Download" size="small" onClick={onDownload} sx={{ color: 'text.secondary', '&:hover': { color: brandTeal } }}>
              <Download size={16} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Open raw file in new tab" arrow>
            <IconButton aria-label="Open raw file in new tab" size="small" onClick={onOpenExternal} sx={{ color: 'text.secondary' }}>
              <ExternalLink size={16} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Fullscreen preview" arrow>
            <IconButton aria-label="Fullscreen preview" size="small" onClick={onToggleFullscreen} sx={{ color: 'text.secondary', '&:hover': { color: brandTeal, bgcolor: alpha(brandTeal, 0.08) } }}>
              <Maximize2 size={16} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Close preview" arrow>
            <IconButton aria-label="Close preview" onClick={onClose} size="small" sx={{ color: 'text.secondary', '&:hover': { color: 'error.main' } }}>
              <X size={18} />
            </IconButton>
          </Tooltip>
        </>
      )}
    </Box>
  </Box>
)

export const clearPreviewCacheFor = (resourceId: string) => {
  previewCache.delete(resourceId)
  inFlightRequests.delete(resourceId)
}