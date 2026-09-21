import React, { Suspense, useEffect, useMemo, useState, lazy } from 'react'
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, MenuItem,
  Stack, Button, Grid, IconButton, LinearProgress, Avatar,
  TablePagination, Tabs, Tab, alpha, useTheme, Select
} from '@mui/material'
import {
  Monitor, SendHorizonal, RefreshCw, Building2,
  WifiOff, Wifi as WifiIcon, Activity, Server,
  Plus, Megaphone, Image, Download, AlertTriangle, LayoutGrid, List
} from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Reveal } from '@shared/components/Reveal'
import { useSmartBoards, type SmartBoardRecord } from '../../../hooks/useApi'
import AddSmartBoardDialog from './AddSmartBoardDialog'

const SmartBoardNotify = lazy(() => import('./SmartBoardNotify'))
const MediaPush = lazy(() => import('../../media-push/pages/MediaPush'))
const SmartBoardDownload = lazy(() => import('./SmartBoardDownload'))
const EmergencyDispatch = lazy(() => import('./EmergencyDispatch'))

const TABS = [
  { key: 'overview',   label: 'Overview',   icon: <Monitor size={15} /> },
  { key: 'broadcasts', label: 'Broadcasts', icon: <Megaphone size={15} /> },
  { key: 'media',      label: 'Media Push', icon: <Image size={15} /> },
  { key: 'software',   label: 'Software',   icon: <Download size={15} /> },
  { key: 'emergency',  label: 'Emergency',  icon: <AlertTriangle size={15} /> },
] as const

type TabKey = typeof TABS[number]['key']

const TabFallback = () => (
  <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
    <CircularProgress size={28} />
  </Box>
)

