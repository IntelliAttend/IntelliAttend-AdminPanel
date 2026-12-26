import React, { useEffect, useState, useMemo } from 'react';
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, Stack, Button,
  Grid, Paper, LinearProgress, Avatar, IconButton, Tooltip, Snackbar,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField,
  useTheme, useMediaQuery, Menu, MenuItem, ListItemIcon, ListItemText,
  alpha,
} from '@mui/material';
import { Reveal } from '@shared/components/Reveal';
import { CardSkeleton } from '@shared/components/CardSkeleton';
import {
  ArrowLeft, Monitor, SendHorizonal, Cpu, HardDrive, Monitor as MonitorIcon,
  Wifi, Package, RefreshCw, Activity, CheckCircle,
  XCircle, Clock, Upload, Power, RotateCcw, Trash2, KeyRound,
  Eye, EyeOff, Copy, Check, ShieldOff, ShieldCheck, MoreVertical,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  useSmartBoards, useTriggerBoardUpdate, useSendBoardCommand,
  useDeleteSmartBoard, useResetSmartBoard, useToggleSmartBoardStatus,
  type SmartBoardRecord, useSessions, type SessionRecord,
  useBoardSecurityEvents, useResolveBoardSecurityEvent,
} from '../../../hooks/useApi';
import { tokens } from '@shared/theme/tokens';

const brandTeal = tokens.brand.teal;

