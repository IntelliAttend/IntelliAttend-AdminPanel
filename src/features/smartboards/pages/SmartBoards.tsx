import React, { useEffect, useMemo, useState } from 'react';
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, TextField, MenuItem,
  Stack, Button, Tooltip, Grid, IconButton, LinearProgress, Avatar, Paper,
} from '@mui/material';
import { DataGrid, type GridColDef, type GridRowParams } from '@mui/x-data-grid';
import {
  Monitor, SendHorizonal, RefreshCw, Building2, WifiOff, Wifi as WifiIcon,
  Activity, Server, CheckCircle, XCircle, Cpu, HardDrive, Wifi, AlertOctagon,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useSmartBoards, type SmartBoardRecord } from '../../../hooks/useApi';

const METRIC_CARDS = [
  { label: 'Total Boards', key: 'total', icon: <Server size={24} />, color: '#1976d2', gradient: 'linear-gradient(135deg, #1976d2 0%, #42a5f5 100%)' },
  { label: 'Online Now', key: 'online', icon: <WifiIcon size={24} />, color: '#2e7d32', gradient: 'linear-gradient(135deg, #2e7d32 0%, #66bb6a 100%)' },
  { label: 'Offline', key: 'offline', icon: <WifiOff size={24} />, color: '#757575', gradient: 'linear-gradient(135deg, #757575 0%, #9e9e9e 100%)' },
  { label: 'Active', key: 'active', icon: <Activity size={24} />, color: '#ed6c02', gradient: 'linear-gradient(135deg, #ed6c02 0%, #ffa726 100%)' },
];

