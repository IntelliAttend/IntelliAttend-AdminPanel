import React, { useMemo, useState } from 'react'
import {
  Box, Typography, Card, CardContent, Grid, TextField, Button, MenuItem,
  Stack, Chip, List, ListItem,
  ListItemText, ListItemIcon, Checkbox, Paper, Divider,
  Dialog, DialogContent, DialogActions, IconButton,
  Alert, useTheme, alpha
} from '@mui/material'
import {
  ArrowLeft, Monitor, Search,
  AlertTriangle, CheckCircle2, XCircle, ChevronDown,
  Flame, ShieldAlert, CloudLightning, Bell, Activity,
  MapPin, Route, Users, ListChecks, Send, Radio
} from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useSmartBoards, useSendSmartBoardNotification } from '../../../hooks/useApi'

const PRIORITY_TIERS = [
  { value: 'P0', label: 'Emergency', color: '#ef4444', defaultDuration: 60, icon: <AlertTriangle size={16} /> },
  { value: 'P1', label: 'Alert', color: '#f59e0b', defaultDuration: 60, icon: <AlertTriangle size={16} /> },
  { value: 'P2', label: 'Notice', color: '#0d9488', defaultDuration: 0, icon: <Bell size={16} /> },
  { value: 'P3', label: 'Info', color: '#0284c7', defaultDuration: 5, icon: <Bell size={16} /> },
]

interface P0Scenario {
  id: string; name: string; icon: React.ReactNode; title: string; body: string;
  accent: string;
  location: string; safe_exit: string; assembly_point: string; precautionary_steps: string[];
}

const P0_SCENARIOS: P0Scenario[] = [
  {
    id: 'fire', name: 'Fire Alarm', icon: <Flame size={16} />,
    title: 'FIRE ALARM — EVACUATE IMMEDIATELY',
    body: 'Fire/smoke has been detected in the building. Please evacuate immediately using the nearest exit. Do not use elevators.',
    accent: '#ef4444',
    location: '', safe_exit: 'Primary stairwells and ground floor exits', assembly_point: 'Main Campus Assembly Ground',
    precautionary_steps: ['Evacuate immediately', 'Do not use elevators', 'Stay low if smoke is present', 'Assist others if safe'],
  },
  {
    id: 'lockdown', name: 'Lockdown', icon: <ShieldAlert size={16} />,
    title: 'CAMPUS LOCKDOWN — SEEK SHELTER NOW',
    body: 'An active threat has been reported. Immediately lock and barricade doors, turn off lights, silence phones, and remain quiet.',
    accent: '#ef4444',
    location: 'Entire Campus',
    safe_exit: 'Do NOT evacuate. Shelter in place in nearest secure room.',
    assembly_point: 'N/A — Shelter in place until all-clear',
    precautionary_steps: ['Lock and barricade all doors', 'Silence phones and mute displays', 'Move away from doors and windows'],
  },
  {
    id: 'weather', name: 'Severe Weather', icon: <CloudLightning size={16} />,
    title: 'SEVERE WEATHER WARNING — SEEK INDOOR SHELTER',
    body: 'A severe weather warning has been issued. Remain indoors and seek shelter in interior corridors on ground levels.',
    accent: '#f59e0b',
    location: '', safe_exit: '', assembly_point: '',
    precautionary_steps: ['Move away from windows', 'Seek shelter in interior rooms on lowest floor'],
  },
  {
    id: 'medical', name: 'Medical Emergency', icon: <Activity size={16} />,
    title: 'MEDICAL EMERGENCY IN PROGRESS',
    body: 'First responders are en route to campus. Please keep all corridors and entrance gates completely clear.',
    accent: '#0284c7',
    location: '', safe_exit: '', assembly_point: '', precautionary_steps: [],
  },
  {
    id: 'drill', name: 'Evacuation Drill', icon: <Bell size={16} />,
    title: 'SCHEDULED SAFETY EVACUATION DRILL',
    body: 'This is a scheduled campus-wide safety drill. Please proceed calmly to your designated assembly zone.',
    accent: '#10b981',
    location: '', safe_exit: '', assembly_point: '', precautionary_steps: [],
  },
]

