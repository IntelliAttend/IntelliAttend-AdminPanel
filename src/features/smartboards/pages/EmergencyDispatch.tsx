import React, { useCallback, useMemo, useState } from 'react';
import {
  Box, Typography, Button, Stack, Alert, Snackbar, Chip, Grid,
  TextField, MenuItem, Paper, Checkbox, List, ListItem,
  ListItemText, ListItemIcon, Divider, Card, CardContent, useTheme
} from '@mui/material';
import {
  SendHorizonal, ArrowLeft, Monitor, Search, Skull, AlertTriangle,
  Bell, Flame, ShieldAlert, CloudLightning, Activity,
  CheckCircle2, AlertOctagon, Check
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useSmartBoards, useSendSmartBoardNotification } from '../../../hooks/useApi';

/* ─── Emergency Scenario Presets ────────────────────────────────────────── */
interface Scenario {
  id: string;
  name: string;
  icon: React.ReactNode;
  title: string;
  body: string;
  type: string;
  priority: string;
  display_mode: string;
  requires_acknowledgement: boolean;
  duration_seconds: number;
  color: string;
  lightBg: string;
  location?: string;
  safe_exit?: string;
  assembly_point?: string;
  precautionary_steps?: string[];
}

const SCENARIOS: Scenario[] = [
  {
    id: 'fire',
    name: 'Fire Evacuation',
    icon: <Flame size={20} />,
    title: '🔥 FIRE EMERGENCY — EVACUATE IMMEDIATELY',
    body: 'A fire or smoke condition has been reported. Evacuate the building immediately via the nearest exit. Do not use elevators. Proceed to your designated assembly point.',
    type: 'emergency',
    priority: 'P0',
    display_mode: 'full_screen',
    requires_acknowledgement: true,
    duration_seconds: 300,
    color: '#EF4444',
    lightBg: '#FEF2F2',
    location: 'Main Campus — All Buildings',
    safe_exit: 'Proceed to nearest marked exit. Do NOT use elevators.',
    assembly_point: 'Main Parking Lot — Section A (Front) / Section B (Rear)',
    precautionary_steps: [
      'Stay calm and proceed to nearest exit',
      'Do not use elevators',
      'Do not re-enter the building until cleared by authorities',
      'Assist those who need help evacuating',
    ],
  },
  {
    id: 'lockdown',
    name: 'Active Lockdown',
    icon: <ShieldAlert size={20} />,
    title: '🚨 CAMPUS LOCKDOWN — SEEK SHELTER NOW',
    body: 'An active threat has been reported. Immediately lock and barricade doors, turn off lights, silence phones, hide and remain quiet until further notice.',
    type: 'emergency',
    priority: 'P0',
    display_mode: 'full_screen',
    requires_acknowledgement: true,
    duration_seconds: 600,
    color: '#DC2626',
    lightBg: '#FDF2F8',
    location: 'Entire Campus',
    safe_exit: 'Do NOT evacuate. Shelter in place in nearest secure room.',
    assembly_point: 'N/A — Shelter in place until all-clear',
    precautionary_steps: [
      'Lock and barricade all doors',
      'Turn off all lights and silence phones',
      'Move away from windows and doors',
      'Remain quiet and wait for law enforcement',
    ],
  },
  {
    id: 'weather',
    name: 'Severe Weather',
    icon: <CloudLightning size={20} />,
    title: '🌪️ SEVERE WEATHER — SHELTER IN PLACE',
    body: 'A severe weather warning is in effect. Move away from all windows and exterior doors. Seek shelter in interior rooms or lower levels immediately.',
    type: 'emergency',
    priority: 'P0',
    display_mode: 'full_screen',
    requires_acknowledgement: true,
    duration_seconds: 300,
    color: '#F59E0B',
    lightBg: '#FFFBEB',
    location: 'Affected Campus Areas',
    safe_exit: 'Move to interior rooms away from windows',
    assembly_point: 'Basement / Ground floor interior corridors',
    precautionary_steps: [
      'Move away from windows and exterior walls',
      'Seek shelter in interior rooms on lowest floor',
      'Do not leave building until warning expires',
    ],
  },
  {
    id: 'medical',
    name: 'Medical Emergency',
    icon: <Activity size={20} />,
    title: '🚑 MEDICAL EMERGENCY — CLEAR HALLWAYS',
    body: 'A medical emergency is in progress. First responders are en route. Please immediately clear all hallways and entrance areas to allow rapid access.',
    type: 'alert',
    priority: 'P1',
    display_mode: 'overlay',
    requires_acknowledgement: true,
    duration_seconds: 180,
    color: '#3B82F6',
    lightBg: '#EFF6FF',
  },
  {
    id: 'drill',
    name: 'Evacuation Drill',
    icon: <Bell size={20} />,
    title: '📢 SCHEDULED EVACUATION DRILL',
    body: 'This is a scheduled campus-wide evacuation drill. Please proceed calmly to your nearest exit and walk to the designated assembly point. This is only a test.',
    type: 'alert',
    priority: 'P1',
    display_mode: 'overlay',
    requires_acknowledgement: false,
    duration_seconds: 120,
    color: '#10B981',
    lightBg: '#ECFDF5',
  },
];

