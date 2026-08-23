import React, { useCallback, useMemo, useRef, useState } from 'react'
import {
  Box, Typography, Button, Stack, Alert, Snackbar, Chip, Grid,
  TextField, MenuItem, Paper, Checkbox, List, ListItem,
  ListItemText, ListItemIcon, Divider, Card, CardContent, useTheme,
  IconButton, LinearProgress, Switch, FormControlLabel, alpha
} from '@mui/material'
import {
  Upload, Image as ImageIcon, Video, Trash2, Play, Square,
  Clock, Calendar, Monitor, Search, SendHorizonal, CheckCircle2,
  Sparkles, FileText, Check
} from 'lucide-react'
import { motion } from 'framer-motion'
import {
  useUploadMedia, usePushMedia, useScheduleMedia,
  useActivePushes, useClearMedia, useDeleteMediaPush,
  useSchedules, useDeleteSchedule,
} from '../hooks/useMediaPush'
import { useSmartBoards } from '../../../hooks/useApi'
import type { TargetConfig, ScheduleConfig, MediaPushRequest } from '../types'

const MediaPush: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  // ── File state ──
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null)
  const [mediaType, setMediaType] = useState<'video' | 'image'>('image')
  const fileInputRef = useRef<HTMLInputElement>(null)

  // ── Config state ──
  const [title, setTitle] = useState('')
  const [displayDuration, setDisplayDuration] = useState<string>('')
  const [isSchedule, setIsSchedule] = useState(false)

  // ── Targeting state ──
  const [targetType, setTargetType] = useState<'all' | 'building' | 'board_ids' | 'academic'>('all')
  const [selectedBuilding, setSelectedBuilding] = useState('All')
  const [selectedBoardIds, setSelectedBoardIds] = useState<string[]>([])
  const [selectedDepartment, setSelectedDepartment] = useState('All')
  const [selectedSection, setSelectedSection] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')

  // ── Schedule state ──
  const [recurrence, setRecurrence] = useState<ScheduleConfig['recurrence']>('daily')
  const [startTime, setStartTime] = useState('09:00')
  const [endTime, setEndTime] = useState('15:00')
  const [selectedDays, setSelectedDays] = useState<number[]>([0, 1, 2, 3, 4])
  const [scheduleStartDate, setScheduleStartDate] = useState('')
  const [scheduleEndDate, setScheduleEndDate] = useState('')

  // ── UI state ──
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false, message: '', severity: 'success',
  })

  // ── Queries ──
  const { data: boards = [] } = useSmartBoards()
  const { data: activePushes = [], isLoading: loadingActive } = useActivePushes()
  const { data: schedules = [] } = useSchedules()

  // ── Mutations ──
  const uploadMutation = useUploadMedia()
  const pushMutation = usePushMedia()
  const scheduleMutation = useScheduleMedia()
  const clearMutation = useClearMedia()
  const deleteMutation = useDeleteMediaPush()
  const deleteScheduleMutation = useDeleteSchedule()

  // ── Derived data ──
  const buildings = useMemo(() => {
    const set = new Set(boards.map((b: any) => b.building).filter(Boolean))
    return ['All', ...Array.from(set).sort()]
  }, [boards])

  const departments = useMemo(() => {
    const set = new Set(boards.map((b: any) => b.department).filter(Boolean))
    return ['All', ...Array.from(set).sort()]
  }, [boards])

  const filteredBoards = useMemo(() => {
    return boards.filter((b: any) => {
      if (selectedBuilding && selectedBuilding !== 'All' && b.building !== selectedBuilding) return false
      if (searchQuery) {
        const q = searchQuery.toLowerCase()
        const name = (b.device_name || b.name || b.board_id || '').toLowerCase()
        const room = (b.room_number || '').toLowerCase()
        if (!name.includes(q) && !room.includes(q)) return false
      }
      return true
    })
  }, [boards, selectedBuilding, searchQuery])

  const targetLabel = useMemo(() => {
    if (targetType === 'all') return `All Displays (${boards.length})`
    if (targetType === 'building') return `Building: ${selectedBuilding}`
    if (targetType === 'board_ids') return `${selectedBoardIds.length} display(s) selected`
    if (targetType === 'academic') return `${selectedDepartment || 'All'} / ${selectedSection || 'All'}`
    return 'Custom'
  }, [targetType, boards.length, selectedBuilding, selectedBoardIds.length, selectedDepartment, selectedSection])

  // ── Handlers ──
  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setSelectedFile(file)
    setPreviewUrl(URL.createObjectURL(file))
    const ext = file.name.split('.').pop()?.toLowerCase() || ''
    setMediaType(['mp4', 'webm', 'mov', 'avi'].includes(ext) ? 'video' : 'image')
  }, [])

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (!file) return
    setSelectedFile(file)
    setPreviewUrl(URL.createObjectURL(file))
    const ext = file.name.split('.').pop()?.toLowerCase() || ''
    setMediaType(['mp4', 'webm', 'mov', 'avi'].includes(ext) ? 'video' : 'image')
  }, [])

  const handleUpload = async (): Promise<string | null> => {
    if (!selectedFile) return null
    try {
      const result = await uploadMutation.mutateAsync(selectedFile)
      setUploadedUrl(result.url)
      return result.url
    } catch {
      setSnackbar({ open: true, message: 'Upload failed', severity: 'error' })
      return null
    }
  }

  const handlePushOrSchedule = async () => {
    if (!title.trim()) {
      setSnackbar({ open: true, message: 'Please enter a title for the media broadcast', severity: 'error' })
      return
    }

    let url = uploadedUrl
    if (!url && selectedFile) {
      url = await handleUpload()
      if (!url) return
    }

    if (!url) {
      setSnackbar({ open: true, message: 'Please upload media or provide a valid media file', severity: 'error' })
      return
    }

    const targetConfig: TargetConfig = {
      target_type: targetType,
      target_value: targetType === 'building' ? (selectedBuilding === 'All' ? undefined : selectedBuilding)
        : targetType === 'board_ids' ? selectedBoardIds
        : targetType === 'academic' ? { department: selectedDepartment, section: selectedSection }
        : undefined,
    }

    const req: MediaPushRequest = {
      title,
      media_url: url,
      media_type: mediaType,
      display_duration_seconds: displayDuration ? parseInt(displayDuration, 10) : undefined,
      target_config: targetConfig,
    }

    if (isSchedule) {
      req.schedule = {
        recurrence,
        start_time: startTime,
        end_time: endTime,
        days_of_week: recurrence === 'weekly' || recurrence === 'custom' ? selectedDays : undefined,
        start_date: scheduleStartDate || undefined,
        end_date: scheduleEndDate || undefined,
      }
      try {
        const result = await scheduleMutation.mutateAsync(req)
        setSnackbar({ open: true, message: `Scheduled: ${result.title} (${result.status})`, severity: 'success' })
        resetForm()
      } catch (err: any) {
        setSnackbar({ open: true, message: err?.response?.data?.detail || 'Schedule failed', severity: 'error' })
      }
    } else {
      try {
        const result = await pushMutation.mutateAsync(req)
        setSnackbar({
          open: true,
          message: `Broadcasted to ${result.targeted_count} screens (${result.ws_delivered_count} live)`,
          severity: 'success',
        })
        resetForm()
      } catch (err: any) {
        setSnackbar({ open: true, message: err?.response?.data?.detail || 'Push failed', severity: 'error' })
      }
    }
  }

  const resetForm = () => {
    setSelectedFile(null)
    setPreviewUrl(null)
    setUploadedUrl(null)
    setTitle('')
    setDisplayDuration('')
    setSelectedBoardIds([])
    setSearchQuery('')
  }

  const toggleBoard = (boardId: string) => {
    setSelectedBoardIds(prev =>
      prev.includes(boardId) ? prev.filter(id => id !== boardId) : [...prev, boardId]
    )
  }

  const selectAllFiltered = () => {
    const allIds = filteredBoards.map((b: any) => b.board_id)
    setSelectedBoardIds(prev => {
      const allSelected = allIds.every((id: string) => prev.includes(id))
      return allSelected ? prev.filter(id => !allIds.includes(id)) : [...new Set([...prev, ...allIds])]
    })
  }

  return (
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      sx={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 2.5 }}
    >
      {/* ── Top Bar ─────────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 600, fontSize: '1.05rem' }}>
            Classroom Media Broadcast & Signage
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.82rem' }}>
            Push posters, circulars, lecture slides, and video announcements to SmartBoards.
          </Typography>
        </Box>

        <Chip
          icon={<Monitor size={13} />}
          label={`${activePushes.length} Active Broadcasts`}
          size="small"
          sx={{
            height: 24,
            fontSize: '0.72rem',
            fontWeight: 500,
            bgcolor: alpha('#10b981', 0.12),
            color: '#10b981',
            border: 'none',
            '& .MuiChip-icon': { color: '#10b981' }
          }}
        />
      </Box>

      {/* ── Main Workspace ──────────────────────────────────────────── */}
      <Grid container spacing={2.5}>
        {/* Left Column — Media Upload & Parameters */}
        <Grid size={{ xs: 12, lg: 7 }}>
          <Stack spacing={2.5}>
            {/* Upload Dropzone Card */}
            <Card sx={{ p: 2.5, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 1.5, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Media Asset Upload
              </Typography>

              <input
                ref={fileInputRef}
                type="file"
                accept=".mp4,.webm,.mov,.avi,.jpg,.jpeg,.png,.gif,.webp"
                style={{ display: 'none' }}
                onChange={handleFileSelect}
              />

              <Box
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                sx={{
                  border: '1.5px dashed',
                  borderColor: previewUrl ? brandTeal : border,
                  borderRadius: 2,
                  p: 3,
                  textAlign: 'center',
                  cursor: 'pointer',
                  bgcolor: isDark ? '#18181b' : '#fafafa',
                  transition: 'all 0.15s ease',
                  '&:hover': { borderColor: brandTeal, bgcolor: isDark ? '#202024' : '#f1f5f9' }
                }}
              >
                {previewUrl ? (
                  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1.5 }}>
                    {mediaType === 'image' ? (
                      <Box
                        component="img"
                        src={previewUrl}
                        alt="Preview"
                        sx={{ maxHeight: 180, maxWidth: '100%', borderRadius: 1.5, objectFit: 'contain' }}
                      />
                    ) : (
                      <Box
                        component="video"
                        src={previewUrl}
                        controls
                        sx={{ maxHeight: 180, maxWidth: '100%', borderRadius: 1.5 }}
                      />
                    )}
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.74rem' }}>
                      {selectedFile?.name} · Click to choose a different file
                    </Typography>
                  </Box>
                ) : (
                  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
                    <Box sx={{ p: 1.25, borderRadius: 2, bgcolor: alpha(brandTeal, 0.1), color: brandTeal }}>
                      <Upload size={20} />
                    </Box>
                    <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.84rem' }}>
                      Drag and drop image or video here, or browse files
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                      Supports PNG, JPG, WEBP, MP4, WEBM (up to 100MB)
                    </Typography>
                  </Box>
                )}
              </Box>
            </Card>

            {/* Broadcast Details */}
            <Card sx={{ p: 2.5, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 1.5, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Broadcast Configuration
              </Typography>

              <Stack spacing={2}>
                <TextField
                  label="Broadcast Title"
                  fullWidth
                  size="small"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Annual Symposium Poster 2026"
                  slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.84rem' } } }}
                />

                <Grid container spacing={1.5}>
                  <Grid size={{ xs: 6 }}>
                    <TextField
                      label="Display Duration (Seconds)"
                      fullWidth
                      size="small"
                      value={displayDuration}
                      onChange={(e) => setDisplayDuration(e.target.value)}
                      placeholder="e.g. 60 (Leave blank for continuous)"
                      slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.82rem' } } }}
                    />
                  </Grid>
                  <Grid size={{ xs: 6 }}>
                    <TextField
                      select
                      label="Media Mode"
                      fullWidth
                      size="small"
                      value={mediaType}
                      onChange={(e) => setMediaType(e.target.value as 'image' | 'video')}
                      slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.82rem' } } }}
                    >
                      <MenuItem value="image" sx={{ fontSize: '0.8rem' }}>Image Slide (Full HD)</MenuItem>
                      <MenuItem value="video" sx={{ fontSize: '0.8rem' }}>Video Announcement</MenuItem>
                    </TextField>
                  </Grid>
                </Grid>

                {/* Schedule Mode Toggle */}
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}` }}>
                  <Box>
                    <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.82rem' }}>
                      Schedule for Later
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                      Broadcast automatically during recurring lecture slots
                    </Typography>
                  </Box>
                  <Switch
                    checked={isSchedule}
                    onChange={(e) => setIsSchedule(e.target.checked)}
                    size="small"
                    sx={{ '& .MuiSwitch-switchBase.Mui-checked': { color: brandTeal } }}
                  />
                </Box>
              </Stack>
            </Card>
          </Stack>
        </Grid>

        {/* Right Column — Targeting & Active Broadcasts */}
        <Grid size={{ xs: 12, lg: 5 }}>
          <Stack spacing={2.5}>
            {/* Targeting Card */}
            <Card sx={{ p: 2.5, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 1.5, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Target SmartBoards
              </Typography>

              <Stack spacing={1.5}>
                <TextField
                  select size="small" fullWidth
                  value={targetType}
                  onChange={(e) => setTargetType(e.target.value as any)}
                  slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.82rem' } } }}
                >
                  <MenuItem value="all" sx={{ fontSize: '0.8rem' }}>All Campus Displays</MenuItem>
                  <MenuItem value="building" sx={{ fontSize: '0.8rem' }}>By Building</MenuItem>
                  <MenuItem value="board_ids" sx={{ fontSize: '0.8rem' }}>Specific SmartBoards</MenuItem>
                </TextField>

                {targetType === 'building' && (
                  <TextField select size="small" fullWidth value={selectedBuilding}
                    onChange={(e) => setSelectedBuilding(e.target.value)}
                    slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.82rem' } } }}>
                    {buildings.map(b => <MenuItem key={b} value={b} sx={{ fontSize: '0.8rem' }}>{b === 'All' ? 'All Buildings' : b}</MenuItem>)}
                  </TextField>
                )}

                {targetType === 'board_ids' && (
                  <>
                    <TextField size="small" placeholder="Search display name..." value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      slotProps={{ input: { startAdornment: <Search size={14} style={{ marginRight: 6, opacity: 0.5 }} />, sx: { borderRadius: 1.5, fontSize: '0.8rem' } } }}
                      fullWidth />
                    <Paper variant="outlined" sx={{ maxHeight: 160, overflow: 'auto', borderRadius: 2, borderColor: border }}>
                      <List dense disablePadding>
                        <ListItem disablePadding sx={{ borderBottom: '1px solid', borderColor: border, px: 1.5, py: 0.5, bgcolor: headerBg }}>
                          <Button size="small" onClick={selectAllFiltered} sx={{ fontSize: '0.7rem', textTransform: 'none', p: 0, minWidth: 'auto', color: brandTeal }}>
                            {filteredBoards.every((b: any) => selectedBoardIds.includes(b.board_id)) ? 'Deselect all' : `Select all (${filteredBoards.length})`}
                          </Button>
                          <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto', fontSize: '0.7rem' }}>
                            {selectedBoardIds.length} selected
                          </Typography>
                        </ListItem>
                        {filteredBoards.map((b: any) => (
                          <ListItem key={b.board_id} disablePadding onClick={() => toggleBoard(b.board_id)} sx={{ px: 1.5, py: 0.25, cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}>
                            <Checkbox edge="start" checked={selectedBoardIds.includes(b.board_id)} size="small" sx={{ py: 0.25, color: brandTeal, '&.Mui-checked': { color: brandTeal } }} />
                            <ListItemIcon sx={{ minWidth: 22 }}><Monitor size={13} /></ListItemIcon>
                            <ListItemText primary={b.device_name || b.name || b.board_id.slice(0, 12)}
                              secondary={`${b.room_number ? `Room ${b.room_number}` : ''} · ${b.building || ''}`}
                              primaryTypographyProps={{ variant: 'caption', fontWeight: 500 }}
                              secondaryTypographyProps={{ variant: 'caption', fontSize: '0.66rem' }} />
                          </ListItem>
                        ))}
                      </List>
                    </Paper>
                  </>
                )}

                <Box sx={{ mt: 0.5 }}>
                  <Chip icon={<Monitor size={12} />} label={targetLabel} size="small" sx={{ height: 22, fontSize: '0.7rem', fontWeight: 500 }} />
                </Box>
              </Stack>
            </Card>

            {/* Launch Action Button */}
            <Button
              variant="contained"
              fullWidth
              size="medium"
              startIcon={<SendHorizonal size={15} />}
              onClick={handlePushOrSchedule}
              disabled={!title.trim() || (!selectedFile && !uploadedUrl) || (targetType === 'board_ids' && selectedBoardIds.length === 0) || pushMutation.isPending || scheduleMutation.isPending}
              sx={{
                py: 1.25,
                borderRadius: 2,
                fontWeight: 600,
                fontSize: '0.85rem',
                bgcolor: brandTeal,
                '&:hover': { bgcolor: '#0f766e' },
              }}
            >
              {pushMutation.isPending || scheduleMutation.isPending ? 'Transmitting Media...' : (isSchedule ? 'Schedule Broadcast' : 'Push Media Live')}
            </Button>

            {/* Active Pushes List */}
            <Card sx={{ p: 2.5, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Live Active Media Pushes
                </Typography>
                {activePushes.length > 0 && (
                  <Button size="small" onClick={() => clearMutation.mutate(undefined)} sx={{ fontSize: '0.7rem', color: '#ef4444', p: 0, minWidth: 0 }}>
                    Clear All
                  </Button>
                )}
              </Box>

              {activePushes.length === 0 ? (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center', py: 2, fontSize: '0.75rem' }}>
                  No media currently broadcasting on campus screens.
                </Typography>
              ) : (
                <Stack spacing={1}>
                  {activePushes.map((p: any) => (
                    <Box key={p.id} sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography variant="subtitle2" noWrap sx={{ fontWeight: 600, fontSize: '0.8rem' }}>{p.title}</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
                          {p.media_type} · {p.target_config?.target_type || 'all'}
                        </Typography>
                      </Box>
                      <IconButton size="small" onClick={() => deleteMutation.mutate(p.id)} sx={{ color: '#ef4444' }}>
                        <Trash2 size={13} />
                      </IconButton>
                    </Box>
                  ))}
                </Stack>
              )}
            </Card>
          </Stack>
        </Grid>
      </Grid>

      {/* Snackbar Alerts */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar(prev => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={snackbar.severity} onClose={() => setSnackbar(prev => ({ ...prev, open: false }))} sx={{ borderRadius: 2, fontSize: '0.82rem' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  )
}

export default MediaPush
