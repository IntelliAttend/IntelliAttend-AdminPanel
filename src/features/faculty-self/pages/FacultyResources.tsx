import { useState, useRef, useMemo, useCallback, useEffect } from 'react'
import {
  Box, Typography, Card, Button, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Dialog, DialogContent, DialogActions, IconButton,
  Tooltip, TextField, MenuItem, Snackbar, Alert, alpha, useTheme, Chip, Tabs, Tab,
  InputAdornment, LinearProgress
} from '@mui/material'
import {
  UploadCloud, Trash2, FileText, Smartphone, FolderSync,
  ShieldCheck, Search, PlayCircle, HardDrive, FileCode, Send, X, Eye
} from 'lucide-react'
import { motion } from 'framer-motion'
import {
  PreviewContent, PreviewPanelHeader, fetchResourcePreview, getOrFetchResourceUrl,
  getFileCategory, extractPagesPreview,
  previewCache, clearPreviewCacheFor,
  type PreviewResource,
} from '@shared/components/ResourcePreview'
import PdfFlipBook from '@shared/components/PdfFlipBook'
import apiClient from '@config/apiClient'
import { useFacultyResources, useFacultyCollegeResources, useFacultyUploadResource, useFacultyDeleteResource, useFacultySetBoardVisibility, useFacultyPushToSession, useFacultySessionHistory, useFacultyProfile } from '../hooks/useFaculty'