const SmartBoardDetail: React.FC = () => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const border = tokens.getBorder(isDark, alpha);
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { boardId } = useParams<{ boardId: string }>();
  const navigate = useNavigate();
  const { data: boards, isLoading: boardLoading, error, refetch } = useSmartBoards();
  const { data: allSessions, isLoading: sessionsLoading } = useSessions(100);
  const [securitySource, setSecuritySource] = useState<'usb' | 'host' | undefined>(undefined);
  const {
    data: securityEvents,
    isLoading: securityEventsLoading,
    error: securityEventsError,
  } = useBoardSecurityEvents(boardId, securitySource);
  const resolveSecurityEvent = useResolveBoardSecurityEvent();
  const triggerUpdateMutation = useTriggerBoardUpdate();
  const sendCommandMutation = useSendBoardCommand();
  const deleteBoardMutation = useDeleteSmartBoard();
  const resetBoardMutation = useResetSmartBoard();
  const toggleStatusMutation = useToggleSmartBoardStatus();
  const [snackbar, setSnackbar] = useState<{ message: string; severity: 'success' | 'error' | 'warning' } | null>(null);
  const [powerDialog, setPowerDialog] = useState<{
    open: boolean;
    command: 'shutdown' | 'restart';
  }>({ open: false, command: 'shutdown' });
  const [powerReason, setPowerReason] = useState('');
  const [powerDelay, setPowerDelay] = useState(60);
  const [deleteDialog, setDeleteDialog] = useState(false);
  const [resetDialog, setResetDialog] = useState(false);
  const [resetCredentials, setResetCredentials] = useState<{
    board_id: string; email: string; new_temporary_password: string;
  } | null>(null);
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [resetCopied, setResetCopied] = useState(false);
  const [disableDialog, setDisableDialog] = useState(false);
  const [moreAnchorEl, setMoreAnchorEl] = useState<null | HTMLElement>(null);

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const board = boards?.find((b) => b.board_id === boardId);

  const boardSessions = useMemo(() => {
    if (!board || !allSessions) return [];
    return allSessions.filter((s) => s.room_id === board.room_id || s.room_id === board.room_number);
  }, [board, allSessions]);

  const isLoading = boardLoading || sessionsLoading;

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
    if (score >= 80) return tokens.brand.green;
    if (score >= 60) return tokens.brand.amber;
    if (score >= 40) return '#f57c00';
    return tokens.brand.red;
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

  if (error || (!isLoading && !board)) {
    return (
      <Box sx={{ p: { xs: 2, sm: 4 } }}>
        <Button variant="text" startIcon={<ArrowLeft size={18} />} onClick={() => navigate(-1)} sx={{ mb: 3 }}>
          Back to SmartBoards
        </Button>
        <Alert severity="error">
          {error ? `Failed to load board: ${(error as Error).message}` : 'Board not found'}
        </Alert>
      </Box>
    );
  }

  const online = board ? isOnline(board) : false;
  const health = board ? getHealthScore(board) : 0;

  const handlePushUpdate = () => {
    if (!board) return;
    triggerUpdateMutation.mutate(board.board_id, {
      onSuccess: (data) => setSnackbar({ message: `Update v${data.version} pushed to board`, severity: 'success' }),
      onError: (err: any) => setSnackbar({ message: err?.response?.data?.detail || 'Failed to push update', severity: 'error' }),
    });
  };

  const handlePowerCommand = () => {
    if (!board) return;
    sendCommandMutation.mutate(
      {
        boardId: board.board_id,
        command: powerDialog.command,
        delay_seconds: powerDelay,
        reason: powerReason || `${powerDialog.command === 'shutdown' ? 'Shutdown' : 'Restart'} initiated from admin panel`,
      },
      {
        onSuccess: (data) => {
          const label = powerDialog.command === 'shutdown' ? 'Shutdown' : 'Restart';
          setSnackbar({
            message: data.ws_delivered
              ? `${label} command sent — board will ${powerDialog.command} in ${powerDelay}s`
              : `${label} command queued — board is offline, will execute on reconnect`,
            severity: 'success',
          });
          setPowerDialog({ open: false, command: 'shutdown' });
          setPowerReason('');
          setPowerDelay(60);
        },
        onError: (err: unknown) => {
          setSnackbar({ message: (err as any)?.response?.data?.detail || 'Failed to send command', severity: 'error' });
        },
      },
    );
  };

  const handleDelete = () => {
    if (!board) return;
    deleteBoardMutation.mutate(
      { boardId: board.board_id, hard: false },
      {
        onSuccess: () => {
          setSnackbar({ message: 'SmartBoard deleted successfully', severity: 'success' });
          setDeleteDialog(false);
          setTimeout(() => navigate(-1), 1200);
        },
        onError: (err: any) => setSnackbar({ message: err?.response?.data?.detail || 'Failed to delete SmartBoard', severity: 'error' }),
      },
    );
  };

  const handleReset = () => {
    if (!board) return;
    resetBoardMutation.mutate(board.board_id, {
      onSuccess: (data) => {
        setResetCredentials(data);
        if (data.firebase_warning) {
          setSnackbar({ message: `Credentials reset. Firebase warning: ${data.firebase_warning}`, severity: 'warning' });
        } else {
          setSnackbar({ message: 'SmartBoard credentials reset. New password generated.', severity: 'success' });
        }
      },
      onError: (err: any) => setSnackbar({ message: err?.response?.data?.detail || 'Failed to reset SmartBoard', severity: 'error' }),
    });
  };

  const handleCopyResetCredentials = async () => {
    if (!resetCredentials) return;
    const text = [`Board ID: ${resetCredentials.board_id}`, `Password: ${resetCredentials.new_temporary_password}`].join('\n');
    await navigator.clipboard.writeText(text);
    setResetCopied(true);
    setTimeout(() => setResetCopied(false), 2000);
  };

  const handleToggleStatus = () => {
    if (!board) return;
    const newActive = !board.is_active;
    toggleStatusMutation.mutate(
      { boardId: board.board_id, is_active: newActive },
      {
        onSuccess: () => {
          setSnackbar({ message: newActive ? 'SmartBoard enabled' : 'SmartBoard disabled — board cannot authenticate', severity: 'success' });
          setDisableDialog(false);
        },
        onError: (err: any) => setSnackbar({ message: err?.response?.data?.detail || 'Failed to toggle status', severity: 'error' }),
      },
    );
  };

  // ─── Reusable Section Card ──────────────────────────────────────────────────
  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default', pb: 6 }}>
      {/* ─── Header ──────────────────────────────────────────────────────── */}
      <Reveal as="div" delay={0.05} y={9}>
      <Box sx={{ px: { xs: 1.5, sm: 3 }, py: { xs: 1.5, sm: 2 }, borderBottom: `1px solid ${border}`, bgcolor: 'background.paper' }}>
        <Box sx={{ maxWidth: { xs: '100%', lg: 1400 }, mx: 'auto' }}>
          {/* Row 1: Back + Avatar + Title + Refresh */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 1.5 }, mb: isMobile ? 1 : 0 }}>
            <IconButton onClick={() => navigate(-1)} aria-label="Go back" size="small"
              sx={{ color: 'text.secondary', '&:hover': { color: brandTeal } }}>
              <ArrowLeft size={20} />
            </IconButton>
            {isLoading ? (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <CircularProgress size={22} />
                <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.82rem' }}>Loading...</Typography>
              </Box>
            ) : board ? (
              <>
                <Avatar sx={{
                  width: { xs: 38, sm: 44 }, height: { xs: 38, sm: 44 },
                  borderRadius: 2,
                  bgcolor: online ? alpha('#10b981', 0.12) : alpha('#71717a', 0.12),
                  color: online ? '#10b981' : '#71717a',
                }}>
                  <Monitor size={isMobile ? 18 : 22} />
                </Avatar>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                    <Typography variant={isMobile ? 'subtitle1' : 'h5'} sx={{ fontWeight: 700, letterSpacing: '-0.02em', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {board.device_name || board.board_id}
                    </Typography>
                    {/* Live status dot */}
                    <Box sx={{
                      width: 8, height: 8, borderRadius: '50%',
                      bgcolor: online ? '#10b981' : '#71717a',
                      boxShadow: online ? '0 0 8px #10b981' : 'none',
                      transition: 'all 0.3s ease',
                      flexShrink: 0,
                    }} />
                  </Box>
                  <Typography variant="body2" color="text.secondary" sx={{ fontSize: { xs: '0.72rem', sm: '0.82rem' }, mt: 0.25 }}>
                    {board.building} • Room {board.room_number || 'N/A'}
                  </Typography>
                </Box>
              </>
            ) : null}
            {!isLoading && board && (
              <Tooltip title="Refresh data">
                <IconButton onClick={() => refetch()} size="small"
                  sx={{ color: 'text.secondary', '&:hover': { color: brandTeal } }}>
                  <RefreshCw size={18} />
                </IconButton>
              </Tooltip>
            )}
          </Box>

          {/* Row 2: Status chips */}
          {!isLoading && board && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap', ml: { xs: 0.5, sm: 5.5 }, mt: 0.75 }}>
              <Chip
                icon={online ? <CheckCircle size={12} /> : <XCircle size={12} />}
                label={online ? 'Online' : 'Offline'}
                size="small"
                sx={{
                  height: 22, fontSize: '0.68rem', fontWeight: 600,
                  bgcolor: online ? alpha('#10b981', 0.12) : alpha('#71717a', 0.12),
                  color: online ? '#10b981' : '#71717a',
                  border: 'none',
                  '& .MuiChip-icon': { color: 'inherit' },
                }}
              />
              <Chip label={board.status} size="small"
                sx={{
                  height: 22, fontSize: '0.68rem', fontWeight: 600, textTransform: 'capitalize',
                  bgcolor: board.status === 'active' ? alpha('#10b981', 0.12) : alpha('#f59e0b', 0.12),
                  color: board.status === 'active' ? '#10b981' : '#f59e0b',
                  border: 'none',
                }}
              />
              <Chip label={`v${board.app_version || '?'}`} size="small"
                sx={{
                  height: 22, fontSize: '0.68rem', fontWeight: 600,
                  bgcolor: alpha('#6366f1', 0.1), color: '#6366f1',
                  border: 'none',
                }}
              />
            </Box>
          )}

          {/* Row 3: Action buttons */}
          {!isLoading && board && (
            isMobile ? (
              <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mt: 1.25 }}>
                <Button variant="contained" size="small" startIcon={<SendHorizonal size={14} />}
                  onClick={() => navigate('../smartboards/notify', { state: { board_id: board.board_id } })}
                  sx={{ flex: '1 1 auto', minWidth: 0, fontSize: '0.72rem', fontWeight: 600, borderRadius: 1.5, bgcolor: brandTeal, '&:hover': { bgcolor: '#0f766e' } }}>
                  Alert
                </Button>
                <Button variant="outlined" size="small" color="warning" startIcon={<RotateCcw size={14} />}
                  onClick={() => setPowerDialog({ open: true, command: 'restart' })} disabled={sendCommandMutation.isPending}
                  sx={{ flex: '1 1 auto', minWidth: 0, fontSize: '0.72rem', fontWeight: 600, borderRadius: 1.5 }}>
                  Restart
                </Button>
                <Button variant="outlined" size="small" color="error" startIcon={<Power size={14} />}
                  onClick={() => setPowerDialog({ open: true, command: 'shutdown' })} disabled={sendCommandMutation.isPending}
                  sx={{ flex: '1 1 auto', minWidth: 0, fontSize: '0.72rem', fontWeight: 600, borderRadius: 1.5 }}>
                  Shutdown
                </Button>
                <Button variant="outlined" size="small" color="error" startIcon={<Trash2 size={14} />}
                  onClick={() => setDeleteDialog(true)}
                  sx={{ flex: '1 1 auto', minWidth: 0, fontSize: '0.72rem', fontWeight: 600, borderRadius: 1.5,
                    borderColor: alpha('#ef4444', 0.5), '&:hover': { borderColor: '#ef4444', bgcolor: alpha('#ef4444', 0.04) } }}>
                  Delete
                </Button>
                <IconButton size="small" onClick={(e) => setMoreAnchorEl(e.currentTarget)}
                  sx={{ border: `1px solid ${border}`, borderRadius: 1.5, color: 'text.secondary', '&:hover': { borderColor: brandTeal, color: brandTeal } }}>
                  <MoreVertical size={16} />
                </IconButton>
                <Menu anchorEl={moreAnchorEl} open={Boolean(moreAnchorEl)} onClose={() => setMoreAnchorEl(null)}
                  anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                  slotProps={{ paper: { sx: { mt: 0.5, borderRadius: 2, minWidth: 180, boxShadow: isDark ? '0 8px 32px rgba(0,0,0,0.6)' : '0 8px 32px rgba(0,0,0,0.1)' } } }}>
                  <MenuItem onClick={() => { setMoreAnchorEl(null); handlePushUpdate(); }} disabled={triggerUpdateMutation.isPending}>
                    <ListItemIcon><Upload size={16} /></ListItemIcon>
                    <ListItemText>{triggerUpdateMutation.isPending ? 'Pushing...' : 'Push Update'}</ListItemText>
                  </MenuItem>
                  <MenuItem onClick={() => { setMoreAnchorEl(null); if (board.is_active) { setDisableDialog(true) } else { handleToggleStatus() } }} disabled={toggleStatusMutation.isPending}>
                    <ListItemIcon>{board.is_active ? <ShieldOff size={16} /> : <ShieldCheck size={16} />}</ListItemIcon>
                    <ListItemText>{board.is_active ? 'Disable' : 'Enable'}</ListItemText>
                  </MenuItem>
                  <MenuItem onClick={() => { setMoreAnchorEl(null); setResetDialog(true); }} disabled={resetBoardMutation.isPending}>
                    <ListItemIcon><KeyRound size={16} /></ListItemIcon>
                    <ListItemText>Reset Credentials</ListItemText>
                  </MenuItem>
                </Menu>
              </Box>
            ) : (
              <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mt: 1.25 }}>
                <Button variant="contained" size="small" startIcon={<SendHorizonal size={15} />}
                  onClick={() => navigate('../smartboards/notify', { state: { board_id: board.board_id } })}
                  sx={{ fontSize: '0.78rem', fontWeight: 600, borderRadius: 1.5, bgcolor: brandTeal, '&:hover': { bgcolor: '#0f766e' } }}>
                  Send Alert
                </Button>
                <Button variant="outlined" size="small" startIcon={<Upload size={15} />}
                  onClick={handlePushUpdate} disabled={triggerUpdateMutation.isPending}
                  sx={{ fontSize: '0.78rem', fontWeight: 500, borderRadius: 1.5, borderColor: border, color: 'text.secondary', '&:hover': { borderColor: brandTeal, color: brandTeal } }}>
                  {triggerUpdateMutation.isPending ? 'Pushing...' : 'Push Update'}
                </Button>
                <Button variant="outlined" size="small" color="warning" startIcon={<RotateCcw size={15} />}
                  onClick={() => setPowerDialog({ open: true, command: 'restart' })} disabled={sendCommandMutation.isPending}
                  sx={{ fontSize: '0.78rem', fontWeight: 500, borderRadius: 1.5 }}>
                  Restart
                </Button>
                <Button variant="outlined" size="small" color="error" startIcon={<Power size={15} />}
                  onClick={() => setPowerDialog({ open: true, command: 'shutdown' })} disabled={sendCommandMutation.isPending}
                  sx={{ fontSize: '0.78rem', fontWeight: 500, borderRadius: 1.5 }}>
                  Shutdown
                </Button>
                <Button variant="outlined" size="small"
                  color={board.is_active ? 'warning' : 'success'}
                  startIcon={board.is_active ? <ShieldOff size={15} /> : <ShieldCheck size={15} />}
                  onClick={() => board.is_active ? setDisableDialog(true) : handleToggleStatus()} disabled={toggleStatusMutation.isPending}
                  sx={{ fontSize: '0.78rem', fontWeight: 500, borderRadius: 1.5 }}>
                  {board.is_active ? 'Disable' : 'Enable'}
                </Button>
                <Button variant="outlined" size="small" color="warning" startIcon={<KeyRound size={15} />}
                  onClick={() => setResetDialog(true)} disabled={resetBoardMutation.isPending}
                  sx={{ fontSize: '0.78rem', fontWeight: 500, borderRadius: 1.5 }}>
                  Reset Credentials
                </Button>
                <Button variant="outlined" size="small" color="error" startIcon={<Trash2 size={15} />}
                  onClick={() => setDeleteDialog(true)}
                  sx={{ fontSize: '0.78rem', fontWeight: 500, borderRadius: 1.5,
                    borderColor: alpha('#ef4444', 0.5), '&:hover': { borderColor: '#ef4444', bgcolor: alpha('#ef4444', 0.04) } }}>
                  Delete
                </Button>
              </Box>
            )
          )}
        </Box>
      </Box>
      </Reveal>

      {/* ─── Content ─────────────────────────────────────────────────────── */}
      <Reveal as="div" delay={0.12} y={9}>
      <Box sx={{ p: { xs: 1.5, sm: 3 }, maxWidth: { xs: '100%', lg: 1400 }, mx: 'auto' }}>
        {isLoading ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}>
            <CircularProgress />
          </Box>
        ) : board ? (
          <Stack spacing={3}>
            {/* ── Health Overview ──────────────────────────────────────────── */}
            <SectionCard title="Health Overview" icon={<Activity size={15} />}>
              <Grid container spacing={2.5}>
                <Grid size={{ xs: 12, md: 4 }}>
                  <Box sx={{ textAlign: 'center', py: { xs: 1, sm: 2 } }}>
                    <Typography variant="h2" sx={{ fontWeight: 800, color: getHealthColor(health), fontSize: { xs: '2.5rem', sm: '3.2rem' }, lineHeight: 1, letterSpacing: '-0.03em' }}>
                      {health}%
                    </Typography>
                    <Typography variant="caption" sx={{ fontWeight: 500, color: 'text.secondary', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.06em', mt: 0.5, display: 'block' }}>
                      Health Score
                    </Typography>
                    <LinearProgress variant="determinate" value={health}
                      sx={{ mt: 1.5, height: 6, borderRadius: 99, bgcolor: isDark ? alpha('#fff', 0.06) : '#e2e8f0',
                        '& .MuiLinearProgress-bar': { bgcolor: getHealthColor(health), borderRadius: 99 } }} />
                  </Box>
                </Grid>
                <Grid size={{ xs: 12, md: 8 }}>
                  <Grid container spacing={1.5}>
                    <Grid size={{ xs: 6, sm: 3 }}>
                      <MetricPill icon={<Cpu size={16} />} value={board.cpu_load_percent != null ? `${board.cpu_load_percent}%` : '-'} label="CPU Load"
                        color={board.cpu_load_percent != null && board.cpu_load_percent > 80 ? tokens.brand.red : tokens.brand.green} />
                    </Grid>
                    <Grid size={{ xs: 6, sm: 3 }}>
                      <MetricPill icon={<HardDrive size={16} />} value={board.memory_usage_mb != null ? `${(board.memory_usage_mb / 1024).toFixed(1)}GB` : '-'} label="Memory" color="#1976d2" />
                    </Grid>
                    <Grid size={{ xs: 6, sm: 3 }}>
                      <MetricPill icon={<Wifi size={16} />} value={board.network_latency_ms != null ? `${board.network_latency_ms}ms` : '-'} label="Latency"
                        color={board.network_latency_ms != null && board.network_latency_ms > 100 ? tokens.brand.red : tokens.brand.green} />
                    </Grid>
                    <Grid size={{ xs: 6, sm: 3 }}>
                      <MetricPill icon={<Clock size={16} />} value={getRelativeTime(board.last_heartbeat_at)} label="Last Seen" color="#757575" />
                    </Grid>
                  </Grid>
                </Grid>
              </Grid>
            </SectionCard>

            {/* ── Info Cards Grid ─────────────────────────────────────────── */}
            <Grid container spacing={3}>
              <Grid size={{ xs: 12, md: 6 }}>
                <SectionCard title="Board Information" icon={<Package size={15} />}>
                  <InfoTable>
                    <InfoRow label="Board ID" value={board.board_id} isMobile={isMobile} />
                    <InfoRow label="Device Name" value={board.device_name || '-'} isMobile={isMobile} />
                    <InfoRow label="Room" value={`${board.room_number || '-'}`} isMobile={isMobile} />
                    <InfoRow label="Building" value={board.building || '-'} isMobile={isMobile} />
                    <InfoRow label="Floor" value={board.floor || '-'} isMobile={isMobile} />
                    <InfoRow label="Assigned To" value={board.name || '-'} isMobile={isMobile} />
                    <InfoRow label="Registered" value={board.created_at ? new Date(board.created_at).toLocaleDateString() : '-'} isMobile={isMobile} />
                    <InfoRow label="Last Heartbeat" value={board.last_heartbeat_at ? new Date(board.last_heartbeat_at).toLocaleString() : 'Never'} isMobile={isMobile} />
                  </InfoTable>
                </SectionCard>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <SectionCard title="System Information" icon={<Cpu size={15} />}>
                  <InfoTable>
                    <InfoRow label="OS" value={`${board.os_name || '-'} ${board.os_version || ''}`} isMobile={isMobile} />
                    <InfoRow label="Firmware" value={board.firmware_version || '-'} isMobile={isMobile} />
                    <InfoRow label="CPU Model" value={board.cpu_model || '-'} isMobile={isMobile} />
                    <InfoRow label="CPU Cores" value={board.cpu_cores || '-'} isMobile={isMobile} />
                    <InfoRow label="RAM Total" value={`${board.ram_gb || board.ram_total_gb || '-'} GB`} isMobile={isMobile} />
                    <InfoRow label="RAM Free" value={board.ram_free_gb != null ? `${board.ram_free_gb} GB` : '-'} isMobile={isMobile} />
                    <InfoRow label="Storage Type" value={board.storage_type || '-'} isMobile={isMobile} />
                    <InfoRow label="Storage Total" value={board.storage_total_gb != null ? `${board.storage_total_gb} GB` : '-'} isMobile={isMobile} />
                    <InfoRow label="Storage Free" value={board.storage_free_gb != null ? `${board.storage_free_gb} GB` : '-'} isMobile={isMobile} />
                  </InfoTable>
                </SectionCard>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <SectionCard title="Display Information" icon={<MonitorIcon size={15} />}>
                  <InfoTable>
                    <InfoRow label="Resolution" value={board.screen_resolution || '-'} isMobile={isMobile} />
                    <InfoRow label="Screen Size" value={board.screen_size_inch ? `${board.screen_size_inch}"` : '-'} isMobile={isMobile} />
                    <InfoRow label="Touch Capable" value={board.touch_capable != null ? (board.touch_capable ? 'Yes' : 'No') : '-'} isMobile={isMobile} />
                    <InfoRow label="Screen State" value={board.screen_state || '-'} isMobile={isMobile} />
                  </InfoTable>
                </SectionCard>
              </Grid>
              <Grid size={{ xs: 12, md: 6 }}>
                <SectionCard title="Network Information" icon={<Wifi size={15} />}>
                  <InfoTable>
                    <InfoRow label="IP Address" value={board.network_ip || '-'} isMobile={isMobile} />
                    <InfoRow label="MAC Address" value={board.mac_address || '-'} isMobile={isMobile} />
                    <InfoRow label="WiFi MAC" value={board.network_wifi_mac || '-'} isMobile={isMobile} />
                    <InfoRow label="Latency" value={board.network_latency_ms != null ? `${board.network_latency_ms} ms` : '-'} isMobile={isMobile} />
                  </InfoTable>
                </SectionCard>
              </Grid>
            </Grid>

            {/* ── Live Telemetry ──────────────────────────────────────────── */}
            <SectionCard title="Live Telemetry" icon={<Activity size={15} />}>
              <Grid container spacing={3}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <InfoTable>
                    <InfoRow label="CPU Load" value={board.cpu_load_percent != null ? `${board.cpu_load_percent}%` : '-'} isMobile={isMobile} />
                    <InfoRow label="Memory Usage" value={board.memory_usage_mb != null ? `${(board.memory_usage_mb / 1024).toFixed(1)} GB` : '-'} isMobile={isMobile} />
                    <InfoRow label="RAM Free" value={board.ram_free_gb != null ? `${board.ram_free_gb} GB` : '-'} isMobile={isMobile} />
                  </InfoTable>
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <InfoTable>
                    <InfoRow label="Storage Free" value={board.storage_free_gb != null ? `${board.storage_free_gb} GB` : '-'} isMobile={isMobile} />
                    <InfoRow label="Last Telemetry" value={board.last_telemetry_at ? new Date(board.last_telemetry_at).toLocaleString() : '-'} isMobile={isMobile} />
                  </InfoTable>
                </Grid>
              </Grid>
            </SectionCard>

            {/* ── Host Security Posture ───────────────────────────────────── */}
            <SectionCard title="Security Posture" icon={<ShieldCheck size={15} />}>
              {!board.security_checked_at ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                  No host security posture reported yet.
                </Typography>
              ) : (
                <Grid container spacing={3}>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <InfoTable>
                      <InfoRow
                        label="Risk Level"
                        value={(board.security_risk_level || 'unknown').toUpperCase()}
                        isMobile={isMobile}
                      />
                      <InfoRow label="Antivirus" value={board.av_product || '-'} isMobile={isMobile} />
                      <InfoRow
                        label="AV Active / Current"
                        value={
                          board.av_enabled == null
                            ? '-'
                            : `${board.av_enabled ? 'Yes' : 'No'} / ${board.av_up_to_date ? 'Yes' : 'No'}`
                        }
                        isMobile={isMobile}
                      />
                    </InfoTable>
                  </Grid>
                  <Grid size={{ xs: 12, md: 6 }}>
                    <InfoTable>
                      <InfoRow
                        label="Secure Boot"
                        value={board.secure_boot == null ? '-' : board.secure_boot ? 'On' : 'Off'}
                        isMobile={isMobile}
                      />
                      <InfoRow
                        label="Firewall"
                        value={board.firewall_enabled == null ? '-' : board.firewall_enabled ? 'On' : 'Off'}
                        isMobile={isMobile}
                      />
                      <InfoRow
                        label="Last Check"
                        value={new Date(board.security_checked_at).toLocaleString()}
                        isMobile={isMobile}
                      />
                    </InfoTable>
                  </Grid>
                </Grid>
              )}
            </SectionCard>

            {/* ── Host Security Events ─────────────────────────────────────── */}
            <SectionCard title="Security Events" icon={<ShieldOff size={15} />}>
              <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
                {([undefined, 'usb', 'host'] as const).map((src) => (
                  <Chip
                    key={src ?? 'all'}
                    size="small"
                    label={src ? src.toUpperCase() : 'ALL'}
                    color={securitySource === src ? 'primary' : 'default'}
                    variant={securitySource === src ? 'filled' : 'outlined'}
                    onClick={() => setSecuritySource(src)}
                  />
                ))}
              </Stack>
              {securityEventsLoading ? (
                <CardSkeleton rows={3} />
              ) : securityEventsError ? (
                <Alert severity="error">Unable to load board security events.</Alert>
              ) : !securityEvents || securityEvents.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>
                  No host security events reported.
                </Typography>
              ) : (
                <Stack spacing={1.5}>
                  {securityEvents.map((ev) => (
                    <Paper
                      key={ev.id}
                      elevation={0}
                      sx={{
                        p: 1.5,
                        borderRadius: 2,
                        border: `1px solid ${border}`,
                        bgcolor: isDark ? '#18181b' : '#fafafa',
                        borderLeft: `3px solid ${
                          ev.risk_level === 'critical'
                            ? tokens.brand.red
                            : ev.risk_level === 'warn'
                              ? tokens.brand.amber
                              : tokens.brand.green
                        }`,
                      }}
                    >
                      <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1}>
                        <Stack direction="row" alignItems="center" spacing={1}>
                          <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.82rem' }}>
                            {ev.event_type.replace(/_/g, ' ').toUpperCase()}
                          </Typography>
                          {ev.source === 'usb' && (
                            <Chip size="small" label="USB" color="info" variant="outlined" />
                          )}
                          <Chip
                            size="small"
                            variant="outlined"
                            label={ev.risk_level.toUpperCase()}
                            color={
                              ev.risk_level === 'critical'
                                ? 'error'
                                : ev.risk_level === 'warn'
                                  ? 'warning'
                                  : 'success'
                            }
                          />
                        </Stack>
                        {ev.resolved_at ? (
                          <Chip size="small" label="Resolved" variant="outlined" color="success" />
                        ) : (
                          <Button
                            size="small"
                            disabled={resolveSecurityEvent.isPending}
                            onClick={async () => {
                              try {
                                await resolveSecurityEvent.mutateAsync(ev.event_id);
                                setSnackbar({ message: 'Security event resolved', severity: 'success' });
                              } catch {
                                setSnackbar({ message: 'Could not resolve security event', severity: 'error' });
                              }
                            }}
                          >
                            Resolve
                          </Button>
                        )}
                      </Stack>
                      <Typography variant="caption" color="text.secondary" component="div">
                        Detected {new Date(ev.detected_at).toLocaleString()}
                        {ev.evidence && typeof ev.evidence.name === 'string'
                          ? ` · ${ev.evidence.name}`
                          : ''}
                      </Typography>
                      {ev.location && (
                        <Typography variant="caption" color="text.secondary" component="div">
                          Location: {ev.location}
                        </Typography>
                      )}
                      {typeof ev.evidence?.relative_path === 'string' && (
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          component="div"
                          sx={{ fontFamily: 'monospace' }}
                        >
                          {String(ev.evidence.relative_path)}
                          {typeof ev.evidence.sha256 === 'string'
                            ? ` · sha256 ${String(ev.evidence.sha256).slice(0, 12)}…`
                            : ''}
                        </Typography>
                      )}
                    </Paper>
                  ))}
                </Stack>
              )}
            </SectionCard>

            {/* ── Attendance Sessions ─────────────────────────────────────── */}
            <SectionCard title="Attendance Sessions" icon={<Clock size={15} />}>
              {boardSessions.length === 0 ? (
                <Box sx={{ py: 4, textAlign: 'center' }}>
                  <Clock size={32} color="#94a3b8" style={{ marginBottom: 8 }} />
                  <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.82rem' }}>
                    No active or past attendance sessions hosted on this SmartBoard.
                  </Typography>
                </Box>
              ) : isMobile ? (
                <Stack spacing={1.5}>
                  {boardSessions.map((s: SessionRecord) => (
                    <Paper key={s.id} elevation={0} sx={{
                      p: 2, borderRadius: 2, border: `1px solid ${border}`, bgcolor: isDark ? '#18181b' : '#fafafa',
                      borderLeft: `3px solid ${s.status === 'active' ? tokens.brand.green : s.status === 'completed' ? '#94a3b8' : tokens.brand.amber}`,
                      transition: 'all 0.12s ease',
                      '&:hover': { borderColor: brandTeal },
                    }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 0.75 }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.82rem' }}>
                          {s.subject_name || s.course_code || '-'}
                        </Typography>
                        <Chip label={s.status} size="small"
                          sx={{
                            height: 20, fontSize: '0.65rem', fontWeight: 600, textTransform: 'capitalize',
                            bgcolor: s.status === 'active' ? alpha('#10b981', 0.12) : s.status === 'completed' ? alpha('#71717a', 0.12) : alpha('#f59e0b', 0.12),
                            color: s.status === 'active' ? '#10b981' : s.status === 'completed' ? '#71717a' : '#f59e0b',
                            border: 'none',
                          }}
                        />
                      </Box>
                      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                        {[
                          { label: 'Section', value: s.section_id || '-' },
                          { label: 'Faculty', value: s.faculty_id || '-' },
                          { label: 'Present', value: s.present_count ?? 0 },
                        ].map((item) => (
                          <Typography key={item.label} variant="caption" sx={{ fontSize: '0.7rem', color: 'text.secondary' }}>
                            <Box component="span" sx={{ fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.03em', fontSize: '0.62rem' }}>{item.label}:</Box>{' '}
                            {item.value}
                          </Typography>
                        ))}
                      </Box>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75, fontSize: '0.65rem' }}>
                        {s.created_at ? new Date(s.created_at).toLocaleString() : '-'}
                      </Typography>
                    </Paper>
                  ))}
                </Stack>
              ) : (
                <Box sx={{ overflowX: 'auto' }}>
                  <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ borderBottom: `2px solid ${border}` }}>
                        {['Subject', 'Section', 'Faculty', 'Type', 'Status', 'Present', 'Started'].map((h) => (
                          <th key={h} style={{ textAlign: 'left', padding: '12px 8px', color: theme.palette.text.secondary, fontSize: '0.74rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {boardSessions.map((s: SessionRecord) => (
                        <tr key={s.id} style={{ borderBottom: `1px solid ${border}`, transition: 'background-color 0.12s' }}
                          onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = isDark ? '#202024' : '#f1f5f9')}
                          onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}>
                          <td style={{ padding: '12px 8px', fontWeight: 600, fontSize: '0.85rem' }}>{s.subject_name || s.course_code || '-'}</td>
                          <td style={{ padding: '12px 8px', fontSize: '0.85rem' }}>{s.section_id || '-'}</td>
                          <td style={{ padding: '12px 8px', fontSize: '0.85rem' }}>{s.faculty_id || '-'}</td>
                          <td style={{ padding: '12px 8px', fontSize: '0.85rem', textTransform: 'capitalize' }}>{s.session_type || '-'}</td>
                          <td style={{ padding: '12px 8px' }}>
                            <Chip label={s.status} size="small"
                              sx={{
                                height: 22, fontSize: '0.68rem', fontWeight: 600, textTransform: 'capitalize',
                                bgcolor: s.status === 'active' ? alpha('#10b981', 0.12) : s.status === 'completed' ? alpha('#71717a', 0.12) : alpha('#f59e0b', 0.12),
                                color: s.status === 'active' ? '#10b981' : s.status === 'completed' ? '#71717a' : '#f59e0b',
                                border: 'none',
                              }}
                            />
                          </td>
                          <td style={{ padding: '12px 8px', fontSize: '0.85rem', fontWeight: 700 }}>{s.present_count ?? 0}</td>
                          <td style={{ padding: '12px 8px', fontSize: '0.85rem', color: theme.palette.text.secondary }}>
                            {s.created_at ? new Date(s.created_at).toLocaleString() : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </Box>
                </Box>
              )}
            </SectionCard>
          </Stack>
        ) : null}
      </Box>
      </Reveal>

      {/* ─── Dialogs ─────────────────────────────────────────────────────── */}
      <Dialog open={powerDialog.open} onClose={() => { setPowerDialog({ open: false, command: 'shutdown' }); setPowerReason(''); setPowerDelay(60); }} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, color: powerDialog.command === 'shutdown' ? 'error.main' : 'warning.main' }}>
          {powerDialog.command === 'shutdown' ? 'Shut Down' : 'Restart'} SmartBoard?
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Alert severity={powerDialog.command === 'shutdown' ? 'error' : 'warning'}>
              This will {powerDialog.command} <strong>{board?.device_name || board?.board_id}</strong>.
              {powerDialog.command === 'shutdown' && ' The board will need to be manually powered back on.'}
            </Alert>
            <TextField label="Delay (seconds)" type="number" size="small" fullWidth value={powerDelay}
              onChange={(e) => setPowerDelay(Math.max(5, Math.min(600, parseInt(e.target.value) || 5)))}
              inputProps={{ min: 5, max: 600 }} helperText="5–600 seconds before execution" />
            <TextField label="Reason (optional)" size="small" fullWidth value={powerReason}
              onChange={(e) => setPowerReason(e.target.value)} placeholder="e.g. Scheduled maintenance" />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => { setPowerDialog({ open: false, command: 'shutdown' }); setPowerReason(''); setPowerDelay(60); }}>Cancel</Button>
          <Button variant="contained" color={powerDialog.command === 'shutdown' ? 'error' : 'warning'} onClick={handlePowerCommand}
            disabled={sendCommandMutation.isPending} startIcon={powerDialog.command === 'shutdown' ? <Power size={16} /> : <RotateCcw size={16} />}>
            {sendCommandMutation.isPending ? 'Sending...' : powerDialog.command === 'shutdown' ? 'Shut Down Now' : 'Restart Now'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={deleteDialog} onClose={() => setDeleteDialog(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, color: 'error.main' }}>Delete SmartBoard?</DialogTitle>
        <DialogContent>
          <Alert severity="error" sx={{ mt: 1, borderRadius: 1.5 }}>
            This will deactivate <strong>{board?.device_name || board?.board_id}</strong>.
            The board will no longer be able to authenticate or receive sessions.
          </Alert>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDeleteDialog(false)}>Cancel</Button>
          <Button variant="contained" color="error" onClick={handleDelete} disabled={deleteBoardMutation.isPending} startIcon={<Trash2 size={16} />}>
            {deleteBoardMutation.isPending ? 'Deleting...' : 'Delete Board'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={disableDialog} onClose={() => setDisableDialog(false)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700, color: 'warning.main' }}>Disable SmartBoard?</DialogTitle>
        <DialogContent>
          <Alert severity="warning" sx={{ mt: 1, borderRadius: 1.5 }}>
            Disabling <strong>{board?.device_name || board?.board_id}</strong> will:
            <Box component="ul" sx={{ mt: 1, mb: 0, pl: 2 }}>
              <li>Revoke Firebase authentication</li>
              <li>Terminate any active attendance sessions</li>
              <li>Prevent the board from receiving new sessions</li>
            </Box>
            <br />You can re-enable it anytime.
          </Alert>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDisableDialog(false)}>Cancel</Button>
          <Button variant="contained" color="warning" onClick={handleToggleStatus} disabled={toggleStatusMutation.isPending} startIcon={<ShieldOff size={16} />}>
            {toggleStatusMutation.isPending ? 'Disabling...' : 'Disable Board'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={resetDialog} onClose={() => { setResetDialog(false); setResetCredentials(null); setShowResetPassword(false); setResetCopied(false); }} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {resetCredentials ? 'New Credentials Generated' : 'Reset SmartBoard Credentials?'}
        </DialogTitle>
        <DialogContent>
          {resetCredentials ? (
            <Stack spacing={2} sx={{ mt: 1 }}>
              <Alert severity="success" sx={{ borderRadius: 1.5 }}>New password generated. Use these credentials in the SmartBoard app.</Alert>
              <Box sx={{ bgcolor: isDark ? '#18181b' : '#F8FAFC', borderRadius: 2, p: 2, border: `1px solid ${border}` }}>
                <Stack spacing={1.5}>
                  <Box>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>Board ID</Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700, fontFamily: 'monospace', fontSize: '1rem' }}>{resetCredentials.board_id}</Typography>
                  </Box>
                  <Box>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>New Temporary Password</Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Typography variant="body2" sx={{ fontWeight: 700, fontFamily: 'monospace' }}>
                        {showResetPassword ? resetCredentials.new_temporary_password : '••••••••••••'}
                      </Typography>
                      <IconButton size="small" onClick={() => setShowResetPassword(!showResetPassword)}>
                        {showResetPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                      </IconButton>
                    </Box>
                  </Box>
                </Stack>
              </Box>
              <Typography variant="caption" color="warning.main" sx={{ fontWeight: 600, textAlign: 'center' }}>Save these — the password won't be shown again.</Typography>
            </Stack>
          ) : (
            <Alert severity="warning" sx={{ mt: 1, borderRadius: 1.5 }}>
              This will generate a new password for <strong>{board?.device_name || board?.board_id}</strong>.
              The current password will stop working immediately. The board will need to re-authenticate.
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => { setResetDialog(false); setResetCredentials(null); setShowResetPassword(false); setResetCopied(false); }}>
            {resetCredentials ? 'Close' : 'Cancel'}
          </Button>
          {resetCredentials ? (
            <Button onClick={handleCopyResetCredentials} variant="outlined" startIcon={resetCopied ? <Check size={16} /> : <Copy size={16} />} color={resetCopied ? 'success' : undefined}>
              {resetCopied ? 'Copied!' : 'Copy Credentials'}
            </Button>
          ) : (
            <Button variant="contained" color="warning" onClick={handleReset} disabled={resetBoardMutation.isPending} startIcon={<KeyRound size={16} />}>
              {resetBoardMutation.isPending ? 'Resetting...' : 'Reset Password'}
            </Button>
          )}
        </DialogActions>
      </Dialog>

      <Snackbar open={!!snackbar} autoHideDuration={4000} onClose={() => setSnackbar(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        {snackbar ? <Alert severity={snackbar.severity} onClose={() => setSnackbar(null)}>{snackbar.message}</Alert> : undefined}
      </Snackbar>
    </Box>
  );
};

// ─── Helper Components ───────────────────────────────────────────────────────

const SectionCard: React.FC<{ title: string; icon: React.ReactNode; children: React.ReactNode; sx?: any }> = ({ title, icon, children, sx }) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const border = tokens.getBorder(isDark, alpha);
  const headerBg = tokens.getHeaderBg(isDark);
  return (
    <Card sx={{ ...tokens.card, borderColor: border, overflow: 'hidden', ...sx }}>
      <Box sx={{ px: { xs: 2, sm: 2.5 }, py: 1.75, borderBottom: `1px solid ${border}`, bgcolor: headerBg, display: 'flex', alignItems: 'center', gap: 1 }}>
        <Box sx={{
          width: 28, height: 28, borderRadius: 1.5,
          bgcolor: alpha(brandTeal, 0.1), color: brandTeal,
          display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          '& > svg': { width: 15, height: 15 },
        }}>
          {icon}
        </Box>
        <Typography variant="subtitle1" sx={{ ...tokens.sectionTitle, fontSize: { xs: '0.88rem', sm: '0.92rem' } }}>
          {title}
        </Typography>
      </Box>
      <Box sx={{ p: { xs: 2, sm: 2.5 } }}>
        {children}
      </Box>
    </Card>
  );
};