const SmartBoards: React.FC = () => {
  const { data: boards, isLoading, isFetching, error } = useSmartBoards();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [filterBuilding, setFilterBuilding] = useState<string>('All');
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [filterOnline, setFilterOnline] = useState<string>('All');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('table');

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
      const hb = b.last_heartbeat_at ? new Date(b.last_heartbeat_at).getTime() : 0;
      if (hb > 0 && now - hb < 20 * 60 * 1000) {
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
        const hb = b.last_heartbeat_at ? new Date(b.last_heartbeat_at).getTime() : 0;
        if (now - hb > 20 * 60 * 1000) return false;
      }
      if (filterOnline === 'Offline') {
        const hb = b.last_heartbeat_at ? new Date(b.last_heartbeat_at).getTime() : 0;
        if (hb === 0 || now - hb <= 20 * 60 * 1000) return false;
      }
      return true;
    }).map((b) => ({ id: b.board_id, ...b }));
  }, [boards, filterBuilding, filterStatus, filterOnline, now]);

  const isOnline = (b: SmartBoardRecord) => {
    const hb = b.last_heartbeat_at ? new Date(b.last_heartbeat_at).getTime() : 0;
    return hb > 0 && now - hb < 20 * 60 * 1000;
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
    if (score >= 80) return '#2e7d32';
    if (score >= 60) return '#ed6c02';
    if (score >= 40) return '#f57c00';
    return '#d32f2f';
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

  const columns: GridColDef[] = [
    {
      field: 'device_name',
      headerName: 'Device',
      width: 200,
      renderCell: (params) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Avatar sx={{ width: 32, height: 32, bgcolor: isOnline(params.row) ? '#2e7d32' : '#757575', fontSize: 14 }}>
            <Monitor size={16} />
          </Avatar>
          <Box>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {params.value || params.row.name || params.row.board_id?.slice(0, 12)}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {params.row.building} • {params.row.room_number || 'N/A'}
            </Typography>
          </Box>
        </Box>
      )
    },
    {
      field: 'status',
      headerName: 'Status',
      width: 120,
      renderCell: (params) => {
        const online = isOnline(params.row);
        return (
          <Chip
            icon={online ? <CheckCircle size={14} /> : <XCircle size={14} />}
            label={online ? 'Online' : 'Offline'}
            size="small"
            color={online ? 'success' : 'default'}
            variant="outlined"
          />
        );
      }
    },
    {
      field: 'health',
      headerName: 'Health',
      width: 140,
      sortable: false,
      renderCell: (params) => {
        const score = getHealthScore(params.row);
        return (
          <Box sx={{ width: '100%' }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, color: getHealthColor(score) }}>
                {score}%
              </Typography>
            </Box>
            <LinearProgress
              variant="determinate"
              value={score}
              sx={{
                height: 6,
                borderRadius: 3,
                bgcolor: 'rgba(0,0,0,0.08)',
                '& .MuiLinearProgress-bar': { bgcolor: getHealthColor(score), borderRadius: 3 }
              }}
            />
          </Box>
        );
      }
    },
    {
      field: 'last_heartbeat_at',
      headerName: 'Last Seen',
      width: 100,
      renderCell: (params) => (
        <Tooltip title={params.value ? new Date(params.value).toLocaleString() : 'Never'}>
          <Typography variant="body2" color="text.secondary">
            {getRelativeTime(params.value)}
          </Typography>
        </Tooltip>
      )
    },
    {
      field: 'cpu_load_percent',
      headerName: 'CPU',
      width: 80,
      renderCell: (params) => {
        if (params.value == null) return <Typography variant="body2" color="text.secondary">-</Typography>;
        const color = params.value > 80 ? '#d32f2f' : params.value > 60 ? '#ed6c02' : '#2e7d32';
        return (
          <Chip
            label={`${params.value}%`}
            size="small"
            sx={{ bgcolor: `${color}15`, color, fontWeight: 600, border: `1px solid ${color}30` }}
          />
        );
      },
    },
    {
      field: 'memory_usage_mb',
      headerName: 'RAM',
      width: 100,
      renderCell: (params) => {
        if (params.value == null) return <Typography variant="body2" color="text.secondary">-</Typography>;
        const used = (params.value / 1024).toFixed(1);
        const total = params.row.ram_total_gb || params.row.ram_gb || '?';
        return (
          <Tooltip title={`${used} GB used of ${total} GB`}>
            <Typography variant="body2" sx={{ fontWeight: 500 }}>
              {used}/{total} GB
            </Typography>
          </Tooltip>
        );
      },
    },
    {
      field: 'network_latency_ms',
      headerName: 'Latency',
      width: 80,
      renderCell: (params) => {
        if (params.value == null) return <Typography variant="body2" color="text.secondary">-</Typography>;
        const color = params.value > 100 ? '#d32f2f' : params.value > 50 ? '#ed6c02' : '#2e7d32';
        return (
          <Chip
            label={`${params.value}ms`}
            size="small"
            sx={{ bgcolor: `${color}15`, color, fontWeight: 500, border: `1px solid ${color}30` }}
          />
        );
      },
    },
    {
      field: 'actions',
      headerName: '',
      width: 50,
      sortable: false,
      renderCell: (params) => (
        <Tooltip title="Send notification">
          <IconButton size="small" onClick={(e) => { e.stopPropagation(); navigate('../smartboards/notify', { state: { board_id: params.row.board_id } }); }}>
            <SendHorizonal size={16} />
          </IconButton>
        </Tooltip>
      )
    },
  ];

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>SmartBoards</Typography>
          <Typography variant="body1" color="text.secondary">
            {metrics.online} of {metrics.total} boards online • {metrics.active} active
          </Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button
            variant="outlined"
            startIcon={<RefreshCw size={16} className={isFetching ? 'spin' : ''} />}
            onClick={() => queryClient.invalidateQueries({ queryKey: ['admin', 'smartboards'] })}
            disabled={isFetching}
          >
            {isFetching ? 'Refreshing…' : 'Refresh'}
          </Button>
          <Button
            variant="contained"
            color="error"
            startIcon={<AlertOctagon size={18} />}
            onClick={() => navigate('../smartboards/emergency')}
            sx={{ fontWeight: 800 }}
          >
            Emergency Dispatch
          </Button>
          <Button
            variant="contained"
            startIcon={<SendHorizonal size={18} />}
            onClick={() => navigate('../smartboards/notify')}
          >
            Send Notification
          </Button>
        </Stack>
      </Box>

      {error && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          Failed to load SmartBoards. {error?.message || 'Sign in to view data.'}
        </Alert>
      )}

      {/* Metric Cards */}
      <Grid container spacing={2} sx={{ mb: 3 }}>
        {METRIC_CARDS.map((m) => (
          <Grid size={{ xs: 6, sm: 3 }} key={m.key}>
            <Card
              sx={{
                p: 2.5,
                borderRadius: 3,
                background: m.gradient,
                color: 'white',
                position: 'relative',
                overflow: 'hidden',
                '&:hover': { transform: 'translateY(-2px)', boxShadow: 4 },
                transition: 'all 0.2s ease',
              }}
            >
              <Box sx={{ position: 'absolute', top: -10, right: -10, opacity: 0.2 }}>
                {m.icon}
              </Box>
              <Typography variant="h3" sx={{ fontWeight: 800, mb: 0.5 }}>
                {metrics[m.key as keyof typeof metrics]}
              </Typography>
              <Typography variant="body2" sx={{ opacity: 0.9, fontWeight: 500 }}>
                {m.label}
              </Typography>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* Building Overview */}
      {buildingStats.length > 0 && (
        <Card sx={{ mb: 3, p: 2.5, borderRadius: 3 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
            <Building2 size={18} /> Building Overview
          </Typography>
          <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            {buildingStats.map((building) => (
              <Paper
                key={building.name}
                elevation={0}
                sx={{
                  p: 2,
                  borderRadius: 2,
                  border: '1px solid',
                  borderColor: 'divider',
                  minWidth: 140,
                  cursor: 'pointer',
                  '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' },
                  transition: 'all 0.2s',
                }}
                onClick={() => setFilterBuilding(building.name)}
              >
                <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
                  {building.name}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {building.online}/{building.total} online
                </Typography>
                <LinearProgress
                  variant="determinate"
                  value={building.total > 0 ? (building.online / building.total) * 100 : 0}
                  sx={{
                    mt: 1,
                    height: 4,
                    borderRadius: 2,
                    bgcolor: 'rgba(0,0,0,0.08)',
                    '& .MuiLinearProgress-bar': { bgcolor: '#2e7d32', borderRadius: 2 }
                  }}
                />
              </Paper>
            ))}
          </Box>
        </Card>
      )}

      {/* Filters */}
      <Card sx={{ mb: 3, p: 2, borderRadius: 3 }}>
        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap alignItems="center">
          <TextField
            select
            size="small"
            label="Building"
            value={filterBuilding}
            onChange={(e) => setFilterBuilding(e.target.value)}
            sx={{ minWidth: 150 }}
          >
            {buildings.map((d) => (
              <MenuItem key={d} value={d}>{d === 'All' ? 'All Buildings' : d}</MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Status"
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            sx={{ minWidth: 120 }}
          >
            {statuses.map((s) => (
              <MenuItem key={s} value={s}>{s === 'All' ? 'All Statuses' : s}</MenuItem>
            ))}
          </TextField>
          <TextField
            select
            size="small"
            label="Online"
            value={filterOnline}
            onChange={(e) => setFilterOnline(e.target.value)}
            sx={{ minWidth: 110 }}
          >
            <MenuItem value="All">All</MenuItem>
            <MenuItem value="Online">Online</MenuItem>
            <MenuItem value="Offline">Offline</MenuItem>
          </TextField>
          <Box sx={{ flexGrow: 1 }} />
          <Stack direction="row" spacing={1}>
            <Button
              variant={viewMode === 'table' ? 'contained' : 'outlined'}
              size="small"
              onClick={() => setViewMode('table')}
            >
              Table
            </Button>
            <Button
              variant={viewMode === 'grid' ? 'contained' : 'outlined'}
              size="small"
              onClick={() => setViewMode('grid')}
            >
              Grid
            </Button>
          </Stack>
        </Stack>
      </Card>

      {error && !boards && (
        <Alert severity="warning" sx={{ mb: 3 }}>
          Failed to load SmartBoards. {(error as Error)?.message || 'Check your connection.'}
        </Alert>
      )}

      {/* Data Grid */}
      {viewMode === 'table' ? (
        <Card sx={{ height: 600, width: '100%', position: 'relative', borderRadius: 3 }}>
          {isLoading && (
            <Box sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', bgcolor: (t) => t.palette.mode === 'dark' ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.7)', zIndex: 2, borderRadius: 3 }}>
              <CircularProgress size={36} />
            </Box>
          )}
          <DataGrid
            rows={rows}
            columns={columns}
            initialState={{ pagination: { paginationModel: { page: 0, pageSize: 20 } } }}
            pageSizeOptions={[10, 20, 50]}
            disableRowSelectionOnClick
            onRowClick={(params: GridRowParams) => navigate(`../smartboards/${params.row.board_id}`)}
            sx={{
              border: 'none',
              '& .MuiDataGrid-row': { cursor: 'pointer' },
              '& .MuiDataGrid-columnHeaders': { bgcolor: 'rgba(0,0,0,0.02)', borderBottom: '1px solid rgba(0,0,0,0.1)' },
              '& .MuiDataGrid-cell:focus': { outline: 'none' },
            }}
          />
        </Card>
      ) : (
        <Grid container spacing={2}>
          {rows.map((board) => {
            const online = isOnline(board);
            const health = getHealthScore(board);
            return (
              <Grid size={{ xs: 12, sm: 6, md: 4 }} key={board.id}>
                <Card
                  sx={{
                    p: 2.5,
                    borderRadius: 3,
                    cursor: 'pointer',
                    border: '1px solid',
                    borderColor: online ? '#2e7d32' : 'divider',
                    '&:hover': { boxShadow: 4, borderColor: 'primary.main' },
                    transition: 'all 0.2s',
                  }}
                  onClick={() => navigate(`../smartboards/${board.board_id}`)}
                >
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Avatar sx={{ width: 40, height: 40, bgcolor: online ? '#2e7d32' : '#757575' }}>
                        <Monitor size={20} />
                      </Avatar>
                      <Box>
                        <Typography variant="body1" sx={{ fontWeight: 600 }}>
                          {board.device_name || board.board_id?.slice(0, 12)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {board.building} • {board.room_number || 'N/A'}
                        </Typography>
                      </Box>
                    </Box>
                    <Chip
                      icon={online ? <CheckCircle size={14} /> : <XCircle size={14} />}
                      label={online ? 'Online' : 'Offline'}
                      size="small"
                      color={online ? 'success' : 'default'}
                    />
                  </Box>

                  <Box sx={{ mb: 2 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                      <Typography variant="caption" color="text.secondary">Health</Typography>
                      <Typography variant="caption" sx={{ fontWeight: 600, color: getHealthColor(health) }}>
                        {health}%
                      </Typography>
                    </Box>
                    <LinearProgress
                      variant="determinate"
                      value={health}
                      sx={{
                        height: 6,
                        borderRadius: 3,
                        bgcolor: 'rgba(0,0,0,0.08)',
                        '& .MuiLinearProgress-bar': { bgcolor: getHealthColor(health), borderRadius: 3 }
                      }}
                    />
                  </Box>

                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    {board.cpu_load_percent != null && (
                      <Chip icon={<Cpu size={12} />} label={`${board.cpu_load_percent}%`} size="small" variant="outlined" />
                    )}
                    {board.memory_usage_mb != null && (
                      <Chip icon={<HardDrive size={12} />} label={`${(board.memory_usage_mb / 1024).toFixed(1)}GB`} size="small" variant="outlined" />
                    )}
                    {board.network_latency_ms != null && (
                      <Chip icon={<Wifi size={12} />} label={`${board.network_latency_ms}ms`} size="small" variant="outlined" />
                    )}
                  </Stack>

                  <Typography variant="caption" color="text.secondary" sx={{ mt: 1.5, display: 'block' }}>
                    Last seen: {getRelativeTime(board.last_heartbeat_at)}
                  </Typography>
                </Card>
              </Grid>
            );
          })}
        </Grid>
      )}


    </Box>
  );
};

export default SmartBoards;
