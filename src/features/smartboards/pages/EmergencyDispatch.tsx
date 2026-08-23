import React, { useCallback, useMemo, useState } from 'react'
import {
  Box, Typography, Button, Stack, Alert, Snackbar, Chip, Grid,
  TextField, MenuItem, Paper, Checkbox, List, ListItem,
  ListItemText, ListItemIcon, Divider, Card, CardContent, useTheme, alpha
} from '@mui/material'
import {
  SendHorizonal, ArrowLeft, Monitor, Search,
  AlertTriangle, Flame, ShieldAlert, CloudLightning, Activity,
  CheckCircle2, AlertOctagon, Check, Send
} from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useSmartBoards, useSendSmartBoardNotification } from '../../../hooks/useApi'

/* ─── Emergency Scenario Presets ────────────────────────────────────────── */
interface Scenario {
  id: string
  name: string
  icon: React.ReactNode
  title: string
  body: string
  type: string
  priority: string
  display_mode: string
  requires_acknowledgement: boolean
  duration_seconds: number
  color: string
  location?: string
  safe_exit?: string
  assembly_point?: string
  precautionary_steps?: string[]
}

const SCENARIOS: Scenario[] = [
  {
    id: 'fire',
    name: 'Fire Evacuation',
    icon: <Flame size={18} />,
    title: 'FIRE EMERGENCY — EVACUATE IMMEDIATELY',
    body: 'A fire or smoke condition has been reported. Evacuate the building immediately via the nearest exit. Do not use elevators. Proceed to your designated assembly point.',
    type: 'emergency',
    priority: 'P0',
    display_mode: 'full_screen',
    requires_acknowledgement: true,
    duration_seconds: 300,
    color: '#ef4444',
    location: 'Main Campus — All Buildings',
    safe_exit: 'Proceed to nearest marked exit. Do NOT use elevators.',
    assembly_point: 'Main Campus Football Ground & Parking Section A',
    precautionary_steps: [
      'Stay calm and proceed to nearest stairwell exit',
      'Do not use elevators under any circumstances',
      'Do not re-enter the building until cleared by safety officers',
      'Assist individuals needing evacuation assistance',
    ],
  },
  {
    id: 'lockdown',
    name: 'Active Lockdown',
    icon: <ShieldAlert size={18} />,
    title: 'CAMPUS LOCKDOWN — SEEK IMMEDIATE SHELTER',
    body: 'An active security threat has been reported. Immediately lock and barricade doors, turn off classroom lights, silence mobile phones, and remain quiet until official all-clear is given.',
    type: 'emergency',
    priority: 'P0',
    display_mode: 'full_screen',
    requires_acknowledgement: true,
    duration_seconds: 600,
    color: '#ef4444',
    location: 'Entire Campus Perimeter',
    safe_exit: 'Do NOT evacuate. Shelter in place in the nearest secure classroom or laboratory.',
    assembly_point: 'N/A — Shelter in place until security all-clear',
    precautionary_steps: [
      'Lock and barricade all classroom doors',
      'Turn off all lights and silence phones',
      'Move away from windows and doors',
      'Remain silent and await law enforcement',
    ],
  },
  {
    id: 'weather',
    name: 'Severe Weather',
    icon: <CloudLightning size={18} />,
    title: 'SEVERE WEATHER — SEEK INDOOR CORRIDORS',
    body: 'A severe weather alert is active. Move away from all windows and exterior glass doors. Seek shelter in interior corridors or lower levels immediately.',
    type: 'emergency',
    priority: 'P0',
    display_mode: 'full_screen',
    requires_acknowledgement: true,
    duration_seconds: 300,
    color: '#f59e0b',
    location: 'Affected Campus Zones',
    safe_exit: 'Move to interior ground corridors away from exterior glass',
    assembly_point: 'Basement & Ground Floor Central Corridors',
    precautionary_steps: [
      'Move away from windows and glass partitions',
      'Seek shelter in interior rooms on the lowest floor',
      'Remain indoors until warning officially expires',
    ],
  },
  {
    id: 'medical',
    name: 'Medical Emergency',
    icon: <Activity size={18} />,
    title: 'MEDICAL EMERGENCY — CLEAR CORRIDORS',
    body: 'A medical emergency is in progress. First responders and campus paramedics are en route. Please clear all hallways and entrance ways.',
    type: 'alert',
    priority: 'P1',
    display_mode: 'overlay',
    requires_acknowledgement: true,
    duration_seconds: 180,
    color: '#0284c7',
  },
  {
    id: 'drill',
    name: 'Safety Drill',
    icon: <AlertTriangle size={18} />,
    title: 'SCHEDULED CAMPUS SAFETY EVACUATION DRILL',
    body: 'This is a scheduled campus-wide evacuation drill. Please proceed calmly to your nearest exit and walk to your assembly ground. This is a drill.',
    type: 'alert',
    priority: 'P1',
    display_mode: 'overlay',
    requires_acknowledgement: false,
    duration_seconds: 120,
    color: '#10b981',
  },
]