const formatSize = (b: number) => b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(1)} MB`

const getFileIcon = (type: string) => {
  const f = type.toLowerCase()
  if (f === 'pptx' || f === 'ppt' || f === 'presentation') return <PlayCircle size={16} color="#F59E0B" />
  if (f === 'zip' || f === 'rar' || f === '7z' || f === 'archive') return <HardDrive size={16} color="#0284C7" />
  if (f === 'docx' || f === 'doc' || f === 'template') return <FileCode size={16} color="#8B5CF6" />
  return <FileText size={16} color="#EF4444" />
}

const matchesFormat = (r: any, filter: string): boolean => {
  if (!filter || filter === 'all') return true
  const f = filter.toLowerCase()
  const name = String(r?.file_name || '').toLowerCase()
  const mime = String(r?.mime_type || '').toLowerCase()
  const ext = name.split('.').pop()?.toLowerCase() || ''

  if (f === 'pdf' || f === 'document') {
    return ext === 'pdf' || name.endsWith('.pdf') || mime.includes('pdf')
  }
  if (f === 'pptx' || f === 'presentation') {
    return ext === 'pptx' || ext === 'ppt' || name.endsWith('.pptx') || name.endsWith('.ppt') || mime.includes('presentation') || mime.includes('powerpoint')
  }
  if (f === 'docx' || f === 'template') {
    return ext === 'docx' || ext === 'doc' || name.endsWith('.docx') || name.endsWith('.doc') || mime.includes('word') || mime.includes('document')
  }
  if (f === 'zip' || f === 'archive') {
    return ext === 'zip' || ext === 'rar' || ext === '7z' || ext === 'tar' || ext === 'gz' || name.endsWith('.zip') || mime.includes('zip') || mime.includes('compressed')
  }
  return ext === f
}

const FacultyResources = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { data: facultyProfile } = useFacultyProfile()

  // Rights are resolved by the server from the institution's RBAC grants.
  // The UI only renders them — it never guesses ownership from field names.
  const isFacultyResource = useCallback((r: any): boolean => r?.can_delete === true, [])
  const canDeleteResource = (r: any): boolean => r?.can_delete === true

  const [tabFilter, setTabFilter] = useState<'all' | 'private' | 'college'>('all')
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')

  const [uploadOpen, setUploadOpen] = useState(false)
  const [pushOpen, setPushOpen] = useState<any | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<any | null>(null)
  const [selectedSession, setSelectedSession] = useState('')
  const [snack, setSnack] = useState<{ msg: string; severity: 'success' | 'error' } | null>(null)
  const [previewResource, setPreviewResource] = useState<PreviewResource | null>(null)
  const [pdfPreview, setPdfPreview] = useState<PreviewResource | null>(null)
  const [openExternalUrl, setOpenExternalUrl] = useState<string | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [uploadSubject, setUploadSubject] = useState('')

  // Distinct subjects taught by this faculty, derived from the sync/profile
  // payload (cohorts + timetable carry course_code/subject_name). Used to tag
  // uploads with subject_code so the backend knows which course they belong to.
  const facultySubjects = useMemo(() => {
    const seen = new Map<string, string>()
    const prof: any = facultyProfile
    const entries: any[] = [
      ...(Array.isArray(prof?.cohorts) ? prof.cohorts : []),
      ...(Array.isArray(prof?.assigned_cohorts) ? prof.assigned_cohorts : []),
      ...(Array.isArray(prof?.timetable) ? prof.timetable : []),
      ...(Array.isArray(prof?.slots) ? prof.slots : []),
    ]
    for (const e of entries) {
      const code = String(e?.course_code || e?.subject_code || '').trim().toUpperCase()
      if (code) seen.set(code, String(e?.subject_name || e?.name || code).trim())
    }
    return Array.from(seen.entries()).map(([course_code, subject_name]) => ({ course_code, subject_name }))
  }, [facultyProfile])

  const { data: privateResources = [] } = useFacultyResources('faculty_private')
  const { data: sessionHistoryData } = useFacultySessionHistory(10, 0)
  const { data: collegeResources = [] } = useFacultyCollegeResources()
  const uploadMutation = useFacultyUploadResource()
  const deleteMutation = useFacultyDeleteResource()
  const visibilityMutation = useFacultySetBoardVisibility()
  const pushToSessionMutation = useFacultyPushToSession()

  const resources = useMemo(() => {
    const map = new Map<string, any>()
    for (const r of collegeResources) {
      if (r && r.id) {
        map.set(r.id, { ...r })
      }
    }
    for (const r of privateResources) {
      if (r && r.id) {
        map.set(r.id, {
          ...r,
          scope: r.scope || 'faculty_private',
        })
      }
    }
    return Array.from(map.values())
  }, [privateResources, collegeResources])

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  // Presigned-URL fetcher scoped to the faculty resources endpoint — the preview
  // machinery is shared with Student Resources and only the endpoint differs.
  const getPresignedUrl = useCallback(async (resourceId: string) => {
    const { data } = await apiClient.get<{ success: boolean; url?: string; error?: string }>(
      `/api/v1/faculty/resources/${resourceId}/presigned-url`
    )
    return data
  }, [])

  useEffect(() => {
    return () => {
      if (openExternalUrl) URL.revokeObjectURL(openExternalUrl)
    }
  }, [openExternalUrl])

  // type_label is not part of the API payload — derive it from the file extension
  const typeLabelOf = (r: any): string =>
    r?.type_label || (String(r?.file_name || '').split('.').pop() || 'file').toUpperCase()

  const activeSessions = (sessionHistoryData?.sessions || [])
    .filter((s: any) => s.status === 'ACTIVE' || s.status === 'active')

  const filteredResources = useMemo(() => {
    return resources.filter((r) => {
      if (tabFilter === 'private' && !isFacultyResource(r)) return false
      if (tabFilter === 'college' && isFacultyResource(r)) return false
      if (!matchesFormat(r, typeFilter)) return false
      if (search.trim()) {
        const q = search.trim().toLowerCase()
        const name = String(r.file_name || '').toLowerCase()
        const ext = String(r.file_name || '').split('.').pop()?.toLowerCase() || ''
        const id = String(r.id || '').toLowerCase()
        return name.includes(q) || ext.includes(q) || id.includes(q)
      }
      return true
    })
  }, [resources, tabFilter, typeFilter, search, isFacultyResource])

  const totalBytes = resources.reduce((acc, r) => acc + r.file_size, 0)
  const storagePct = Math.min(100, Math.round((totalBytes / (500 * 1024 * 1024)) * 100))

  const confirmPush = async () => {
    if (pushOpen && selectedSession) {
      try {
        await pushToSessionMutation.mutateAsync({ resourceId: pushOpen.id, sessionId: selectedSession })
        setSnack({ msg: `"${pushOpen.file_name}" pushed to SmartBoard`, severity: 'success' })
        setPushOpen(null)
      } catch {
        setSnack({ msg: 'Failed to push to SmartBoard', severity: 'error' })
      }
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    try {
      await deleteMutation.mutateAsync(deleteTarget.id)
      clearPreviewCacheFor(deleteTarget.id)
      setSnack({ msg: `"${deleteTarget.file_name}" removed from your private cloud.`, severity: 'success' })
      setDeleteTarget(null)
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || 'Failed to delete file'
      setSnack({ msg, severity: 'error' })
    }
  }

  const toggleBoardVisibility = async (r: any) => {
    const next = !r.board_visible
    try {
      await visibilityMutation.mutateAsync({ resourceId: r.id, enabled: next })
      setSnack({
        msg: next
          ? `"${r.file_name}" will appear on your SmartBoard.`
          : `"${r.file_name}" hidden from the SmartBoard.`,
        severity: 'success',
      })
    } catch (err: any) {
      setSnack({
        msg: err?.response?.data?.message || err?.message || 'Failed to update board visibility',
        severity: 'error',
      })
    }
  }

  const handleOpenPreview = useCallback((r: PreviewResource) => {
    setPreviewResource(r)
    fetchResourcePreview(r, getPresignedUrl)
  }, [getPresignedUrl])

  const isPdfResource = useCallback((r: any): boolean =>
    getFileCategory(r?.mime_type, r?.file_name) === 'pdf', [])

  const handlePdfNameClick = useCallback((e: React.MouseEvent, r: PreviewResource) => {
    e.stopPropagation()
    setPreviewResource(null)
    setPdfPreview(r)
    fetchResourcePreview(r, getPresignedUrl)
  }, [getPresignedUrl])

  const handlePreviewDownload = useCallback(async (e: React.MouseEvent) => {
    e.stopPropagation()
    e.preventDefault()
    const target = previewResource
    if (!target) return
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
  }, [previewResource, getPresignedUrl])

  const handlePreviewOpenExternal = useCallback(async (e: React.MouseEvent) => {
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
  }, [previewResource, openExternalUrl, getPresignedUrl])

  const resetUploadModal = () => {
    setUploadOpen(false)
    setSelectedFile(null)
    setUploadSubject('')
    setUploadProgress(0)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const handleFileUpload = async () => {
    if (!selectedFile || uploadMutation.isPending) return
    const fileName = selectedFile.name
    setUploadProgress(0)
    try {
      await uploadMutation.mutateAsync({
        file: selectedFile,
        scope: 'faculty_private',
        subjectCode: uploadSubject || undefined,
        onProgress: setUploadProgress,
      })
      setUploadOpen(false)
      setSelectedFile(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      setUploadProgress(0)
      setSnack({ msg: `"${fileName}" uploaded successfully!`, severity: 'success' })
    } catch (err: any) {
      const resp = err?.response
      const data = resp?.data
      let detail = ''
      let traceId = ''
      if (data && typeof data === 'object') {
        traceId = String((data as any).trace_id || '')
        const d = (data as any).detail
        if (Array.isArray(d)) detail = d.map((x: any) => x?.msg).filter(Boolean).join(', ')
        else if (d) detail = String(d)
        else if ((data as any).error) detail = String((data as any).error)
        else if ((data as any).error_code) detail = String((data as any).error_code)
        else if ((data as any).message) detail = String((data as any).message)
      }
      const rawBody =
        data && typeof data === 'object' && JSON.stringify(data) !== '{}'
          ? JSON.stringify(data).slice(0, 500)
          : ''
      const msg = detail || rawBody || err?.message || 'Unknown error'
      const status = resp?.status ? ` (HTTP ${resp.status})` : ''
      const traceSuffix = traceId ? ` — trace ${traceId}` : ''
      console.error('[upload]', selectedFile?.name, { detail: msg, status: resp?.status, traceId, raw: err })
      setSnack({ msg: `Upload failed: ${msg}${status}${traceSuffix}`, severity: 'error' })
    }
  }


  return (
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      {/* ── Header ──────────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
            Course Materials & Resources
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Access academic materials, reference handouts, and push slides to classroom SmartBoards.
          </Typography>
        </Box>

        <Button
          variant="contained"
          size="small"
          startIcon={<UploadCloud size={15} />}
          onClick={() => setUploadOpen(true)}
          sx={{
            borderRadius: 2,
            fontWeight: 600,
            fontSize: '0.8rem',
            px: 2.25,
            py: 0.85,
            bgcolor: brandTeal,
            '&:hover': { bgcolor: '#0f766e' }
          }}
        >
          Upload Material
        </Button>
      </Box>

      {/* ── Storage Strip ───────────────────────────────────────────── */}
      <Card sx={{ p: 2, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Box sx={{ p: 1, borderRadius: 1.5, bgcolor: alpha(brandTeal, 0.1), color: brandTeal }}>
              <FolderSync size={18} />
            </Box>
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Total Resources
              </Typography>
              <Typography sx={{ fontWeight: 700, fontSize: '0.95rem', lineHeight: 1.1 }}>
                {resources.length} files
              </Typography>
            </Box>
          </Box>

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, minWidth: { xs: 0, sm: 260 }, flex: { xs: 1, sm: 'none' } }}>
            <Box sx={{ flex: 1 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.72rem' }}>
                  Cloud Storage ({formatSize(totalBytes)} of 500 MB)
                </Typography>
                <Typography variant="caption" sx={{ fontWeight: 600, color: brandTeal, fontSize: '0.72rem' }}>
                  {storagePct}%
                </Typography>
              </Box>
              <LinearProgress
                variant="determinate"
                value={Math.max(3, storagePct)}
                sx={{
                  height: 4,
                  borderRadius: 99,
                  bgcolor: isDark ? alpha('#fff', 0.06) : '#e2e8f0',
                  '& .MuiLinearProgress-bar': { bgcolor: brandTeal, borderRadius: 99 }
                }}
              />
            </Box>
          </Box>
        </Box>
      </Card>

      {/* ── Filters & Tabs ──────────────────────────────────────────── */}
      <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden', bgcolor: isDark ? '#121212' : '#ffffff' }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5, px: 2, py: 1.25, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg }}>
          {/* Tabs */}
          <Tabs
            value={tabFilter}
            onChange={(_, v) => setTabFilter(v)}
            variant="scrollable"
            TabIndicatorProps={{ style: { backgroundColor: brandTeal, height: 2 } }}
            sx={{ minHeight: 36 }}
          >
            <Tab
              value="all"
              label={`All Files (${resources.length})`}
              sx={{ minHeight: 36, fontSize: '0.78rem', fontWeight: 600, textTransform: 'none', px: 1, mr: 1.5, color: tabFilter === 'all' ? `${brandTeal} !important` : 'text.secondary' }}
            />
            <Tab
              value="private"
              label={`My Uploads (${resources.filter(isFacultyResource).length})`}
              sx={{ minHeight: 36, fontSize: '0.78rem', fontWeight: 600, textTransform: 'none', px: 1, mr: 1.5, color: tabFilter === 'private' ? `${brandTeal} !important` : 'text.secondary' }}
            />
            <Tab
              value="college"
              label={`Institutional Shared (${resources.filter(r => !isFacultyResource(r)).length})`}
              sx={{ minHeight: 36, fontSize: '0.78rem', fontWeight: 600, textTransform: 'none', px: 1, color: tabFilter === 'college' ? `${brandTeal} !important` : 'text.secondary' }}
            />
          </Tabs>

          {/* Search & Type Filter */}
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, flexGrow: { xs: 1, sm: 'initial' } }}>
            <TextField
              size="small"
              placeholder="Search files..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ minWidth: { xs: '100%', sm: 200 }, flexGrow: 1 }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={14} color={theme.palette.text.disabled} />
                    </InputAdornment>
                  ),
                  sx: { borderRadius: 1.5, fontSize: '0.8rem', height: 32 }
                }
              }}
            />

            <TextField
              select
              size="small"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              sx={{ minWidth: { xs: '100%', sm: 155 } }}
              slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.8rem', height: 32 } } }}
            >
              <MenuItem value="all" sx={{ fontSize: '0.8rem' }}>All Formats</MenuItem>
              <MenuItem value="pdf" sx={{ fontSize: '0.8rem' }}>Documents (PDF)</MenuItem>
              <MenuItem value="pptx" sx={{ fontSize: '0.8rem' }}>Slides (PPTX)</MenuItem>
              <MenuItem value="docx" sx={{ fontSize: '0.8rem' }}>Templates (DOCX)</MenuItem>
              <MenuItem value="zip" sx={{ fontSize: '0.8rem' }}>Archives (ZIP)</MenuItem>
            </TextField>
          </Box>
        </Box>

        {/* ── Table ─────────────────────────────────────────────────── */}
        <TableContainer sx={{ display: { xs: 'none', sm: 'block' }, overflowX: 'auto' }}>
          <Table>
            <TableHead sx={{ bgcolor: headerBg }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.7rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.5 }}>
                  File Name
                </TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.7rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.5 }}>
                  Source
                </TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.7rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.5 }}>
                  Size
                </TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.7rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.5 }}>
                  Date Added
                </TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.7rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.5, minWidth: 100 }}>
                  Actions
                </TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {filteredResources.map((r) => {
                const isFacultyOwned = isFacultyResource(r)
                const canDelete = canDeleteResource(r)

                return (
                  <TableRow
                    key={r.id}
                    hover
                    sx={{
                      '&:last-child td': { borderBottom: 'none' },
                      transition: 'background 0.12s ease'
                    }}
                  >
                    {/* Name + Format */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Box
                          sx={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 1.5,
                            minWidth: 0,
                            flex: 1,
                            ...(isPdfResource(r)
                              ? { cursor: 'pointer', '&:hover': { '& .resource-name': { color: brandTeal } } }
                              : {}),
                          }}
                          onClick={(e) => isPdfResource(r) && handlePdfNameClick(e, r)}
                        >
                          <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9', display: 'flex', alignItems: 'center' }}>
                            {getFileIcon(typeLabelOf(r))}
                          </Box>
                          <Box sx={{ minWidth: 0 }}>
                            <Typography variant="body2" className="resource-name" sx={{ fontWeight: 500, fontSize: '0.84rem', color: 'text.primary', transition: 'color 0.15s ease' }} noWrap>
                              {r.file_name}
                            </Typography>
                            <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.7rem' }}>
                              {typeLabelOf(r)} · ID: {r.id}
                            </Typography>
                          </Box>
                        </Box>
                      </Box>
                    </TableCell>

                    {/* Source scope */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Chip
                        size="small"
                        icon={isFacultyOwned ? <FolderSync size={12} color={brandTeal} /> : <ShieldCheck size={12} color="#0284c7" />}
                        label={isFacultyOwned ? 'My Upload' : 'Institutional'}
                        sx={{
                          height: 22,
                          fontSize: '0.68rem',
                          fontWeight: 500,
                          borderRadius: 1,
                          bgcolor: isFacultyOwned ? alpha(brandTeal, 0.08) : alpha('#0284c7', 0.08),
                          color: isFacultyOwned ? brandTeal : '#0284c7',
                          border: 'none'
                        }}
                      />
                    </TableCell>

                    {/* Size */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Typography variant="caption" sx={{ fontFamily: 'monospace', color: 'text.primary', fontSize: '0.75rem' }}>
                        {formatSize(r.file_size)}
                      </Typography>
                    </TableCell>

                    {/* Date */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>
                        {new Date(r.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                      </Typography>
                    </TableCell>

                    {/* Actions */}
                    <TableCell align="right" sx={{ py: 1.5, minWidth: 100, whiteSpace: 'nowrap' }}>
                      <Box sx={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'flex-end', gap: 0.75 }}>
                        <Tooltip title="Preview file">
                          <IconButton
                            size="small"
                            onClick={() => handleOpenPreview(r)}
                            sx={{ color: brandTeal, bgcolor: alpha(brandTeal, 0.08), '&:hover': { bgcolor: alpha(brandTeal, 0.16) } }}
                          >
                            <Eye size={15} />
                          </IconButton>
                        </Tooltip>

                        <Tooltip title="Push to SmartBoard">
                          <IconButton
                            size="small"
                            onClick={() => setPushOpen(r)}
                            sx={{ color: brandTeal, bgcolor: alpha(brandTeal, 0.08), '&:hover': { bgcolor: alpha(brandTeal, 0.16) } }}
                          >
                            <Smartphone size={15} />
                          </IconButton>
                        </Tooltip>

                        {r.can_toggle && (
                          <Tooltip title={r.board_visible ? 'Hide from SmartBoard' : 'Show on SmartBoard'}>
                            <IconButton
                              size="small"
                              onClick={() => toggleBoardVisibility(r)}
                              sx={{
                                color: r.board_visible ? brandTeal : '#64748b',
                                bgcolor: alpha(r.board_visible ? brandTeal : '#64748b', 0.08),
                              }}
                            >
                              <Eye size={15} />
                            </IconButton>
                          </Tooltip>
                        )}

                        {canDelete && (
                          <Tooltip title="Delete file">
                            <IconButton
                              size="small"
                              onClick={() => setDeleteTarget(r)}
                              sx={{
                                color: '#ef4444',
                                bgcolor: alpha('#ef4444', 0.08),
                                '&:hover': { bgcolor: alpha('#ef4444', 0.18), color: '#dc2626' }
                              }}
                            >
                              <Trash2 size={15} />
                            </IconButton>
                          </Tooltip>
                        )}
                      </Box>
                    </TableCell>
                  </TableRow>
                )
              })}

              {filteredResources.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 6 }}>
                    <Typography variant="body2" color="text.secondary">
                      No files matching the selected filters.
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>

        {/* ── Mobile resource cards (xs only) ───────────────────────── */}
        <Box sx={{ display: { xs: 'block', sm: 'none' } }}>
          <Box sx={{
            px: 2,
            py: 1.75,
            bgcolor: headerBg,
            borderBottom: '1px solid',
            borderColor: border,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 1
          }}>
            <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7 }}>
              Resources
            </Typography>
            <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.72rem', color: 'text.secondary' }}>
              {filteredResources.length}
            </Typography>
          </Box>

          {filteredResources.length === 0 ? (
            <Box sx={{ py: 8, px: 3, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5, textAlign: 'center' }}>
              <Box sx={{
                width: 48,
                height: 48,
                borderRadius: 3,
                bgcolor: alpha(theme.palette.text.disabled, 0.1),
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'text.disabled'
              }}>
                <FileText size={22} />
              </Box>
              <Typography variant="subtitle2" sx={{ fontWeight: 700, color: 'text.primary' }}>
                No files found
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.82rem' }}>
                No resources match the current search or format filter.
              </Typography>
            </Box>
          ) : (
            <Box sx={{ p: 1.25, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
              {filteredResources.map((r) => {
                const isFacultyOwned = isFacultyResource(r)
                const canDelete = canDeleteResource(r)

                return (
                  <Card
                    key={r.id}
                    sx={{
                      p: 1.5,
                      borderRadius: 2,
                      boxShadow: 'none',
                      border: '1px solid',
                      borderColor: border,
                      bgcolor: isDark ? alpha('#fff', 0.015) : 'background.paper'
                    }}
                  >
                    <Box
                      sx={{
                        display: 'flex',
                        alignItems: 'flex-start',
                        gap: 1.5,
                        ...(isPdfResource(r) ? { cursor: 'pointer' } : {}),
                      }}
                      onClick={(e) => isPdfResource(r) && handlePdfNameClick(e, r)}
                    >
                      <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9', display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                        {getFileIcon(typeLabelOf(r))}
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography
                          variant="body2"
                          sx={{
                            fontWeight: 500,
                            fontSize: '0.84rem',
                            color: 'text.primary',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis'
                          }}
                        >
                          {r.file_name}
                        </Typography>
                        <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.7rem' }}>
                          {typeLabelOf(r)} · ID: {r.id}
                        </Typography>
                      </Box>
                    </Box>

                    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mt: 1.25 }}>
                      <Chip
                        size="small"
                        icon={isFacultyOwned ? <FolderSync size={12} color={brandTeal} /> : <ShieldCheck size={12} color="#0284c7" />}
                        label={isFacultyOwned ? 'My Upload' : 'Institutional'}
                        sx={{
                          height: 22,
                          fontSize: '0.68rem',
                          fontWeight: 500,
                          borderRadius: 1,
                          bgcolor: isFacultyOwned ? alpha(brandTeal, 0.08) : alpha('#0284c7', 0.08),
                          color: isFacultyOwned ? brandTeal : '#0284c7',
                          border: 'none'
                        }}
                      />
                      <Typography variant="caption" sx={{ fontFamily: 'monospace', color: 'text.primary', fontSize: '0.75rem' }}>
                        {formatSize(r.file_size)}
                      </Typography>
                      <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.75rem', ml: 'auto' }}>
                        {new Date(r.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })}
                      </Typography>
                    </Box>

                    <Box sx={{ display: 'flex', gap: 1, mt: 1.5 }}>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<Eye size={14} />}
                        onClick={() => handleOpenPreview(r)}
                        sx={{
                          flex: 1,
                          fontWeight: 600,
                          fontSize: '0.75rem',
                          textTransform: 'none',
                          borderRadius: 2,
                          borderColor: isDark ? alpha('#fff', 0.15) : alpha(brandTeal, 0.3),
                          color: isDark ? alpha('#fff', 0.8) : brandTeal,
                          '&:hover': { borderColor: brandTeal, bgcolor: alpha(brandTeal, 0.08), color: brandTeal }
                        }}
                      >
                        Preview
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        startIcon={<Smartphone size={14} />}
                        onClick={() => setPushOpen(r)}
                        sx={{
                          flex: 1,
                          fontWeight: 600,
                          fontSize: '0.75rem',
                          textTransform: 'none',
                          borderRadius: 2,
                          borderColor: isDark ? alpha('#fff', 0.15) : alpha(brandTeal, 0.3),
                          color: isDark ? alpha('#fff', 0.8) : brandTeal,
                          '&:hover': { borderColor: brandTeal, bgcolor: alpha(brandTeal, 0.08), color: brandTeal }
                        }}
                      >
                        Push
                      </Button>
                      {r.can_toggle && (
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<Eye size={14} />}
                          onClick={() => toggleBoardVisibility(r)}
                          sx={{ flex: 1, textTransform: 'none', color: r.board_visible ? brandTeal : '#64748b' }}
                        >
                          {r.board_visible ? 'Hide' : 'Show on board'}
                        </Button>
                      )}
                      {canDelete && (
                        <Button
                          size="small"
                          variant="outlined"
                          startIcon={<Trash2 size={14} />}
                          onClick={() => setDeleteTarget(r)}
                          sx={{
                            flex: 1,
                            fontWeight: 600,
                            fontSize: '0.75rem',
                            textTransform: 'none',
                            borderRadius: 2,
                            borderColor: isDark ? alpha('#fff', 0.15) : alpha('#ef4444', 0.3),
                            color: isDark ? alpha('#fff', 0.8) : '#ef4444',
                            '&:hover': { borderColor: '#ef4444', bgcolor: alpha('#ef4444', 0.08), color: '#ef4444' }
                          }}
                        >
                          Delete
                        </Button>
                      )}
                    </Box>
                  </Card>
                )
              })}
            </Box>
          )}
        </Box>
      </Card>

      {/* ── Upload Modal ────────────────────────────────────────────── */}
      <Dialog
        open={uploadOpen}
onClose={() => { if (!uploadMutation.isPending) resetUploadModal() }}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 2.5, p: 0.5, bgcolor: isDark ? '#121212' : '#ffffff' } }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, borderBottom: '1px solid', borderColor: border }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Upload Resource
          </Typography>
<IconButton onClick={resetUploadModal} size="small" disabled={uploadMutation.isPending}>
            <X size={16} />
          </IconButton>
        </Box>

        <DialogContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box
            onClick={() => !uploadMutation.isPending && fileInputRef.current?.click()}
            sx={{
              border: '1.5px dashed',
              borderColor: border,
              borderRadius: 2,
              p: 4,
              textAlign: 'center',
              cursor: uploadMutation.isPending ? 'default' : 'pointer',
              bgcolor: headerBg,
              transition: 'all 0.15s ease',
              '&:hover': uploadMutation.isPending ? {} : { borderColor: brandTeal, bgcolor: alpha(brandTeal, 0.03) }
            }}
          >
            <input
              type="file"
              ref={fileInputRef}
              style={{ display: 'none' }}
              accept=".pdf,.ppt,.pptx,.doc,.docx,.zip,.rar,.7z"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) setSelectedFile(e.target.files[0])
              }}
            />
            <UploadCloud size={36} color={theme.palette.text.secondary} style={{ marginBottom: 12 }} />
            <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary', mb: 0.5 }}>
              {selectedFile ? selectedFile.name : 'Click to select file'}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {selectedFile ? formatSize(selectedFile.size) : 'Supported: PDF, PPTX, DOCX, ZIP (Max 50MB)'}
            </Typography>
          </Box>
<TextField
            select
            size="small"
            label="Subject"
            value={uploadSubject}
            onChange={(e) => setUploadSubject(e.target.value)}
            disabled={uploadMutation.isPending}
            fullWidth
          >
            {facultySubjects.length === 0 && (
              <MenuItem value="">
                <em>No subject found on your profile</em>
              </MenuItem>
            )}
            {facultySubjects.map((s) => (
              <MenuItem key={s.course_code} value={s.course_code}>
                {s.subject_name} ({s.course_code})
              </MenuItem>
            ))}
          </TextField>
          {uploadMutation.isPending && (
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.75 }}>
              <LinearProgress
                variant={uploadProgress > 0 ? 'determinate' : 'indeterminate'}
                value={uploadProgress}
                sx={{ height: 4, borderRadius: 99, bgcolor: isDark ? alpha('#fff', 0.08) : '#e2e8f0', '& .MuiLinearProgress-bar': { bgcolor: brandTeal, borderRadius: 99 } }}
              />
              <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center', fontWeight: 600 }}>
                {uploadProgress > 0 ? `Uploading... ${uploadProgress}%` : 'Uploading...'}
              </Typography>
            </Box>
          )}
        </DialogContent>

        <DialogActions sx={{ p: 2, pt: 0 }}>
<Button onClick={resetUploadModal} disabled={uploadMutation.isPending} color="inherit" sx={{ fontSize: '0.8rem', fontWeight: 500 }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={!selectedFile || uploadMutation.isPending}
            onClick={handleFileUpload}
            sx={{ borderRadius: 2, fontSize: '0.8rem', fontWeight: 600, bgcolor: brandTeal, '&:hover': { bgcolor: '#0f766e' } }}
          >
            {uploadMutation.isPending ? 'Uploading...' : 'Upload File'}
          </Button>
        </DialogActions>
      </Dialog>


      {/* ── Push to SmartBoard Modal ─────────────────────────────────── */}
      <Dialog
        open={Boolean(pushOpen)}
        onClose={() => setPushOpen(null)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 2.5, p: 0.5, bgcolor: isDark ? '#121212' : '#ffffff' } }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, borderBottom: '1px solid', borderColor: border }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Push to Classroom SmartBoard
          </Typography>
          <IconButton onClick={() => setPushOpen(null)} size="small">
            <X size={16} />
          </IconButton>
        </Box>

        <DialogContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {pushOpen && (
            <>
              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: '1px solid', borderColor: border }}>
                <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {pushOpen.file_name}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {formatSize(pushOpen.file_size)} · {typeLabelOf(pushOpen)}
                </Typography>
              </Box>

                <TextField
                  select
                  size="small"
                  label="Target Active Session"
                  value={selectedSession}
                  onChange={(e) => setSelectedSession(e.target.value)}
                  fullWidth
                  slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.85rem' } } }}
                >
                  {activeSessions.length === 0 ? (
                    <MenuItem value="" disabled sx={{ fontSize: '0.85rem' }}>
                      No active sessions right now
                    </MenuItem>
                  ) : (
                    activeSessions.map((s: any) => (
                      <MenuItem key={s.id} value={s.id} sx={{ fontSize: '0.85rem' }}>
                        {s.course_code} — {s.section_id}
                      </MenuItem>
                    ))
                  )}
                </TextField>
            </>
          )}
        </DialogContent>

        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button onClick={() => setPushOpen(null)} color="inherit" sx={{ fontSize: '0.8rem', fontWeight: 500 }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            endIcon={<Send size={13} />}
            onClick={confirmPush}
            sx={{ borderRadius: 2, fontSize: '0.8rem', fontWeight: 600, bgcolor: brandTeal }}
          >
            Push to Screen
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Delete Confirmation Modal ───────────────────────────────── */}
      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => !deleteMutation.isPending && setDeleteTarget(null)}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 2.5, p: 0.5, bgcolor: isDark ? '#121212' : '#ffffff' } }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, borderBottom: '1px solid', borderColor: border }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, color: '#ef4444', display: 'flex', alignItems: 'center', gap: 1 }}>
            <Trash2 size={18} /> Delete Resource
          </Typography>
          <IconButton onClick={() => setDeleteTarget(null)} disabled={deleteMutation.isPending} size="small">
            <X size={16} />
          </IconButton>
        </Box>

        <DialogContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
          <Typography variant="body2" sx={{ color: 'text.primary' }}>
            Are you sure you want to delete <strong>{deleteTarget?.file_name}</strong>?
          </Typography>
          <Typography variant="caption" color="text.secondary">
            This will permanently remove the file from your cloud storage. This action cannot be undone.
          </Typography>
        </DialogContent>

        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button
            onClick={() => setDeleteTarget(null)}
            disabled={deleteMutation.isPending}
            color="inherit"
            sx={{ fontSize: '0.8rem', fontWeight: 500 }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            color="error"
            disabled={deleteMutation.isPending}
            onClick={confirmDelete}
            sx={{ borderRadius: 2, fontSize: '0.8rem', fontWeight: 600, bgcolor: '#ef4444', '&:hover': { bgcolor: '#dc2626' } }}
          >
            {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── File Preview (fullscreen, same as Student Resources) ───────── */}
      <Dialog
        fullScreen
        open={Boolean(previewResource)}
        onClose={() => setPreviewResource(null)}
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
              isFullscreen
              onDownload={handlePreviewDownload}
              onOpenExternal={handlePreviewOpenExternal}
              onToggleFullscreen={() => setPreviewResource(null)}
              onClose={() => setPreviewResource(null)}
            />
            <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden', bgcolor: isDark ? '#111' : '#f1f5f9' }}>
              <PreviewContent resource={previewResource} getPresignedUrl={getPresignedUrl} />
            </Box>
          </>
        )}
      </Dialog>

      {/* ── PDF Inline Preview Modal (name/row click) ─────────────────── */}
      <Dialog
        open={Boolean(pdfPreview)}
        onClose={() => setPdfPreview(null)}
        maxWidth={false}
        slotProps={{
          backdrop: {
            sx: {
              backgroundColor: isDark ? 'rgba(0,0,0,0.72)' : 'rgba(0,0,0,0.5)',
              backdropFilter: 'blur(4px)',
            },
          },
        }}
        PaperProps={{
          sx: {
            width: '95vw',
            maxWidth: '95vw',
            height: '95vh',
            maxHeight: '95vh',
            borderRadius: 3,
            bgcolor: isDark ? '#0d1117' : '#f8fafc',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            boxShadow: '0 20px 60px rgba(0,0,0,0.5)',
          },
        }}
      >
        {pdfPreview && (
          <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden', bgcolor: isDark ? '#111' : '#f1f5f9' }}>
            <PdfFlipBook resource={pdfPreview} getPresignedUrl={getPresignedUrl} onClose={() => setPdfPreview(null)} />
          </Box>
        )}
      </Dialog>

      {/* ── Snackbar Notifications ───────────────────────────────────── */}
      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={3500}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={() => setSnack(null)} severity={snack?.severity || 'info'} sx={{ borderRadius: 2, fontSize: '0.82rem' }}>
          {snack?.msg}
        </Alert>
      </Snackbar>
    </Box>
  )
}

export default FacultyResources