const SmartBoardNotify: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const navigate = useNavigate()
  const location = useLocation()
  const preselectedBoardId = (location.state as Record<string, unknown>)?.board_id as string | undefined

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  const { data: boards } = useSmartBoards()
  const sendMutation = useSendSmartBoardNotification()
  const [deliveryResult, setDeliveryResult] = useState<{
    targeted_count: number;
    sent_count: number;
    ws_delivered_count: number;
    rest_fallback_count: number;
  } | null>(null)
  const [selectedP0Scenario, setSelectedP0Scenario] = useState<string | null>(null)
  const [showEmergencyDetails, setShowEmergencyDetails] = useState(false)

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
  })

  const buildings = useMemo(() => {
    const set = new Set<string>()
    boards?.forEach((b) => { if (b.building) set.add(b.building) })
    return ['All', ...Array.from(set).sort()]
  }, [boards])

  const filteredBoards = useMemo(() => {
    return (boards || []).filter((b) => {
      if (form.target_type === 'building' && form.selectedBuilding !== 'All') {
        if (b.building !== form.selectedBuilding) return false
      }
      if (form.searchQuery) {
        const q = form.searchQuery.toLowerCase()
        const matchName = (b.device_name || b.name || '').toLowerCase().includes(q)
        const matchRoom = (b.room_number || '').toLowerCase().includes(q)
        const matchBldg = (b.building || '').toLowerCase().includes(q)
        const matchId = b.board_id.toLowerCase().includes(q)
        if (!matchName && !matchRoom && !matchBldg && !matchId) return false
      }
      return true
    })
  }, [boards, form.target_type, form.selectedBuilding, form.searchQuery])

  const selectedTier = useMemo(() => {
    return PRIORITY_TIERS.find(t => t.value === form.priority) || PRIORITY_TIERS[3]
  }, [form.priority])

  const handlePriorityChange = (val: string) => {
    const tier = PRIORITY_TIERS.find(t => t.value === val)
    setForm(prev => ({
      ...prev,
      priority: val,
      duration_seconds: tier?.defaultDuration || null,
      display_mode: val === 'P0' ? 'fullscreen' : 'default',
    }))
    if (val !== 'P0') {
      setSelectedP0Scenario(null)
    }
  }

  const handleP0ScenarioSelect = (scenario: P0Scenario) => {
    setSelectedP0Scenario(scenario.id)
    setForm(prev => ({
      ...prev,
      title: scenario.title,
      body: scenario.body,
      location: scenario.location,
      safe_exit: scenario.safe_exit,
      assembly_point: scenario.assembly_point,
      precautionary_steps: scenario.precautionary_steps.join('\n'),
    }))
    setShowEmergencyDetails(true)
  }

  const toggleBoard = (boardId: string) => {
    setForm(prev => ({
      ...prev,
      selectedBoardIds: prev.selectedBoardIds.includes(boardId)
        ? prev.selectedBoardIds.filter(id => id !== boardId)
        : [...prev.selectedBoardIds, boardId],
    }))
  }

  const selectAllFiltered = () => {
    const ids = filteredBoards.map(b => b.board_id)
    const allSelected = ids.every(id => form.selectedBoardIds.includes(id))
    setForm(prev => ({
      ...prev,
      selectedBoardIds: allSelected
        ? prev.selectedBoardIds.filter(id => !ids.includes(id))
        : [...new Set([...prev.selectedBoardIds, ...ids])],
    }))
  }

  const handleSubmit = async () => {
    try {
      const targetValue = form.target_type === 'building'
        ? form.selectedBuilding === 'All' ? undefined : form.selectedBuilding
        : form.target_type === 'board_ids' ? form.selectedBoardIds : undefined

      const steps = form.precautionary_steps
        ? form.precautionary_steps.split('\n').map(s => s.trim()).filter(Boolean)
        : undefined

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
      })
      setDeliveryResult(res as typeof deliveryResult)
    } catch { /* handled by mutation */ }
  }

  const targetLabel = useMemo(() => {
    if (form.target_type === 'all') return `All ${boards?.length || 0} displays`
    if (form.target_type === 'building') return `${form.selectedBuilding === 'All' ? boards?.length || 0 : filteredBoards.length} displays in ${form.selectedBuilding === 'All' ? 'all buildings' : form.selectedBuilding}`
    return `${form.selectedBoardIds.length} target displays`
  }, [form.target_type, form.selectedBuilding, form.selectedBoardIds.length, boards, filteredBoards.length])

  return (
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}
    >
      <Grid container spacing={2.5}>
        {/* Left Column — Compose Broadcast */}
        <Grid size={{ xs: 12, md: 7 }}>
          <Stack spacing={2.5}>
            {/* Priority Selection */}
            <Card sx={{ p: 2.5, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 1.5, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Broadcast Priority Level
              </Typography>
              <Grid container spacing={1.25}>
                {PRIORITY_TIERS.map(tier => {
                  const isSelected = form.priority === tier.value
                  return (
                    <Grid key={tier.value} size={{ xs: 6, sm: 3 }}>
                      <Box
                        onClick={() => handlePriorityChange(tier.value)}
                        sx={{
                          p: 1.5,
                          cursor: 'pointer',
                          borderRadius: 2,
                          border: '1px solid',
                          borderColor: isSelected ? tier.color : border,
                          bgcolor: isSelected ? (isDark ? alpha(tier.color, 0.12) : alpha(tier.color, 0.08)) : (isDark ? '#18181b' : '#fafafa'),
                          color: isSelected ? tier.color : 'text.secondary',
                          transition: 'all 0.15s ease',
                          display: 'flex',
                          flexDirection: 'column',
                          alignItems: 'center',
                          gap: 0.75,
                          '&:hover': { borderColor: tier.color }
                        }}
                      >
                        {tier.icon}
                        <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.72rem' }}>
                          {tier.label}
                        </Typography>
                      </Box>
                    </Grid>
                  )
                })}
              </Grid>
            </Card>

            {/* P0 Scenarios */}
            {form.priority === 'P0' && (
              <Card sx={{ p: 2.5, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: alpha('#ef4444', 0.3), bgcolor: isDark ? alpha('#ef4444', 0.04) : '#fef2f2' }}>
                <Typography variant="caption" sx={{ color: '#ef4444', fontWeight: 600, display: 'block', mb: 1.5, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Emergency Scenarios (1-Click Templates)
                </Typography>
                <Grid container spacing={1}>
                  {P0_SCENARIOS.map(s => {
                    const isSelected = selectedP0Scenario === s.id
                    return (
                      <Grid key={s.id} size={{ xs: 6, sm: 4 }}>
                        <Box
                          onClick={() => handleP0ScenarioSelect(s)}
                          sx={{
                            p: 1.25,
                            cursor: 'pointer',
                            textAlign: 'center',
                            borderRadius: 1.5,
                            border: '1px solid',
                            borderColor: isSelected ? s.accent : alpha(border, 0.6),
                            bgcolor: isSelected ? alpha(s.accent, 0.15) : (isDark ? '#18181b' : '#ffffff'),
                            color: isSelected ? s.accent : 'text.secondary',
                            transition: 'all 0.15s ease',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 0.75,
                            '&:hover': { borderColor: s.accent }
                          }}
                        >
                          {s.icon}
                          <Typography variant="caption" sx={{ fontWeight: 500, fontSize: '0.72rem' }}>
                            {s.name}
                          </Typography>
                        </Box>
                      </Grid>
                    )
                  })}
                </Grid>
              </Card>
            )}

            {/* Message Body */}
            <Card sx={{ p: 2.5, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 1.5, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Message Content
              </Typography>
              <Stack spacing={2}>
                <TextField
                  label="Broadcast Title"
                  fullWidth
                  size="small"
                  required
                  value={form.title}
                  onChange={e => setForm(prev => ({ ...prev, title: e.target.value }))}
                  placeholder={form.priority === 'P0' ? 'Emergency notification title' : 'e.g. Schedule adjustment announcement'}
                  slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.84rem' } } }}
                />
                <TextField
                  label="Message Body"
                  fullWidth
                  required
                  multiline
                  rows={4}
                  value={form.body}
                  onChange={e => setForm(prev => ({ ...prev, body: e.target.value }))}
                  placeholder="The message that will appear on classroom SmartBoard displays..."
                  slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.84rem' } } }}
                />

                {/* Collapsible P0 Details */}
                {form.priority === 'P0' && (
                  <Box sx={{ p: 2, borderRadius: 2, bgcolor: isDark ? '#18181b' : '#fafafa', border: `1px solid ${border}` }}>
                    <Box
                      onClick={() => setShowEmergencyDetails(!showEmergencyDetails)}
                      sx={{
                        display: 'flex', alignItems: 'center', gap: 1, cursor: 'pointer',
                        color: '#ef4444', fontWeight: 600, fontSize: '0.8rem',
                        userSelect: 'none', mb: showEmergencyDetails ? 1.5 : 0
                      }}
                    >
                      <AlertTriangle size={15} />
                      Evacuation & Safety Instructions (Optional)
                      <ChevronDown
                        size={15}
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
                          placeholder="e.g. Tech Block 3, 4th Floor" slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.8rem' } } }} />
                        <TextField label="Safe Exit Route" fullWidth size="small" value={form.safe_exit}
                          onChange={e => setForm(prev => ({ ...prev, safe_exit: e.target.value }))}
                          placeholder="e.g. Use East Stairwell" slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.8rem' } } }} />
                        <TextField label="Assembly Point" fullWidth size="small" value={form.assembly_point}
                          onChange={e => setForm(prev => ({ ...prev, assembly_point: e.target.value }))}
                          placeholder="e.g. Football Ground Area" slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.8rem' } } }} />
                        <TextField label="Precautionary Steps (one per line)" fullWidth size="small" multiline rows={2}
                          value={form.precautionary_steps}
                          onChange={e => setForm(prev => ({ ...prev, precautionary_steps: e.target.value }))}
                          placeholder="Do not use elevators&#10;Remain calm" slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.8rem' } } }} />
                      </Stack>
                    )}
                  </Box>
                )}
              </Stack>
            </Card>
          </Stack>
        </Grid>

        {/* Right Column — Target & Dispatch */}
        <Grid size={{ xs: 12, md: 5 }}>
          <Stack spacing={2.5}>
            {/* Live Preview */}
            <Card sx={{ p: 2.5, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 1.5, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                SmartBoard Screen Preview
              </Typography>
              <Box
                sx={{
                  p: 2,
                  borderRadius: 2,
                  bgcolor: isDark ? alpha(selectedTier.color, 0.08) : alpha(selectedTier.color, 0.05),
                  border: '1px solid',
                  borderColor: alpha(selectedTier.color, 0.3),
                  borderLeft: `4px solid ${selectedTier.color}`,
                }}
              >
                <Stack direction="row" spacing={1.5} alignItems="flex-start">
                  <Box sx={{ color: selectedTier.color, mt: 0.25 }}>
                    {selectedTier.icon}
                  </Box>
                  <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                    <Typography sx={{ fontWeight: 600, fontSize: '0.9rem', color: 'text.primary', mb: 0.5 }}>
                      {form.title || 'Broadcast Title'}
                    </Typography>
                    <Typography sx={{ fontSize: '0.8rem', color: 'text.secondary', lineHeight: 1.5, wordBreak: 'break-word' }}>
                      {form.body || 'Body message will appear on classroom displays...'}
                    </Typography>
                  </Box>
                </Stack>
              </Box>
            </Card>

            {/* Target Selection */}
            <Card sx={{ p: 2.5, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 1.5, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Target SmartBoards
              </Typography>
              <Stack spacing={1.5}>
                <TextField
                  select size="small" fullWidth
                  value={form.target_type}
                  onChange={e => setForm(prev => ({ ...prev, target_type: e.target.value as 'all' | 'building' | 'board_ids' }))}
                  slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.82rem' } } }}
                >
                  <MenuItem value="all" sx={{ fontSize: '0.8rem' }}>All Campus Displays</MenuItem>
                  <MenuItem value="building" sx={{ fontSize: '0.8rem' }}>By Building</MenuItem>
                  <MenuItem value="board_ids" sx={{ fontSize: '0.8rem' }}>Specific SmartBoards</MenuItem>
                </TextField>

                {form.target_type === 'building' && (
                  <TextField select size="small" fullWidth value={form.selectedBuilding}
                    onChange={e => setForm(prev => ({ ...prev, selectedBuilding: e.target.value }))}
                    slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.82rem' } } }}>
                    {buildings.map(b => <MenuItem key={b} value={b} sx={{ fontSize: '0.8rem' }}>{b === 'All' ? 'All Buildings' : b}</MenuItem>)}
                  </TextField>
                )}

                {form.target_type === 'board_ids' && (
                  <>
                    <TextField size="small" placeholder="Search display name or room..." value={form.searchQuery}
                      onChange={e => setForm(prev => ({ ...prev, searchQuery: e.target.value }))}
                      slotProps={{ input: { startAdornment: <Search size={14} style={{ marginRight: 6, opacity: 0.5 }} />, sx: { borderRadius: 1.5, fontSize: '0.8rem' } } }}
                      fullWidth />
                    <Paper variant="outlined" sx={{ maxHeight: 180, overflow: 'auto', borderRadius: 2, borderColor: border }}>
                      <List dense disablePadding>
                        <ListItem disablePadding sx={{ borderBottom: '1px solid', borderColor: border, px: 1.5, py: 0.5, bgcolor: headerBg }}>
                          <Button size="small" onClick={selectAllFiltered} sx={{ fontSize: '0.7rem', textTransform: 'none', p: 0, minWidth: 'auto', color: brandTeal }}>
                            {filteredBoards.every(b => form.selectedBoardIds.includes(b.board_id)) ? 'Deselect all' : `Select all (${filteredBoards.length})`}
                          </Button>
                          <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto', fontSize: '0.7rem' }}>
                            {form.selectedBoardIds.length} selected
                          </Typography>
                        </ListItem>
                        {filteredBoards.map(b => (
                          <ListItem key={b.board_id} disablePadding onClick={() => toggleBoard(b.board_id)} sx={{ px: 1.5, py: 0.25, cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}>
                            <Checkbox edge="start" checked={form.selectedBoardIds.includes(b.board_id)} size="small" sx={{ py: 0.25, color: brandTeal, '&.Mui-checked': { color: brandTeal } }} />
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

            {/* Send Dispatch Button */}
            <Button
              variant="contained"
              fullWidth
              size="medium"
              startIcon={<Send size={15} />}
              onClick={handleSubmit}
              disabled={!form.title || !form.body || (form.target_type === 'board_ids' && form.selectedBoardIds.length === 0) || sendMutation.isPending}
              sx={{
                py: 1.25,
                borderRadius: 2,
                fontWeight: 500,
                fontSize: '0.85rem',
                bgcolor: form.priority === 'P0' ? '#ef4444' : form.priority === 'P1' ? '#f59e0b' : brandTeal,
                '&:hover': { bgcolor: form.priority === 'P0' ? '#dc2626' : form.priority === 'P1' ? '#d97706' : '#0f766e' },
              }}
            >
              {sendMutation.isPending ? 'Dispatching Broadcast...' : `Dispatch ${selectedTier.label} Broadcast`}
            </Button>

            {sendMutation.isError && (
              <Alert severity="error" icon={<XCircle size={15} />} sx={{ borderRadius: 2, fontSize: '0.8rem' }}>
                {sendMutation.error?.message || 'Failed to dispatch notification.'}
              </Alert>
            )}
          </Stack>
        </Grid>
      </Grid>

      {/* Delivery Confirmation Dialog */}
      <Dialog
        open={!!deliveryResult}
        onClose={() => { setDeliveryResult(null); navigate('../smartboards') }}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 2.5, p: 1, bgcolor: isDark ? '#121212' : '#ffffff' } }}
      >
        <DialogContent sx={{ textAlign: 'center', py: 3 }}>
          {deliveryResult && (
            <>
              <Box sx={{ mb: 1.5, display: 'flex', justifyContent: 'center' }}>
                <CheckCircle2 size={48} color="#10b981" />
              </Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, mb: 0.5 }}>
                Broadcast Dispatched Successfully
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.82rem' }}>
                {deliveryResult.rest_fallback_count > 0
                  ? `${deliveryResult.rest_fallback_count} display(s) queued for delivery upon reconnect.`
                  : `Transmitted live to ${deliveryResult.sent_count} active SmartBoard display(s).`}
              </Typography>
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ justifyContent: 'center', pb: 2 }}>
          <Button onClick={() => { setDeliveryResult(null); navigate('../smartboards') }} variant="contained" size="small" sx={{ px: 4, borderRadius: 2, bgcolor: brandTeal }}>
            Done
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

export default SmartBoardNotify
