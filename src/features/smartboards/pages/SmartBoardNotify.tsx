import React, { useMemo, useState } from 'react';
import {
  Box, Typography, Card, CardContent, Grid, TextField, Button, MenuItem,
  Stack, Chip, List, ListItem,
  ListItemText, ListItemIcon, Checkbox, Paper, Divider,
  Dialog, DialogContent, DialogActions, IconButton, ToggleButtonGroup, ToggleButton,
} from '@mui/material';
import {
  ArrowLeft, Monitor, Search,
  AlertTriangle, CheckCircle2, XCircle, ChevronDown,
  Flame, ShieldAlert, CloudLightning, Bell, Activity,
  MapPin, Route, Users, ListChecks, Send,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSmartBoards, useSendSmartBoardNotification } from '../../../hooks/useApi';

const PRIORITY_TIERS = [
  { value: 'P0', label: 'Emergency', color: '#DC2626', bgColor: '#FEF2F2', borderColor: '#FCA5A5', icon: <AlertTriangle size={18} />, defaultDuration: 60 },
  { value: 'P1', label: 'Alert', color: '#F59E0B', bgColor: '#FFFBEB', borderColor: '#FCD34D', icon: <AlertTriangle size={18} />, defaultDuration: 60 },
  { value: 'P2', label: 'Reminder', color: '#0D9488', bgColor: '#F0FDFA', borderColor: '#5EEAD4', icon: <Bell size={18} />, defaultDuration: 0 },
  { value: 'P3', label: 'Info', color: '#6366F1', bgColor: '#EEF2FF', borderColor: '#A5B4FC', icon: <Bell size={18} />, defaultDuration: 5 },
];

interface P0Scenario {
  id: string; name: string; icon: React.ReactNode; title: string; body: string;
  accent: string; lightBg: string;
  location: string; safe_exit: string; assembly_point: string; precautionary_steps: string[];
}

const P0_SCENARIOS: P0Scenario[] = [
  {
    id: 'fire', name: 'Fire Evacuation', icon: <Flame size={18} />,
    title: 'FIRE EMERGENCY — EVACUATE IMMEDIATELY',
    body: 'A fire or smoke condition has been reported. Evacuate the building immediately via the nearest exit. Do not use elevators.',
    accent: '#EF4444', lightBg: '#FEF2F2',
    location: 'Main Campus — All Buildings',
    safe_exit: 'Proceed to nearest marked exit. Do NOT use elevators.',
    assembly_point: 'Main Parking Lot — Section A (Front) / Section B (Rear)',
    precautionary_steps: ['Stay calm and proceed to nearest exit', 'Do not use elevators', 'Do not re-enter the building until cleared', 'Assist those who need help evacuating'],
  },
  {
    id: 'lockdown', name: 'Active Lockdown', icon: <ShieldAlert size={18} />,
    title: 'CAMPUS LOCKDOWN — SEEK SHELTER NOW',
    body: 'An active threat has been reported. Immediately lock and barricade doors, turn off lights, silence phones, and remain quiet.',
    accent: '#DC2626', lightBg: '#FDF2F8',
    location: 'Entire Campus',
    safe_exit: 'Do NOT evacuate. Shelter in place in nearest secure room.',
    assembly_point: 'N/A — Shelter in place until all-clear',
    precautionary_steps: ['Lock and barricade all doors', 'Turn off all lights and silence phones', 'Move away from windows and doors', 'Remain quiet and wait for law enforcement'],
  },
  {
    id: 'weather', name: 'Severe Weather', icon: <CloudLightning size={18} />,
    title: 'SEVERE WEATHER — SHELTER IN PLACE',
    body: 'A severe weather warning is in effect. Move away from all windows and exterior doors. Seek shelter in interior rooms.',
    accent: '#F59E0B', lightBg: '#FFFBEB',
    location: 'Affected Campus Areas',
    safe_exit: 'Move to interior rooms away from windows',
    assembly_point: 'Basement / Ground floor interior corridors',
    precautionary_steps: ['Move away from windows and exterior walls', 'Seek shelter in interior rooms on lowest floor', 'Do not leave building until warning expires'],
  },
  {
    id: 'medical', name: 'Medical Emergency', icon: <Activity size={18} />,
    title: 'MEDICAL EMERGENCY — CLEAR HALLWAYS',
    body: 'A medical emergency is in progress. First responders are en route. Please clear all hallways and entrance areas.',
    accent: '#3B82F6', lightBg: '#EFF6FF',
    location: '', safe_exit: '', assembly_point: '', precautionary_steps: [],
  },
  {
    id: 'drill', name: 'Evacuation Drill', icon: <Bell size={18} />,
    title: 'SCHEDULED EVACUATION DRILL',
    body: 'This is a scheduled campus-wide evacuation drill. Please proceed calmly to your nearest exit.',
    accent: '#22c55e', lightBg: '#F0FDF4',
    location: '', safe_exit: '', assembly_point: '', precautionary_steps: [],
  },
];

