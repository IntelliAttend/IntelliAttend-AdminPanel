import {
  Box, Typography, Card, Chip, Stack, IconButton, Tooltip, Snackbar, Alert,
  alpha, useTheme, CircularProgress,
} from '@mui/material'
import {
  FileText, Download, FileImage, FileVideo, FileAudio, FileArchive,
  FileCode, FileSpreadsheet, Presentation, File,
} from 'lucide-react'
import { useState, useRef, useCallback, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { renderAsync } from 'docx-preview'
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

const canPreviewInline = (mimeType: string): boolean => {
  const m = mimeType.toLowerCase()
  return m.includes('pdf') || m.includes('image') || m.includes('text') || m.includes('json') || m.includes('xml') || m.includes('javascript') || m.includes('wordprocessingml.document') || m.includes('msword')
}

interface FilePreviewPopoverProps {
  resource: { id: string; file_name: string; file_size: number; mime_type: string; faculty_id: string; created_at: string | null }
  anchorEl: HTMLElement | null
  isDark: boolean
  border: string
  presignedMutation: ReturnType<typeof useStudentPresignedUrl>
  onClose: () => void
}

const FilePreviewPopover = ({ resource, anchorEl, isDark, border, presignedMutation, onClose }: FilePreviewPopoverProps) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [textContent, setTextContent] = useState<string | null>(null)
  const [docxBuffer, setDocxBuffer] = useState<ArrayBuffer | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const docxContainerRef = useRef<HTMLDivElement>(null)
  const m = resource.mime_type.toLowerCase()
  const isPdf = m.includes('pdf')
  const isImage = m.includes('image')
  const isText = m.includes('text') || m.includes('json') || m.includes('xml') || m.includes('javascript')
  const isDocx = m.includes('wordprocessingml.document') || m.includes('msword')

  // Phase 1: Fetch presigned URL, then fetch content by type
  useEffect(() => {
    if (!resource || !canPreviewInline(resource.mime_type)) return

    let cancelled = false
    setLoading(true)
    setError(false)
    setPreviewUrl(null)
    setTextContent(null)
    setDocxBuffer(null)

    presignedMutation.mutateAsync(resource.id).then((r) => {
      if (cancelled) return
      if (!r.success || !r.url) {
        setError(true)
        setLoading(false)
        return
      }

      setPreviewUrl(r.url)

      if (isDocx) {
        fetch(r.url)
          .then((res) => {
            if (!res.ok) throw new Error('Failed to fetch')
            return res.arrayBuffer()
          })
          .then((buf) => {
            if (cancelled) return
            setDocxBuffer(buf)
            setLoading(false)
          })
          .catch(() => {
            if (!cancelled) {
              setError(true)
              setLoading(false)
            }
          })
      } else if (isText) {
        fetch(r.url)
          .then((res) => {
            if (!res.ok) throw new Error('Failed to fetch')
            return res.text()
          })
          .then((txt) => {
            if (!cancelled) {
              setTextContent(txt.slice(0, 2000))
              setLoading(false)
            }
          })
          .catch(() => {
            if (!cancelled) {
              setError(true)
              setLoading(false)
            }
          })
      } else {
        setLoading(false)
      }
    }).catch(() => {
      if (!cancelled) {
        setError(true)
        setLoading(false)
      }
    })

    return () => { cancelled = true }
  }, [resource.id, resource.mime_type])

  // Phase 2: Render DOCX into its container (runs after buffer is ready + container is mounted)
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
      if (!cancelled) {
        el.innerHTML = ''
        setError(true)
      }
    })

    return () => {
      cancelled = true
      el.innerHTML = ''
    }
  }, [docxBuffer, isDocx])

  // Compute popover position
  const [position, setPosition] = useState({ top: 0, left: 0 })
  useEffect(() => {
    if (!anchorEl) return
    const rect = anchorEl.getBoundingClientRect()
    const popoverWidth = 340
    const popoverHeight = 320
    const gap = 8

    let top = rect.top
    let left = rect.right + gap

    // If right side doesn't fit, show on left
    if (left + popoverWidth > window.innerWidth - 16) {
      left = rect.left - popoverWidth - gap
    }
    // If left side doesn't fit either, center it
    if (left < 16) {
      left = Math.max(16, (rect.left + rect.right) / 2 - popoverWidth / 2)
    }
    // Vertical: keep within viewport
    if (top + popoverHeight > window.innerHeight - 16) {
      top = Math.max(16, window.innerHeight - popoverHeight - 16)
    }
    if (top < 16) top = 16

    setPosition({ top, left })
  }, [anchorEl])

  if (!anchorEl) return null

  const fileColor = getFileColor(resource.mime_type)
  const typeLabel = getFileTypeLabel(resource.mime_type)

  return (
    <Box
      ref={containerRef}
      onMouseEnter={() => {}}
      onMouseLeave={onClose}
      sx={{
        position: 'fixed',
        top: position.top,
        left: position.left,
        width: 340,
        maxHeight: 360,
        zIndex: 1300,
        bgcolor: isDark ? '#1e1e1e' : '#ffffff',
        border: '1px solid',
        borderColor: border,
        borderRadius: 2.5,
        boxShadow: '0 8px 32px rgba(0,0,0,0.12), 0 2px 8px rgba(0,0,0,0.08)',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      {/* Header */}
      <Box sx={{ px: 2, py: 1.25, borderBottom: '1px solid', borderColor: border, display: 'flex', alignItems: 'center', gap: 1.25 }}>
        <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: alpha(fileColor, 0.1), color: fileColor, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          {getFileIcon(resource.mime_type)}
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {resource.file_name}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
            {typeLabel} &middot; {formatSize(resource.file_size)}
          </Typography>
        </Box>
      </Box>

      {/* Preview Content */}
      <Box sx={{ flex: 1, minHeight: 180, maxHeight: 240, overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: isDark ? '#141414' : '#f8fafc' }}>
        {loading && (
          <CircularProgress size={24} sx={{ color: brandTeal }} />
        )}
        {!loading && error && (
          <Box sx={{ textAlign: 'center', py: 3, px: 2 }}>
            <Box sx={{ mb: 1 }}><File size={28} color="#94a3b8" /></Box>
            <Typography variant="body2" sx={{ fontSize: '0.78rem', color: 'text.secondary', fontWeight: 500 }}>
              Preview unavailable
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
              {typeLabel} &middot; {formatSize(resource.file_size)}
            </Typography>
          </Box>
        )}
        {!loading && !error && isPdf && previewUrl && (
          <iframe
            src={previewUrl}
            title={resource.file_name}
            style={{ width: '100%', height: '100%', border: 'none' }}
            onError={() => setError(true)}
          />
        )}
        {!loading && !error && isImage && previewUrl && (
          <Box
            component="img"
            src={previewUrl}
            alt={resource.file_name}
            sx={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', display: 'block' }}
            onError={() => setError(true)}
          />
        )}
        {!loading && !error && isText && textContent !== null && (
          <Box sx={{ width: '100%', height: '100%', overflow: 'auto', p: 1.5 }}>
            <Box
              component="pre"
              sx={{
                fontFamily: 'monospace',
                fontSize: '0.7rem',
                lineHeight: 1.5,
                color: 'text.primary',
                m: 0,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-all',
              }}
            >
              {textContent}
            </Box>
          </Box>
        )}
        {isDocx && (
          <Box
            ref={docxContainerRef}
            sx={{
              width: '100%',
              height: '100%',
              overflow: 'auto',
              p: 1,
              display: !loading && !error && docxBuffer ? 'block' : 'none',
              '& .docx-preview': {
                width: '100%',
              },
              '& .docx-wrapper': {
                width: '100%',
                maxWidth: '100%',
              },
              img: {
                maxWidth: '100%',
                height: 'auto',
              },
            }}
          />
        )}
        {!loading && !error && !isDocx && !canPreviewInline(resource.mime_type) && (
          <Box sx={{ textAlign: 'center', py: 3, px: 2 }}>
            <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: alpha(fileColor, 0.1), color: fileColor, display: 'inline-flex', mb: 1 }}>
              {getFileIcon(resource.mime_type)}
            </Box>
            <Typography variant="body2" sx={{ fontSize: '0.78rem', color: 'text.secondary', fontWeight: 500 }}>
              Preview unavailable
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
              {typeLabel} &middot; {formatSize(resource.file_size)}
            </Typography>
          </Box>
        )}
      </Box>

      {/* Footer */}
      <Box sx={{ px: 2, py: 1, borderTop: '1px solid', borderColor: border, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
          {resource.faculty_id}
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
          {resource.created_at
            ? new Date(resource.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
            : ''}
        </Typography>
      </Box>
    </Box>
  )
}

const StudentResources = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { data: resources, isLoading } = useStudentResources()
  const presignedMutation = useStudentPresignedUrl()
  const [snack, setSnack] = useState<{ msg: string; severity: 'success' | 'error' } | null>(null)
  const [hoveredResource, setHoveredResource] = useState<StudentResourceItem | null>(null)
  const [hoveredAnchor, setHoveredAnchor] = useState<HTMLElement | null>(null)
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'

  const handleDownload = async (resourceId: string) => {
    const r = await presignedMutation.mutateAsync(resourceId)
    if (r.success && r.url) {
      window.open(r.url, '_blank')
      setSnack({ msg: 'Opening file...', severity: 'success' })
    } else {
      setSnack({ msg: r.error || 'Failed to get URL', severity: 'error' })
    }
  }

  const handleRowMouseEnter = useCallback((resource: StudentResourceItem, e: React.MouseEvent<HTMLElement>) => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
    const target = e.currentTarget
    hoverTimerRef.current = setTimeout(() => {
      setHoveredResource(resource)
      setHoveredAnchor(target)
    }, 300)
  }, [])

  const handleRowMouseLeave = useCallback(() => {
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
    closeTimerRef.current = setTimeout(() => {
      setHoveredResource(null)
      setHoveredAnchor(null)
    }, 200)
  }, [])

  const handlePreviewMouseEnter = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }, [])

  const handlePreviewMouseLeave = useCallback(() => {
    closeTimerRef.current = setTimeout(() => {
      setHoveredResource(null)
      setHoveredAnchor(null)
    }, 100)
  }, [])

  // Clean up timers on unmount
  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current)
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
    }
  }, [])

  return (
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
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

      {/* ── Resources Card ────────────────────────────────────────────── */}
      <Card
        sx={{
          borderRadius: 2.5,
          boxShadow: 'none',
          border: '1px solid',
          borderColor: border,
          overflow: 'hidden',
          bgcolor: isDark ? '#121212' : '#ffffff',
        }}
      >
        {/* Card Header */}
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
              ? 'Download files shared by your instructors'
              : 'No resources uploaded yet'}
          </Typography>
        </Box>

        {/* Loading State */}
        {isLoading && (
          <Box sx={{ py: 6, display: 'flex', justifyContent: 'center' }}>
            <CircularProgress size={28} sx={{ color: brandTeal }} />
          </Box>
        )}

        {/* Empty State */}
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

        {/* Resource List */}
        {!isLoading && resources && resources.length > 0 && (
          <Stack spacing={0}>
            {resources.map((resource, index) => {
              const fileColor = getFileColor(resource.mime_type)
              return (
                <Box
                  key={resource.id}
                  component={motion.div}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: index * 0.03 }}
                  onMouseEnter={(e) => handleRowMouseEnter(resource, e)}
                  onMouseLeave={handleRowMouseLeave}
                  sx={{
                    px: 2.5,
                    py: 2,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 2,
                    borderBottom: index < resources.length - 1 ? '1px solid' : 'none',
                    borderColor: border,
                    transition: 'all 0.15s ease',
                    '&:hover': {
                      bgcolor: isDark ? alpha('#fff', 0.03) : alpha('#000', 0.015),
                    },
                  }}
                >
                  {/* File Type Icon */}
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

                  {/* File Info */}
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
                    {/* Mobile: show metadata inline on small screens */}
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

                  {/* Download Button */}
                  <Tooltip title="Download file" arrow>
                    <IconButton
                      size="small"
                      onClick={() => handleDownload(resource.id)}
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

      {/* ── File Preview Popover ──────────────────────────────────────── */}
      <AnimatePresence>
        {hoveredResource && hoveredAnchor && (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            style={{ position: 'fixed', zIndex: 1300 }}
            onMouseEnter={handlePreviewMouseEnter}
            onMouseLeave={handlePreviewMouseLeave}
          >
            <FilePreviewPopover
              resource={hoveredResource}
              anchorEl={hoveredAnchor}
              isDark={isDark}
              border={border}
              presignedMutation={presignedMutation}
              onClose={() => {
                setHoveredResource(null)
                setHoveredAnchor(null)
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>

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
