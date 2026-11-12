import React, { useMemo, useState } from 'react'
import {
  Box, Typography, Card, Grid, TextField, Button, MenuItem,
  Stack, Chip, List, ListItem,
  ListItemText, ListItemIcon, Checkbox, Paper,
  Dialog, DialogContent, DialogActions,
  Alert, useTheme, alpha
} from '@mui/material'
import {
  Monitor, Search,
  AlertTriangle, CheckCircle2, XCircle, ChevronDown,
  Flame, ShieldAlert, CloudLightning, Bell, Activity,
  Siren, BellRing, Info, Send
} from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Reveal } from '@shared/components/Reveal'
import { SmartboardPreview } from '../components/SmartboardPreview'
import { useSmartBoards, useSendSmartBoardNotification } from '../../../hooks/useApi'

const PRIORITY_TIERS = [
  { value: 'P0', label: 'Emergency', color: '#dc2626', defaultDuration: 60, icon: <Siren size={16} /> },
  { value: 'P1', label: 'Alert', color: '#d97706', defaultDuration: 60, icon: <AlertTriangle size={16} /> },
  { value: 'P2', label: 'Notice', color: '#0d9488', defaultDuration: 0, icon: <BellRing size={16} /> },
  { value: 'P3', label: 'Info', color: '#0284c7', defaultDuration: 5, icon: <Info size={16} /> },
]

const DISPATCH_HOVER: Record<string, string> = {
  P0: '#b91c1c',
  P1: '#b45309',
  P2: '#0f766e',
  P3: '#0369a1',
}

/** Form fields that an emergency scenario template writes into. */
const SCENARIO_FIELDS = [
  'title',
  'body',
  'location',
  'safe_exit',
  'assembly_point',
  'precautionary_steps',
] as const