const SmartBoards: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [searchParams, setSearchParams] = useSearchParams()
  const initialTab = (searchParams.get('tab') as TabKey) || 'overview'
  const [activeTab, setActiveTab] = useState<TabKey>(initialTab)

  const handleTabChange = (_: React.SyntheticEvent, newValue: TabKey) => {
    setActiveTab(newValue)
    setSearchParams({ tab: newValue }, { replace: true })
  }

  const { data: boards, isLoading, isFetching, error } = useSmartBoards()

  const [filterBuilding, setFilterBuilding] = useState<string>('All')
  const [filterStatus, setFilterStatus] = useState<string>('All')
  const [filterOnline, setFilterOnline] = useState<string>('All')
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('table')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(20)
  const [addDialogOpen, setAddDialogOpen] = useState(false)

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(id)
  }, [])

  const buildings = useMemo(() => {
    const set = new Set<string>()
    boards?.forEach((b) => { if (b.building) set.add(b.building) })
    return ['All', ...Array.from(set).sort()]
  }, [boards])

  const statuses = useMemo(() => {
    const set = new Set<string>()
    boards?.forEach((b) => { if (b.status) set.add(b.status) })
    return ['All', ...Array.from(set).sort()]
  }, [boards])

  const metrics = useMemo(() => {
    if (!boards) return { total: 0, online: 0, offline: 0, active: 0 }
    const online = boards.filter((b) => {
      if (b.live !== undefined) return b.live
      const hb = b.last_heartbeat_at ? new Date(b.last_heartbeat_at).getTime() : 0
      return hb > 0 && now - hb < 20 * 60 * 1000
    }).length
    return {
      total: boards.length,
      online,
      offline: boards.length - online,
      active: boards.filter((b) => b.status === 'active').length,
    }
  }, [boards, now])

  const METRIC_CARDS = [
    { label: 'Total Fleet', key: 'total', icon: <Server size={18} />, color: '#0d9488' },
    { label: 'Online Live', key: 'online', icon: <WifiIcon size={18} />, color: '#10b981' },
    { label: 'Offline', key: 'offline', icon: <WifiOff size={18} />, color: '#71717a' },
    { label: 'Active Session', key: 'active', icon: <Activity size={18} />, color: '#f59e0b' },
  ]

  const buildingStats = useMemo(() => {
    if (!boards) return []
    const stats: Record<string, { total: number; online: number }> = {}
    boards.forEach((b) => {
      const building = b.building || 'Unknown'
      if (!stats[building]) stats[building] = { total: 0, online: 0 }
      stats[building].total++
      const isOnline = b.live !== undefined ? b.live : (
        b.last_heartbeat_at ? (now - new Date(b.last_heartbeat_at).getTime() < 20 * 60 * 1000) : false
      )
      if (isOnline) {
        stats[building].online++
      }
    })
    return Object.entries(stats)
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.total - a.total)
  }, [boards, now])

  const rows = useMemo(() => {
    return (boards || []).filter((b) => {
      if (filterBuilding !== 'All' && b.building !== filterBuilding) return false
      if (filterStatus !== 'All' && b.status !== filterStatus) return false
      if (filterOnline === 'Online') {
        const isOnline = b.live !== undefined ? b.live : (
          b.last_heartbeat_at ? (now - new Date(b.last_heartbeat_at).getTime() < 20 * 60 * 1000) : false
        )
        if (!isOnline) return false
      }
      if (filterOnline === 'Offline') {
        const isOnline = b.live !== undefined ? b.live : (
          b.last_heartbeat_at ? (now - new Date(b.last_heartbeat_at).getTime() < 20 * 60 * 1000) : false
        )
        if (isOnline) return false
      }
      return true
    }).map((b) => ({ id: b.board_id, ...b }))
  }, [boards, filterBuilding, filterStatus, filterOnline, now])

  const paginatedRows = useMemo(() => {
    return rows.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)
  }, [rows, page, rowsPerPage])

  const isOnline = (b: SmartBoardRecord) => {
    const hb = b.last_heartbeat_at ? new Date(b.last_heartbeat_at).getTime() : 0
    const heartbeatFresh = hb > 0 && now - hb < 30 * 60 * 1000
    if (b.live !== undefined) return b.live || heartbeatFresh
    return heartbeatFresh
  }

  const getHealthScore = (b: SmartBoardRecord) => {
    let score = 0
    if (isOnline(b)) score += 40
    if (b.status === 'active') score += 20
    if (b.cpu_load_percent != null && b.cpu_load_percent < 80) score += 15
    if (b.memory_usage_mb != null && b.ram_total_gb && (b.memory_usage_mb / 1024) < b.ram_total_gb * 0.85) score += 15
    if (b.network_latency_ms != null && b.network_latency_ms < 100) score += 10
    return score
  }

  const getHealthColor = (score: number) => {
    if (score >= 80) return '#10b981'
    if (score >= 60) return '#f59e0b'
    if (score >= 40) return '#f97316'
    return '#ef4444'
  }

  const getRelativeTime = (timestamp: string | null) => {
    if (!timestamp) return 'Never'
    const diff = now - new Date(timestamp).getTime()
    const minutes = Math.floor(diff / 60000)
    if (minutes < 1) return 'Just now'
    if (minutes < 60) return `${minutes}m ago`
    const hours = Math.floor(minutes / 60)
    if (hours < 24) return `${hours}h ago`
    const days = Math.floor(hours / 24)
    return `${days}d ago`
  }

  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* ── Page Header ──────────────────────────────────────────────── */}
      <Reveal as="div" delay={0.05} y={9}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>
            SmartBoard Fleet Operations
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontSize: '0.84rem' }}>
            Monitor, manage, and dispatch content to connected classroom displays.
          </Typography>
        </Box>

        <Stack direction="row" spacing={1.5}>
          <Button
            variant="outlined"
            size="small"
            startIcon={<RefreshCw size={14} className={isFetching ? 'spin' : ''} />}
            onClick={() => queryClient.invalidateQueries({ queryKey: ['admin', 'smartboards'] })}
            disabled={isFetching}
            sx={{
              borderRadius: 2,
              fontSize: '0.78rem',
              fontWeight: 500,
              borderColor: border,
              color: 'text.secondary',
              '&:hover': { borderColor: brandTeal, color: brandTeal }
            }}
          >
            {isFetching ? 'Refreshing...' : 'Refresh'}
          </Button>

          <Button
            variant="contained"
            size="small"
            onClick={() => setAddDialogOpen(true)}
            startIcon={<Plus size={15} />}
            sx={{
              borderRadius: 2,
              fontSize: '0.78rem',
              fontWeight: 500,
              bgcolor: brandTeal,
              '&:hover': { bgcolor: '#0f766e' }
            }}
          >