const EmergencyDispatch: React.FC = () => {
  const navigate = useNavigate()
  const location = useLocation()
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  const preselectedScenario = (location.state as Record<string, unknown>)?.scenarioId as string || 'fire'
  const { data: boards } = useSmartBoards()
  const sendMutation = useSendSmartBoardNotification()

  const initialScenario = SCENARIOS.find((s) => s.id === preselectedScenario) || SCENARIOS[0]
  const [scenarioId, setScenarioId] = useState<string>(preselectedScenario)
  const [customTitle, setCustomTitle] = useState(initialScenario.title)
  const [customBody, setCustomBody] = useState(initialScenario.body)
  const [durationSeconds, setDurationSeconds] = useState(initialScenario.duration_seconds)
  const [emergencyLocation, setEmergencyLocation] = useState(initialScenario.location || '')
  const [safeExit, setSafeExit] = useState(initialScenario.safe_exit || '')
  const [assemblyPoint, setAssemblyPoint] = useState(initialScenario.assembly_point || '')
  const [precautionarySteps, setPrecautionarySteps] = useState(
    initialScenario.precautionary_steps?.join('\n') || ''
  )
  const [targetType, setTargetType] = useState<'all' | 'building' | 'board_ids'>('all')
  const [selectedBoardIds, setSelectedBoardIds] = useState<string[]>([])
  const [selectedBuilding, setSelectedBuilding] = useState('All')
  const [searchQuery, setSearchQuery] = useState('')
  const [verified, setVerified] = useState(false)
  const [success, setSuccess] = useState(false)

  const scenario = useMemo(() => {
    return SCENARIOS.find((s) => s.id === scenarioId) || SCENARIOS[0]
  }, [scenarioId])

  const handleScenarioChange = (newScenarioId: string) => {
    setScenarioId(newScenarioId)
    const s = SCENARIOS.find((sc) => sc.id === newScenarioId) || SCENARIOS[0]
    setCustomTitle(s.title)
    setCustomBody(s.body)
    setDurationSeconds(s.duration_seconds)
    setEmergencyLocation(s.location || '')
    setSafeExit(s.safe_exit || '')
    setAssemblyPoint(s.assembly_point || '')
    setPrecautionarySteps(s.precautionary_steps?.join('\n') || '')
  }

  const buildings = useMemo(() => {
    const set = new Set<string>()
    boards?.forEach((b) => { if (b.building) set.add(b.building) })
    return ['All', ...Array.from(set).sort()]
  }, [boards])

  const filteredBoards = useMemo(() => {
    return (boards || []).filter((b) => {
      if (selectedBuilding !== 'All' && b.building !== selectedBuilding) return false
      if (searchQuery) {
        const q = searchQuery.toLowerCase()
        return (b.device_name || b.name || '').toLowerCase().includes(q) ||
               (b.room_number || '').toLowerCase().includes(q) ||
               b.board_id.toLowerCase().includes(q)
      }
      return true
    })
  }, [boards, selectedBuilding, searchQuery])

  const targetLabel = useMemo(() => {
    if (targetType === 'all') return `All ${boards?.length || 0} displays`
    if (targetType === 'building') return `${selectedBuilding === 'All' ? boards?.length || 0 : filteredBoards.length} displays in ${selectedBuilding === 'All' ? 'all buildings' : selectedBuilding}`
    return `${selectedBoardIds.length} target displays`
  }, [targetType, selectedBuilding, selectedBoardIds.length, boards, filteredBoards.length])

  const toggleBoard = useCallback((boardId: string) => {
    setSelectedBoardIds((prev) =>
      prev.includes(boardId) ? prev.filter((id) => id !== boardId) : [...prev, boardId]
    )
  }, [])

  const selectAllFiltered = useCallback(() => {
    const ids = filteredBoards.map((b) => b.board_id)
    const allSelected = ids.every((id) => selectedBoardIds.includes(id))
    setSelectedBoardIds((prev) =>
      allSelected ? prev.filter((id) => !ids.includes(id)) : [...new Set([...prev, ...ids])]
    )
  }, [filteredBoards, selectedBoardIds])

  const handleBroadcast = async () => {
    try {
      const targetValue = targetType === 'building'
        ? selectedBuilding === 'All' ? undefined : selectedBuilding
        : targetType === 'board_ids' ? selectedBoardIds : undefined

      const steps = precautionarySteps
        ? precautionarySteps.split('\n').map(s => s.trim()).filter(Boolean)
        : undefined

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
      })
      setSuccess(true)
    } catch {
      // Handled by mutation error
    }
  }

  const isFormValid = customTitle.trim().length > 0 && customBody.trim().length > 0 &&
    (targetType !== 'board_ids' || selectedBoardIds.length > 0) && verified

  return (
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}
    >
      {/* ── Scenario Selection Cards ─────────────────────────────────── */}
      <Box>
        <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 1.25, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
          Select Emergency Incident Template
        </Typography>
        <Grid container spacing={1.5}>
          {SCENARIOS.map((s) => {
            const isSelected = scenarioId === s.id
            return (
              <Grid key={s.id} size={{ xs: 6, sm: 4, md: 2.4 }}>
                <Card
                  onClick={() => handleScenarioChange(s.id)}
                  sx={{
                    cursor: 'pointer',
                    borderRadius: 2,
                    boxShadow: 'none',
                    border: '1px solid',
                    borderColor: isSelected ? s.color : border,
                    bgcolor: isSelected ? (isDark ? alpha(s.color, 0.12) : alpha(s.color, 0.08)) : (isDark ? '#121212' : '#ffffff'),
                    transition: 'all 0.15s ease',
                    position: 'relative',
                    p: 1.5,
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: 0.75,
                    '&:hover': { borderColor: s.color }
                  }}
                >
                  <Box sx={{ color: isSelected ? s.color : 'text.secondary' }}>
                    {s.icon}
                  </Box>
                  <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.74rem', color: isSelected ? s.color : 'text.primary' }}>
                    {s.name}
                  </Typography>
                </Card>
              </Grid>
            )
          })}
        </Grid>
      </Box>

      {/* ── Workspace Grid ───────────────────────────────────────────── */}
      <Grid container spacing={2.5}>
        {/* Left Column — Incident Parameters */}
        <Grid size={{ xs: 12, md: 7 }}>
          <Stack spacing={2.5}>
            <Card sx={{ p: 2.5, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 1.5, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Critical Incident Payload
              </Typography>
              <Stack spacing={2}>
                <TextField
                  label="Override Alert Title"
                  fullWidth
                  size="small"
                  required
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.84rem' } } }}
                />
                <TextField
                  label="Emergency Message Body"
                  fullWidth
                  required
                  multiline
                  rows={4}
                  value={customBody}
                  onChange={(e) => setCustomBody(e.target.value)}
                  slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.84rem' } } }}
                />

                <Grid container spacing={1.5}>
                  <Grid size={{ xs: 6 }}>
                    <TextField
                      label="Override Duration"
                      select
                      size="small"
                      fullWidth
                      value={durationSeconds}
                      onChange={(e) => setDurationSeconds(Number(e.target.value))}
                      slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.8rem' } } }}
                    >
                      <MenuItem value={60} sx={{ fontSize: '0.8rem' }}>1 Minute (Test)</MenuItem>
                      <MenuItem value={120} sx={{ fontSize: '0.8rem' }}>2 Minutes</MenuItem>
                      <MenuItem value={180} sx={{ fontSize: '0.8rem' }}>3 Minutes</MenuItem>
                      <MenuItem value={300} sx={{ fontSize: '0.8rem' }}>5 Minutes (Standard)</MenuItem>
                      <MenuItem value={600} sx={{ fontSize: '0.8rem' }}>10 Minutes</MenuItem>
                    </TextField>
                  </Grid>
                  <Grid size={{ xs: 6 }}>
                    <TextField
                      label="Takeover Mode"
                      size="small"
                      fullWidth
                      disabled
                      value={scenario.type === 'emergency' ? 'Full Screen Override (Lock)' : 'Top Priority Banner'}
                      slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.8rem' } } }}
                    />
                  </Grid>
                </Grid>

                {/* Safety Directives */}
                <Box sx={{ p: 2, borderRadius: 2, bgcolor: isDark ? '#18181b' : '#fafafa', border: `1px solid ${border}` }}>
                  <Typography variant="caption" sx={{ color: '#ef4444', fontWeight: 600, display: 'block', mb: 1.5, fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    Evacuation Directives & Safety Instructions
                  </Typography>
                  <Stack spacing={1.5}>
                    <TextField label="Location Zone" fullWidth size="small" value={emergencyLocation}
                      onChange={(e) => setEmergencyLocation(e.target.value)}
                      slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.8rem' } } }} />
                    <TextField label="Safe Exit Route" fullWidth size="small" value={safeExit}
                      onChange={(e) => setSafeExit(e.target.value)}
                      slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.8rem' } } }} />
                    <TextField label="Designated Assembly Zone" fullWidth size="small" value={assemblyPoint}
                      onChange={(e) => setAssemblyPoint(e.target.value)}
                      slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.8rem' } } }} />
                    <TextField label="Precautionary Directives (one per line)" fullWidth size="small" multiline rows={2}
                      value={precautionarySteps}
                      onChange={(e) => setPrecautionarySteps(e.target.value)}
                      slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.8rem' } } }} />
                  </Stack>
                </Box>
              </Stack>
            </Card>
          </Stack>
        </Grid>

        {/* Right Column — Preview, Target & Authorization */}
        <Grid size={{ xs: 12, md: 5 }}>
          <Stack spacing={2.5}>
            {/* Live Override Preview */}
            <Card sx={{ p: 2.5, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: alpha(scenario.color, 0.4), bgcolor: isDark ? alpha(scenario.color, 0.08) : alpha(scenario.color, 0.04) }}>
              <Typography variant="caption" sx={{ color: scenario.color, fontWeight: 600, display: 'block', mb: 1, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Emergency Display Takeover Simulation
              </Typography>
              <Box sx={{ p: 2, borderRadius: 2, bgcolor: isDark ? '#121212' : '#ffffff', border: `1px solid ${border}` }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1, color: scenario.color }}>
                  {scenario.icon}
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.88rem' }}>
                    {customTitle || 'EMERGENCY ALERT'}
                  </Typography>
                </Box>
                <Typography variant="body2" sx={{ fontSize: '0.8rem', color: 'text.secondary', lineHeight: 1.5 }}>
                  {customBody || 'Emergency alert payload...'}
                </Typography>
              </Box>
            </Card>

            {/* Target Displays */}
            <Card sx={{ p: 2.5, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600, display: 'block', mb: 1.5, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Target Displays
              </Typography>
              <Stack spacing={1.5}>
                <TextField
                  select size="small" fullWidth
                  value={targetType}
                  onChange={(e) => setTargetType(e.target.value as 'all' | 'building' | 'board_ids')}
                  slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.82rem' } } }}
                >
                  <MenuItem value="all" sx={{ fontSize: '0.8rem' }}>All Campus SmartBoards (Instant Override)</MenuItem>
                  <MenuItem value="building" sx={{ fontSize: '0.8rem' }}>Specific Building Zone</MenuItem>
                  <MenuItem value="board_ids" sx={{ fontSize: '0.8rem' }}>Individual Display Screens</MenuItem>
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
                            {filteredBoards.every(b => selectedBoardIds.includes(b.board_id)) ? 'Deselect all' : `Select all (${filteredBoards.length})`}
                          </Button>
                          <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto', fontSize: '0.7rem' }}>
                            {selectedBoardIds.length} selected
                          </Typography>
                        </ListItem>
                        {filteredBoards.map((b) => (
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

            {/* Verification Authorization */}
            <Card sx={{ p: 2, borderRadius: 2, boxShadow: 'none', border: '1px solid', borderColor: alpha('#ef4444', 0.4), bgcolor: isDark ? alpha('#ef4444', 0.05) : '#fef2f2' }}>
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                <Checkbox
                  checked={verified}
                  onChange={(e) => setVerified(e.target.checked)}
                  size="small"
                  sx={{ p: 0.25, color: '#ef4444', '&.Mui-checked': { color: '#ef4444' } }}
                />
                <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.74rem', lineHeight: 1.4 }}>
                  I confirm that this is an authorized emergency dispatch that will immediately override active lectures on campus displays.
                </Typography>
              </Box>
            </Card>

            {/* Dispatch Action */}
            <Button
              variant="contained"
              fullWidth
              size="medium"
              startIcon={<Send size={15} />}
              onClick={handleBroadcast}
              disabled={!isFormValid || sendMutation.isPending}
              sx={{
                py: 1.25,
                borderRadius: 2,
                fontWeight: 600,
                fontSize: '0.85rem',
                bgcolor: '#ef4444',
                '&:hover': { bgcolor: '#dc2626' },
              }}
            >
              {sendMutation.isPending ? 'Transmitting Override...' : 'Transmit Emergency Override'}
            </Button>
          </Stack>
        </Grid>
      </Grid>

      {/* Confirmation Snackbar */}
      <Snackbar
        open={success}
        autoHideDuration={4000}
        onClose={() => setSuccess(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity="success" onClose={() => setSuccess(false)} sx={{ borderRadius: 2, fontSize: '0.82rem' }}>
          Emergency override broadcasted live across target SmartBoards!
        </Alert>
      </Snackbar>
    </Box>
  )
}

export default EmergencyDispatch
