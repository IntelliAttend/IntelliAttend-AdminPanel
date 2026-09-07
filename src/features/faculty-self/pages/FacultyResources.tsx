import { useState, useRef, useMemo } from 'react'
import {
  Box, Typography, Card, Button, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Dialog, DialogContent, DialogActions, IconButton,
  Tooltip, TextField, MenuItem, Snackbar, Alert, alpha, useTheme, Chip, Tabs, Tab,
  InputAdornment, LinearProgress
} from '@mui/material'
import {
  UploadCloud, Trash2, FileText, Copy, Smartphone, FolderSync,
  ShieldCheck, Search, PlayCircle, HardDrive, FileCode, Send, X
} from 'lucide-react'
import { motion } from 'framer-motion'
import { useFacultyResources, useFacultyCollegeResources, useFacultyUploadResource, useFacultyDeleteResource, useFacultyPresignedUrl, useFacultyPushToSession, useFacultySessionHistory, useFacultyProfile } from '../hooks/useFaculty'

const formatSize = (b: number) => b < 1024 ? `${b} B` : b < 1048576 ? `${(b / 1024).toFixed(1)} KB` : `${(b / 1048576).toFixed(1)} MB`

const getFileIcon = (type: string) => {
  if (type === 'Presentation') return <PlayCircle size={16} color="#F59E0B" />
  if (type === 'Archive') return <HardDrive size={16} color="#0284C7" />
  if (type === 'Template') return <FileCode size={16} color="#8B5CF6" />
  return <FileText size={16} color="#EF4444" />
}

