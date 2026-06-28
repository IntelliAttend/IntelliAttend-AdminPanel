import React, { useMemo, useState } from 'react';
import {
  Box, Typography, Card, CardContent, Grid, TextField, MenuItem, Button,
  Stack, Alert, Snackbar, Chip, List, ListItem,
  ListItemText, ListItemIcon, Checkbox, Paper, Divider,
} from '@mui/material';
import {
  SendHorizonal, ArrowLeft, Monitor, Search, Skull, AlertTriangle,
  Info, Bell, Flame, ShieldAlert, CloudLightning, Activity, Zap,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSmartBoards, useSendSmartBoardNotification } from '../../../hooks/useApi';

/* ─── Display mode definitions ────────────────────────────────────────── */
const DISPLAY_MODES = [
  { value: 'emergency', label: 'Emergency (P1)', description: 'Full-screen takeover', color: 'error' as const, icon: <Skull size={16} /> },
  { value: 'alert', label: 'Alert (P1)', description: 'Blur overlay with timer', color: 'error' as const, icon: <AlertTriangle size={16} /> },
  { value: 'warning', label: 'Warning (P2)', description: 'Dismissible reminder', color: 'warning' as const, icon: <Info size={16} /> },
  { value: 'system', label: 'System (P2)', description: 'Dismissible reminder', color: 'warning' as const, icon: <Info size={16} /> },
  { value: 'attendance', label: 'Attendance (P3)', description: 'Notification panel only', color: 'info' as const, icon: <Bell size={16} /> },
  { value: 'message', label: 'Message (P3)', description: 'Notification panel only', color: 'info' as const, icon: <Bell size={16} /> },
  { value: 'info', label: 'Info (P3)', description: 'Notification panel only', color: 'info' as const, icon: <Bell size={16} /> },
];

const MODES_WITH_TIMER = new Set(['emergency', 'alert', 'warning', 'system'])

/* ─── Emergency quick-launch presets ──────────────────────────────────── */
const EMERGENCY_PRESETS = [
  { id: 'fire', name: 'Fire', icon: <Flame size={18} />, accent: '#ef4444' },
  { id: 'lockdown', name: 'Lockdown', icon: <ShieldAlert size={18} />, accent: '#dc2626' },
  { id: 'weather', name: 'Weather', icon: <CloudLightning size={18} />, accent: '#f59e0b' },
  { id: 'medical', name: 'Medical', icon: <Activity size={18} />, accent: '#3b82f6' },
  { id: 'drill', name: 'Drill', icon: <Bell size={18} />, accent: '#22c55e' },
];

/* ═════════════════════════════════════════════════════════════════════════
   SmartBoardNotify — Clean 2-column compose screen for routine alerts
   ═════════════════════════════════════════════════════════════════════════ */
