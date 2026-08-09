import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Box, Typography, Button, Stack, Alert, Snackbar, Chip, Grid,
  TextField, MenuItem, Paper, Checkbox, List, ListItem,
  ListItemText, ListItemIcon, Divider, Card, CardContent, useTheme,
  IconButton, LinearProgress, Switch, FormControlLabel,
} from '@mui/material';
import {
  Upload, Image as ImageIcon, Video, Trash2, X, Play, Square,
  Clock, Calendar, Monitor, Search, SendHorizonal,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import {
  useUploadMedia, usePushMedia, useScheduleMedia,
  useActivePushes, useClearMedia, useDeleteMediaPush,
  useSchedules, useDeleteSchedule,
} from '../hooks/useMediaPush';
import { useSmartBoards } from '../../../hooks/useApi';
import type { TargetConfig, ScheduleConfig, MediaPushRequest } from '../types';

const MediaPush: React.FC = () => {
  const theme = useTheme();
  const navigate = useNavigate();

  // ── File state ──
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploadedUrl, setUploadedUrl] = useState<string | null>(null);
  const [mediaType, setMediaType] = useState<'video' | 'image'>('image');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // ── Config state ──
  const [title, setTitle] = useState('');
  const [displayDuration, setDisplayDuration] = useState<string>('');
  const [isSchedule, setIsSchedule] = useState(false);

  // ── Targeting state ──
  const [targetType, setTargetType] = useState<'all' | 'building' | 'board_ids' | 'timetable' | 'academic' | 'compound'>('all');
  const [selectedBuilding, setSelectedBuilding] = useState('');
  const [selectedFloor, setSelectedFloor] = useState('');
  const [selectedBoardIds, setSelectedBoardIds] = useState<string[]>([]);
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [selectedSection, setSelectedSection] = useState('');
  const [timetableCondition, setTimetableCondition] = useState('');
  const [timetableMinutes, setTimetableMinutes] = useState('5');
  const [searchQuery, setSearchQuery] = useState('');

  // ── Schedule state ──
  const [recurrence, setRecurrence] = useState<ScheduleConfig['recurrence']>('daily');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('15:00');
  const [selectedDays, setSelectedDays] = useState<number[]>([0, 1, 2, 3, 4]);
  const [scheduleStartDate, setScheduleStartDate] = useState('');
  const [scheduleEndDate, setScheduleEndDate] = useState('');

  // ── UI state ──
  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false, message: '', severity: 'success',
  });

  // ── Queries ──
  const { data: boards = [] } = useSmartBoards();
  const { data: activePushes = [], isLoading: loadingActive } = useActivePushes();
  const { data: schedules = [] } = useSchedules();

  // ── Mutations ──
  const uploadMutation = useUploadMedia();
  const pushMutation = usePushMedia();
  const scheduleMutation = useScheduleMedia();
  const clearMutation = useClearMedia();
  const deleteMutation = useDeleteMediaPush();
  const deleteScheduleMutation = useDeleteSchedule();

  // ── Derived data ──
  const buildings = useMemo(() => {
    const set = new Set(boards.map((b: any) => b.building).filter(Boolean));
    return ['All', ...Array.from(set).sort()];
  }, [boards]);

  const floors = useMemo(() => {
    const filtered = selectedBuilding && selectedBuilding !== 'All'
      ? boards.filter((b: any) => b.building === selectedBuilding)
      : boards;
    const set = new Set(filtered.map((b: any) => b.floor).filter(Boolean));
    return ['All', ...Array.from(set).sort()];
  }, [boards, selectedBuilding]);

  const departments = useMemo(() => {
    const set = new Set(boards.map((b: any) => b.department).filter(Boolean));
    return ['All', ...Array.from(set).sort()];
  }, [boards]);

  const sections = useMemo(() => {
    const filtered = selectedDepartment && selectedDepartment !== 'All'
      ? boards.filter((b: any) => b.department === selectedDepartment)
      : boards;
    const set = new Set(filtered.map((b: any) => b.section).filter(Boolean));
    return ['All', ...Array.from(set).sort()];
  }, [boards, selectedDepartment]);

  const filteredBoards = useMemo(() => {
    return boards.filter((b: any) => {
      if (selectedBuilding && selectedBuilding !== 'All' && b.building !== selectedBuilding) return false;
      if (selectedFloor && selectedFloor !== 'All' && b.floor !== selectedFloor) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        const name = (b.device_name || b.name || b.board_id || '').toLowerCase();
        const room = (b.room_number || '').toLowerCase();
        if (!name.includes(q) && !room.includes(q)) return false;
      }
      return true;
    });
  }, [boards, selectedBuilding, selectedFloor, searchQuery]);

  const targetLabel = useMemo(() => {
    if (targetType === 'all') return `All SmartBoards (${boards.length})`;
    if (targetType === 'building') return `Building: ${selectedBuilding}`;
    if (targetType === 'board_ids') return `${selectedBoardIds.length} boards selected`;
    if (targetType === 'timetable') return `Timetable: ${timetableCondition}`;
    if (targetType === 'academic') return `${selectedDepartment || 'All'} / ${selectedSection || 'All'}`;
    return 'Custom';
  }, [targetType, boards, selectedBuilding, selectedBoardIds, timetableCondition, selectedDepartment, selectedSection]);

  // ── Handlers ──
  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    setMediaType(['mp4', 'webm', 'mov', 'avi'].includes(ext) ? 'video' : 'image');
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (!file) return;
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    setMediaType(['mp4', 'webm', 'mov', 'avi'].includes(ext) ? 'video' : 'image');
  }, []);

  const handleUpload = async (): Promise<string | null> => {
    if (!selectedFile) return null;
    try {
      const result = await uploadMutation.mutateAsync(selectedFile);
      setUploadedUrl(result.url);
      return result.url;
    } catch (err: any) {
      setSnackbar({ open: true, message: err?.response?.data?.detail || 'Upload failed', severity: 'error' });
      return null;
    }
  };

  const handlePush = async () => {
    if (!title.trim()) {
      setSnackbar({ open: true, message: 'Title is required', severity: 'error' });
      return;
    }

    let url = uploadedUrl;
    if (!url) {
      url = await handleUpload();
      if (!url) return;
    }

    const targetConfig: TargetConfig = {};
    if (targetType === 'building') targetConfig.building = selectedBuilding;
    if (targetType === 'board_ids') targetConfig.board_ids = selectedBoardIds;
    if (targetType === 'academic') {
      if (selectedDepartment && selectedDepartment !== 'All') targetConfig.department = selectedDepartment;
      if (selectedSection && selectedSection !== 'All') targetConfig.section = selectedSection;
    }
    if (targetType === 'timetable') {
      targetConfig.timetable_condition = timetableCondition as any;
      if (timetableCondition === 'has_class_in_X_min') {
        targetConfig.timetable_minutes = parseInt(timetableMinutes) || 5;
      }
    }
    if (targetType === 'compound') {
      if (selectedBuilding && selectedBuilding !== 'All') targetConfig.building = selectedBuilding;
      if (selectedFloor && selectedFloor !== 'All') targetConfig.floor = selectedFloor;
      if (selectedBoardIds.length > 0) targetConfig.board_ids = selectedBoardIds;
      if (selectedDepartment && selectedDepartment !== 'All') targetConfig.department = selectedDepartment;
      if (selectedSection && selectedSection !== 'All') targetConfig.section = selectedSection;
      if (timetableCondition) {
        targetConfig.timetable_condition = timetableCondition as any;
        if (timetableCondition === 'has_class_in_X_min') {
          targetConfig.timetable_minutes = parseInt(timetableMinutes) || 5;
        }
      }
    }

    const req: MediaPushRequest = {
      title: title.trim(),
      media_url: url,
      media_type: mediaType,
      display_duration_seconds: displayDuration ? parseInt(displayDuration) : null,
      target_config: targetConfig,
    };

    if (isSchedule) {
      req.schedule = {
        recurrence,
        start_time: startTime,
        end_time: endTime,
        days_of_week: recurrence === 'weekly' || recurrence === 'custom' ? selectedDays : undefined,
        start_date: scheduleStartDate || undefined,
        end_date: scheduleEndDate || undefined,
      };
      try {
        const result = await scheduleMutation.mutateAsync(req);
        setSnackbar({ open: true, message: `Scheduled: ${result.title} (${result.status})`, severity: 'success' });
        resetForm();
      } catch (err: any) {
        setSnackbar({ open: true, message: err?.response?.data?.detail || 'Schedule failed', severity: 'error' });
      }
    } else {
      try {
        const result = await pushMutation.mutateAsync(req);
        setSnackbar({
          open: true,
          message: `Pushed to ${result.targeted_count} boards (${result.ws_delivered_count} via WS)`,
          severity: 'success',
        });
        resetForm();
      } catch (err: any) {
        setSnackbar({ open: true, message: err?.response?.data?.detail || 'Push failed', severity: 'error' });
      }
    }
  };

  const resetForm = () => {
    setSelectedFile(null);
    setPreviewUrl(null);
    setUploadedUrl(null);
    setTitle('');
    setDisplayDuration('');
    setSelectedBoardIds([]);
    setSearchQuery('');
  };

  const toggleBoard = (boardId: string) => {
    setSelectedBoardIds(prev =>
      prev.includes(boardId) ? prev.filter(id => id !== boardId) : [...prev, boardId]
    );
  };

  const selectAllFiltered = () => {
    const allIds = filteredBoards.map((b: any) => b.board_id);
    setSelectedBoardIds(prev => {
      const allSelected = allIds.every((id: string) => prev.includes(id));
      return allSelected ? prev.filter(id => !allIds.includes(id)) : [...new Set([...prev, ...allIds])];
    });
  };

  const toggleDay = (day: number) => {
    setSelectedDays(prev => prev.includes(day) ? prev.filter(d => d !== day) : [...prev, day].sort());
  };

  const dayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  return (
    <Box sx={{ p: 3, maxWidth: 1400, mx: 'auto' }}>
      {/* Header */}
      <Stack direction="row" alignItems="center" spacing={2} sx={{ mb: 3 }}>
        <IconButton onClick={() => navigate(-1)}>
          <Play size={20} />
        </IconButton>
        <Typography variant="h4" sx={{ fontWeight: 800 }}>
          Media Push
        </Typography>
        <Chip icon={<Monitor size={14} />} label={`${activePushes.length} active`} color="success" variant="outlined" size="small" />
      </Stack>

      <Grid container spacing={3}>
        {/* Left Column (60%) */}
        <Grid size={{ xs: 12, md: 7 }}>
          <Stack spacing={3}>
            {/* Card 1: Media Upload */}
            <Card>
              <CardContent sx={{ p: 3 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Upload size={18} /> Media Upload
                </Typography>
                <Stack spacing={2}>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".mp4,.webm,.mov,.avi,.jpg,.jpeg,.png,.gif,.webp"
                    style={{ display: 'none' }}
                    onChange={handleFileSelect}
                  />
                  <Paper
                    variant="outlined"
                    sx={{
                      p: 3, textAlign: 'center', cursor: 'pointer',
                      borderStyle: 'dashed', borderWidth: 2,
                      borderColor: theme.palette.divider,
                      bgcolor: theme.palette.background.default,
                      '&:hover': { borderColor: theme.palette.primary.main, bgcolor: theme.palette.action.hover },
                    }}
                    onClick={() => fileInputRef.current?.click()}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={handleDrop}
                  >
                    {previewUrl ? (
                      <Stack alignItems="center" spacing={1}>
                        {mediaType === 'video' ? (
                          <video src={previewUrl} style={{ maxWidth: '100%', maxHeight: 200, borderRadius: 8 }} controls={false} muted />
                        ) : (
                          <img src={previewUrl} alt="Preview" style={{ maxWidth: '100%', maxHeight: 200, borderRadius: 8, objectFit: 'contain' }} />
                        )}
                        <Typography variant="caption" color="text.secondary">
                          {selectedFile?.name} ({((selectedFile?.size || 0) / 1024 / 1024).toFixed(1)} MB)
                        </Typography>
                        <Button size="small" color="error" startIcon={<Trash2 size={14} />} onClick={(e) => { e.stopPropagation(); setSelectedFile(null); setPreviewUrl(null); setUploadedUrl(null); }}>
                          Remove
                        </Button>
                      </Stack>
                    ) : (
                      <Stack alignItems="center" spacing={1}>
                        {mediaType === 'video' ? <Video size={40} color={theme.palette.text.secondary} /> : <ImageIcon size={40} color={theme.palette.text.secondary} />}
                        <Typography variant="body2" color="text.secondary">
                          Drop a file or click to browse
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          MP4, WebM, MOV, AVI, JPG, PNG, GIF, WebP
                        </Typography>
                      </Stack>
                    )}
                  </Paper>
                  {uploadMutation.isPending && <LinearProgress />}
                  <TextField
                    label="Title"
                    fullWidth
                    size="small"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Campus Welcome Video"
                  />
                  <TextField
                    label="Display Duration (seconds)"
                    fullWidth
                    size="small"
                    type="number"
                    value={displayDuration}
                    onChange={(e) => setDisplayDuration(e.target.value)}
                    placeholder="Leave empty for unlimited"
                    helperText="Auto-clears after this duration. Empty = until admin clears."
                  />
                </Stack>
              </CardContent>
            </Card>

            {/* Card 2: Targeting */}
            <Card>
              <CardContent sx={{ p: 3 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>
                  Targeting
                </Typography>
                <Stack spacing={2.5}>
                  <TextField
                    select
                    label="Target Mode"
                    fullWidth
                    size="small"
                    value={targetType}
                    onChange={(e) => setTargetType(e.target.value as any)}
                  >
                    <MenuItem value="all">All SmartBoards</MenuItem>
                    <MenuItem value="building">By Building</MenuItem>
                    <MenuItem value="board_ids">Specific Boards</MenuItem>
                    <MenuItem value="timetable">Timetable-Aware</MenuItem>
                    <MenuItem value="academic">Academic (Dept/Section)</MenuItem>
                    <MenuItem value="compound">Compound (Multiple Filters)</MenuItem>
                  </TextField>

                  {(targetType === 'building' || targetType === 'compound') && (
                    <TextField select label="Building" fullWidth size="small" value={selectedBuilding} onChange={(e) => setSelectedBuilding(e.target.value)}>
                      {buildings.map((b: string) => <MenuItem key={b} value={b}>{b === 'All' ? 'All Buildings' : b}</MenuItem>)}
                    </TextField>
                  )}

                  {(targetType === 'compound') && (
                    <TextField select label="Floor" fullWidth size="small" value={selectedFloor} onChange={(e) => setSelectedFloor(e.target.value)}>
                      {floors.map((f: string) => <MenuItem key={f} value={f}>{f === 'All' ? 'All Floors' : f}</MenuItem>)}
                    </TextField>
                  )}

                  {(targetType === 'board_ids' || targetType === 'compound') && (
                    <Stack spacing={1.5}>
                      <Box sx={{ display: 'flex', gap: 1.5 }}>
                        <TextField
                          placeholder="Search boards..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          InputProps={{ startAdornment: <Search size={16} style={{ marginRight: 8, opacity: 0.5 }} /> }}
                          fullWidth size="small"
                        />
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                          {selectedBoardIds.length} selected
                        </Typography>
                        <Button size="small" onClick={selectAllFiltered} sx={{ textTransform: 'none', fontWeight: 600 }}>
                          {filteredBoards.every((b: any) => selectedBoardIds.includes(b.board_id)) ? 'Deselect All' : `Select All (${filteredBoards.length})`}
                        </Button>
                      </Box>
                      <Paper variant="outlined" sx={{ maxHeight: 200, overflow: 'auto', bgcolor: theme.palette.background.default }}>
                        <List dense sx={{ p: 0 }}>
                          {filteredBoards.map((b: any) => (
                            <ListItem key={b.board_id} disablePadding onClick={() => toggleBoard(b.board_id)} sx={{ borderBottom: `1px solid ${theme.palette.divider}`, cursor: 'pointer', '&:hover': { bgcolor: theme.palette.action.hover } }}>
                              <ListItemIcon sx={{ minWidth: 36 }}><Checkbox edge="start" checked={selectedBoardIds.includes(b.board_id)} size="small" /></ListItemIcon>
                              <ListItemIcon sx={{ minWidth: 28, color: theme.palette.text.secondary }}><Monitor size={15} /></ListItemIcon>
                              <ListItemText
                                primary={b.device_name || b.name || b.board_id.slice(0, 12)}
                                secondary={`${b.room_number || '?'} — ${b.building || ''}`}
                                primaryTypographyProps={{ variant: 'body2', fontWeight: 600 }}
                                secondaryTypographyProps={{ variant: 'caption' }}
                              />
                            </ListItem>
                          ))}
                        </List>
                      </Paper>
                    </Stack>
                  )}

                  {(targetType === 'academic' || targetType === 'compound') && (
                    <Stack spacing={1.5}>
                      <TextField select label="Department" fullWidth size="small" value={selectedDepartment} onChange={(e) => setSelectedDepartment(e.target.value)}>
                        {departments.map((d: string) => <MenuItem key={d} value={d}>{d === 'All' ? 'All Departments' : d}</MenuItem>)}
                      </TextField>
                      <TextField select label="Section" fullWidth size="small" value={selectedSection} onChange={(e) => setSelectedSection(e.target.value)}>
                        {sections.map((s: string) => <MenuItem key={s} value={s}>{s === 'All' ? 'All Sections' : s}</MenuItem>)}
                      </TextField>
                    </Stack>
                  )}

                  {(targetType === 'timetable' || targetType === 'compound') && (
                    <Stack spacing={1.5}>
                      <TextField select label="Timetable Condition" fullWidth size="small" value={timetableCondition} onChange={(e) => setTimetableCondition(e.target.value)}>
                        <MenuItem value="">None</MenuItem>
                        <MenuItem value="on_break">On Break Now</MenuItem>
                        <MenuItem value="no_class">No Class Today</MenuItem>
                        <MenuItem value="has_class_in_X_min">Has Class in X Minutes</MenuItem>
                      </TextField>
                      {timetableCondition === 'has_class_in_X_min' && (
                        <TextField label="Minutes" fullWidth size="small" type="number" value={timetableMinutes} onChange={(e) => setTimetableMinutes(e.target.value)} />
                      )}
                    </Stack>
                  )}

                  <Divider />
                  <Chip icon={<Monitor size={14} />} label={targetLabel} color="primary" variant="outlined" size="small" sx={{ fontWeight: 600 }} />
                </Stack>
              </CardContent>
            </Card>

            {/* Card 3: Schedule */}
            <Card>
              <CardContent sx={{ p: 3 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Clock size={18} /> Schedule
                </Typography>
                <Stack spacing={2}>
                  <FormControlLabel
                    control={<Switch checked={isSchedule} onChange={(e) => setIsSchedule(e.target.checked)} />}
                    label="Schedule for later (recurring)"
                  />
                  {isSchedule && (
                    <>
                      <TextField select label="Recurrence" fullWidth size="small" value={recurrence} onChange={(e) => setRecurrence(e.target.value as any)}>
                        <MenuItem value="daily">Daily</MenuItem>
                        <MenuItem value="weekdays">Weekdays (Mon-Fri)</MenuItem>
                        <MenuItem value="weekly">Weekly</MenuItem>
                        <MenuItem value="custom">Custom Days</MenuItem>
                      </TextField>
                      {(recurrence === 'weekly' || recurrence === 'custom') && (
                        <Stack direction="row" spacing={1}>
                          {dayLabels.map((day, i) => (
                            <Chip key={i} label={day} size="small" clickable color={selectedDays.includes(i) ? 'primary' : 'default'} onClick={() => toggleDay(i)} />
                          ))}
                        </Stack>
                      )}
                      <Box sx={{ display: 'flex', gap: 2 }}>
                        <TextField label="Start Time" type="time" fullWidth size="small" value={startTime} onChange={(e) => setStartTime(e.target.value)} InputLabelProps={{ shrink: true }} />
                        <TextField label="End Time" type="time" fullWidth size="small" value={endTime} onChange={(e) => setEndTime(e.target.value)} InputLabelProps={{ shrink: true }} />
                      </Box>
                      <Box sx={{ display: 'flex', gap: 2 }}>
                        <TextField label="Start Date" type="date" fullWidth size="small" value={scheduleStartDate} onChange={(e) => setScheduleStartDate(e.target.value)} InputLabelProps={{ shrink: true }} />
                        <TextField label="End Date" type="date" fullWidth size="small" value={scheduleEndDate} onChange={(e) => setScheduleEndDate(e.target.value)} InputLabelProps={{ shrink: true }} />
                      </Box>
                    </>
                  )}
                </Stack>
              </CardContent>
            </Card>

            {/* Push Button */}
            <Button
              variant="contained"
              size="large"
              startIcon={<SendHorizonal size={18} />}
              onClick={handlePush}
              disabled={!selectedFile || !title.trim() || pushMutation.isPending || scheduleMutation.isPending || uploadMutation.isPending}
              sx={{ fontWeight: 700, py: 1.5 }}
            >
              {isSchedule ? 'Create Schedule' : 'Push Now'}
            </Button>
          </Stack>
        </Grid>

        {/* Right Column (40%) */}
        <Grid size={{ xs: 12, md: 5 }}>
          <Stack spacing={3}>
            {/* Preview */}
            <Card>
              <CardContent sx={{ p: 3 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1, color: theme.palette.text.secondary }}>
                  <Monitor size={18} /> Preview
                </Typography>
                <Box sx={{ width: '100%', aspectRatio: '16/9', border: `4px solid ${theme.palette.primary.main}`, borderRadius: 2, overflow: 'hidden', bgcolor: '#000' }}>
                  {previewUrl ? (
                    mediaType === 'video' ? (
                      <video src={previewUrl} style={{ width: '100%', height: '100%', objectFit: 'cover' }} muted />
                    ) : (
                      <img src={previewUrl} alt="Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    )
                  ) : (
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                      <Typography variant="body2" color="text.secondary">Upload media to preview</Typography>
                    </Box>
                  )}
                </Box>
              </CardContent>
            </Card>

            {/* Active Pushes */}
            <Card>
              <CardContent sx={{ p: 3 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>
                  Active Pushes
                </Typography>
                {loadingActive ? (
                  <LinearProgress />
                ) : activePushes.length === 0 ? (
                  <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 2 }}>
                    No active media pushes
                  </Typography>
                ) : (
                  <Stack spacing={1.5}>
                    {activePushes.map((push) => (
                      <Paper key={push.id} variant="outlined" sx={{ p: 1.5 }}>
                        <Stack direction="row" alignItems="center" justifyContent="space-between">
                          <Stack direction="row" alignItems="center" spacing={1}>
                            {push.media_type === 'video' ? <Video size={16} /> : <ImageIcon size={16} />}
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>{push.title}</Typography>
                          </Stack>
                          <Stack direction="row" spacing={0.5}>
                            <IconButton size="small" color="error" onClick={() => clearMutation.mutate(push.id)} title="Clear">
                              <Square size={14} />
                            </IconButton>
                            <IconButton size="small" onClick={() => deleteMutation.mutate(push.id)} title="Delete">
                              <Trash2 size={14} />
                            </IconButton>
                          </Stack>
                        </Stack>
                        <Typography variant="caption" color="text.secondary">
                          {push.display_duration_seconds ? `Expires in ${push.display_duration_seconds}s` : 'Until cleared'}
                        </Typography>
                      </Paper>
                    ))}
                  </Stack>
                )}
              </CardContent>
            </Card>

            {/* Schedules */}
            {schedules.length > 0 && (
              <Card>
                <CardContent sx={{ p: 3 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Calendar size={18} /> Scheduled
                  </Typography>
                  <Stack spacing={1.5}>
                    {schedules.map((sched) => (
                      <Paper key={sched.id} variant="outlined" sx={{ p: 1.5 }}>
                        <Stack direction="row" alignItems="center" justifyContent="space-between">
                          <Stack>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>{sched.title}</Typography>
                            <Typography variant="caption" color="text.secondary">
                              {sched.schedule_config.recurrence} | {sched.schedule_config.start_time}–{sched.schedule_config.end_time}
                            </Typography>
                          </Stack>
                          <IconButton size="small" onClick={() => deleteScheduleMutation.mutate(sched.id)} title="Delete schedule">
                            <Trash2 size={14} />
                          </IconButton>
                        </Stack>
                      </Paper>
                    ))}
                  </Stack>
                </CardContent>
              </Card>
            )}
          </Stack>
        </Grid>
      </Grid>

      <Snackbar open={snackbar.open} autoHideDuration={4000} onClose={() => setSnackbar(s => ({ ...s, open: false }))}>
        <Alert severity={snackbar.severity} onClose={() => setSnackbar(s => ({ ...s, open: false }))}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default MediaPush;
