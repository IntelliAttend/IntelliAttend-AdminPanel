import React, { useEffect, useMemo, useState } from 'react';
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, TextField, MenuItem,
  Stack, Button, Tooltip, IconButton, LinearProgress, Avatar, Paper,
  TablePagination, CardContent
} from '@mui/material';
import {
  BookOpen, RefreshCw, Building2, Users, Clock, Calendar,
  CheckCircle2, XCircle, AlertTriangle, Hourglass,
} from 'lucide-react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useSessions, type SessionRecord } from '../hooks/useApi';
import { useTheme } from '@mui/material/styles';

const STATUS_CONFIG: Record<string, { color: string; bg: string; icon: React.ReactNode }> = {
  active:    { color: '#16A34A', bg: '#F0FDF4', icon: <CheckCircle2 size={14} /> },
  completed: { color: '#78716C', bg: '#F5F5F4', icon: <CheckCircle2 size={14} /> },
  scheduled: { color: '#0891B2', bg: '#ECFEFF', icon: <Hourglass size={14} /> },
  igniting:  { color: '#F59E0B', bg: '#FFFBEB', icon: <AlertTriangle size={14} /> },
};

const getStatusConfig = (status: string) =>
  STATUS_CONFIG[status.toLowerCase()] || { color: '#78716C', bg: '#F5F5F4', icon: <Clock size={14} /> };

