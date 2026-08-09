import React, { Suspense, useEffect, useMemo, useState, lazy } from 'react';
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, TextField, MenuItem,
  Stack, Button, Tooltip, Grid, IconButton, LinearProgress, Avatar, Paper,
  TablePagination, CardContent, Tabs, Tab
} from '@mui/material';

import {
  Monitor, SendHorizonal, RefreshCw, Building2,
  WifiOff, Wifi as WifiIcon, Activity, Server,
  Cpu, HardDrive, Plus, Megaphone, Image, Download, AlertTriangle,
} from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useSmartBoards, type SmartBoardRecord } from '../../../hooks/useApi';
import AddSmartBoardDialog from './AddSmartBoardDialog';
import { useTheme } from '@mui/material/styles';

const SmartBoardNotify = lazy(() => import('./SmartBoardNotify'));
const MediaPush = lazy(() => import('../../media-push/pages/MediaPush'));
const SmartBoardDownload = lazy(() => import('./SmartBoardDownload'));
const EmergencyDispatch = lazy(() => import('./EmergencyDispatch'));

const TABS = [
  { key: 'overview',   label: 'Overview',   icon: <Monitor size={16} /> },
  { key: 'broadcasts', label: 'Broadcasts', icon: <Megaphone size={16} /> },
  { key: 'media',      label: 'Media Push', icon: <Image size={16} /> },
  { key: 'software',   label: 'Software',   icon: <Download size={16} /> },
  { key: 'emergency',  label: 'Emergency',  icon: <AlertTriangle size={16} /> },
] as const;

type TabKey = typeof TABS[number]['key'];

const TabFallback = () => (
  <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
    <CircularProgress size={28} />
  </Box>
);

