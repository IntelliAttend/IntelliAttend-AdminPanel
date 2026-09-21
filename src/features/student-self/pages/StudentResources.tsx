import {
  Box, Typography, Card, Chip, Stack, IconButton, Tooltip, Snackbar, Alert,
  alpha, useTheme, CircularProgress, Dialog, Button,
} from '@mui/material'
import {
  FileText, Download, FileImage, FileVideo, FileAudio, FileArchive,
  FileCode, FileSpreadsheet, Presentation, File, X, ExternalLink,
  Maximize2, Minimize2,
} from 'lucide-react'
import { useState, useRef, useCallback, useEffect } from 'react'
import { motion } from 'framer-motion'
import { Reveal } from '@shared/components/Reveal'
import { renderAsync } from 'docx-preview'
import JSZip from 'jszip'
import { useStudentResources } from '../hooks/useStudent'
import apiClient from '@config/apiClient'
import type { StudentResourceItem } from '../types'

const brandTeal = '#0d9488'

const formatSize = (b: number) =>
  b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(1)} MB`

// eslint-disable-next-line react-refresh/only-export-components
export type FileCategory = 'pdf' | 'docx' | 'text' | 'csv' | 'image' | 'video' | 'audio' | 'archive' | 'presentation' | 'pages' | 'other'

// eslint-disable-next-line react-refresh/only-export-components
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

const getFileIcon = (mimeType?: string, fileName?: string) => {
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

const getFileTypeLabel = (mimeType?: string, fileName?: string) => {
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

const getFileColor = (mimeType?: string, fileName?: string) => {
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

const canPreviewInline = (mimeType?: string, fileName?: string): boolean => {
  const cat = getFileCategory(mimeType, fileName)
  return cat === 'pdf' || cat === 'image' || cat === 'docx' || cat === 'text' || cat === 'csv'
}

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
    return null
  } catch {
    return null
  }
}

interface PreviewCacheItem {
  url: string
  textContent?: string
  docxBuffer?: ArrayBuffer
  pagesPreviewUrl?: string
}

const previewCache = new Map<string, PreviewCacheItem>()
const inFlightRequests = new Map<string, Promise<PreviewCacheItem | null>>()

async function fetchResourcePreview(resource: StudentResourceItem): Promise<PreviewCacheItem | null> {
  const cached = previewCache.get(resource.id)
  if (cached) return cached

  const inFlight = inFlightRequests.get(resource.id)
  if (inFlight) return inFlight

  const fetchPromise = (async () => {
    try {
      const { data } = await apiClient.get<{ success: boolean; url?: string; error?: string }>(
        `/api/v1/student/resources/${resource.id}/presigned-url`
      )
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

async function getOrFetchResourceUrl(resourceId: string): Promise<string | null> {
  const cached = previewCache.get(resourceId)
  if (cached?.url) return cached.url
  try {
    const { data } = await apiClient.get<{ success: boolean; url?: string; error?: string }>(
      `/api/v1/student/resources/${resourceId}/presigned-url`
    )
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

const PreviewContent = ({ resource }: { resource: StudentResourceItem }) => {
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
    fetchResourcePreview(resource).then((result) => {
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
  }, [resource.id, canPreview, isPages])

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
            <IconButton size="small" onClick={onOpenExternal} sx={{ color: 'text.secondary' }}>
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
            <IconButton size="small" onClick={onDownload} sx={{ color: 'text.secondary', '&:hover': { color: brandTeal } }}>
              <Download size={16} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Open raw file in new tab" arrow>
            <IconButton size="small" onClick={onOpenExternal} sx={{ color: 'text.secondary' }}>
              <ExternalLink size={16} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Fullscreen preview" arrow>
            <IconButton size="small" onClick={onToggleFullscreen} sx={{ color: 'text.secondary', '&:hover': { color: brandTeal, bgcolor: alpha(brandTeal, 0.08) } }}>
              <Maximize2 size={16} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Close preview" arrow>
            <IconButton onClick={onClose} size="small" sx={{ color: 'text.secondary', '&:hover': { color: 'error.main' } }}>
              <X size={18} />
            </IconButton>
          </Tooltip>
        </>
      )}
    </Box>
  </Box>
)

const StudentResources = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { data: resources, isLoading } = useStudentResources()
  const [snack, setSnack] = useState<{ msg: string; severity: 'success' | 'error' } | null>(null)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [selectedResource, setSelectedResource] = useState<StudentResourceItem | null>(null)
  const [hoveredResource, setHoveredResource] = useState<StudentResourceItem | null>(null)
  const [isPreviewFullscreen, setIsPreviewFullscreen] = useState(false)
  const [openExternalUrl, setOpenExternalUrl] = useState<string | null>(null)
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const isOverPreviewPanelRef = useRef(false)

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const previewResource = hoveredResource ?? selectedResource

  useEffect(() => {
    return () => {
      if (openExternalUrl) URL.revokeObjectURL(openExternalUrl)
    }
  }, [openExternalUrl])

  const handleDownload = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation()
    e.preventDefault()
    const target = previewResource
    if (!target) return
    setDownloadingId(target.id)
    try {
      const url = await getOrFetchResourceUrl(target.id)
      if (url) {
        const a = document.createElement('a')
        a.href = url
        a.download = target.file_name
        a.style.display = 'none'
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        setSnack({ msg: 'Download started...', severity: 'success' })
      } else {
        setSnack({ msg: 'Failed to download file', severity: 'error' })
      }
    } finally {
      setDownloadingId(null)
    }
  }, [previewResource])

  const handleRowDownload = useCallback(async (e: React.MouseEvent, resourceId: string) => {
    e.stopPropagation()
    e.preventDefault()
    setDownloadingId(resourceId)
    try {
      const url = await getOrFetchResourceUrl(resourceId)
      if (url) {
        const a = document.createElement('a')
        a.href = url
        a.download = ''
        a.style.display = 'none'
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        setSnack({ msg: 'Download started...', severity: 'success' })
      } else {
        setSnack({ msg: 'Failed to download file', severity: 'error' })
      }
    } finally {
      setDownloadingId(null)
    }
  }, [])

  const handleOpenExternal = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation()
    const target = previewResource
    if (!target) return
    const cached = previewCache.get(target.id)
    const url = cached?.url || (await getOrFetchResourceUrl(target.id))
    if (!url) {
      setSnack({ msg: 'Failed to get URL', severity: 'error' })
      return
    }
    const cat = getFileCategory(target.mime_type, target.file_name)
    if (cat === 'pages') {
      try {
        let previewUrl = cached?.pagesPreviewUrl
        if (!previewUrl) {
          const res = await fetch(url)
          if (!res.ok) throw new Error('Failed to fetch')
          const blob = await res.blob()
          previewUrl = (await extractPagesPreview(blob)) || undefined
        }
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
      window.open(url, '_blank')
      setSnack({ msg: 'Opening file...', severity: 'success' })
    }
  }, [previewResource, openExternalUrl])

  const handleRowClick = useCallback((resource: StudentResourceItem) => {
    setSelectedResource(resource)
    setHoveredResource(null)
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
    fetchResourcePreview(resource)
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
      fetchResourcePreview(resource)
    }, 70)
  }, [])

  const handleRowMouseLeave = useCallback((resource: StudentResourceItem) => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
    hoverTimerRef.current = setTimeout(() => {
      if (!isOverPreviewPanelRef.current) {
        setHoveredResource((curr) => (curr?.id === resource.id ? null : curr))
      }
    }, 60)
  }, [])

  const handleListMouseLeave = useCallback(() => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
    hoverTimerRef.current = setTimeout(() => {
      if (!isOverPreviewPanelRef.current) {
        setHoveredResource(null)
      }
    }, 50)
  }, [])

  const toggleFullscreen = useCallback(() => {
    setIsPreviewFullscreen((prev) => {
      const next = !prev
      if (next && hoveredResource) {
        setSelectedResource(hoveredResource)
        setHoveredResource(null)
      }
      return next
    })
  }, [hoveredResource])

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

  const splitViewPreviewPanel = hasPreview && previewResource ? (
    <Box
      onMouseEnter={handlePreviewPanelMouseEnter}
      onMouseLeave={handlePreviewPanelMouseLeave}
      sx={{
        width: '48%',
        minWidth: 400,
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        borderLeft: '1px solid',
        borderColor: border,
        bgcolor: isDark ? '#1a1a1a' : '#ffffff',
        overflow: 'hidden',
      }}
    >
      <PreviewPanelHeader
        resource={previewResource}
        isDark={isDark}
        border={border}
        isFullscreen={false}
        onDownload={handleDownload}
        onOpenExternal={handleOpenExternal}
        onToggleFullscreen={toggleFullscreen}
        onClose={handleClosePreview}
      />
      <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden', bgcolor: isDark ? '#111' : '#f1f5f9' }}>
        <PreviewContent resource={previewResource} />
      </Box>
    </Box>
  ) : null

  return (
    <>
      {/* ── Normal View: Resources list + preview panel ──────────────── */}
      <Box
        sx={{
          pb: 6,
          display: 'flex',
          flexDirection: 'column',
          gap: 3,
          position: 'relative',
        }}
      >
        {/* ── Page Header ── */}
        <Reveal as="div" delay={0.05} y={9}>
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
        </Reveal>

        {/* ── Split View: Resources List + Preview Panel ── */}
        <Reveal as="div" delay={0.12} y={9}>
        <Box sx={{ display: 'flex', gap: 0, alignItems: 'stretch', minHeight: 500, position: 'relative' }}>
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
              <Stack spacing={0} onMouseLeave={handleListMouseLeave}>
                {resources.map((resource, index) => {
                  const fileColor = getFileColor(resource.mime_type, resource.file_name)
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
                      onMouseLeave={() => handleRowMouseLeave(resource)}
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
                        {getFileIcon(resource.mime_type, resource.file_name)}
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
                            label={getFileTypeLabel(resource.mime_type, resource.file_name)}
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
                          disabled={downloadingId === resource.id}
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
                          {downloadingId === resource.id ? (
                            <CircularProgress size={18} sx={{ color: brandTeal }} />
                          ) : (
                            <Download size={18} />
                          )}
                        </IconButton>
                      </Tooltip>
                    </Box>
                  )
                })}
              </Stack>
            )}
          </Card>

          {splitViewPreviewPanel}
        </Box>
        </Reveal>
      </Box>

      {/* ── Application-Level Fullscreen Preview Dialog ── */}
      <Dialog
        fullScreen
        open={isPreviewFullscreen && Boolean(previewResource)}
        onClose={() => setIsPreviewFullscreen(false)}
        PaperProps={{
          sx: {
            bgcolor: isDark ? '#0d1117' : '#f8fafc',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
          },
        }}
      >
        {previewResource && (
          <>
            <PreviewPanelHeader
              resource={previewResource}
              isDark={isDark}
              border={border}
              isFullscreen={true}
              onDownload={handleDownload}
              onOpenExternal={handleOpenExternal}
              onToggleFullscreen={toggleFullscreen}
              onClose={() => setIsPreviewFullscreen(false)}
            />
            <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden', bgcolor: isDark ? '#111' : '#f1f5f9' }}>
              <PreviewContent resource={previewResource} />
            </Box>
          </>
        )}
      </Dialog>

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
    </>
  )
}

export default StudentResources