const Sessions: React.FC = () => {
  const theme = useTheme();
  const { data: sessions, isLoading, isFetching, error, refetch } = useSessions(200);
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [filterType, setFilterType] = useState<string>('All');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(20);

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const statuses = useMemo(() => {
    const set = new Set<string>();
    sessions?.forEach((s) => { if (s.status) set.add(s.status); });
    return ['All', ...Array.from(set).sort()];
  }, [sessions]);

  const types = useMemo(() => {
    const set = new Set<string>();
    sessions?.forEach((s) => { if (s.session_type) set.add(s.session_type); });
    return ['All', ...Array.from(set).sort()];
  }, [sessions]);

  const metrics = useMemo(() => {
    if (!sessions) return { total: 0, active: 0, completed: 0, scheduled: 0 };
    return {
      total: sessions.length,
      active: sessions.filter((s) => s.status === 'active').length,
      completed: sessions.filter((s) => s.status === 'completed').length,
      scheduled: sessions.filter((s) => s.status === 'scheduled').length,
    };
  }, [sessions]);

  const buildingStats = useMemo(() => {
    if (!sessions) return [];
    const stats: Record<string, { total: number; active: number }> = {};
    sessions.forEach((s) => {
      const building = s.room_id || 'Unassigned';
      if (!stats[building]) stats[building] = { total: 0, active: 0 };
      stats[building].total++;
      if (s.status === 'active') stats[building].active++;
    });
    return Object.entries(stats)
      .map(([name, data]) => ({ name, ...data }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 8);
  }, [sessions]);

  const rows = useMemo(() => {
    return (sessions || []).filter((s) => {
      if (filterStatus !== 'All' && s.status !== filterStatus) return false;
      if (filterType !== 'All' && s.session_type !== filterType) return false;
      return true;
    });
  }, [sessions, filterStatus, filterType]);

  const paginatedRows = useMemo(() => {
    return rows.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage);
  }, [rows, page, rowsPerPage]);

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

  const METRIC_CARDS = [
    { label: 'Total', key: 'total', icon: <BookOpen size={20} />, color: theme.palette.primary.main, bg: theme.palette.primary.light },
    { label: 'Active', key: 'active', icon: <CheckCircle2 size={20} />, color: '#16A34A', bg: '#F0FDF4' },
    { label: 'Completed', key: 'completed', icon: <Users size={20} />, color: '#78716C', bg: '#F5F5F4' },
    { label: 'Scheduled', key: 'scheduled', icon: <Calendar size={20} />, color: '#0891B2', bg: '#ECFEFF' },
  ];

  const basePath = location.pathname.replace(/\/sessions\/?$/, '');

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
            Sessions
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
            <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
              <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: metrics.active > 0 ? '#16A34A' : '#A8A29E', display: 'inline-block' }} />
              {metrics.active} active now
            </Box>
            <Box component="span" sx={{ mx: 1, color: '#D4D4D4' }}>&bull;</Box>
            {metrics.total} total sessions
          </Typography>
        </Box>
        <Button
          variant="text"
          size="small"
          startIcon={<RefreshCw size={14} className={isFetching ? 'spin' : ''} />}
          onClick={() => queryClient.invalidateQueries({ queryKey: ['admin', 'sessions'] })}
          disabled={isFetching}
          sx={{ color: 'text.secondary' }}
        >
          {isFetching ? 'Refreshing...' : 'Refresh'}
        </Button>
      </Box>

      {error && (
        <Alert severity="warning" sx={{ mb: 2.5, borderRadius: 2 }}>
          Failed to load sessions. {(error as Error)?.message || 'Sign in to view data.'}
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
              cursor: m.key !== 'total' ? 'pointer' : 'default',
              transition: 'all 0.12s',
              '&:hover': m.key !== 'total' ? { borderColor: 'primary.main', bgcolor: 'action.hover' } : {},
            }}
            onClick={() => {
              if (m.key === 'active') setFilterStatus('active');
              else if (m.key === 'completed') setFilterStatus('completed');
              else if (m.key === 'scheduled') setFilterStatus('scheduled');
              else setFilterStatus('All');
              setPage(0);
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

      {/* Building / Room Overview */}
      {buildingStats.length > 0 && (
        <Card sx={{ mb: 2.5, borderRadius: 2 }} variant="outlined">
          <Box sx={{ px: 2.5, py: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
              <Building2 size={15} color="#78716C" />
              <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.secondary', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Rooms
              </Typography>
            </Box>
            <Box sx={{ border: '1px solid', borderColor: '#E5E5E5', borderRadius: 1.5, overflow: 'hidden' }}>
              {buildingStats.map((room, idx) => {
                const pct = room.total > 0 ? Math.round((room.active / room.total) * 100) : 0;
                return (
                  <Box
                    key={room.name}
                    sx={{
                      display: 'flex', alignItems: 'center', gap: 2, px: 2, py: 1.25,
                      borderBottom: idx < buildingStats.length - 1 ? '1px solid #F0F0F0' : 'none',
                      transition: 'all 0.1s',
                      '&:hover': { bgcolor: '#F8FAFC' },
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flex: 1, minWidth: 0 }}>
                      <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: room.active > 0 ? '#16A34A' : '#A8A29E', flexShrink: 0 }} />
                      <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {room.name}
                      </Typography>
                    </Box>
                    <Typography variant="caption" sx={{ fontWeight: 500, color: '#78716C', whiteSpace: 'nowrap' }}>
                      {room.active}/{room.total} active
                    </Typography>
                    <Box sx={{ width: 80 }}>
                      <Box sx={{ height: 4, borderRadius: 2, bgcolor: '#F0F0F0', overflow: 'hidden' }}>
                        <Box sx={{ height: '100%', width: `${pct}%`, borderRadius: 2, bgcolor: room.active === room.total ? '#16A34A' : room.active > 0 ? '#F59E0B' : '#D4D4D4', transition: 'width 0.3s' }} />
                      </Box>
                    </Box>
                    <Box sx={{ width: 36, textAlign: 'right' }}>
                      <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.72rem', color: room.active > 0 ? '#16A34A' : '#A8A29E' }}>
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

      {/* Filters */}
      <Paper variant="outlined" sx={{ mb: 2, p: 1.5, borderRadius: 2 }}>
        <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap alignItems="center">
          <TextField select size="small" label="Status" value={filterStatus}
            onChange={(e) => { setFilterStatus(e.target.value); setPage(0); }} sx={{ minWidth: 130 }}>
            {statuses.map((s) => <MenuItem key={s} value={s}>{s === 'All' ? 'All Statuses' : s}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="Type" value={filterType}
            onChange={(e) => { setFilterType(e.target.value); setPage(0); }} sx={{ minWidth: 130 }}>
            {types.map((t) => <MenuItem key={t} value={t}>{t === 'All' ? 'All Types' : t}</MenuItem>)}
          </TextField>
          {filterStatus !== 'All' && (
            <Button size="small" onClick={() => { setFilterStatus('All'); setPage(0); }} sx={{ textTransform: 'none', color: 'text.secondary' }}>
              Clear filters
            </Button>
          )}
        </Stack>
      </Paper>

      {/* Session Cards */}
      <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
        {isLoading && rows.length === 0 && (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 8 }}>
            <CircularProgress size={28} />
          </Box>
        )}

        {rows.length === 0 && !isLoading && (
          <Box sx={{ py: 8, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">No sessions match the current filters</Typography>
          </Box>
        )}

        <Box sx={{ py: 1 }}>
          {paginatedRows.map((session, idx) => {
            const statusCfg = getStatusConfig(session.status);
            return (
              <Box
                key={session.id}
                onClick={() => navigate(`${basePath}/sessions/${session.id}`)}
                sx={{
                  mx: 1.5, mb: idx < paginatedRows.length - 1 ? 1 : 0, p: 2, cursor: 'pointer', borderRadius: 1.5,
                  border: '1px solid', borderColor: '#E5E5E5',
                  transition: 'all 0.12s',
                  '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' },
                }}
              >
                {/* Top row: icon + subject + status */}
                <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 1.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, overflow: 'hidden', minWidth: 0 }}>
                    <Avatar sx={{ width: 32, height: 32, bgcolor: statusCfg.bg, color: statusCfg.color, flexShrink: 0 }}>
                      <BookOpen size={16} />
                    </Avatar>
                    <Box sx={{ overflow: 'hidden' }}>
                      <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.85rem', lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {session.subject_name || session.course_code || 'Untitled Session'}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', lineHeight: 1.3 }}>
                        {session.section_id}{session.session_type ? ` \u2022 ${session.session_type}` : ''}
                      </Typography>
                    </Box>
                  </Box>
                  <Chip
                    icon={statusCfg.icon as React.ReactNode}
                    label={session.status}
                    size="small"
                    sx={{
                      textTransform: 'capitalize', fontWeight: 600, fontSize: '0.7rem',
                      bgcolor: statusCfg.bg, color: statusCfg.color, border: `1px solid ${statusCfg.color}20`,
                      '& .MuiChip-icon': { color: statusCfg.color },
                    }}
                  />
                </Box>

                {/* Detail rows */}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                  {/* Faculty */}
                  <Box sx={{ minWidth: 100 }}>
                    <Typography variant="caption" sx={{ fontSize: '0.65rem', color: '#A8A29E', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.3, display: 'block', mb: 0.25 }}>Faculty</Typography>
                    <Tooltip title={session.faculty_id || ''}>
                      <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.72rem', color: '#57534E', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', display: 'block', maxWidth: 120 }}>
                        {session.faculty_id || '-'}
                      </Typography>
                    </Tooltip>
                  </Box>

                  {/* Room */}
                  <Box sx={{ minWidth: 70 }}>
                    <Typography variant="caption" sx={{ fontSize: '0.65rem', color: '#A8A29E', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.3, display: 'block', mb: 0.25 }}>Room</Typography>
                    <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.72rem', color: '#57534E' }}>
                      {session.room_id || '-'}
                    </Typography>
                  </Box>

                  {/* Attendance */}
                  <Box sx={{ minWidth: 80 }}>
                    <Typography variant="caption" sx={{ fontSize: '0.65rem', color: '#A8A29E', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.3, display: 'block', mb: 0.25 }}>Present</Typography>
                    <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.72rem', color: session.present_count && session.present_count > 0 ? '#16A34A' : '#A8A29E' }}>
                      {session.present_count ?? 0}
                    </Typography>
                  </Box>

                  {/* Time */}
                  <Box sx={{ minWidth: 80, ml: 'auto', textAlign: 'right' }}>
                    <Typography variant="caption" sx={{ fontSize: '0.65rem', color: '#A8A29E', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.3, display: 'block', mb: 0.25 }}>Started</Typography>
                    <Tooltip title={session.started_at ? new Date(session.started_at).toLocaleString() : session.created_at ? new Date(session.created_at).toLocaleString() : 'Unknown'}>
                      <Typography variant="caption" sx={{ fontWeight: 500, fontSize: '0.72rem', color: '#78716C' }}>
                        {getRelativeTime(session.started_at || session.created_at)}
                      </Typography>
                    </Tooltip>
                  </Box>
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
    </Box>
  );
};

export default Sessions;