const FacultyResources = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { data: facultyProfile } = useFacultyProfile()
  const myFacultyId = facultyProfile?.profile?.faculty_id || facultyProfile?.faculty_id || ''

  const [tabFilter, setTabFilter] = useState<'all' | 'private' | 'college'>('all')
  const [search, setSearch] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')

  const [uploadOpen, setUploadOpen] = useState(false)
  const [pushOpen, setPushOpen] = useState<any | null>(null)
  const [selectedSession, setSelectedSession] = useState('')
  const [snack, setSnack] = useState<{ msg: string; severity: 'success' | 'error' } | null>(null)

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)

  const { data: privateResources = [] } = useFacultyResources('faculty_private')
  const { data: sessionHistoryData } = useFacultySessionHistory(10, 0)
  const { data: collegeResources = [] } = useFacultyCollegeResources()
  const uploadMutation = useFacultyUploadResource()
  const deleteMutation = useFacultyDeleteResource()
  const presignedUrlMutation = useFacultyPresignedUrl()
  const pushToSessionMutation = useFacultyPushToSession()

  const resources = useMemo(() => {
    const all = [
      ...privateResources.map((r: any) => ({ ...r, scope: 'private' })),
      ...collegeResources.map((r: any) => ({ ...r, scope: 'college' })),
    ]
    return all
  }, [privateResources, collegeResources])

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  // type_label is not part of the API payload — derive it from the file extension
  const typeLabelOf = (r: any): string =>
    r?.type_label || (String(r?.file_name || '').split('.').pop() || 'file').toUpperCase()

  const activeSessions = (sessionHistoryData?.sessions || [])
    .filter((s: any) => s.status === 'ACTIVE' || s.status === 'active')

  const filteredResources = useMemo(() => {
    return resources.filter((r) => {
      if (tabFilter === 'private' && r.faculty_id !== myFacultyId) return false
      if (tabFilter === 'college' && (r.scope !== 'college' || r.faculty_id === myFacultyId)) return false
      if (typeFilter !== 'all' && typeLabelOf(r) !== typeFilter) return false
      if (search) {
        const q = search.toLowerCase()
        return r.file_name.toLowerCase().includes(q) || typeLabelOf(r).toLowerCase().includes(q)
      }
      return true
    })
  }, [resources, tabFilter, typeFilter, search, myFacultyId])

  const totalBytes = resources.reduce((acc, r) => acc + r.file_size, 0)
  const storagePct = Math.min(100, Math.round((totalBytes / (500 * 1024 * 1024)) * 100))

  const handleCopyUrl = async (id: string) => {
    try {
      const result = await presignedUrlMutation.mutateAsync(id)
      const url = result.presigned_url || result.url
      if (!url) {
        setSnack({ msg: 'No shareable URL available for this file', severity: 'error' })
        return
      }
      navigator.clipboard.writeText(url)
      setSnack({ msg: 'Shareable URL copied to clipboard!', severity: 'success' })
    } catch {
      setSnack({ msg: 'Failed to generate shareable URL', severity: 'error' })
    }
  }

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

  const handleDelete = async (id: string) => {
    try {
      await deleteMutation.mutateAsync(id)
      setSnack({ msg: 'File removed from your private cloud.', severity: 'success' })
    } catch {
      setSnack({ msg: 'Failed to delete file', severity: 'error' })
    }
  }

  const handleFileUpload = async () => {
    if (!selectedFile) return
    try {
      await uploadMutation.mutateAsync({ file: selectedFile, scope: 'faculty_private' })
      setUploadOpen(false)
      setSelectedFile(null)
      setSnack({ msg: `"${selectedFile.name}" uploaded successfully!`, severity: 'success' })
    } catch {
      setSnack({ msg: 'Upload failed', severity: 'error' })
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

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, minWidth: 260, flex: { xs: 1, sm: 'none' } }}>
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
              label={`My Uploads (${resources.filter(r => r.faculty_id === myFacultyId).length})`}
              sx={{ minHeight: 36, fontSize: '0.78rem', fontWeight: 600, textTransform: 'none', px: 1, mr: 1.5, color: tabFilter === 'private' ? `${brandTeal} !important` : 'text.secondary' }}
            />
            <Tab
              value="college"
              label={`Institutional Shared (${resources.filter(r => r.scope === 'college' && r.faculty_id !== myFacultyId).length})`}
              sx={{ minHeight: 36, fontSize: '0.78rem', fontWeight: 600, textTransform: 'none', px: 1, color: tabFilter === 'college' ? `${brandTeal} !important` : 'text.secondary' }}
            />
          </Tabs>

          {/* Search & Type Filter */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexGrow: { xs: 1, sm: 'initial' } }}>
            <TextField
              size="small"
              placeholder="Search files..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              sx={{ minWidth: 200, flexGrow: 1 }}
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
              sx={{ minWidth: 130 }}
              slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.8rem', height: 32 } } }}
            >
              <MenuItem value="all" sx={{ fontSize: '0.8rem' }}>All Formats</MenuItem>
              <MenuItem value="Document" sx={{ fontSize: '0.8rem' }}>Documents (PDF)</MenuItem>
              <MenuItem value="Presentation" sx={{ fontSize: '0.8rem' }}>Slides (PPTX)</MenuItem>
              <MenuItem value="Template" sx={{ fontSize: '0.8rem' }}>Templates (DOCX)</MenuItem>
              <MenuItem value="Archive" sx={{ fontSize: '0.8rem' }}>Archives (ZIP)</MenuItem>
            </TextField>
          </Box>
        </Box>

        {/* ── Table ─────────────────────────────────────────────────── */}
        <TableContainer>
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
                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.7rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.5 }}>
                  Actions
                </TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {filteredResources.map((r) => {
                const isCollege = r.scope === 'college'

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
                        <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9', display: 'flex', alignItems: 'center' }}>
                          {getFileIcon(typeLabelOf(r))}
                        </Box>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.84rem', color: 'text.primary' }} noWrap>
                            {r.file_name}
                          </Typography>
                          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.7rem' }}>
                            {typeLabelOf(r)} · ID: {r.id}
                          </Typography>
                        </Box>
                      </Box>
                    </TableCell>

                    {/* Source scope */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Chip
                        size="small"
                        icon={isCollege ? <ShieldCheck size={12} color="#0284c7" /> : <FolderSync size={12} color={brandTeal} />}
                        label={isCollege ? 'Institutional' : 'Private Upload'}
                        sx={{
                          height: 22,
                          fontSize: '0.68rem',
                          fontWeight: 500,
                          borderRadius: 1,
                          bgcolor: isCollege ? alpha('#0284c7', 0.08) : alpha(brandTeal, 0.08),
                          color: isCollege ? '#0284c7' : brandTeal,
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
                    <TableCell align="right" sx={{ py: 1.5 }}>
                      <Box sx={{ display: 'inline-flex', gap: 0.5 }}>
                        <Tooltip title="Copy Shareable Link">
                          <IconButton
                            size="small"
                            onClick={() => handleCopyUrl(r.id)}
                            sx={{ color: 'text.secondary', '&:hover': { color: 'text.primary' } }}
                          >
                            <Copy size={15} />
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

                        {!isCollege && (
                          <Tooltip title="Delete file">
                            <IconButton
                              size="small"
                              onClick={() => handleDelete(r.id)}
                              sx={{ color: 'text.secondary', '&:hover': { color: '#ef4444' } }}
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
      </Card>

      {/* ── Upload Modal ────────────────────────────────────────────── */}
      <Dialog
        open={uploadOpen}
        onClose={() => { setUploadOpen(false); setSelectedFile(null); }}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 2.5, p: 0.5, bgcolor: isDark ? '#121212' : '#ffffff' } }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, borderBottom: '1px solid', borderColor: border }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Upload Resource
          </Typography>
          <IconButton onClick={() => { setUploadOpen(false); setSelectedFile(null); }} size="small">
            <X size={16} />
          </IconButton>
        </Box>

        <DialogContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
          <Box
            onClick={() => fileInputRef.current?.click()}
            sx={{
              border: '1.5px dashed',
              borderColor: border,
              borderRadius: 2,
              p: 4,
              textAlign: 'center',
              cursor: 'pointer',
              bgcolor: headerBg,
              transition: 'all 0.15s ease',
              '&:hover': { borderColor: brandTeal, bgcolor: alpha(brandTeal, 0.03) }
            }}
          >
            <input
              type="file"
              ref={fileInputRef}
              style={{ display: 'none' }}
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
        </DialogContent>

        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button onClick={() => { setUploadOpen(false); setSelectedFile(null); }} color="inherit" sx={{ fontSize: '0.8rem', fontWeight: 500 }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={!selectedFile}
            onClick={handleFileUpload}
            sx={{ borderRadius: 2, fontSize: '0.8rem', fontWeight: 600, bgcolor: brandTeal }}
          >
            Upload File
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
                <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem' }} noWrap>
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