const MetricPill: React.FC<{ icon: React.ReactNode; value: string; label: string; color: string }> = ({ icon, value, label, color }) => {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const border = tokens.getBorder(isDark, alpha);
  return (
    <Paper elevation={0} sx={{
      p: 1.75, textAlign: 'center', borderRadius: 2,
      border: `1px solid ${border}`, bgcolor: isDark ? '#18181b' : '#fafafa',
      transition: 'all 0.15s ease',
      '&:hover': { borderColor: color, bgcolor: alpha(color, 0.04) },
    }}>
      <Box sx={{
        width: 32, height: 32, borderRadius: 1.5, mx: 'auto', mb: 1,
        bgcolor: alpha(color, 0.1), color,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        '& > svg': { width: 16, height: 16 },
      }}>
        {icon}
      </Box>
      <Typography variant="h6" sx={{ fontWeight: 700, fontSize: { xs: '1rem', sm: '1.15rem' }, lineHeight: 1.2, letterSpacing: '-0.01em' }}>
        {value}
      </Typography>
      <Typography variant="caption" sx={{ fontWeight: 500, color: 'text.secondary', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
        {label}
      </Typography>
    </Paper>
  );
};

const InfoTable: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>{children}</Box>
);

const InfoRow: React.FC<{ label: string; value: string | number; isMobile?: boolean }> = ({ label, value, isMobile }) => {
  const theme = useTheme();
  const border = tokens.getBorder(theme.palette.mode === 'dark', alpha);
  return (
    <Box component="tr" sx={{ borderBottom: `1px solid ${border}`, '&:last-child': { borderBottom: 'none' } }}>
      <Box component="td" sx={{
        py: 1.25, pr: 2, fontWeight: 600, color: 'text.secondary',
        width: isMobile ? 95 : 130, fontSize: isMobile ? '0.75rem' : '0.82rem',
        textTransform: 'uppercase', letterSpacing: '0.03em', verticalAlign: 'top',
      }}>
        {label}
      </Box>
      <Box component="td" sx={{
        py: 1.25, color: 'text.primary', fontSize: isMobile ? '0.78rem' : '0.85rem',
        fontWeight: 500, wordBreak: 'break-word',
      }}>
        {value}
      </Box>
    </Box>
  );
};

export default SmartBoardDetail;