const SmartBoardNotify: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const preselectedBoardId = (location.state as Record<string, unknown>)?.board_id as string | undefined;

  const { data: boards } = useSmartBoards();
  const sendMutation = useSendSmartBoardNotification();
  const [success, setSuccess] = useState(false);

  const [form, setForm] = useState<{
    title: string;
    body: string;
    type: string;
    target_type: 'all' | 'building' | 'board_ids';
    selectedBoardIds: string[];
    selectedBuilding: string;
    searchQuery: string;
    duration_seconds: number;
  }>({
    title: '',
    body: '',
    type: 'info',
    target_type: preselectedBoardId ? 'board_ids' : 'all',
    selectedBoardIds: preselectedBoardId ? [preselectedBoardId] : [],
    selectedBuilding: 'All',
    searchQuery: '',
    duration_seconds: 60,
  });

  const selectedMode = DISPLAY_MODES.find(m => m.value === form.type) || DISPLAY_MODES[6]

  const buildings = useMemo(() => {
    const set = new Set<string>();
    boards?.forEach((b) => { if (b.building) set.add(b.building); });
    return ['All', ...Array.from(set).sort()];
  }, [boards]);

  const filteredBoards = useMemo(() => {
    return (boards || []).filter((b) => {
      if (form.selectedBuilding !== 'All' && b.building !== form.selectedBuilding) return false;
      if (form.searchQuery) {
        const q = form.searchQuery.toLowerCase();
        const matchesName = (b.device_name || b.name || '').toLowerCase().includes(q);
        const matchesRoom = (b.room_number || '').toLowerCase().includes(q);
        const matchesId = b.board_id.toLowerCase().includes(q);
        if (!matchesName && !matchesRoom && !matchesId) return false;
      }
      return true;
    });
  }, [boards, form.selectedBuilding, form.searchQuery]);

  const toggleBoard = (boardId: string) => {
    setForm((prev) => ({
      ...prev,
      selectedBoardIds: prev.selectedBoardIds.includes(boardId)
        ? prev.selectedBoardIds.filter((id) => id !== boardId)
        : [...prev.selectedBoardIds, boardId],
    }));
  };

  const selectAllFiltered = () => {
    const ids = filteredBoards.map((b) => b.board_id);
    const allSelected = ids.every((id) => form.selectedBoardIds.includes(id));
    setForm((prev) => ({
      ...prev,
      selectedBoardIds: allSelected
        ? prev.selectedBoardIds.filter((id) => !ids.includes(id))
        : [...new Set([...prev.selectedBoardIds, ...ids])],
    }));
  };

  const handleSubmit = async () => {
    try {
      const targetValue = form.target_type === 'building'
        ? form.selectedBuilding === 'All' ? undefined : form.selectedBuilding
        : form.target_type === 'board_ids' ? form.selectedBoardIds : undefined;

      await sendMutation.mutateAsync({
        title: form.title,
        body: form.body,
        type: form.type,
        target_type: form.target_type,
        target_value: targetValue,
        duration_seconds: MODES_WITH_TIMER.has(form.type) ? form.duration_seconds : null,
      });
      setSuccess(true);
      setTimeout(() => navigate('../smartboards'), 1500);
    } catch {
      // error handled by mutation state
    }
  };

  const targetLabel = useMemo(() => {
    if (form.target_type === 'all') return `All ${boards?.length || 0} boards`;
    if (form.target_type === 'building') return `${form.selectedBuilding === 'All' ? boards?.length || 0 : filteredBoards.length} boards in ${form.selectedBuilding === 'All' ? 'all buildings' : form.selectedBuilding}`;
    return `${form.selectedBoardIds.length} specific board(s)`;
  }, [form.target_type, form.selectedBuilding, form.selectedBoardIds.length, boards]);

  return (
    <Box>
      {/* ── Header ─────────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
        <Button variant="text" startIcon={<ArrowLeft size={18} />} onClick={() => navigate('../smartboards')}>
          Back
        </Button>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700 }}>
            Send SmartBoard Alert
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Compose and dispatch a notification to SmartBoards across campus.
          </Typography>
        </Box>
      </Box>

      {/* ── Emergency Quick-Launch Bar ──────────────────────────────── */}
      <Paper
        variant="outlined"
        sx={{
          mb: 4,
          p: 2,
          borderRadius: 2,
          border: '1.5px dashed #ef4444',
          bgcolor: 'rgba(239, 68, 68, 0.03)',
          display: 'flex',
          alignItems: 'center',
          gap: 2,
          flexWrap: 'wrap',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mr: 1 }}>
          <Box sx={{ p: 0.8, bgcolor: '#fee2e2', borderRadius: '50%', color: '#ef4444', display: 'flex' }}>
            <Zap size={18} />
          </Box>
          <Box>
            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#991b1b', lineHeight: 1.2 }}>
              Emergency?
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.2 }}>
              Launch full-screen command center
            </Typography>
          </Box>
        </Box>

        <Divider orientation="vertical" flexItem sx={{ mx: 0.5 }} />

        {EMERGENCY_PRESETS.map((preset) => (
          <Button
            key={preset.id}
            variant="outlined"
            size="small"
            startIcon={preset.icon}
            onClick={() => navigate('../smartboards/emergency', { state: { scenarioId: preset.id } })}
            sx={{
              textTransform: 'none',
              fontWeight: 700,
              borderColor: `${preset.accent}66`,
              color: preset.accent,
              borderRadius: 1.5,
              '&:hover': {
                borderColor: preset.accent,
                bgcolor: `${preset.accent}0D`,
                transform: 'translateY(-1px)',
              },
              transition: 'all 0.2s',
            }}
          >
            {preset.name}
          </Button>
        ))}
      </Paper>

      {/* ── 2-Column Layout ────────────────────────────────────────── */}
      <Grid container spacing={3}>

        {/* ─── Left: Message Composition ────────────────────────────── */}
        <Grid size={{ xs: 12, md: 7 }}>
          <Card>
            <CardContent sx={{ p: 3 }}>
              <Stack spacing={3}>
                <TextField
                  label="Alert Title"
                  fullWidth
                  required
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  placeholder="e.g. Library closed for maintenance today"
                />

                <TextField
                  label="Message Body"
                  fullWidth
                  required
                  multiline
                  rows={5}
                  value={form.body}
                  onChange={(e) => setForm({ ...form, body: e.target.value })}
                  placeholder="Detailed message that will appear on the SmartBoard display..."
                />

                <Grid container spacing={2}>
                  <Grid size={{ xs: 4 }}>
                    <TextField
                      select
                      label="Display Mode"
                      fullWidth
                      value={form.type}
                      onChange={(e) => setForm({ ...form, type: e.target.value })}
                    >
                      {DISPLAY_MODES.map((m) => (
                        <MenuItem key={m.value} value={m.value}>
                          <Stack direction="row" spacing={1} alignItems="center">
                            {m.icon}
                            <Chip label={m.label} size="small" color={m.color} />
                          </Stack>
                        </MenuItem>
                      ))}
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 4 }}>
                    {MODES_WITH_TIMER.has(form.type) ? (
                      <TextField
                        label="Duration (seconds)"
                        type="number"
                        fullWidth
                        value={form.duration_seconds}
                        onChange={(e) =>
                          setForm({ ...form, duration_seconds: Math.max(10, Number(e.target.value)) })
                        }
                        slotProps={{ htmlInput: { min: 10 } }}
                        helperText={form.type === 'emergency' ? 'Full-screen takeover' : 'Blocks touch for this duration'}
                      />
                    ) : (
                      <Box sx={{ display: 'flex', alignItems: 'center', height: '100%', px: 1 }}>
                        <Typography variant="body2" color="text.secondary">
                          {selectedMode.description}
                        </Typography>
                      </Box>
                    )}
                  </Grid>
                  <Grid size={{ xs: 4 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', height: '100%', px: 1 }}>
                      <Chip
                        label={targetLabel}
                        color="primary"
                        variant="outlined"
                        size="medium"
                        sx={{ fontWeight: 600 }}
                      />
                    </Box>
                  </Grid>
                </Grid>

                {/* Live mini preview */}
                <Divider />
                <Box>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, display: 'flex', alignItems: 'center', gap: 1, color: 'text.secondary' }}>
                    <Monitor size={16} /> Preview on SmartBoard
                  </Typography>
                  <Paper
                    variant="outlined"
                    sx={{
                      p: 1.5,
                      bgcolor: form.type === 'warning' || form.type === 'system' ? '#fffbeb' : '#eff6ff',
                      borderLeft: `4px solid ${form.type === 'warning' || form.type === 'system' ? '#f59e0b' : '#3b82f6'}`,
                      display: 'flex',
                      gap: 1.5,
                      alignItems: 'center',
                    }}
                  >
                    <Box sx={{ display: 'flex', color: form.type === 'warning' || form.type === 'system' ? 'warning.main' : 'info.main' }}>
                      {form.type === 'warning' || form.type === 'system' ? <Info size={20} /> : <Bell size={20} />}
                    </Box>
                    <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                      <Typography sx={{ fontWeight: 700, fontSize: '0.9rem', color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {form.title || 'Notification Title'}
                      </Typography>
                      <Typography sx={{ fontSize: '0.8rem', color: '#475569', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {form.body || 'Notification body text...'}
                      </Typography>
                    </Box>
                  </Paper>
                </Box>
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        {/* ─── Right: Target & Send ────────────────────────────────── */}
        <Grid size={{ xs: 12, md: 5 }}>
          <Card>
            <CardContent sx={{ p: 3 }}>
              <Typography variant="h6" sx={{ fontWeight: 600, mb: 2 }}>
                Target SmartBoards
              </Typography>
              <Stack spacing={2}>
                <TextField
                  select
                  label="Target Mode"
                  fullWidth
                  value={form.target_type}
                  onChange={(e) => setForm({ ...form, target_type: e.target.value as 'all' | 'building' | 'board_ids' })}
                >
                  <MenuItem value="all">All SmartBoards</MenuItem>
                  <MenuItem value="building">By Building</MenuItem>
                  <MenuItem value="board_ids">Specific Boards</MenuItem>
                </TextField>

                {form.target_type === 'building' && (
                  <TextField
                    select
                    label="Building"
                    fullWidth
                    value={form.selectedBuilding}
                    onChange={(e) => setForm({ ...form, selectedBuilding: e.target.value })}
                  >
                    {buildings.map((b) => (
                      <MenuItem key={b} value={b}>{b === 'All' ? 'All Buildings' : b}</MenuItem>
                    ))}
                  </TextField>
                )}

                {form.target_type === 'board_ids' && (
                  <>
                    <TextField
                      size="small"
                      placeholder="Search boards by name, room or ID..."
                      value={form.searchQuery}
                      onChange={(e) => setForm({ ...form, searchQuery: e.target.value })}
                      InputProps={{ startAdornment: <Search size={16} style={{ marginRight: 8, opacity: 0.5 }} /> }}
                      fullWidth
                    />
                    <TextField
                      select
                      size="small"
                      label="Filter Building"
                      value={form.selectedBuilding}
                      onChange={(e) => setForm({ ...form, selectedBuilding: e.target.value })}
                      fullWidth
                    >
                      {buildings.map((b) => (
                        <MenuItem key={b} value={b}>{b === 'All' ? 'All Buildings' : b}</MenuItem>
                      ))}
                    </TextField>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Typography variant="caption" color="text.secondary">
                        {form.selectedBoardIds.length} selected
                      </Typography>
                      <Button size="small" onClick={selectAllFiltered}>
                        {filteredBoards.every((b) => form.selectedBoardIds.includes(b.board_id))
                          ? 'Deselect All'
                          : `Select All (${filteredBoards.length})`}
                      </Button>
                    </Box>
                    <Paper variant="outlined" sx={{ maxHeight: 260, overflow: 'auto' }}>
                      <List dense>
                        {filteredBoards.map((b) => (
                          <ListItem key={b.board_id} disablePadding onClick={() => toggleBoard(b.board_id)}>
                            <ListItemIcon sx={{ minWidth: 36 }}>
                              <Checkbox
                                edge="start"
                                checked={form.selectedBoardIds.includes(b.board_id)}
                                size="small"
                              />
                            </ListItemIcon>
                            <ListItemIcon sx={{ minWidth: 28 }}>
                              <Monitor size={16} />
                            </ListItemIcon>
                            <ListItemText
                              primary={b.device_name || b.name || b.board_id.slice(0, 12)}
                              secondary={`${b.room_number || '?'} — ${b.building || ''}`}
                              primaryTypographyProps={{ variant: 'body2', fontWeight: 600 }}
                              secondaryTypographyProps={{ variant: 'caption' }}
                            />
                          </ListItem>
                        ))}
                        {filteredBoards.length === 0 && (
                          <ListItem>
                            <ListItemText primary="No boards match filters" />
                          </ListItem>
                        )}
                      </List>
                    </Paper>
                  </>
                )}

                <Divider />

                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Chip
                    icon={<Monitor size={14} />}
                    label={targetLabel}
                    color="primary"
                    variant="outlined"
                    size="small"
                  />
                </Box>
              </Stack>
            </CardContent>
          </Card>

          <Card sx={{ mt: 3 }}>
            <CardContent sx={{ p: 3 }}>
              <Button
                variant="contained"
                fullWidth
                size="large"
                startIcon={<SendHorizonal size={18} />}
                onClick={handleSubmit}
                disabled={!form.title || !form.body || (form.target_type === 'board_ids' && form.selectedBoardIds.length === 0) || sendMutation.isPending}
                sx={{ mb: 1 }}
              >
                {sendMutation.isPending ? 'Dispatching...' : `Send to ${targetLabel}`}
              </Button>

              {sendMutation.isError && (
                <Alert severity="error" sx={{ mt: 2 }}>
                  {sendMutation.error?.message || 'Failed to send notification.'}
                </Alert>
              )}
            </CardContent>
          </Card>
        </Grid>
      </Grid>

      <Snackbar open={success} autoHideDuration={3000} onClose={() => setSuccess(false)}>
        <Alert severity="success" sx={{ width: '100%' }}>
          Notification dispatched to SmartBoards!
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default SmartBoardNotify;
