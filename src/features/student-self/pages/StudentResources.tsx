import {
  Box, Typography, Card, Chip, Stack, IconButton, Tooltip, Snackbar, Alert,
  alpha, useTheme, CircularProgress, Dialog,
} from '@mui/material'
import { FileText, Download } from 'lucide-react'
import { useState, useRef, useCallback, useEffect } from 'react'
import { motion } from 'framer-motion'
import {
  PreviewContent, PreviewPanelHeader, fetchResourcePreview, getOrFetchResourceUrl,
  getFileCategory, getFileIcon, getFileTypeLabel, getFileColor, formatSize,
  previewCache, extractPagesPreview,
} from '@shared/components/ResourcePreview'
import { useStudentResources } from '../hooks/useStudent'
import apiClient from '@config/apiClient'
import type { StudentResourceItem } from '../types'

const brandTeal = '#0d9488'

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

  const getPresignedUrl = useCallback(async (resourceId: string) => {
    const { data } = await apiClient.get<{ success: boolean; url?: string; error?: string }>(
      `/api/v1/student/resources/${resourceId}/presigned-url`
    )
    return data
  }, [])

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
      const url = await getOrFetchResourceUrl(target.id, getPresignedUrl)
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
  }, [previewResource, getPresignedUrl])

  const handleRowDownload = useCallback(async (e: React.MouseEvent, resourceId: string) => {
    e.stopPropagation()
    e.preventDefault()
    setDownloadingId(resourceId)
    try {
      const url = await getOrFetchResourceUrl(resourceId, getPresignedUrl)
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
  }, [getPresignedUrl])

  const handleOpenExternal = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation()
    const target = previewResource
    if (!target) return
    const cached = previewCache.get(target.id)
    const url = cached?.url || (await getOrFetchResourceUrl(target.id, getPresignedUrl))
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
          window.open(previewUrl, '_blank', 'noopener,noreferrer')
          setSnack({ msg: 'Opening preview...', severity: 'success' })
        } else {
          setSnack({ msg: 'Could not extract preview from Pages file', severity: 'error' })
        }
      } catch {
        setSnack({ msg: 'Failed to open Pages file', severity: 'error' })
      }
    } else {
      window.open(url, '_blank', 'noopener,noreferrer')
      setSnack({ msg: 'Opening file...', severity: 'success' })
    }
  }, [previewResource, openExternalUrl, getPresignedUrl])

  const handleRowClick = useCallback((resource: StudentResourceItem) => {
    setSelectedResource(resource)
    setHoveredResource(null)
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current)
      hoverTimerRef.current = null
    }
    fetchResourcePreview(resource, getPresignedUrl)
  }, [getPresignedUrl])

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
      fetchResourcePreview(resource, getPresignedUrl)
    }, 70)
  }, [getPresignedUrl])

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
        width: { xs: '100%', md: '48%' },
        minWidth: { xs: 0, md: 400 },
        flexShrink: 0,
        display: 'flex',
        flexDirection: 'column',
        borderLeft: { xs: 'none', md: '1px solid' },
        borderTop: { xs: '1px solid', md: 'none' },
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
        <PreviewContent resource={previewResource} getPresignedUrl={getPresignedUrl} />
      </Box>
    </Box>
  ) : null

  return (
    <>
      {/* ── Normal View: Resources list + preview panel ──────────────── */}
      <Box
        component={motion.div}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        sx={{
          pb: 6,
          display: 'flex',
          flexDirection: 'column',
          gap: 3,
          position: 'relative',
        }}
      >
        {/* ── Page Header ── */}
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

        {/* ── Split View: Resources List + Preview Panel ── */}
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0, alignItems: 'stretch', minHeight: 500, position: 'relative' }}>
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
                        <IconButton aria-label="Download file"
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
              <PreviewContent resource={previewResource} getPresignedUrl={getPresignedUrl} />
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