type ScenarioField = (typeof SCENARIO_FIELDS)[number]
type ScenarioContent = Record<ScenarioField, string>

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
    accent: '#dc2626',
    location: '', safe_exit: 'Primary stairwells and ground floor exits', assembly_point: 'Main Campus Assembly Ground',
    precautionary_steps: ['Evacuate immediately', 'Do not use elevators', 'Stay low if smoke is present', 'Assist others if safe'],
  },
  {
    id: 'lockdown', name: 'Lockdown', icon: <ShieldAlert size={16} />,
    title: 'CAMPUS LOCKDOWN — SEEK SHELTER NOW',
    body: 'An active threat has been reported. Immediately lock and barricade doors, turn off lights, silence phones, and remain quiet.',
    accent: '#dc2626',
    location: 'Entire Campus',
    safe_exit: 'Do NOT evacuate. Shelter in place in nearest secure room.',
    assembly_point: 'N/A — Shelter in place until all-clear',
    precautionary_steps: ['Lock and barricade all doors', 'Silence phones and mute displays', 'Move away from doors and windows'],
  },
  {
    id: 'weather', name: 'Severe Weather', icon: <CloudLightning size={16} />,
    title: 'SEVERE WEATHER WARNING — SEEK INDOOR SHELTER',
    body: 'A severe weather warning has been issued. Remain indoors and seek shelter in interior corridors on ground levels.',
    accent: '#d97706',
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

  /**
   * Snapshot of the values the last applied scenario wrote into the form.
   * It lets us drop only the content that still belongs to that preset, so
   * anything the user typed over the top survives a priority change.
   */
  const [presetSnapshot, setPresetSnapshot] = useState<ScenarioContent | null>(null)

  const [form, setForm] = useState<{
    title: string;
    body: string;
    priority: string | null;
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
    priority: null,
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
    return PRIORITY_TIERS.find(t => t.value === form.priority) ?? null
  }, [form.priority])

  /**
   * Removes scenario content that is still identical to the applied preset.
   * Fields the user has edited since (anything that no longer matches the
   * snapshot) are left untouched.
   */
  const clearPresetContent = () => {
    if (!presetSnapshot) return
    const stale = presetSnapshot

    setForm(prev => {
      const next = { ...prev }
      let changed = false
      for (const field of SCENARIO_FIELDS) {
        if (prev[field] === stale[field]) {
          next[field] = ''
          changed = true
        }
      }
      return changed ? next : prev
    })

    setPresetSnapshot(null)
  }

  const handlePriorityChange = (val: string) => {
    const isDeselecting = form.priority === val
    const tier = PRIORITY_TIERS.find(t => t.value === val)

    // Leaving a priority (or switching to another one) must never carry the
    // previous emergency preset into the new interface.
    clearPresetContent()

    setForm(prev => ({
      ...prev,
      priority: isDeselecting ? null : val,
      duration_seconds: isDeselecting ? null : tier?.defaultDuration ?? null,
      display_mode: !isDeselecting && val === 'P0' ? 'fullscreen' : 'default',
    }))

    if (isDeselecting || val !== 'P0') {
      setSelectedP0Scenario(null)
      setShowEmergencyDetails(false)
    }
  }

  const handleP0ScenarioSelect = (scenario: P0Scenario) => {
    const content: ScenarioContent = {
      title: scenario.title,
      body: scenario.body,
      location: scenario.location,
      safe_exit: scenario.safe_exit,
      assembly_point: scenario.assembly_point,
      precautionary_steps: scenario.precautionary_steps.join('\n'),
    }

    setSelectedP0Scenario(scenario.id)
    // Switching between scenarios replaces the previous scenario's content.
    setForm(prev => ({ ...prev, ...content }))
    setPresetSnapshot(content)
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
    if (!form.priority) return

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

  const targetCount = useMemo(() => {
    if (form.target_type === 'all') return boards?.length || 0
    if (form.target_type === 'building') {
      if (form.selectedBuilding === 'All') return boards?.length || 0
      return (boards || []).filter(b => b.building === form.selectedBuilding).length
    }
    return form.selectedBoardIds.length
  }, [form.target_type, form.selectedBuilding, form.selectedBoardIds.length, boards])

  const hasTargets = form.target_type !== 'board_ids' || form.selectedBoardIds.length > 0
  const hasContent = form.title.trim().length > 0 && form.body.trim().length > 0

  const canDispatch = Boolean(form.priority) && hasContent && hasTargets && !sendMutation.isPending

  const dispatchColor = selectedTier?.color ?? brandTeal
  const dispatchHover = selectedTier ? DISPATCH_HOVER[selectedTier.value] : '#0f766e'

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
      <Reveal as="div" delay={0.05} y={9}>
      <Grid container spacing={{ xs: 2.5, md: 3 }} alignItems="flex-start">
        {/* ─── Left Column — Compose Broadcast ─────────────────────────── */}
        <Grid size={{ xs: 12, md: 7 }}>
          <Stack spacing={{ xs: 2, md: 2.5 }}>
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
                        role="button"
                        tabIndex={0}
                        aria-pressed={isSelected}
                        aria-label={`${tier.label} priority${isSelected ? ', selected. Click to clear' : ''}`}
                        onClick={() => handlePriorityChange(tier.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault()
                            handlePriorityChange(tier.value)
                          }
                        }}
                        sx={{
                          position: 'relative',
                          p: 1.5,
                          height: '100%',
                          cursor: 'pointer',
                          userSelect: 'none',
                          borderRadius: 2,
                          border: '1.5px solid',
                          borderColor: isSelected ? tier.color : border,
                          bgcolor: isSelected
                            ? alpha(tier.color, isDark ? 0.14 : 0.07)
                            : (isDark ? '#18181b' : '#fafafa'),
                          boxShadow: isSelected
                            ? `0 10px 22px -16px ${alpha(tier.color, 0.9)}, inset 0 0 0 1px ${alpha(tier.color, 0.22)}`
                            : 'none',
                          transform: isSelected ? 'translateY(-1px)' : 'none',
                          transition: 'border-color 0.18s ease, background-color 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease',
                          outline: 'none',
                          '&:hover': { borderColor: tier.color, transform: 'translateY(-1px)' },
                          '&:focus-visible': { boxShadow: `0 0 0 3px ${alpha(tier.color, 0.28)}` },
                        }}
                      >
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.75 }}>
                          <Box
                            sx={{
                              width: 26,
                              height: 26,
                              borderRadius: 1.25,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                              bgcolor: alpha(tier.color, isSelected ? 0.16 : 0.08),
                              border: '1px solid',
                              borderColor: alpha(tier.color, isSelected ? 0.35 : 0.14),
                              color: isSelected ? tier.color : 'text.secondary',
                              transition: 'background-color 0.18s ease, color 0.18s ease',
                            }}
                          >
                            {tier.icon}
                          </Box>
                          {isSelected && <CheckCircle2 size={14} color={tier.color} />}
                        </Box>
                        <Typography sx={{ fontWeight: isSelected ? 700 : 600, fontSize: '0.74rem', lineHeight: 1.2, color: isSelected ? tier.color : 'text.primary' }}>
                          {tier.label}
                        </Typography>
                      </Box>
                    </Grid>
                  )
                })}
              </Grid>
            </Card>

            {/* P0 Scenarios — only with an emergency priority selected */}
            {form.priority === 'P0' && (
              <Card sx={{ p: 2.5, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: alpha('#dc2626', 0.3), bgcolor: isDark ? alpha('#dc2626', 0.04) : '#fef2f2' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1.5 }}>
                  <Typography variant="caption" sx={{ color: '#dc2626', fontWeight: 600, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    Emergency Scenarios
                  </Typography>
                  <Typography sx={{ fontSize: '0.64rem', fontWeight: 600, color: alpha('#dc2626', 0.75) }}>
                    1-click templates
                  </Typography>
                </Box>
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
                            borderColor: isSelected ? s.accent : alpha(border, 0.7),
                            bgcolor: isSelected ? alpha(s.accent, isDark ? 0.18 : 0.12) : (isDark ? '#18181b' : '#ffffff'),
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
                          <Typography variant="caption" sx={{ fontWeight: isSelected ? 600 : 500, fontSize: '0.72rem' }}>
                            {s.name}
                          </Typography>
                        </Box>
                      </Grid>
                    )
                  })}
                </Grid>
              </Card>
            )}

            {/* Message Content */}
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
                  rows={5}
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
                        color: '#dc2626', fontWeight: 600, fontSize: '0.8rem',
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

        {/* ─── Right Column — Preview, Targets & Dispatch ───────────────── */}
        <Grid size={{ xs: 12, md: 5 }}>
          <Stack spacing={{ xs: 2, md: 2 }}>
            {/* Live Preview — realistic 3D smartboard */}
            <SmartboardPreview
              priority={form.priority}
              title={form.title}
              body={form.body}
              durationSeconds={form.duration_seconds}
              onDismiss={() => {
                if (form.priority) handlePriorityChange(form.priority)
              }}
            />

            {/* Target Selection */}
            <Card sx={{ p: 2, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1 }}>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Target SmartBoards
                </Typography>
                <Chip
                  icon={<Monitor size={12} />}
                  label={`${targetCount} selected`}
                  size="small"
                  sx={{
                    height: 22,
                    fontSize: '0.66rem',
                    fontWeight: 700,
                    bgcolor: alpha(brandTeal, isDark ? 0.16 : 0.08),
                    color: brandTeal,
                    border: '1px solid',
                    borderColor: alpha(brandTeal, 0.22),
                    '& .MuiChip-icon': { color: brandTeal, ml: 0.75 },
                  }}
                />
              </Box>

              <Stack spacing={1}>
                <TextField
                  select size="small" fullWidth
                  value={form.target_type}
                  onChange={e => setForm(prev => ({
                    ...prev,
                    target_type: e.target.value as 'all' | 'building' | 'board_ids',
                    searchQuery: '',
                  }))}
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
                    <Paper variant="outlined" sx={{ maxHeight: 148, overflow: 'auto', borderRadius: 1.5, borderColor: border }}>
                      <List dense disablePadding>
                        <ListItem disablePadding sx={{ borderBottom: '1px solid', borderColor: border, px: 1.5, py: 0.4, bgcolor: headerBg }}>
                          <Button size="small" onClick={selectAllFiltered} sx={{ fontSize: '0.68rem', textTransform: 'none', p: 0, minWidth: 'auto', color: brandTeal }}>
                            {filteredBoards.length > 0 && filteredBoards.every(b => form.selectedBoardIds.includes(b.board_id)) ? 'Deselect all' : `Select all (${filteredBoards.length})`}
                          </Button>
                          <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto', fontSize: '0.66rem' }}>
                            {form.selectedBoardIds.length} selected
                          </Typography>
                        </ListItem>
                        {filteredBoards.length === 0 && (
                          <ListItem sx={{ px: 1.5, py: 1.25 }}>
                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                              No displays match this search.
                            </Typography>
                          </ListItem>
                        )}
                        {filteredBoards.map(b => (
                          <ListItem key={b.board_id} disablePadding onClick={() => toggleBoard(b.board_id)} sx={{ px: 1.5, py: 0.15, cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}>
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
              </Stack>
            </Card>

            {/* Dispatch */}
            <Box>
              <Button
                variant="contained"
                fullWidth
                size="medium"
                startIcon={<Send size={16} />}
                onClick={handleSubmit}
                disabled={!canDispatch}
                sx={{
                  py: 1.15,
                  borderRadius: 2,
                  fontWeight: 600,
                  fontSize: '0.86rem',
                  letterSpacing: '0.01em',
                  bgcolor: dispatchColor,
                  boxShadow: canDispatch ? `0 12px 26px -16px ${alpha(dispatchColor, 0.95)}` : 'none',
                  '&:hover': { bgcolor: dispatchHover, boxShadow: `0 14px 28px -16px ${alpha(dispatchColor, 0.95)}` },
                  '&.Mui-disabled': {
                    bgcolor: isDark ? '#27272a' : '#e2e8f0',
                    color: isDark ? '#71717a' : '#94a3b8',
                  },
                }}
              >
                {sendMutation.isPending
                  ? 'Dispatching Broadcast...'
                  : form.priority === 'P0'
                    ? 'Dispatch Emergency Broadcast'
                    : 'Dispatch Broadcast'}
              </Button>

              {sendMutation.isError && (
                <Alert severity="error" icon={<XCircle size={15} />} sx={{ mt: 1.25, borderRadius: 2, fontSize: '0.8rem' }}>
                  {sendMutation.error?.message || 'Failed to dispatch notification.'}
                </Alert>
              )}
            </Box>
          </Stack>
        </Grid>
      </Grid>
      </Reveal>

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