const SmartBoardNotify: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const preselectedBoardId = (location.state as Record<string, unknown>)?.board_id as string | undefined;

  const { data: boards } = useSmartBoards();
  const sendMutation = useSendSmartBoardNotification();
  const [deliveryResult, setDeliveryResult] = useState<{
    targeted_count: number;
    sent_count: number;
    ws_delivered_count: number;
    rest_fallback_count: number;
  } | null>(null);
  const [selectedP0Scenario, setSelectedP0Scenario] = useState<string | null>(null);
  const [showEmergencyDetails, setShowEmergencyDetails] = useState(false);

  const [form, setForm] = useState<{
    title: string;
    body: string;
    priority: string;
    display_mode: string;
    target_type: 'all' | 'building' | 'board_ids';
    selectedBoardIds: string[];
    selectedBuilding: string;
    searchQuery: string;
    duration_seconds: number | null;
    location: string;
    safe_exit: string;
    assembly_point: string;
    precautionary_steps: string;
  }>({
    title: '',
    body: '',
    priority: 'P3',
    display_mode: 'default',
    target_type: preselectedBoardId ? 'board_ids' : 'all',
    selectedBoardIds: preselectedBoardId ? [preselectedBoardId] : [],
    selectedBuilding: 'All',
    searchQuery: '',
    duration_seconds: null,
    location: '',
    safe_exit: '',
    assembly_point: '',
    precautionary_steps: '',
  });

  const selectedTier = PRIORITY_TIERS.find(t => t.value === form.priority) || PRIORITY_TIERS[3];

  const handlePriorityChange = (_: React.MouseEvent<HTMLElement>, value: string | null) => {
    if (!value) return;
    const tier = PRIORITY_TIERS.find(t => t.value === value) || PRIORITY_TIERS[3];
    setForm(prev => ({
      ...prev,
      priority: value,
      display_mode: value === 'P0' ? 'full_screen' : value === 'P1' ? 'overlay' : value === 'P2' ? 'reminder' : 'default',
      duration_seconds: tier.defaultDuration > 0 ? tier.defaultDuration : null,
    }));
    if (value !== 'P0') {
      setSelectedP0Scenario(null);
      setShowEmergencyDetails(false);
    } else {
      setShowEmergencyDetails(true);
    }
  };

  const handleP0ScenarioSelect = (scenario: P0Scenario) => {
    setSelectedP0Scenario(scenario.id);
    setForm(prev => ({
      ...prev,
      title: scenario.title,
      body: scenario.body,
      location: scenario.location,
      safe_exit: scenario.safe_exit,
      assembly_point: scenario.assembly_point,
      precautionary_steps: scenario.precautionary_steps.join('\n'),
    }));
  };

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
        if (!(b.device_name || b.name || '').toLowerCase().includes(q) &&
            !(b.room_number || '').toLowerCase().includes(q) &&
            !b.board_id.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [boards, form.selectedBuilding, form.searchQuery]);

  const toggleBoard = (boardId: string) => {
    setForm(prev => ({
      ...prev,
      selectedBoardIds: prev.selectedBoardIds.includes(boardId)
        ? prev.selectedBoardIds.filter(id => id !== boardId)
        : [...prev.selectedBoardIds, boardId],
    }));
  };

  const selectAllFiltered = () => {
    const ids = filteredBoards.map(b => b.board_id);
    const allSelected = ids.every(id => form.selectedBoardIds.includes(id));
    setForm(prev => ({
      ...prev,
      selectedBoardIds: allSelected
        ? prev.selectedBoardIds.filter(id => !ids.includes(id))
        : [...new Set([...prev.selectedBoardIds, ...ids])],
    }));
  };

  const activeP0Scenario = selectedP0Scenario
    ? P0_SCENARIOS.find(s => s.id === selectedP0Scenario) || null
    : null;

  const handleSubmit = async () => {
    try {
      const targetValue = form.target_type === 'building'
        ? form.selectedBuilding === 'All' ? undefined : form.selectedBuilding
        : form.target_type === 'board_ids' ? form.selectedBoardIds : undefined;

      const steps = form.precautionary_steps
        ? form.precautionary_steps.split('\n').map(s => s.trim()).filter(Boolean)
        : undefined;

      const res = await sendMutation.mutateAsync({
        title: form.title,
        body: form.body,
        type: form.priority === 'P0' ? 'emergency' : form.priority === 'P1' ? 'alert' : form.priority === 'P2' ? 'warning' : 'info',
        priority: form.priority,
        display_mode: form.display_mode,
        target_type: form.target_type,
        target_value: targetValue,
        duration_seconds: form.duration_seconds,
        requires_acknowledgement: form.priority === 'P0' || form.priority === 'P1',
        location: form.location || undefined,
        safe_exit: form.safe_exit || undefined,
        assembly_point: form.assembly_point || undefined,
        precautionary_steps: steps,
      });
      setDeliveryResult(res as typeof deliveryResult);
    } catch { /* handled by mutation */ }
  };

  const targetLabel = useMemo(() => {
    if (form.target_type === 'all') return `All ${boards?.length || 0} boards`;
    if (form.target_type === 'building') return `${form.selectedBuilding === 'All' ? boards?.length || 0 : filteredBoards.length} boards in ${form.selectedBuilding === 'All' ? 'all buildings' : form.selectedBuilding}`;
    return `${form.selectedBoardIds.length} specific board(s)`;
  }, [form.target_type, form.selectedBuilding, form.selectedBoardIds.length, boards, filteredBoards.length]);

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
        <IconButton onClick={() => navigate('../smartboards')} sx={{ border: '1px solid', borderColor: 'divider' }}>
          <ArrowLeft size={18} />
        </IconButton>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, lineHeight: 1.3 }}>
            Send Notification
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Compose and dispatch a message to SmartBoards across campus
          </Typography>
        </Box>
      </Box>

      <Grid container spacing={3}>
        {/* Left — Compose */}
        <Grid size={{ xs: 12, md: 7 }}>
          <Stack spacing={2.5}>
            {/* Priority */}
            <Card sx={{ borderRadius: 2 }}>
              <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1.5, color: 'text.secondary', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: 1 }}>
                  Priority
                </Typography>
                <ToggleButtonGroup
                  value={form.priority}
                  exclusive
                  onChange={handlePriorityChange}
                  sx={{ display: 'flex', gap: 1, '& .MuiToggleButtonGroup-grouped': { border: 0, borderRadius: '8px!important' } }}
                >
                  {PRIORITY_TIERS.map(tier => (
                    <ToggleButton
                      key={tier.value}
                      value={tier.value}
                      sx={{
                        flex: 1, py: 1.5, px: 1, border: '1.5px solid',
                        borderColor: form.priority === tier.value ? tier.color : 'divider',
                        bgcolor: form.priority === tier.value ? tier.bgColor : 'transparent',
                        color: form.priority === tier.value ? tier.color : 'text.secondary',
                        textTransform: 'none',
                        transition: 'all 0.15s',
                        '&:hover': { bgcolor: tier.bgColor, borderColor: tier.color },
                        '&.Mui-selected': { bgcolor: tier.bgColor, color: tier.color },
                      }}
                    >
                      <Stack alignItems="center" spacing={0.5}>
                        {tier.icon}
                        <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.7rem', lineHeight: 1 }}>
                          {tier.label}
                        </Typography>
                      </Stack>
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
              </CardContent>
            </Card>

            {/* P0 Scenarios */}
            {form.priority === 'P0' && (
              <Card sx={{ borderRadius: 2, borderColor: '#FCA5A5' }}>
                <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1.5, color: '#DC2626', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: 1 }}>
                    Emergency Scenario Presets
                  </Typography>
                  <Grid container spacing={1}>
                    {P0_SCENARIOS.map(s => {
                      const isSelected = selectedP0Scenario === s.id;
                      return (
                        <Grid key={s.id} size={{ xs: 6, sm: 4 }}>
                          <Paper
                            variant="outlined"
                            onClick={() => handleP0ScenarioSelect(s)}
                            sx={{
                              p: 1.5, cursor: 'pointer', textAlign: 'center', borderRadius: 2,
                              border: '1.5px solid',
                              borderColor: isSelected ? s.accent : 'divider',
                              bgcolor: isSelected ? s.lightBg : 'transparent',
                              color: isSelected ? s.accent : 'text.secondary',
                              transition: 'all 0.15s',
                              '&:hover': { borderColor: s.accent, bgcolor: s.lightBg },
                            }}
                          >
                            <Box sx={{ mb: 0.5, color: 'inherit' }}>{s.icon}</Box>
                            <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.65rem', lineHeight: 1.2 }}>
                              {s.name}
                            </Typography>
                          </Paper>
                        </Grid>
                      );
                    })}
                  </Grid>
                </CardContent>
              </Card>
            )}

            {/* Message */}
            <Card sx={{ borderRadius: 2 }}>
              <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1.5, color: 'text.secondary', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: 1 }}>
                  Message
                </Typography>
                <Stack spacing={2}>
                  <TextField
                    label="Title"
                    fullWidth
                    required
                    size="small"
                    value={form.title}
                    onChange={e => setForm(prev => ({ ...prev, title: e.target.value }))}
                    placeholder={form.priority === 'P0' ? 'Emergency notification title' : 'e.g. Library closing early today'}
                  />
                  <TextField
                    label="Body"
                    fullWidth
                    required
                    multiline
                    rows={3}
                    size="small"
                    value={form.body}
                    onChange={e => setForm(prev => ({ ...prev, body: e.target.value }))}
                    placeholder="The message that will appear on SmartBoard displays..."
                  />

                  {/* P0 Emergency Details (collapsible) */}
                  {form.priority === 'P0' && (
                    <>
                      <Box
                        onClick={() => setShowEmergencyDetails(!showEmergencyDetails)}
                        sx={{
                          display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer',
                          color: '#DC2626', fontWeight: 600, fontSize: '0.8rem',
                          userSelect: 'none',
                        }}
                      >
                        <AlertTriangle size={14} />
                        Emergency Details
                        <ChevronDown
                          size={14}
                          style={{
                            marginLeft: 'auto',
                            transition: 'transform 0.2s',
                            transform: showEmergencyDetails ? 'rotate(180deg)' : 'rotate(0deg)',
                          }}
                        />
                      </Box>
                      {showEmergencyDetails && (
                        <Stack spacing={1.5}>
                          <TextField label="Location" fullWidth size="small" value={form.location}
                            onChange={e => setForm(prev => ({ ...prev, location: e.target.value }))}
                            placeholder="e.g. Main Building, 3rd Floor" slotProps={{ input: { startAdornment: <MapPin size={14} style={{ marginRight: 6, opacity: 0.5 }} /> } }} />
                          <TextField label="Safe Exit Route" fullWidth size="small" value={form.safe_exit}
                            onChange={e => setForm(prev => ({ ...prev, safe_exit: e.target.value }))}
                            placeholder="e.g. Use north stairwell" slotProps={{ input: { startAdornment: <Route size={14} style={{ marginRight: 6, opacity: 0.5 }} /> } }} />
                          <TextField label="Assembly Point" fullWidth size="small" value={form.assembly_point}
                            onChange={e => setForm(prev => ({ ...prev, assembly_point: e.target.value }))}
                            placeholder="e.g. Main parking lot, Section A" slotProps={{ input: { startAdornment: <Users size={14} style={{ marginRight: 6, opacity: 0.5 }} /> } }} />
                          <TextField label="Precautionary Steps (one per line)" fullWidth size="small" multiline rows={2}
                            value={form.precautionary_steps}
                            onChange={e => setForm(prev => ({ ...prev, precautionary_steps: e.target.value }))}
                            placeholder="Stay calm&#10;Do not use elevators" slotProps={{ input: { startAdornment: <ListChecks size={14} style={{ marginRight: 6, opacity: 0.5 }} /> } }} />
                        </Stack>
                      )}
                    </>
                  )}
                </Stack>
              </CardContent>
            </Card>
          </Stack>
        </Grid>

        {/* Right — Preview, Target, Send */}
        <Grid size={{ xs: 12, md: 5 }}>
          <Stack spacing={2.5}>
            {/* Preview */}
            <Card sx={{ borderRadius: 2 }}>
              <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1.5, color: 'text.secondary', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: 1 }}>
                  Preview
                </Typography>
                <Paper
                  variant="outlined"
                  sx={{
                    p: 1.5, borderRadius: 1.5,
                    bgcolor: selectedTier.bgColor,
                    borderLeft: `4px solid ${selectedTier.color}`,
                  }}
                >
                  <Stack direction="row" spacing={1.5} alignItems="center">
                    <Box sx={{ color: selectedTier.color, display: 'flex' }}>{selectedTier.icon}</Box>
                    <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                      <Typography sx={{ fontWeight: 700, fontSize: '0.85rem', color: '#0f172a', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {form.title || 'Notification Title'}
                      </Typography>
                      <Typography sx={{ fontSize: '0.75rem', color: '#475569', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {form.body || 'Body text...'}
                      </Typography>
                    </Box>
                  </Stack>
                </Paper>
              </CardContent>
            </Card>

            {/* Target */}
            <Card sx={{ borderRadius: 2 }}>
              <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 1.5, color: 'text.secondary', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: 1 }}>
                  Target
                </Typography>
                <Stack spacing={1.5}>
                  <TextField
                    select size="small" fullWidth
                    value={form.target_type}
                    onChange={e => setForm(prev => ({ ...prev, target_type: e.target.value as 'all' | 'building' | 'board_ids' }))}
                  >
                    <MenuItem value="all">All SmartBoards</MenuItem>
                    <MenuItem value="building">By Building</MenuItem>
                    <MenuItem value="board_ids">Specific Boards</MenuItem>
                  </TextField>

                  {form.target_type === 'building' && (
                    <TextField select size="small" fullWidth value={form.selectedBuilding}
                      onChange={e => setForm(prev => ({ ...prev, selectedBuilding: e.target.value }))}>
                      {buildings.map(b => <MenuItem key={b} value={b}>{b === 'All' ? 'All Buildings' : b}</MenuItem>)}
                    </TextField>
                  )}

                  {form.target_type === 'board_ids' && (
                    <>
                      <TextField size="small" placeholder="Search..." value={form.searchQuery}
                        onChange={e => setForm(prev => ({ ...prev, searchQuery: e.target.value }))}
                        slotProps={{ input: { startAdornment: <Search size={14} style={{ marginRight: 6, opacity: 0.5 }} /> } }}
                        fullWidth />
                      <Paper variant="outlined" sx={{ maxHeight: 200, overflow: 'auto', borderRadius: 1.5 }}>
                        <List dense disablePadding>
                          <ListItem disablePadding sx={{ borderBottom: '1px solid', borderColor: 'divider', px: 1.5, py: 0.5 }}>
                            <Button size="small" onClick={selectAllFiltered} sx={{ fontSize: '0.7rem', textTransform: 'none', p: 0, minWidth: 'auto' }}>
                              {filteredBoards.every(b => form.selectedBoardIds.includes(b.board_id)) ? 'Deselect all' : `Select all (${filteredBoards.length})`}
                            </Button>
                            <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto' }}>
                              {form.selectedBoardIds.length} selected
                            </Typography>
                          </ListItem>
                          {filteredBoards.map(b => (
                            <ListItem key={b.board_id} disablePadding onClick={() => toggleBoard(b.board_id)} sx={{ px: 1.5, py: 0.25, cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}>
                              <Checkbox edge="start" checked={form.selectedBoardIds.includes(b.board_id)} size="small" sx={{ py: 0.25 }} />
                              <ListItemIcon sx={{ minWidth: 24 }}><Monitor size={14} /></ListItemIcon>
                              <ListItemText primary={b.device_name || b.name || b.board_id.slice(0, 12)}
                                secondary={`${b.room_number || '?'} — ${b.building || ''}`}
                                primaryTypographyProps={{ variant: 'caption', fontWeight: 600 }}
                                secondaryTypographyProps={{ variant: 'caption', fontSize: '0.65rem' }} />
                            </ListItem>
                          ))}
                          {filteredBoards.length === 0 && (
                            <ListItem><ListItemText primary="No boards match filters" primaryTypographyProps={{ variant: 'caption' }} /></ListItem>
                          )}
                        </List>
                      </Paper>
                    </>
                  )}

                  <Divider sx={{ my: 0.5 }} />

                  <Box>
                    <Chip icon={<Monitor size={13} />} label={targetLabel} color="primary" variant="outlined" size="small" />
                  </Box>
                </Stack>
              </CardContent>
            </Card>

            {/* Send */}
            <Button
              variant="contained"
              fullWidth
              size="large"
              startIcon={<Send size={18} />}
              onClick={handleSubmit}
              disabled={!form.title || !form.body || (form.target_type === 'board_ids' && form.selectedBoardIds.length === 0) || sendMutation.isPending}
              sx={{
                py: 1.5, borderRadius: 2, fontWeight: 700, fontSize: '1rem',
                bgcolor: form.priority === 'P0' ? '#DC2626' : form.priority === 'P1' ? '#F59E0B' : form.priority === 'P2' ? '#0D9488' : '#6366F1',
                '&:hover': { bgcolor: form.priority === 'P0' ? '#B91C1C' : form.priority === 'P1' ? '#D97706' : form.priority === 'P2' ? '#0F766E' : '#4F46E5' },
                boxShadow: form.priority === 'P0' ? '0 4px 14px rgba(220,38,38,0.35)' : undefined,
              }}
            >
              {sendMutation.isPending ? 'Dispatching...' : `Send ${selectedTier.label} Notification`}
            </Button>

            {sendMutation.isError && (
              <Alert severity="error" icon={<XCircle size={16} />} sx={{ borderRadius: 2 }}>
                {sendMutation.error?.message || 'Failed to send.'}
              </Alert>
            )}
          </Stack>
        </Grid>
      </Grid>

      {/* Delivery Confirmation */}
      <Dialog open={!!deliveryResult} onClose={() => { setDeliveryResult(null); navigate('../smartboards'); }} maxWidth="xs" fullWidth>
        <DialogContent sx={{ textAlign: 'center', py: 5 }}>
          {deliveryResult && (
            <>
              <Box sx={{ mb: 2, display: 'flex', justifyContent: 'center' }}>
                {deliveryResult.ws_delivered_count > 0 ? (
                  <CheckCircle2 size={56} color="#16A34A" />
                ) : (
                  <AlertTriangle size={56} color="#EA580C" />
                )}
              </Box>
              <Typography variant="h5" sx={{ fontWeight: 700, mb: 0.5 }}>
                {deliveryResult.ws_delivered_count > 0
                  ? 'Message delivered successfully'
                  : 'Message sent'}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {deliveryResult.rest_fallback_count > 0
                  ? `${deliveryResult.rest_fallback_count} board(s) offline — will receive on reconnect`
                  : `Delivered to ${deliveryResult.sent_count} board(s)`}
              </Typography>
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ justifyContent: 'center', pb: 4 }}>
          <Button onClick={() => { setDeliveryResult(null); navigate('../smartboards'); }} variant="contained" sx={{ px: 5, borderRadius: 2 }}>
            Done
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
};

export default SmartBoardNotify;