const SmartBoards: React.FC = () => {
  const theme = useTheme();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = (searchParams.get('tab') as TabKey) || 'overview';
  const [activeTab, setActiveTab] = useState<TabKey>(initialTab);

  const handleTabChange = (_: React.SyntheticEvent, newValue: TabKey) => {
    setActiveTab(newValue);
    setSearchParams({ tab: newValue }, { replace: true });
  };
  const { data: boards, isLoading, isFetching, error } = useSmartBoards();

  const METRIC_CARDS = [
    { label: 'Total Boards', key: 'total', icon: <Server size={20} />, color: theme.palette.primary.main, bg: theme.palette.primary.light },
    { label: 'Online', key: 'online', icon: <WifiIcon size={20} />, color: theme.palette.success.main, bg: '#F0FDF4' },
    { label: 'Offline', key: 'offline', icon: <WifiOff size={20} />, color: '#78716C', bg: '#F5F5F4' },
    { label: 'Active', key: 'active', icon: <Activity size={20} />, color: '#F59E0B', bg: '#FFFBEB' },
  ];
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [filterBuilding, setFilterBuilding] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [filterOnline, setFilterOnline] = useState<string>('All');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('table');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);
  const [addDialogOpen, setAddDialogOpen] = useState(false);

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const buildings = useMemo(() => {
    const set = new Set<string>();
    boards?.forEach((b) => { if (b.building) set.add(b.building); });
    return ['All', ...Array.from(set).sort()];
  }, [boards]);

  const statuses = useMemo(() => {
    const set = new Set<string>();
    boards?.forEach((b) => { if (b.status) set.add(b.status); });
    return ['All', ...Array.from(set).sort()];
  }, [boards]);

  const metrics = useMemo(() => {
    if (!boards) return { total: 0, online: 0, offline: 0, active: 0 };
    const online = boards.filter((b) => {
      if (b.live !== undefined) return b.live;
      const hb = b.last_heartbeat_at ? new Date(b.last_heartbeat_at).getTime() : 0;
      return hb > 0 && now - hb < 20 * 60 * 1000;
    }).length;
    return {
      total: boards.length,
      online,
      offline: boards.length - online,
      active: boards.filter((b) => b.status === 'active').length,
    };
  }, [boards, now]);

  const buildingStats = useMemo(() => {
    if (!boards) return [];
    const stats: Record<string, { total: number; online: number }> = {};
    boards.forEach((b) => {
      const building = b.building || 'Unknown';
      if (!stats[building]) stats[building] = { total: 0, online: 0 };
      stats[building].total++;
      const isOnline = b.live !== undefined ? b.live : (
        b.last_heartbeat_at ? (now - new Date(b.last_heartbeat_at).getTime() < 20 * 60 * 1000) : false
      );
      if (isOnline) {
        stats[building].online++;
      }
    });
    return Object.entries(stats)
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.total - a.total);
  }, [boards, now]);

  const rows = useMemo(() => {
    return (boards || []).filter((b) => {
      if (filterBuilding !== 'All' && b.building !== filterBuilding) return false;
      if (filterStatus !== 'All' && b.status !== filterStatus) return false;
      if (filterOnline === 'Online') {
        const isOnline = b.live !== undefined ? b.live : (
          b.last_heartbeat_at ? (now - new Date(b.last_heartbeat_at).getTime() < 20 * 60 * 1000) : false
        );
        if (!isOnline) return false;
      }
      if (filterOnline === 'Offline') {
        const isOnline = b.live !== undefined ? b.live : (
          b.last_heartbeat_at ? (now - new Date(b.last_heartbeat_at).getTime() < 20 * 60 * 1000) : false
        );
        if (isOnline) return false;
      }
      return true;
    }).map((b) => ({ id: b.board_id, ...b }));
  }, [boards, filterBuilding, filterStatus, filterOnline, now]);

  const paginatedRows = useMemo(() => {
    return rows.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);
  }, [rows, page, rowsPerPage]);

  const isOnline = (b: SmartBoardRecord) => {
    const hb = b.last_heartbeat_at ? new Date(b.last_heartbeat_at).getTime() : 0;
    const heartbeatFresh = hb > 0 && now - hb < 30 * 60 * 1000;
    if (b.live !== undefined) return b.live || heartbeatFresh;
    return heartbeatFresh;
  };

  const getHealthScore = (b: SmartBoardRecord) => {
    let score = 0;
    if (isOnline(b)) score += 40;
    if (b.status === 'active') score += 20;
    if (b.cpu_load_percent != null && b.cpu_load_percent < 80) score += 15;
    if (b.memory_usage_mb != null && b.ram_total_gb && (b.memory_usage_mb / 1024) < b.ram_total_gb * 0.85) score += 15;
    if (b.network_latency_ms != null && b.network_latency_ms < 100) score += 10;
    return score;
  };

  const getHealthColor = (score: number) => {
    if (score >= 80) return '#16A34A';
    if (score >= 60) return '#F59E0B';
    if (score >= 40) return '#EA580C';
    return '#DC2626';
  };

  const getRelativeTime = (timestamp: string | null) => {
    if (!timestamp) return 'Never';
    const diff = now - new Date(timestamp).getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.floor(hours / 24);
    return `${days}d ago`;
  };

  const ValueBadge = ({ value, thresholds: { warn, crit }, suffix }: { value: number; thresholds: { warn: number; crit: number }; suffix: string }) => {
    const color = value >= crit ? '#DC2626' : value >= warn ? '#F59E0B' : '#16A34A';
    return (
      <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, px: 0.75, py: 0.25, borderRadius: 0.75, bgcolor: `${color}0D` }}>
        <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.72rem', lineHeight: 1.4, color }}>
          {value}{suffix}
        </Typography>
      </Box>
    );
  };

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
            SmartBoards
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
            <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
              <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: metrics.online > 0 ? '#16A34A' : '#A8A29E', display: 'inline-block' }} />
              {metrics.online}/{metrics.total} online
            </Box>
            <Box component="span" sx={{ mx: 1, color: '#D4D4D4' }}>&bull;</Box>
            {metrics.active} active now
          </Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button
            variant="text"
            size="small"
            startIcon={<RefreshCw size={14} className={isFetching ? 'spin' : ''} />}
            onClick={() => queryClient.invalidateQueries({ queryKey: ['admin', 'smartboards'] })}
            disabled={isFetching}
            sx={{ color: 'text.secondary' }}
          >
            {isFetching ? 'Refreshing...' : 'Refresh'}
          </Button>
          <Button
            variant="contained"
            color="primary"
            onClick={() => setAddDialogOpen(true)}
            startIcon={<Plus size={16} />}
            sx={{ borderRadius: 2, fontWeight: 700, boxShadow: 'none' }}
          >
            Add Board
          </Button>
          <IconButton
            onClick={() => navigate('../smartboards/notify')}
            color="primary"
            sx={{ borderRadius: 2 }}
          >
            <SendHorizonal size={18} />
          </IconButton>
        </Stack>
      </Box>

      {/* Tabs */}
      <Tabs
        value={activeTab}
        onChange={handleTabChange}
        sx={{
          mb: 3,
          borderBottom: '1px solid',
          borderColor: 'divider',
          '& .MuiTab-root': { textTransform: 'none', fontWeight: 600, fontSize: '0.85rem', minHeight: 44 },
          '& .MuiTabs-indicator': { height: 2.5, borderRadius: 1.5 },
        }}
      >
        {TABS.map((tab) => (
          <Tab key={tab.key} value={tab.key} label={tab.label} icon={tab.icon} iconPosition="start" />
        ))}
      </Tabs>

      {activeTab === 'overview' && (
        <>
          {error && (
            <Alert severity="warning" sx={{ mb: 2.5, borderRadius: 2 }}>
              Failed to load SmartBoards. {error?.message || 'Sign in to view data.'}
            </Alert>
          )}

          {/* Metric bar */}
      <Box sx={{ display: 'flex', gap: 1.5, mb: 3, flexWrap: 'wrap' }}>
        {METRIC_CARDS.map((m) => (
          <Paper
            key={m.key}
            variant="outlined"
            sx={{
              display: 'flex', alignItems: 'center', gap: 1.5,
              px: 2, py: 1.5, borderRadius: 2,
              minWidth: 140, flex: { xs: '1 1 calc(50% - 8px)', sm: '0 1 auto' },
            }}
          >
            <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: m.bg, color: m.color, display: 'flex' }}>
              {m.icon}
            </Box>
            <Box>
              <Typography variant="h5" sx={{ fontWeight: 800, lineHeight: 1.2 }}>
                {metrics[m.key as keyof typeof metrics]}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', fontWeight: 500 }}>
                {m.label}
              </Typography>
            </Box>
          </Paper>
        ))}
      </Box>

      {/* Building Overview */}
      {buildingStats.length > 0 && (
        <Card sx={{ mb: 2.5, borderRadius: 2 }} variant="outlined">
          <Box sx={{ px: 2.5, py: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
              <Building2 size={15} color="#78716C" />
              <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.secondary', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Buildings
              </Typography>
            </Box>
            <Box sx={{ border: '1px solid', borderColor: '#E5E5E5', borderRadius: 1.5, overflow: 'hidden' }}>
              {buildingStats.map((building, idx) => {
                const pct = building.total > 0 ? Math.round((building.online / building.total) * 100) : 0;
                const isSelected = filterBuilding === building.name;
                return (
                  <Box
                    key={building.name}
                    onClick={() => setFilterBuilding(building.name)}
                    sx={{
                      display: 'flex', alignItems: 'center', gap: 2, cursor: 'pointer', px: 2, py: 1.25,
                      borderBottom: idx < buildingStats.length - 1 ? '1px solid #F0F0F0' : 'none',
                      bgcolor: isSelected ? '#EEF2FF' : 'transparent',
                      transition: 'all 0.1s',
                      '&:hover': { bgcolor: isSelected ? '#EEF2FF' : '#F8FAFC' },
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flex: 1, minWidth: 0 }}>
                      <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: building.online > 0 ? '#16A34A' : '#A8A29E', flexShrink: 0 }} />
                      <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem', color: isSelected ? '#4338CA' : 'text.primary' }}>
                        {building.name}
                      </Typography>
                    </Box>
                    <Typography variant="caption" sx={{ fontWeight: 500, color: '#78716C', whiteSpace: 'nowrap' }}>
                      {building.online}/{building.total} online
                    </Typography>
                    <Box sx={{ width: 80 }}>
                      <Box sx={{ height: 4, borderRadius: 2, bgcolor: '#F0F0F0', overflow: 'hidden' }}>
                        <Box sx={{ height: '100%', width: `${pct}%`, borderRadius: 2, bgcolor: building.online === building.total ? '#16A34A' : building.online > 0 ? '#F59E0B' : '#D4D4D4', transition: 'width 0.3s' }} />
                      </Box>
                    </Box>
                    <Box sx={{ width: 36, textAlign: 'right' }}>
                      <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.72rem', color: building.online === building.total ? '#16A34A' : building.online > 0 ? '#F59E0B' : '#A8A29E' }}>
                        {pct}%
                      </Typography>
                    </Box>
                  </Box>
                );
              })}
            </Box>
          </Box>
        </Card>
      )}

      {/* Filters + View toggle */}
      <Paper variant="outlined" sx={{ mb: 2, p: 1.5, borderRadius: 2 }}>
        <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap alignItems="center">
          <TextField select size="small" label="Building" value={filterBuilding}
            onChange={e => setFilterBuilding(e.target.value)} sx={{ minWidth: 130 }}>
            {buildings.map(d => <MenuItem key={d} value={d}>{d === 'All' ? 'All Buildings' : d}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="Status" value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)} sx={{ minWidth: 110 }}>
            {statuses.map(s => <MenuItem key={s} value={s}>{s === 'All' ? 'All Statuses' : s}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="Online" value={filterOnline}
            onChange={e => setFilterOnline(e.target.value)} sx={{ minWidth: 100 }}>
            <MenuItem value="All">All</MenuItem>
            <MenuItem value="Online">Online</MenuItem>
            <MenuItem value="Offline">Offline</MenuItem>
          </TextField>
          <Box sx={{ flexGrow: 1 }} />
          <Stack direction="row" spacing={0.5}>
            {(['table', 'grid'] as const).map(mode => (
              <Button
                key={mode}
                variant={viewMode === mode ? 'contained' : 'text'}
                size="small"
                onClick={() => setViewMode(mode)}
                color="primary"
                sx={{
                  minWidth: 56, px: 1.5, borderRadius: 1.5,
                  textTransform: 'capitalize', fontWeight: 600, fontSize: '0.75rem',
                }}
              >
                {mode}
              </Button>
            ))}
          </Stack>
        </Stack>
      </Paper>

      {error && !boards && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          Failed to load SmartBoards. {(error as Error)?.message || 'Check your connection.'}
        </Alert>
      )}

      {/* Board List */}
      {viewMode === 'table' ? (
        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
          {isLoading && rows.length === 0 && (
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 8 }}>
              <CircularProgress size={28} />
            </Box>
          )}

          {rows.length === 0 && !isLoading && (
            <Box sx={{ py: 8, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">No boards match the current filters</Typography>
            </Box>
          )}

          <Box sx={{ py: 1 }}>
            {paginatedRows.map((board, idx) => {
              const online = isOnline(board);
              const health = getHealthScore(board);
              const healthColor = getHealthColor(health);
              return (
                <Box
                  key={board.id}
                  onClick={() => navigate(`../smartboards/${board.board_id}`)}
                  sx={{
                    mx: 1.5, mb: idx < rows.length - 1 ? 1 : 0, p: 2, cursor: 'pointer', borderRadius: 1.5,
                    border: '1px solid', borderColor: '#E5E5E5',
                    transition: 'all 0.12s',
                    '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' },
                  }}
                >
                  {/* Top row: icon + name/location + status */}
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 1.5 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, overflow: 'hidden', minWidth: 0 }}>
                      <Avatar sx={{ width: 32, height: 32, bgcolor: online ? '#DCFCE7' : '#F5F5F4', color: online ? '#16A34A' : '#A8A29E', flexShrink: 0 }}>
                        <Monitor size={16} />
                      </Avatar>
                      <Box sx={{ overflow: 'hidden' }}>
                        <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.85rem', lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {board.device_name || board.name || board.board_id?.slice(0, 12)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {board.building}{board.room_number ? ` \u2022 ${board.room_number}` : ''}
                        </Typography>
                      </Box>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexShrink: 0, ml: 1 }}>
                      {!board.is_active && (
                        <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.65rem', color: '#DC2626', bgcolor: '#FEF2F2', px: 0.75, py: 0.25, borderRadius: 0.75 }}>
                          DISABLED
                        </Typography>
                      )}
                      <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: online ? '#16A34A' : '#A8A29E', flexShrink: 0,
                        boxShadow: online ? '0 0 0 3px rgba(22,163,74,0.12)' : 'none' }} />
                      <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.72rem', color: online ? '#15803D' : '#78716C' }}>
                        {online ? 'Online' : 'Offline'}
                      </Typography>
                    </Box>
                  </Box>

                  {/* Detail rows */}
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                    {/* Health */}
                    <Box sx={{ flex: 1, minWidth: 140 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.25 }}>
                        <Typography variant="caption" sx={{ fontSize: '0.65rem', color: '#A8A29E', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.3 }}>Health</Typography>
                        <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.72rem', color: healthColor }}>{health}%</Typography>
                      </Box>
                      <LinearProgress variant="determinate" value={health}
                        sx={{ height: 4, borderRadius: 1.5, bgcolor: '#F0F0F0',
                          '& .MuiLinearProgress-bar': { bgcolor: healthColor, borderRadius: 1.5, transition: 'none' } }} />
                    </Box>

                    {/* CPU */}
                    <Box sx={{ minWidth: 70 }}>
                      <Typography variant="caption" sx={{ fontSize: '0.65rem', color: '#A8A29E', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.3, display: 'block', mb: 0.25 }}>CPU</Typography>
                      {board.cpu_load_percent != null ? (
                        <ValueBadge value={board.cpu_load_percent} thresholds={{ warn: 60, crit: 80 }} suffix="%" />
                      ) : (
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>-</Typography>
                      )}
                    </Box>

                    {/* RAM */}
                    <Box sx={{ minWidth: 80 }}>
                      <Typography variant="caption" sx={{ fontSize: '0.65rem', color: '#A8A29E', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.3, display: 'block', mb: 0.25 }}>RAM</Typography>
                      {board.memory_usage_mb != null ? (
                        (() => {
                          const used = (board.memory_usage_mb / 1024).toFixed(1);
                          const total = board.ram_total_gb || board.ram_gb || '?';
                          const pct = total !== '?' ? (parseFloat(used) / parseFloat(String(total))) * 100 : 0;
                          const color = pct >= 85 ? '#DC2626' : pct >= 70 ? '#F59E0B' : '#57534E';
                          return (
                            <Tooltip title={`${used} GB / ${total} GB`}>
                              <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.72rem', color, whiteSpace: 'nowrap' }}>{used}/{total}</Typography>
                            </Tooltip>
                          );
                        })()
                      ) : (
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>-</Typography>
                      )}
                    </Box>

                    {/* Latency */}
                    <Box sx={{ minWidth: 70 }}>
                      <Typography variant="caption" sx={{ fontSize: '0.65rem', color: '#A8A29E', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.3, display: 'block', mb: 0.25 }}>Latency</Typography>
                      {board.network_latency_ms != null ? (
                        <ValueBadge value={board.network_latency_ms} thresholds={{ warn: 50, crit: 100 }} suffix="ms" />
                      ) : (
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>-</Typography>
                      )}
                    </Box>

                    {/* Last Seen */}
                    <Box sx={{ minWidth: 80, ml: 'auto', textAlign: 'right' }}>
                      <Typography variant="caption" sx={{ fontSize: '0.65rem', color: '#A8A29E', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.3, display: 'block', mb: 0.25 }}>Last Seen</Typography>
                      <Tooltip title={board.last_heartbeat_at ? new Date(board.last_heartbeat_at).toLocaleString() : 'Never'}>
                        <Typography variant="caption" sx={{ fontWeight: 500, fontSize: '0.72rem', color: online ? '#57534E' : '#A8A29E' }}>
                          {getRelativeTime(board.last_heartbeat_at)}
                        </Typography>
                      </Tooltip>
                    </Box>

                    {/* Notify button */}
                    <IconButton size="small" sx={{ opacity: 0.3, '&:hover': { opacity: 0.8, bgcolor: 'rgba(99,102,241,0.08)' } }}
                      onClick={(e) => { e.stopPropagation(); navigate('../smartboards/notify', { state: { board_id: board.board_id } }); }}>
                      <SendHorizonal size={14} />
                    </IconButton>
                  </Box>
                </Box>
              );
            })}
          </Box>
          <TablePagination
            component="div"
            count={rows.length}
            page={page}
            onPageChange={(_, newPage) => setPage(newPage)}
            rowsPerPage={rowsPerPage}
            onRowsPerPageChange={(e) => {
              setRowsPerPage(parseInt(e.target.value, 10));
              setPage(0);
            }}
            sx={{ borderTop: '1px solid #E5E5E5' }}
          />
        </Paper>
      ) : (
        <Grid container spacing={2}>
          {rows.map((board) => {
            const online = isOnline(board);
            const health = getHealthScore(board);
            return (
              <Grid size={{ xs: 12, sm: 6, md: 4 }} key={board.id}>
                <Card
                  sx={{
                    borderRadius: 2, cursor: 'pointer',
                    border: '1px solid', borderColor: 'divider',
                    transition: 'all 0.15s',
                    '&:hover': { borderColor: 'primary.main', boxShadow: '0 4px 12px rgba(20,184,166,0.15)' },
                  }}
                  onClick={() => navigate(`../smartboards/${board.board_id}`)}
                >
                  <CardContent sx={{ p: 2, '&:last-child': { pb: 2 } }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Avatar sx={{ width: 36, height: 36, bgcolor: online ? '#DCFCE7' : '#F5F5F4', color: online ? '#16A34A' : '#A8A29E' }}>
                          <Monitor size={18} />
                        </Avatar>
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
                            {board.device_name || board.board_id?.slice(0, 12)}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                            {board.building}{board.room_number ? ` \u2022 ${board.room_number}` : ''}
                          </Typography>
                        </Box>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        {!board.is_active && (
                          <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.6rem', color: '#DC2626', bgcolor: '#FEF2F2', px: 0.5, py: 0.15, borderRadius: 0.5 }}>
                            DISABLED
                          </Typography>
                        )}
                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: online ? '#16A34A' : '#A8A29E', flexShrink: 0, mt: 0.5 }} />
                      </Box>
                    </Box>

                    <Box sx={{ mb: 1.5 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.25 }}>
                        <Typography variant="caption" color="text.secondary">Health</Typography>
                        <Typography variant="caption" sx={{ fontWeight: 700, color: getHealthColor(health) }}>
                          {health}%
                        </Typography>
                      </Box>
                      <LinearProgress
                        variant="determinate"
                        value={health}
                        sx={{ height: 4, borderRadius: 2, bgcolor: '#F0F0F0',
                          '& .MuiLinearProgress-bar': { bgcolor: getHealthColor(health), borderRadius: 2 } }}
                      />
                    </Box>

                    <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
                      {board.cpu_load_percent != null && (
                        <Chip icon={<Cpu size={11} />} label={`${board.cpu_load_percent}%`} size="small" sx={{ height: 22, fontSize: '0.65rem', fontWeight: 600 }} />
                      )}
                      {board.memory_usage_mb != null && (
                        <Chip icon={<HardDrive size={11} />} label={`${(board.memory_usage_mb / 1024).toFixed(1)}GB`} size="small" sx={{ height: 22, fontSize: '0.65rem', fontWeight: 600 }} />
                      )}
                      {board.network_latency_ms != null && (
                        <Chip icon={<WifiIcon size={11} />} label={`${board.network_latency_ms}ms`} size="small" sx={{ height: 22, fontSize: '0.65rem', fontWeight: 600 }} />
                      )}
                    </Stack>

                    <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block', fontSize: '0.65rem' }}>
                      Last seen: {getRelativeTime(board.last_heartbeat_at)}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}

      <AddSmartBoardDialog open={addDialogOpen} onClose={() => setAddDialogOpen(false)} />
        </>
      )}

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
  );
};

export default SmartBoards;