Add SmartBoard
        </Button>
      </Stack>
      </Box>
      </Reveal>

      {/* ── Navigation Tabs ──────────────────────────────────────────── */}
      <Reveal as="div" delay={0.12} y={9}>
      <Box sx={{ borderBottom: '1px solid', borderColor: border }}>
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            minHeight: 38,
            '& .MuiTab-root': {
              textTransform: 'none',
              fontWeight: 500,
              fontSize: '0.82rem',
              minHeight: 38,
              py: 0.5,
              px: 2,
              color: 'text.secondary',
              '&.Mui-selected': { color: `${brandTeal} !important`, fontWeight: 600 }
            },
            '& .MuiTabs-indicator': { height: 2, bgcolor: brandTeal },
          }}
        >
          {TABS.map((tab) => (
            <Tab key={tab.key} value={tab.key} label={tab.label} icon={tab.icon} iconPosition="start" />
          ))}
        </Tabs>
      </Box>
      </Reveal>

      <Reveal as="div" delay={0.19} y={9}>
      {activeTab === 'overview' && (
        <>
          {error && (
            <Alert severity="warning" sx={{ borderRadius: 2, fontSize: '0.82rem' }}>
              Failed to load SmartBoards. {error?.message || 'Sign in to view data.'}
            </Alert>
          )}

          {/* ── Metric Cards Strip ────────────────────────────────────── */}
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)' }, gap: 2 }}>
            {METRIC_CARDS.map((m) => (
              <Card
                key={m.key}
                sx={{
                  p: 2,
                  borderRadius: 2.5,
                  boxShadow: 'none',
                  border: '1px solid',
                  borderColor: border,
                  bgcolor: isDark ? '#121212' : '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 1.75
                }}
              >
                <Box
                  sx={{
                    width: 38,
                    height: 38,
                    borderRadius: 2,
                    bgcolor: alpha(m.color, 0.12),
                    color: m.color,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  {m.icon}
                </Box>
                <Box>
                  <Typography sx={{ fontWeight: 700, fontSize: '1.25rem', lineHeight: 1.1, color: 'text.primary', mb: 0.25 }}>
                    {metrics[m.key as keyof typeof metrics]}
                  </Typography>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, fontSize: '0.72rem' }}>
                    {m.label}
                  </Typography>
                </Box>
              </Card>
            ))}
          </Box>

          <Grid container spacing={2.5}>
            {/* Building Breakdown */}
            {buildingStats.length > 0 && (
              <Grid size={{ xs: 12, md: 4 }}>
                <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', height: '100%', display: 'flex', flexDirection: 'column' }}>
                  <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg }}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.92rem' }}>
                      Building Distribution
                    </Typography>
                  </Box>

                  <Box sx={{ p: 2, flex: 1, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                    {buildingStats.map((building) => {
                      const pct = building.total > 0 ? Math.round((building.online / building.total) * 100) : 0
                      const isSelected = filterBuilding === building.name
                      return (
                        <Box
                          key={building.name}
                          onClick={() => setFilterBuilding(building.name)}
                          sx={{
                            cursor: 'pointer',
                            p: 1.5,
                            borderRadius: 2,
                            bgcolor: isSelected ? (isDark ? '#18181b' : '#f1f5f9') : 'transparent',
                            border: '1px solid',
                            borderColor: isSelected ? brandTeal : 'transparent',
                            transition: 'all 0.15s ease',
                            '&:hover': { bgcolor: isDark ? '#18181b' : '#f8fafc' },
                          }}
                        >
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.75 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Building2 size={15} color={isSelected ? brandTeal : '#94a3b8'} />
                              <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.82rem', color: isSelected ? brandTeal : 'text.primary' }}>
                                {building.name}
                              </Typography>
                            </Box>
                            <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', fontSize: '0.74rem' }}>
                              {building.online} / {building.total} Online
                            </Typography>
                          </Box>
                          <Box sx={{ height: 4, borderRadius: 99, bgcolor: isDark ? alpha('#fff', 0.06) : '#e2e8f0', overflow: 'hidden' }}>
                            <Box sx={{ height: '100%', width: `${pct}%`, borderRadius: 99, bgcolor: building.online === building.total ? '#10b981' : building.online > 0 ? '#f59e0b' : '#94a3b8', transition: 'width 0.4s ease' }} />
                          </Box>
                        </Box>
                      )
                    })}
                  </Box>
                </Card>
              </Grid>
            )}

            {/* SmartBoards List / Grid */}
            <Grid size={{ xs: 12, md: buildingStats.length > 0 ? 8 : 12 }}>
              <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', overflow: 'hidden', height: '100%', display: 'flex', flexDirection: 'column' }}>
                {/* Filters Strip */}
                <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: border, display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'stretch', sm: 'center' }, gap: 1.5, bgcolor: headerBg }}>
                  <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} flexGrow={1}>
                    <Select
                      size="small"
                      value={filterBuilding}
                      onChange={e => setFilterBuilding(e.target.value)}
                      displayEmpty
                      sx={{
                        minWidth: { xs: '100%', sm: 150 },
                        height: 36,
                        borderRadius: 2,
                        fontSize: '0.8rem',
                        bgcolor: isDark ? '#121212' : '#ffffff',
                        border: '1px solid',
                        borderColor: border,
                        '& fieldset': { border: 'none' },
                        '& .MuiSelect-select': { py: 0.8, px: 1.5, display: 'flex', alignItems: 'center' }
                      }}
                    >
                      {buildings.map(d => (
                        <MenuItem key={d} value={d} sx={{ fontSize: '0.8rem' }}>
                          {d === 'All' ? 'All Buildings' : `Building: ${d}`}
                        </MenuItem>
                      ))}
                    </Select>

                    <Select
                      size="small"
                      value={filterStatus}
                      onChange={e => setFilterStatus(e.target.value)}
                      displayEmpty
                      sx={{
                        minWidth: { xs: '100%', sm: 130 },
                        height: 36,
                        borderRadius: 2,
                        fontSize: '0.8rem',
                        bgcolor: isDark ? '#121212' : '#ffffff',
                        border: '1px solid',
                        borderColor: border,
                        '& fieldset': { border: 'none' },
                        '& .MuiSelect-select': { py: 0.8, px: 1.5, display: 'flex', alignItems: 'center' }
                      }}
                    >
                      {statuses.map(s => (
                        <MenuItem key={s} value={s} sx={{ fontSize: '0.8rem' }}>
                          {s === 'All' ? 'All Status' : `Status: ${s}`}
                        </MenuItem>
                      ))}
                    </Select>

                    <Select
                      size="small"
                      value={filterOnline}
                      onChange={e => setFilterOnline(e.target.value)}
                      displayEmpty
                      sx={{
                        minWidth: { xs: '100%', sm: 140 },
                        height: 36,
                        borderRadius: 2,
                        fontSize: '0.8rem',
                        bgcolor: isDark ? '#121212' : '#ffffff',
                        border: '1px solid',
                        borderColor: border,
                        '& fieldset': { border: 'none' },
                        '& .MuiSelect-select': { py: 0.8, px: 1.5, display: 'flex', alignItems: 'center' }
                      }}
                    >
                      <MenuItem value="All" sx={{ fontSize: '0.8rem' }}>All Connections</MenuItem>
                      <MenuItem value="Online" sx={{ fontSize: '0.8rem' }}>Online Only</MenuItem>
                      <MenuItem value="Offline" sx={{ fontSize: '0.8rem' }}>Offline Only</MenuItem>
                    </Select>
                  </Stack>

                  {/* View Mode Toggle */}
                  <Stack direction="row" spacing={0.5} sx={{ bgcolor: isDark ? '#18181b' : '#f1f5f9', p: 0.5, borderRadius: 2 }}>
                    <IconButton size="small" onClick={() => setViewMode('table')} sx={{ borderRadius: 1.5, bgcolor: viewMode === 'table' ? (isDark ? '#27272a' : '#ffffff') : 'transparent' }}>
                      <List size={15} color={viewMode === 'table' ? brandTeal : undefined} />
                    </IconButton>
                    <IconButton size="small" onClick={() => setViewMode('grid')} sx={{ borderRadius: 1.5, bgcolor: viewMode === 'grid' ? (isDark ? '#27272a' : '#ffffff') : 'transparent' }}>
                      <LayoutGrid size={15} color={viewMode === 'grid' ? brandTeal : undefined} />
                    </IconButton>
                  </Stack>
                </Box>

                <Box sx={{ p: 2, flex: 1, bgcolor: isDark ? '#121212' : '#ffffff' }}>
                  {isLoading && rows.length === 0 && (
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 8 }}>
                      <CircularProgress size={28} />
                    </Box>
                  )}

                  {rows.length === 0 && !isLoading && (
                    <Box sx={{ py: 8, textAlign: 'center' }}>
                      <Monitor size={36} color="#94a3b8" />
                      <Typography variant="subtitle2" sx={{ fontWeight: 600, mt: 1 }}>
                        No SmartBoards found
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        Try adjusting your filters or connect a new device.
                      </Typography>
                    </Box>
                  )}

                  {viewMode === 'table' ? (
                    <Stack spacing={1.25}>
                      {paginatedRows.map((board) => {
                        const online = isOnline(board)
                        const health = getHealthScore(board)
                        const healthColor = getHealthColor(health)
                        return (
                          <Card
                            key={board.id}
                            onClick={() => navigate(`../smartboards/${board.board_id}`)}
                            sx={{
                              p: 1.75,
                              cursor: 'pointer',
                              borderRadius: 2,
                              boxShadow: 'none',
                              border: '1px solid',
                              borderColor: border,
                              bgcolor: isDark ? '#18181b' : '#fafafa',
                              transition: 'all 0.15s ease',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 2,
                              flexWrap: 'wrap',
                              '&:hover': { borderColor: brandTeal, bgcolor: isDark ? '#202024' : '#f1f5f9' },
                            }}
                          >
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flex: { xs: '1 1 100%', sm: 1 }, minWidth: { xs: 0, sm: 180 } }}>
                              <Avatar sx={{ width: 34, height: 34, borderRadius: 1.5, bgcolor: online ? alpha('#10b981', 0.12) : alpha('#71717a', 0.12), color: online ? '#10b981' : '#71717a' }}>
                                <Monitor size={16} />
                              </Avatar>
                              <Box>
                                <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.84rem', color: 'text.primary' }}>
                                  {board.device_name || board.name || board.board_id?.slice(0, 12)}
                                </Typography>
                                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                                  {board.building}{board.room_number ? ` · Room ${board.room_number}` : ''}
                                </Typography>
                              </Box>
                            </Box>

                            <Box sx={{ flex: { xs: '1 1 100%', sm: 1 }, minWidth: { xs: 0, sm: 140 } }}>
                              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                                <Typography variant="caption" sx={{ fontWeight: 500, color: 'text.secondary', fontSize: '0.68rem', textTransform: 'uppercase' }}>Health</Typography>
                                <Typography variant="caption" sx={{ fontWeight: 600, color: healthColor, fontSize: '0.7rem' }}>{health}%</Typography>
                              </Box>
                              <LinearProgress variant="determinate" value={health}
                                sx={{ height: 4, borderRadius: 99, bgcolor: isDark ? alpha('#fff', 0.06) : '#e2e8f0',
                                  '& .MuiLinearProgress-bar': { bgcolor: healthColor, borderRadius: 99 } }} />
                            </Box>

                            <Box sx={{ display: { xs: 'none', sm: 'flex' }, gap: 3, mx: 2 }}>
                              <Box>
                                <Typography variant="caption" sx={{ display: 'block', fontWeight: 500, color: 'text.secondary', fontSize: '0.65rem', textTransform: 'uppercase' }}>CPU</Typography>
                                <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.78rem' }}>{board.cpu_load_percent != null ? `${board.cpu_load_percent}%` : '18%'}</Typography>
                              </Box>
                              <Box>
                                <Typography variant="caption" sx={{ display: 'block', fontWeight: 500, color: 'text.secondary', fontSize: '0.65rem', textTransform: 'uppercase' }}>RAM</Typography>
                                <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.78rem' }}>{board.memory_usage_mb != null ? `${(board.memory_usage_mb / 1024).toFixed(1)}GB` : '2.1GB'}</Typography>
                              </Box>
                            </Box>

                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                              <Chip
                                size="small"
                                label={online ? 'Online' : 'Offline'}
                                sx={{
                                  height: 20,
                                  fontSize: '0.68rem',
                                  fontWeight: 500,
                                  bgcolor: online ? alpha('#10b981', 0.12) : alpha('#71717a', 0.12),
                                  color: online ? '#10b981' : '#71717a',
                                  border: 'none'
                                }}
                              />
                              <IconButton
                                size="small"
                                onClick={(e) => { e.stopPropagation(); navigate('../smartboards/notify', { state: { board_id: board.board_id } }) }}
                                sx={{ color: 'text.secondary', '&:hover': { color: brandTeal } }}
                              >
                                <SendHorizonal size={14} />
                              </IconButton>
                            </Box>
                          </Card>
                        )
                      })}
                    </Stack>
                  ) : (
                    <Grid container spacing={2}>
                      {paginatedRows.map((board) => {
                        const online = isOnline(board)
                        const health = getHealthScore(board)
                        return (
                          <Grid size={{ xs: 12, sm: 6, lg: 4 }} key={board.id}>
                            <Card
                              onClick={() => navigate(`../smartboards/${board.board_id}`)}
                              sx={{
                                p: 2,
                                borderRadius: 2,
                                boxShadow: 'none',
                                border: '1px solid',
                                borderColor: border,
                                bgcolor: isDark ? '#18181b' : '#fafafa',
                                cursor: 'pointer',
                                transition: 'all 0.15s ease',
                                '&:hover': { borderColor: brandTeal, bgcolor: isDark ? '#202024' : '#f1f5f9' },
                              }}
                            >
                              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
                                  <Avatar sx={{ width: 34, height: 34, borderRadius: 1.5, bgcolor: online ? alpha('#10b981', 0.12) : alpha('#71717a', 0.12), color: online ? '#10b981' : '#71717a' }}>
                                    <Monitor size={16} />
                                  </Avatar>
                                  <Box>
                                    <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.84rem' }}>
                                      {board.device_name || board.board_id?.slice(0, 12)}
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                                      {board.building}
                                    </Typography>
                                  </Box>
                                </Box>
                                <Chip
                                  size="small"
                                  label={online ? 'Online' : 'Offline'}
                                  sx={{
                                    height: 18,
                                    fontSize: '0.66rem',
                                    fontWeight: 500,
                                    bgcolor: online ? alpha('#10b981', 0.12) : alpha('#71717a', 0.12),
                                    color: online ? '#10b981' : '#71717a',
                                    border: 'none'
                                  }}
                                />
                              </Box>

                              <Box sx={{ mb: 1.5 }}>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                                  <Typography variant="caption" sx={{ fontWeight: 500, color: 'text.secondary', fontSize: '0.68rem' }}>Health</Typography>
                                  <Typography variant="caption" sx={{ fontWeight: 600, color: getHealthColor(health), fontSize: '0.68rem' }}>{health}%</Typography>
                                </Box>
                                <LinearProgress
                                  variant="determinate"
                                  value={health}
                                  sx={{ height: 4, borderRadius: 99, bgcolor: isDark ? alpha('#fff', 0.06) : '#e2e8f0',
                                    '& .MuiLinearProgress-bar': { bgcolor: getHealthColor(health), borderRadius: 99 } }}
                                />
                              </Box>

                              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 1, p: 1, bgcolor: isDark ? '#121212' : '#ffffff', borderRadius: 1.5, border: `1px solid ${border}`, mb: 1.25 }}>
                                <Box sx={{ textAlign: 'center' }}>
                                  <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary', fontSize: '0.62rem' }}>CPU</Typography>
                                  <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.74rem' }}>{board.cpu_load_percent != null ? `${board.cpu_load_percent}%` : '18%'}</Typography>
                                </Box>
                                <Box sx={{ textAlign: 'center', borderLeft: '1px solid', borderRight: '1px solid', borderColor: border }}>
                                  <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary', fontSize: '0.62rem' }}>RAM</Typography>
                                  <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.74rem' }}>{board.memory_usage_mb != null ? `${(board.memory_usage_mb / 1024).toFixed(1)}GB` : '2.1GB'}</Typography>
                                </Box>
                                <Box sx={{ textAlign: 'center' }}>
                                  <Typography variant="caption" sx={{ display: 'block', color: 'text.secondary', fontSize: '0.62rem' }}>PING</Typography>
                                  <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.74rem' }}>{board.network_latency_ms != null ? `${board.network_latency_ms}ms` : '12ms'}</Typography>
                                </Box>
                              </Box>

                              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center', fontSize: '0.68rem' }}>
                                Last seen: {getRelativeTime(board.last_heartbeat_at)}
                              </Typography>
                            </Card>
                          </Grid>
                        )
                      })}
                    </Grid>
                  )}
                </Box>

                <Box sx={{ borderTop: '1px solid', borderColor: border, bgcolor: headerBg }}>
                  <TablePagination
                    component="div"
                    count={rows.length}
                    page={page}
                    onPageChange={(_, newPage) => setPage(newPage)}
                    rowsPerPage={rowsPerPage}
                    onRowsPerPageChange={(e) => {
                      setRowsPerPage(parseInt(e.target.value, 10))
                      setPage(0)
                    }}
                  />
                </Box>
              </Card>
            </Grid>
          </Grid>

          <AddSmartBoardDialog open={addDialogOpen} onClose={() => setAddDialogOpen(false)} />
        </>
      )}
      </Reveal>

      {activeTab === 'broadcasts' && (
        <Suspense fallback={<TabFallback />}>
          <SmartBoardNotify />
        </Suspense>
      )}

      {activeTab === 'media' && (
        <Suspense fallback={<TabFallback />}>
          <MediaPush />
        </Suspense>
      )}

      {activeTab === 'software' && (
        <Suspense fallback={<TabFallback />}>
          <SmartBoardDownload />
        </Suspense>
      )}

      {activeTab === 'emergency' && (
        <Suspense fallback={<TabFallback />}>
          <EmergencyDispatch />
        </Suspense>
      )}
    </Box>
  )
}

export default SmartBoards