const EmergencyDispatch: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  
  const preselectedScenario = (location.state as Record<string, unknown>)?.scenarioId as string || 'fire';

  const { data: boards } = useSmartBoards();
  const sendMutation = useSendSmartBoardNotification();

  // ── State ─────────────────────────────────────────────────────────────
  const initialScenario = SCENARIOS.find((s) => s.id === preselectedScenario) || SCENARIOS[0];
  const [scenarioId, setScenarioId] = useState<string>(preselectedScenario);
  const [customTitle, setCustomTitle] = useState(initialScenario.title);
  const [customBody, setCustomBody] = useState(initialScenario.body);
  const [durationSeconds, setDurationSeconds] = useState(initialScenario.duration_seconds);
  const [emergencyLocation, setEmergencyLocation] = useState(initialScenario.location || '');
  const [safeExit, setSafeExit] = useState(initialScenario.safe_exit || '');
  const [assemblyPoint, setAssemblyPoint] = useState(initialScenario.assembly_point || '');
  const [precautionarySteps, setPrecautionarySteps] = useState(
    initialScenario.precautionary_steps?.join('\n') || ''
  );
  const [targetType, setTargetType] = useState<'all' | 'building' | 'board_ids'>('all');
  const [selectedBoardIds, setSelectedBoardIds] = useState<string[]>([]);
  const [selectedBuilding, setSelectedBuilding] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [verified, setVerified] = useState(false);
  const [success, setSuccess] = useState(false);

  const scenario = useMemo(() => {
    return SCENARIOS.find((s) => s.id === scenarioId) || SCENARIOS[0];
  }, [scenarioId]);

  const handleScenarioChange = (newScenarioId: string) => {
    setScenarioId(newScenarioId);
    const s = SCENARIOS.find((sc) => sc.id === newScenarioId) || SCENARIOS[0];
    setCustomTitle(s.title);
    setCustomBody(s.body);
    setDurationSeconds(s.duration_seconds);
    setEmergencyLocation(s.location || '');
    setSafeExit(s.safe_exit || '');
    setAssemblyPoint(s.assembly_point || '');
    setPrecautionarySteps(s.precautionary_steps?.join('\n') || '');
  };

  // ── Derived ───────────────────────────────────────────────────────────
  const buildings = useMemo(() => {
    const set = new Set<string>();
    boards?.forEach((b) => { if (b.building) set.add(b.building); });
    return ['All', ...Array.from(set).sort()];
  }, [boards]);

  const filteredBoards = useMemo(() => {
    return (boards || []).filter((b) => {
      if (selectedBuilding !== 'All' && b.building !== selectedBuilding) return false;
      if (searchQuery) {
        const q = searchQuery.toLowerCase();
        return (b.device_name || b.name || '').toLowerCase().includes(q) ||
               (b.room_number || '').toLowerCase().includes(q) ||
               b.board_id.toLowerCase().includes(q);
      }
      return true;
    });
  }, [boards, selectedBuilding, searchQuery]);

  const targetLabel = useMemo(() => {
    if (targetType === 'all') return `All ${boards?.length || 0} SmartBoards`;
    if (targetType === 'building') return `${selectedBuilding === 'All' ? boards?.length || 0 : filteredBoards.length} boards in ${selectedBuilding === 'All' ? 'all buildings' : selectedBuilding}`;
    return `${selectedBoardIds.length} specific board(s)`;
  }, [targetType, selectedBuilding, selectedBoardIds.length, boards, filteredBoards.length]);

  const toggleBoard = useCallback((boardId: string) => {
    setSelectedBoardIds((prev) =>
      prev.includes(boardId) ? prev.filter((id) => id !== boardId) : [...prev, boardId]
    );
  }, []);

  const selectAllFiltered = useCallback(() => {
    const ids = filteredBoards.map((b) => b.board_id);
    const allSelected = ids.every((id) => selectedBoardIds.includes(id));
    setSelectedBoardIds((prev) =>
      allSelected ? prev.filter((id) => !ids.includes(id)) : [...new Set([...prev, ...ids])]
    );
  }, [filteredBoards, selectedBoardIds]);

  const handleBroadcast = async () => {
    try {
      const targetValue = targetType === 'building'
        ? selectedBuilding === 'All' ? undefined : selectedBuilding
        : targetType === 'board_ids' ? selectedBoardIds : undefined;

      const steps = precautionarySteps
        ? precautionarySteps.split('\n').map(s => s.trim()).filter(Boolean)
        : undefined;

      await sendMutation.mutateAsync({
        title: customTitle,
        body: customBody,
        type: scenario.type,
        priority: scenario.priority,
        display_mode: scenario.display_mode,
        target_type: targetType,
        target_value: targetValue,
        duration_seconds: durationSeconds,
        requires_acknowledgement: scenario.requires_acknowledgement,
        location: emergencyLocation || undefined,
        safe_exit: safeExit || undefined,
        assembly_point: assemblyPoint || undefined,
        precautionary_steps: steps,
      });
      setSuccess(true);
      setTimeout(() => navigate('../smartboards'), 2000);
    } catch {
      // error handled by mutation state
    }
  };

  const isFormValid = customTitle.trim().length > 0 && customBody.trim().length > 0 && 
    (targetType !== 'board_ids' || selectedBoardIds.length > 0);

  return (
    <Box sx={{ pb: 4 }}>
      {/* ── Header ─────────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 3 }}>
        <Button 
          variant="text" 
          startIcon={<ArrowLeft size={18} />} 
          onClick={() => navigate('../smartboards')}
          sx={{ color: theme.palette.text.secondary }}
        >
          Cancel
        </Button>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <AlertOctagon size={28} style={{ color: theme.palette.error.main }} />
            Emergency Dispatch Command
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Broadcast high-priority critical overrides instantly to campus display monitors.
          </Typography>
        </Box>
      </Box>

      {/* ── Horizontal Scenario Selection Cards ────────────────────── */}
      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, color: theme.palette.text.secondary }}>
        Select Incident Template
      </Typography>
      <Grid container spacing={2} sx={{ mb: 4 }}>
        {SCENARIOS.map((s) => {
          const isSelected = scenarioId === s.id;
          return (
            <Grid key={s.id} size={{ xs: 12, sm: 4, md: 2.4 }}>
              <Card
                onClick={() => handleScenarioChange(s.id)}
                sx={{
                  cursor: 'pointer',
                  border: '2px solid',
                  borderColor: isSelected ? s.color : theme.palette.divider,
                  bgcolor: isSelected ? (theme.palette.mode === 'light' ? s.lightBg : 'rgba(239, 68, 68, 0.15)') : theme.palette.background.paper,
                  transition: 'all 0.2s ease',
                  position: 'relative',
                  '&:hover': {
                    transform: 'translateY(-2px)',
                    borderColor: s.color,
                  }
                }}
              >
                <CardContent sx={{ p: 2, textAlign: 'center', position: 'relative' }}>
                  {isSelected && (
                    <Box sx={{ position: 'absolute', top: 8, right: 8, bgcolor: s.color, color: '#fff', borderRadius: '50%', width: 18, height: 18, display: 'flex', alignItems: 'center', justify: 'center' }}>
                      <Check size={12} />
                    </Box>
                  )}
                  <Box sx={{ color: isSelected ? s.color : theme.palette.text.secondary, mb: 1, display: 'inline-flex' }}>
                    {s.icon}
                  </Box>
                  <Typography variant="body2" sx={{ fontWeight: 700, color: isSelected ? s.color : theme.palette.text.primary }}>
                    {s.name}
                  </Typography>
                </CardContent>
              </Card>
            </Grid>
          );
        })}
      </Grid>

      {/* ── Main Dashboard Workspace (2 Columns) ───────────────────── */}
      <Grid container spacing={3}>
        {/* Left Column (60% width on Desktop) */}
        <Grid size={{ xs: 12, md: 7 }}>
          <Stack spacing={3}>
            {/* Card 1: Scenario Configuration */}
            <Card>
              <CardContent sx={{ p: 3 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  Incident Details
                </Typography>
                <Stack spacing={2.5}>
                  <TextField
                    label="Incident Title"
                    fullWidth
                    required
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder="Enter short alert title"
                  />
                  <TextField
                    label="Incident Message Body"
                    fullWidth
                    required
                    multiline
                    rows={4}
                    value={customBody}
                    onChange={(e) => setCustomBody(e.target.value)}
                    placeholder="Provide details and instructions for the display board"
                  />
                  <Grid container spacing={2}>
                    <Grid size={{ xs: 6 }}>
                      <TextField
                        label="Override Duration"
                        select
                        fullWidth
                        value={durationSeconds}
                        onChange={(e) => setDurationSeconds(Number(e.target.value))}
                      >
                        <MenuItem value={60}>1 Minute (Test)</MenuItem>
                        <MenuItem value={120}>2 Minutes</MenuItem>
                        <MenuItem value={180}>3 Minutes</MenuItem>
                        <MenuItem value={300}>5 Minutes</MenuItem>
                        <MenuItem value={600}>10 Minutes</MenuItem>
                        <MenuItem value={1800}>30 Minutes</MenuItem>
                      </TextField>
                    </Grid>
                    <Grid size={{ xs: 6 }}>
                      <TextField
                        label="Alert Severity"
                        select
                        fullWidth
                        disabled
                        value={scenario.type}
                      >
                        <MenuItem value="emergency">Critical Takeover</MenuItem>
                        <MenuItem value="alert">Priority Warning</MenuItem>
                      </TextField>
                    </Grid>
                  </Grid>

                  {/* P0 Emergency Details */}
                  {scenario.priority === 'P0' && (
                    <Paper variant="outlined" sx={{ p: 2, bgcolor: '#FFFBEB', borderColor: '#F59E0B66', borderRadius: 2 }}>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, color: '#92400E', display: 'flex', alignItems: 'center', gap: 1 }}>
                        <AlertOctagon size={16} /> Emergency Details
                      </Typography>
                      <Stack spacing={2}>
                        <TextField
                          label="Location"
                          fullWidth
                          size="small"
                          value={emergencyLocation}
                          onChange={(e) => setEmergencyLocation(e.target.value)}
                          placeholder="e.g. Main Building, 3rd Floor"
                        />
                        <TextField
                          label="Safe Exit Route"
                          fullWidth
                          size="small"
                          value={safeExit}
                          onChange={(e) => setSafeExit(e.target.value)}
                          placeholder="e.g. Use north stairwell, avoid elevator"
                        />
                        <TextField
                          label="Assembly Point"
                          fullWidth
                          size="small"
                          value={assemblyPoint}
                          onChange={(e) => setAssemblyPoint(e.target.value)}
                          placeholder="e.g. Main parking lot, Section A"
                        />
                        <TextField
                          label="Precautionary Steps (one per line)"
                          fullWidth
                          size="small"
                          multiline
                          rows={3}
                          value={precautionarySteps}
                          onChange={(e) => setPrecautionarySteps(e.target.value)}
                          placeholder="Stay calm and proceed to nearest exit&#10;Do not use elevators&#10;Follow instructions of emergency personnel"
                        />
                      </Stack>
                    </Paper>
                  )}
                </Stack>
              </CardContent>
            </Card>

            {/* Card 2: Destination Targeting */}
            <Card>
              <CardContent sx={{ p: 3 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2 }}>
                  Destination Targeting
                </Typography>
                <Stack spacing={2.5}>
                  <TextField
                    select
                    label="Target Mode"
                    fullWidth
                    value={targetType}
                    onChange={(e) => setTargetType(e.target.value as 'all' | 'building' | 'board_ids')}
                  >
                    <MenuItem value="all">All SmartBoards</MenuItem>
                    <MenuItem value="building">By Building</MenuItem>
                    <MenuItem value="board_ids">Specific Boards</MenuItem>
                  </TextField>

                  {targetType === 'building' && (
                    <TextField
                      select
                      label="Select Building"
                      fullWidth
                      value={selectedBuilding}
                      onChange={(e) => setSelectedBuilding(e.target.value)}
                    >
                      {buildings.map((b) => (
                        <MenuItem key={b} value={b}>{b === 'All' ? 'All Buildings' : b}</MenuItem>
                      ))}
                    </TextField>
                  )}

                  {targetType === 'board_ids' && (
                    <Stack spacing={1.5}>
                      <Box sx={{ display: 'flex', gap: 1.5 }}>
                        <TextField
                          placeholder="Search boards..."
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          InputProps={{ startAdornment: <Search size={16} style={{ marginRight: 8, opacity: 0.5 }} /> }}
                          fullWidth
                        />
                        <TextField
                          select
                          label="Building"
                          value={selectedBuilding}
                          onChange={(e) => setSelectedBuilding(e.target.value)}
                          sx={{ minWidth: 150 }}
                        >
                          {buildings.map((b) => (
                            <MenuItem key={b} value={b}>{b === 'All' ? 'All Buildings' : b}</MenuItem>
                          ))}
                        </TextField>
                      </Box>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                          {selectedBoardIds.length} selected
                        </Typography>
                        <Button size="small" onClick={selectAllFiltered} sx={{ textTransform: 'none', fontWeight: 600 }}>
                          {filteredBoards.every((b) => selectedBoardIds.includes(b.board_id))
                            ? 'Deselect All'
                            : `Select All (${filteredBoards.length})`}
                        </Button>
                      </Box>
                      <Paper variant="outlined" sx={{ maxHeight: 200, overflow: 'auto', bgcolor: theme.palette.background.default, borderColor: theme.palette.divider }}>
                        <List dense sx={{ p: 0 }}>
                          {filteredBoards.map((b) => (
                            <ListItem key={b.board_id} disablePadding onClick={() => toggleBoard(b.board_id)} sx={{ borderBottom: `1px solid ${theme.palette.divider}`, cursor: 'pointer', '&:hover': { bgcolor: theme.palette.action.hover } }}>
                              <ListItemIcon sx={{ minWidth: 36 }}>
                                <Checkbox
                                  edge="start"
                                  checked={selectedBoardIds.includes(b.board_id)}
                                  size="small"
                                />
                              </ListItemIcon>
                              <ListItemIcon sx={{ minWidth: 28, color: theme.palette.text.secondary }}>
                                <Monitor size={15} />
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
                            <ListItem><ListItemText primary="No boards match filters" primaryTypographyProps={{ variant: 'body2', color: 'text.secondary', align: 'center' }} /></ListItem>
                          )}
                        </List>
                      </Paper>
                    </Stack>
                  )}

                  <Divider />
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Chip
                      icon={<Monitor size={14} />}
                      label={targetLabel}
                      color="primary"
                      variant="outlined"
                      size="small"
                      sx={{ fontWeight: 600 }}
                    />
                  </Box>
                </Stack>
              </CardContent>
            </Card>
          </Stack>
        </Grid>

        {/* Right Column (40% width on Desktop) */}
        <Grid size={{ xs: 12, md: 5 }}>
          <Stack spacing={3}>
            {/* Card 3: Live Simulator Preview */}
            <Card>
              <CardContent sx={{ p: 3 }}>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1, color: theme.palette.text.secondary }}>
                  <Monitor size={18} /> Live Monitor Simulator
                </Typography>
                
                <Box
                  sx={{
                    width: '100%',
                    aspectRatio: '16/9',
                    border: `4px solid ${scenario.color}`,
                    borderRadius: 2,
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    boxShadow: `0 8px 30px ${scenario.color}15`,
                  }}
                >
                  {/* Top Header of SmartBoard */}
                  <Box sx={{ height: 24, bgcolor: '#0F172A', px: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Typography sx={{ fontSize: '9px', color: '#64748B', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      SmartBoard Monitor Preview
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 0.5 }}>
                      <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#EF4444' }} />
                      <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#F59E0B' }} />
                      <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#10B981' }} />
                    </Box>
                  </Box>

                  {/* Simulator Screen Body */}
                  {scenario.type === 'emergency' ? (
                    <Box
                      sx={{
                        flexGrow: 1,
                        background: 'linear-gradient(135deg, #7F1D1D 0%, #B91C1C 100%)',
                        color: '#FFFFFF',
                        p: 3,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                        alignItems: 'center',
                        textAlign: 'center',
                        animation: 'previewEmergencyPulse 2.5s infinite alternate',
                        '@keyframes previewEmergencyPulse': {
                          '0%': { filter: 'brightness(0.92)' },
                          '100%': { filter: 'brightness(1.08)' }
                        }
                      }}
                    >
                      <Skull size={40} style={{ marginBottom: 8, color: '#FECACA' }} />
                      <Typography sx={{ fontWeight: 900, fontSize: '1.1rem', mb: 0.5, textTransform: 'uppercase', letterSpacing: '0.02em', color: '#FFFFFF' }}>
                        {customTitle || scenario.title}
                      </Typography>
                      <Typography sx={{ fontSize: '0.8rem', opacity: 0.9, maxWidth: '90%', lineHeight: 1.4, color: '#FEE2E2' }}>
                        {customBody || scenario.body}
                      </Typography>
                    </Box>
                  ) : (
                    <Box sx={{ flexGrow: 1, bgcolor: '#0F172A', p: 3, display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', position: 'relative' }}>
                      <Box sx={{ position: 'absolute', inset: 0, backgroundImage: 'radial-gradient(circle, #334155 8%, transparent 9%)', backgroundSize: '16px 16px', opacity: 0.1 }} />
                      <Paper elevation={4} sx={{ zIndex: 1, width: '90%', p: 2, borderTop: `4px solid ${scenario.color}`, bgcolor: '#FFFFFF', textAlign: 'center', borderRadius: 1.5 }}>
                        <AlertTriangle size={24} style={{ color: scenario.color, marginBottom: 4 }} />
                        <Typography sx={{ fontWeight: 800, fontSize: '0.95rem', color: '#0F172A', mb: 0.5 }}>
                          {customTitle || scenario.title}
                        </Typography>
                        <Typography sx={{ fontSize: '0.75rem', color: '#475569', mb: 1, lineHeight: 1.4 }}>
                          {customBody || scenario.body}
                        </Typography>
                        <Typography sx={{ fontSize: '9px', fontWeight: 800, color: scenario.color, bgcolor: `${scenario.color}15`, py: 0.3, px: 1, borderRadius: 0.5, display: 'inline-block' }}>
                          Screen Touch Locked ({durationSeconds}s)
                        </Typography>
                      </Paper>
                    </Box>
                  )}
                </Box>
              </CardContent>
            </Card>

            {/* Card 4: Safety Verification & Dispatch */}
            <Card sx={{ border: verified ? `1.5px solid ${scenario.color}` : `1px solid ${theme.palette.divider}`, transition: 'border-color 0.2s' }}>
              <CardContent sx={{ p: 3 }}>
                <Stack spacing={2}>
                  <Box
                    sx={{
                      p: 1.5,
                      borderRadius: 1.5,
                      bgcolor: theme.palette.mode === 'light' ? scenario.lightBg : 'rgba(255,255,255,0.03)',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 1.5,
                      cursor: 'pointer',
                      border: `1px solid ${scenario.color}25`
                    }}
                    onClick={() => setVerified(!verified)}
                  >
                    <Checkbox
                      checked={verified}
                      size="small"
                      sx={{ color: theme.palette.text.secondary, '&.Mui-checked': { color: scenario.color } }}
                    />
                    <Typography variant="body2" sx={{ fontWeight: 600, userSelect: 'none', color: theme.palette.text.primary, lineHeight: 1.4 }}>
                      Verify broadcast details and target boards are accurate.
                    </Typography>
                  </Box>

                  <Button
                    variant="contained"
                    size="large"
                    fullWidth
                    disabled={!verified || !isFormValid || sendMutation.isPending}
                    onClick={handleBroadcast}
                    startIcon={<SendHorizonal size={18} />}
                    sx={{
                      py: 1.8,
                      fontWeight: 800,
                      textTransform: 'uppercase',
                      bgcolor: scenario.color,
                      color: '#FFFFFF',
                      fontSize: '0.95rem',
                      letterSpacing: '0.05em',
                      '&:hover': {
                        bgcolor: scenario.color,
                        filter: 'brightness(0.9)',
                      },
                      '&.Mui-disabled': {
                        bgcolor: theme.palette.mode === 'light' ? '#E2E8F0' : '#1E293B',
                        color: theme.palette.text.disabled,
                      }
                    }}
                  >
                    {sendMutation.isPending ? 'Broadcasting Alert...' : 'Dispatch Critical Alert'}
                  </Button>

                  {sendMutation.isError && (
                    <Alert severity="error">
                      {sendMutation.error?.message || 'Error occurred while dispatching. Please try again.'}
                    </Alert>
                  )}
                </Stack>
              </CardContent>
            </Card>
          </Stack>
        </Grid>
      </Grid>

      {/* ── Success Overlay ─────────────────────────────────────────── */}
      {success && (
        <Box
          sx={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            bgcolor: 'rgba(0,0,0,0.7)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 2,
            backdropFilter: 'blur(4px)'
          }}
        >
          <CheckCircle2 size={64} style={{ color: '#10B981' }} />
          <Typography variant="h4" sx={{ fontWeight: 800, color: '#FFFFFF' }}>
            Broadcast Dispatched
          </Typography>
          <Typography variant="body1" sx={{ color: '#E2E8F0' }}>
            Alert successfully transmitted. Returning...
          </Typography>
        </Box>
      )}

      <Snackbar open={success} autoHideDuration={3000} onClose={() => setSuccess(false)}>
        <Alert severity="success" sx={{ width: '100%' }}>
          Broadcast successfully sent to campus screens!
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default EmergencyDispatch;
