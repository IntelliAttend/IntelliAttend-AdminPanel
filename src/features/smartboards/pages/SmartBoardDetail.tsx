import React, { useEffect, useState, useMemo } from 'react';
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, Stack, Button,
  Grid, Paper, LinearProgress, Avatar, IconButton, Tooltip, Snackbar,
  Dialog, DialogTitle, DialogContent, DialogActions, TextField,
  useTheme, useMediaQuery, Menu, MenuItem, ListItemIcon, ListItemText,
} from '@mui/material';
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
} from '../../../hooks/useApi';

const SmartBoardDetail: React.FC = () => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));
  const { boardId } = useParams<{ boardId: string }>();
  const navigate = useNavigate();
  const { data: boards, isLoading: boardLoading, error, refetch } = useSmartBoards();
  const { data: allSessions, isLoading: sessionsLoading } = useSessions(100);
  const triggerUpdateMutation = useTriggerBoardUpdate();
  const sendCommandMutation = useSendBoardCommand();
  const deleteBoardMutation = useDeleteSmartBoard();
  const resetBoardMutation = useResetSmartBoard();
  const toggleStatusMutation = useToggleSmartBoardStatus();
  const [snackbar, setSnackbar] = useState<{ message: string; severity: 'success' | 'error' } | null>(null);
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

  if (error || (!isLoading && !board)) {
    return (
      <Box sx={{ p: { xs: 2, sm: 4 } }}>
        <Button
          variant="text"
          startIcon={<ArrowLeft size={18} />}
          onClick={() => navigate(-1)}
          sx={{ mb: 3 }}
        >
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
      onSuccess: (data) => {
        setSnackbar({ message: `Update v${data.version} pushed to board`, severity: 'success' });
      },
      onError: (err: any) => {
        setSnackbar({ message: err?.response?.data?.detail || 'Failed to push update', severity: 'error' });
      },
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
          const message = (err as any)?.response?.data?.detail || "Failed to send command"
          setSnackbar({ message, severity: 'error' });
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
        onError: (err: any) => {
          setSnackbar({ message: err?.response?.data?.detail || 'Failed to delete SmartBoard', severity: 'error' });
        },
      },
    );
  };

  const handleReset = () => {
    if (!board) return;
    resetBoardMutation.mutate(board.board_id, {
      onSuccess: (data) => {
        setResetCredentials(data);
        setSnackbar({ message: 'SmartBoard credentials reset. New password generated.', severity: 'success' });
      },
      onError: (err: any) => {
        setSnackbar({ message: err?.response?.data?.detail || 'Failed to reset SmartBoard', severity: 'error' });
      },
    });
  };

  const handleCopyResetCredentials = async () => {
    if (!resetCredentials) return;
    const text = [
      `Board ID: ${resetCredentials.board_id}`,
      `Password: ${resetCredentials.new_temporary_password}`,
    ].join('\n');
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
          setSnackbar({
            message: newActive ? 'SmartBoard enabled' : 'SmartBoard disabled — board cannot authenticate',
            severity: 'success',
          });
          setDisableDialog(false);
        },
        onError: (err: any) => {
          setSnackbar({ message: err?.response?.data?.detail || 'Failed to toggle status', severity: 'error' });
        },
      },
    );
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      {/* Header */}
      <Box sx={{ p: { xs: 1.5, sm: 3 }, borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
        <Box sx={{ maxWidth: { xs: '100%', lg: 1400 }, mx: 'auto' }}>
          {/* Row 1: Back + Avatar + Title + Refresh */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1, sm: 2 }, mb: isMobile ? 1.5 : 0 }}>
            <IconButton onClick={() => navigate(-1)} aria-label="Go back" size={isMobile ? 'small' : 'medium'}>
              <ArrowLeft size={isMobile ? 20 : 24} />
            </IconButton>
            {isLoading ? (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <CircularProgress size={24} />
                <Typography variant="body2" color="text.secondary">Loading...</Typography>
              </Box>
            ) : board ? (
              <>
                <Avatar sx={{ width: { xs: 36, sm: 48 }, height: { xs: 36, sm: 48 }, bgcolor: online ? '#2e7d32' : '#757575' }}>
                  <Monitor size={isMobile ? 18 : 24} />
                </Avatar>
                <Box sx={{ minWidth: 0, flex: 1 }}>
                  <Typography variant={isMobile ? 'subtitle1' : 'h5'} sx={{ fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {board.device_name || board.board_id}
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ fontSize: { xs: '0.72rem', sm: '0.875rem' } }}>
                    {board.building} • Room {board.room_number || 'N/A'}
                  </Typography>
                </Box>
              </>
            ) : null}
            {!isLoading && board && (
              <Tooltip title="Refresh data">
                <IconButton onClick={() => refetch()} size={isMobile ? 'small' : 'medium'}>
                  <RefreshCw size={isMobile ? 18 : 20} />
                </IconButton>
              </Tooltip>
            )}
          </Box>

          {/* Row 2: Status chips */}
          {!isLoading && board && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, flexWrap: 'wrap', ml: { xs: 0.5, sm: 0.5 }, mb: isMobile ? 1 : 0 }}>
              <Chip
                icon={online ? <CheckCircle size={14} /> : <XCircle size={14} />}
                label={online ? 'Online' : 'Offline'}
                color={online ? 'success' : 'default'}
                size="small"
                sx={{ fontWeight: 600 }}
              />
              <Chip label={board.status} size="small" sx={{ fontWeight: 600, textTransform: 'capitalize' }} />
              <Chip label={`v${board.app_version || '?'}`} size="small" sx={{ fontWeight: 600 }} />
            </Box>
          )}

          {/* Row 3: Action buttons */}
          {!isLoading && board && (
            isMobile ? (
              /* Mobile: Primary buttons + overflow menu */
              <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mt: 0.5 }}>
                <Button
                  variant="contained"
                  size="small"
                  startIcon={<SendHorizonal size={15} />}
                  onClick={() => navigate('../smartboards/notify', { state: { board_id: board.board_id } })}
                  sx={{ flex: '1 1 auto', minWidth: 0, fontSize: '0.72rem' }}
                >
                  Alert
                </Button>
                <Button
                  variant="outlined"
                  color="warning"
                  size="small"
                  startIcon={<RotateCcw size={15} />}
                  onClick={() => setPowerDialog({ open: true, command: 'restart' })}
                  disabled={sendCommandMutation.isPending}
                  sx={{ flex: '1 1 auto', minWidth: 0, fontSize: '0.72rem' }}
                >
                  Restart
                </Button>
                <Button
                  variant="outlined"
                  color="error"
                  size="small"
                  startIcon={<Power size={15} />}
                  onClick={() => setPowerDialog({ open: true, command: 'shutdown' })}
                  disabled={sendCommandMutation.isPending}
                  sx={{ flex: '1 1 auto', minWidth: 0, fontSize: '0.72rem' }}
                >
                  Shutdown
                </Button>
                <Button
                  variant="outlined"
                  color="error"
                  size="small"
                  startIcon={<Trash2 size={15} />}
                  onClick={() => setDeleteDialog(true)}
                  sx={{ flex: '1 1 auto', minWidth: 0, fontSize: '0.72rem' }}
                >
                  Delete
                </Button>
                <IconButton
                  size="small"
                  onClick={(e) => setMoreAnchorEl(e.currentTarget)}
                  sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 1 }}
                >
                  <MoreVertical size={18} />
                </IconButton>
                <Menu
                  anchorEl={moreAnchorEl}
                  open={Boolean(moreAnchorEl)}
                  onClose={() => setMoreAnchorEl(null)}
                  anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                  transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                >
                  <MenuItem onClick={() => { setMoreAnchorEl(null); handlePushUpdate(); }} disabled={triggerUpdateMutation.isPending}>
                    <ListItemIcon><Upload size={16} /></ListItemIcon>
                    <ListItemText>{triggerUpdateMutation.isPending ? 'Pushing...' : 'Push Update'}</ListItemText>
                  </MenuItem>
                  <MenuItem onClick={() => { setMoreAnchorEl(null); board.is_active ? setDisableDialog(true) : handleToggleStatus(); }} disabled={toggleStatusMutation.isPending}>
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
              /* Tablet/Desktop: All buttons in a wrapping row */
              <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap', mt: 0.5 }}>
                <Button
                  variant="contained"
                  size="small"
                  startIcon={<SendHorizonal size={16} />}
                  onClick={() => navigate('../smartboards/notify', { state: { board_id: board.board_id } })}
                  sx={{ fontSize: '0.78rem' }}
                >
                  Send Alert
                </Button>
                <Button
                  variant="outlined"
                  color="warning"
                  size="small"
                  startIcon={<Upload size={16} />}
                  onClick={handlePushUpdate}
                  disabled={triggerUpdateMutation.isPending}
                  sx={{ fontSize: '0.78rem' }}
                >
                  {triggerUpdateMutation.isPending ? 'Pushing...' : 'Push Update'}
                </Button>
                <Button
                  variant="outlined"
                  color="warning"
                  size="small"
                  startIcon={<RotateCcw size={16} />}
                  onClick={() => setPowerDialog({ open: true, command: 'restart' })}
                  disabled={sendCommandMutation.isPending}
                  sx={{ fontSize: '0.78rem' }}
                >
                  Restart
                </Button>
                <Button
                  variant="outlined"
                  color="error"
                  size="small"
                  startIcon={<Power size={16} />}
                  onClick={() => setPowerDialog({ open: true, command: 'shutdown' })}
                  disabled={sendCommandMutation.isPending}
                  sx={{ fontSize: '0.78rem' }}
                >
                  Shutdown
                </Button>
                <Button
                  variant="outlined"
                  color={board.is_active ? 'warning' : 'success'}
                  size="small"
                  startIcon={board.is_active ? <ShieldOff size={16} /> : <ShieldCheck size={16} />}
                  onClick={() => board.is_active ? setDisableDialog(true) : handleToggleStatus()}
                  disabled={toggleStatusMutation.isPending}
                  sx={{ fontSize: '0.78rem' }}
                >
                  {board.is_active ? 'Disable' : 'Enable'}
                </Button>
                <Button
                  variant="outlined"
                  color="warning"
                  size="small"
                  startIcon={<KeyRound size={16} />}
                  onClick={() => setResetDialog(true)}
                  disabled={resetBoardMutation.isPending}
                  sx={{ fontSize: '0.78rem' }}
                >
                  Reset Credentials
                </Button>
                <Button
                  variant="outlined"
                  color="error"
                  size="small"
                  startIcon={<Trash2 size={16} />}
                  onClick={() => setDeleteDialog(true)}
                  sx={{ fontSize: '0.78rem' }}
                >
                  Delete
                </Button>
              </Box>
            )
          )}
        </Box>
      </Box>

      {/* Content */}
      <Box sx={{ p: { xs: 1.5, sm: 3 }, maxWidth: { xs: '100%', lg: 1400 }, mx: 'auto' }}>
        {isLoading ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}>
            <CircularProgress />
          </Box>
        ) : board ? (
          <>
            {/* Health Overview */}
            <Card sx={{ p: { xs: 2, sm: 3 }, mb: 3, borderRadius: 3 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1, fontSize: { xs: '1rem', sm: '1.25rem' } }}>
                <Activity size={20} /> Health Overview
              </Typography>
              <Grid container spacing={3}>
                <Grid size={{ xs: 12, md: 4 }}>
                  <Box sx={{ textAlign: 'center' }}>
                    <Typography variant="h2" sx={{ fontWeight: 800, color: getHealthColor(health), fontSize: { xs: '2rem', sm: '3rem' } }}>
                      {health}%
                    </Typography>
                    <Typography variant="body2" color="text.secondary">Health Score</Typography>
                    <LinearProgress
                      variant="determinate"
                      value={health}
                      sx={{
                        mt: 1,
                        height: 8,
                        borderRadius: 4,
                        bgcolor: 'rgba(0,0,0,0.08)',
                        '& .MuiLinearProgress-bar': { bgcolor: getHealthColor(health), borderRadius: 4 }
                      }}
                    />
                  </Box>
                </Grid>
                <Grid size={{ xs: 12, md: 8 }}>
                  <Grid container spacing={2}>
                    <Grid size={{ xs: 6, sm: 3 }}>
                      <Paper elevation={0} sx={{ p: 2, textAlign: 'center', border: '1px solid', borderColor: 'divider' }}>
                        <Cpu size={24} color={board.cpu_load_percent != null && board.cpu_load_percent > 80 ? '#d32f2f' : '#2e7d32'} />
                        <Typography variant="h6" sx={{ fontWeight: 700 }}>
                          {board.cpu_load_percent != null ? `${board.cpu_load_percent}%` : '-'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">CPU Load</Typography>
                      </Paper>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 3 }}>
                      <Paper elevation={0} sx={{ p: 2, textAlign: 'center', border: '1px solid', borderColor: 'divider' }}>
                        <HardDrive size={24} color="#1976d2" />
                        <Typography variant="h6" sx={{ fontWeight: 700 }}>
                          {board.memory_usage_mb != null ? `${(board.memory_usage_mb / 1024).toFixed(1)}GB` : '-'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">Memory</Typography>
                      </Paper>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 3 }}>
                      <Paper elevation={0} sx={{ p: 2, textAlign: 'center', border: '1px solid', borderColor: 'divider' }}>
                        <Wifi size={24} color={board.network_latency_ms != null && board.network_latency_ms > 100 ? '#d32f2f' : '#2e7d32'} />
                        <Typography variant="h6" sx={{ fontWeight: 700 }}>
                          {board.network_latency_ms != null ? `${board.network_latency_ms}ms` : '-'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">Latency</Typography>
                      </Paper>
                    </Grid>
                    <Grid size={{ xs: 6, sm: 3 }}>
                      <Paper elevation={0} sx={{ p: 2, textAlign: 'center', border: '1px solid', borderColor: 'divider' }}>
                        <Clock size={24} color="#757575" />
                        <Typography variant="h6" sx={{ fontWeight: 700 }}>
                          {getRelativeTime(board.last_heartbeat_at)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">Last Seen</Typography>
                      </Paper>
                    </Grid>
                  </Grid>
                </Grid>
              </Grid>
            </Card>

            {/* Main Info Grid */}
            <Grid container spacing={3}>
              {/* Board Info */}
              <Grid size={{ xs: 12, md: 6 }}>
                <Card sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3, height: '100%' }}>
                  <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1, fontSize: { xs: '1rem', sm: '1.25rem' } }}>
                    <Package size={20} /> Board Information
                  </Typography>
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
                </Card>
              </Grid>

              {/* System Info */}
              <Grid size={{ xs: 12, md: 6 }}>
                <Card sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3, height: '100%' }}>
                  <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1, fontSize: { xs: '1rem', sm: '1.25rem' } }}>
                    <Cpu size={20} /> System Information
                  </Typography>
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
                </Card>
              </Grid>

              {/* Display Info */}
              <Grid size={{ xs: 12, md: 6 }}>
                <Card sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3, height: '100%' }}>
                  <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1, fontSize: { xs: '1rem', sm: '1.25rem' } }}>
                    <MonitorIcon size={20} /> Display Information
                  </Typography>
                  <InfoTable>
                    <InfoRow label="Resolution" value={board.screen_resolution || '-'} isMobile={isMobile} />
                    <InfoRow label="Screen Size" value={board.screen_size_inch ? `${board.screen_size_inch}"` : '-'} isMobile={isMobile} />
                    <InfoRow label="Touch Capable" value={board.touch_capable != null ? (board.touch_capable ? 'Yes' : 'No') : '-'} isMobile={isMobile} />
                    <InfoRow label="Screen State" value={board.screen_state || '-'} isMobile={isMobile} />
                  </InfoTable>
                </Card>
              </Grid>

              {/* Network Info */}
              <Grid size={{ xs: 12, md: 6 }}>
                <Card sx={{ p: { xs: 2, sm: 3 }, borderRadius: 3, height: '100%' }}>
                  <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1, fontSize: { xs: '1rem', sm: '1.25rem' } }}>
                    <Wifi size={20} /> Network Information
                  </Typography>
                  <InfoTable>
                    <InfoRow label="IP Address" value={board.network_ip || '-'} isMobile={isMobile} />
                    <InfoRow label="MAC Address" value={board.mac_address || '-'} isMobile={isMobile} />
                    <InfoRow label="WiFi MAC" value={board.network_wifi_mac || '-'} isMobile={isMobile} />
                    <InfoRow label="Latency" value={board.network_latency_ms != null ? `${board.network_latency_ms} ms` : '-'} isMobile={isMobile} />
                  </InfoTable>
                </Card>
              </Grid>
            </Grid>

            {/* Live Telemetry */}
            <Card sx={{ p: { xs: 2, sm: 3 }, mt: 3, borderRadius: 3 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1, fontSize: { xs: '1rem', sm: '1.25rem' } }}>
                <Activity size={20} /> Live Telemetry
              </Typography>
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
            </Card>

            {/* Attendance Sessions */}
            <Card sx={{ p: { xs: 2, sm: 3 }, mt: 3, borderRadius: 3 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1, fontSize: { xs: '1rem', sm: '1.25rem' } }}>
                <Clock size={20} color={theme.palette.primary.main} /> Attendance Sessions
              </Typography>
              {boardSessions.length === 0 ? (
                <Typography variant="body2" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>
                  No active or past attendance sessions hosted on this SmartBoard.
                </Typography>
              ) : isMobile ? (
                /* Mobile: Card-based list view */
                <Stack spacing={1.5}>
                  {boardSessions.map((s: SessionRecord) => (
                    <Paper key={s.id} elevation={0} sx={{ p: 2, border: '1px solid', borderColor: 'divider', borderRadius: 2 }}>
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 0.5 }}>
                        <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.82rem' }}>
                          {s.subject_name || s.course_code || '-'}
                        </Typography>
                        <Chip
                          label={s.status}
                          size="small"
                          color={s.status === 'active' ? 'success' : s.status === 'completed' ? 'default' : 'info'}
                          sx={{ fontWeight: 700, textTransform: 'capitalize', fontSize: '0.65rem', height: 20 }}
                        />
                      </Box>
                      <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                          Section: {s.section_id || '-'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                          Faculty: {s.faculty_id || '-'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                          Present: {s.present_count ?? 0}
                        </Typography>
                      </Box>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5, fontSize: '0.65rem' }}>
                        {s.created_at ? new Date(s.created_at).toLocaleString() : '-'}
                      </Typography>
                    </Paper>
                  ))}
                </Stack>
              ) : (
                /* Desktop: Table view */
                <Box sx={{ overflowX: 'auto' }}>
                  <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                      <tr style={{ borderBottom: `2px solid ${theme.palette.divider}` }}>
                        <th style={{ textAlign: 'left', padding: '12px 8px', color: theme.palette.text.secondary, fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase' }}>Subject</th>
                        <th style={{ textAlign: 'left', padding: '12px 8px', color: theme.palette.text.secondary, fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase' }}>Section</th>
                        <th style={{ textAlign: 'left', padding: '12px 8px', color: theme.palette.text.secondary, fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase' }}>Faculty</th>
                        <th style={{ textAlign: 'left', padding: '12px 8px', color: theme.palette.text.secondary, fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase' }}>Type</th>
                        <th style={{ textAlign: 'left', padding: '12px 8px', color: theme.palette.text.secondary, fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase' }}>Status</th>
                        <th style={{ textAlign: 'left', padding: '12px 8px', color: theme.palette.text.secondary, fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase' }}>Present</th>
                        <th style={{ textAlign: 'left', padding: '12px 8px', color: theme.palette.text.secondary, fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase' }}>Started</th>
                      </tr>
                    </thead>
                    <tbody>
                      {boardSessions.map((s: SessionRecord) => (
                        <tr key={s.id} style={{ borderBottom: `1px solid ${theme.palette.divider}` }}>
                          <td style={{ padding: '12px 8px', fontWeight: 600, fontSize: '0.85rem' }}>{s.subject_name || s.course_code || '-'}</td>
                          <td style={{ padding: '12px 8px', fontSize: '0.85rem' }}>{s.section_id || '-'}</td>
                          <td style={{ padding: '12px 8px', fontSize: '0.85rem' }}>{s.faculty_id || '-'}</td>
                          <td style={{ padding: '12px 8px', fontSize: '0.85rem', textTransform: 'capitalize' }}>{s.session_type || '-'}</td>
                          <td style={{ padding: '12px 8px' }}>
                            <Chip
                              label={s.status}
                              size="small"
                              color={s.status === 'active' ? 'success' : s.status === 'completed' ? 'default' : 'info'}
                              sx={{ fontWeight: 700, textTransform: 'capitalize', fontSize: '0.7rem' }}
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
            </Card>
          </>
        ) : null}
      </Box>

      {/* Power Command Confirmation Dialog */}
      <Dialog
        open={powerDialog.open}
        onClose={() => { setPowerDialog({ open: false, command: 'shutdown' }); setPowerReason(''); setPowerDelay(60); }}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700, color: powerDialog.command === 'shutdown' ? 'error.main' : 'warning.main' }}>
          {powerDialog.command === 'shutdown' ? 'Shut Down' : 'Restart'} SmartBoard?
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Alert severity={powerDialog.command === 'shutdown' ? 'error' : 'warning'}>
              This will {powerDialog.command} <strong>{board?.device_name || board?.board_id}</strong>.
              {powerDialog.command === 'shutdown' && ' The board will need to be manually powered back on.'}
            </Alert>
            <TextField
              label="Delay (seconds)"
              type="number"
              size="small"
              fullWidth
              value={powerDelay}
              onChange={(e) => setPowerDelay(Math.max(5, Math.min(600, parseInt(e.target.value) || 5)))}
              inputProps={{ min: 5, max: 600 }}
              helperText="5–600 seconds before execution"
            />
            <TextField
              label="Reason (optional)"
              size="small"
              fullWidth
              value={powerReason}
              onChange={(e) => setPowerReason(e.target.value)}
              placeholder="e.g. Scheduled maintenance"
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button
            onClick={() => { setPowerDialog({ open: false, command: 'shutdown' }); setPowerReason(''); setPowerDelay(60); }}
          >
            Cancel
          </Button>
          <Button
            variant="contained"
            color={powerDialog.command === 'shutdown' ? 'error' : 'warning'}
            onClick={handlePowerCommand}
            disabled={sendCommandMutation.isPending}
            startIcon={powerDialog.command === 'shutdown' ? <Power size={16} /> : <RotateCcw size={16} />}
          >
            {sendCommandMutation.isPending
              ? 'Sending...'
              : powerDialog.command === 'shutdown'
                ? 'Shut Down Now'
                : 'Restart Now'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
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
          <Button
            variant="contained"
            color="error"
            onClick={handleDelete}
            disabled={deleteBoardMutation.isPending}
            startIcon={<Trash2 size={16} />}
          >
            {deleteBoardMutation.isPending ? 'Deleting...' : 'Delete Board'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Disable Confirmation Dialog */}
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
          <Button
            variant="contained"
            color="warning"
            onClick={handleToggleStatus}
            disabled={toggleStatusMutation.isPending}
            startIcon={<ShieldOff size={16} />}
          >
            {toggleStatusMutation.isPending ? 'Disabling...' : 'Disable Board'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Reset Credentials Dialog */}
      <Dialog
        open={resetDialog}
        onClose={() => { setResetDialog(false); setResetCredentials(null); setShowResetPassword(false); setResetCopied(false); }}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ fontWeight: 700 }}>
          {resetCredentials ? 'New Credentials Generated' : 'Reset SmartBoard Credentials?'}
        </DialogTitle>
        <DialogContent>
          {resetCredentials ? (
            <Stack spacing={2} sx={{ mt: 1 }}>
              <Alert severity="success" sx={{ borderRadius: 1.5 }}>
                New password generated. Use these credentials in the SmartBoard app.
              </Alert>
              <Box sx={{ bgcolor: '#F8FAFC', borderRadius: 2, p: 2, border: '1px solid', borderColor: '#E5E5E5' }}>
                <Stack spacing={1.5}>
                  <Box>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                      Board ID
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700, fontFamily: 'monospace', fontSize: '1rem' }}>
                      {resetCredentials.board_id}
                    </Typography>
                  </Box>
                  <Box>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                      New Temporary Password
                    </Typography>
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
              <Typography variant="caption" color="warning.main" sx={{ fontWeight: 600, textAlign: 'center' }}>
                Save these — the password won't be shown again.
              </Typography>
            </Stack>
          ) : (
            <Alert severity="warning" sx={{ mt: 1, borderRadius: 1.5 }}>
              This will generate a new password for <strong>{board?.device_name || board?.board_id}</strong>.
              The current password will stop working immediately. The board will need to re-authenticate.
            </Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button
            onClick={() => { setResetDialog(false); setResetCredentials(null); setShowResetPassword(false); setResetCopied(false); }}
          >
            {resetCredentials ? 'Close' : 'Cancel'}
          </Button>
          {resetCredentials ? (
            <Button
              onClick={handleCopyResetCredentials}
              variant="outlined"
              startIcon={resetCopied ? <Check size={16} /> : <Copy size={16} />}
              color={resetCopied ? 'success' : undefined}
            >
              {resetCopied ? 'Copied!' : 'Copy Credentials'}
            </Button>
          ) : (
            <Button
              variant="contained"
              color="warning"
              onClick={handleReset}
              disabled={resetBoardMutation.isPending}
              startIcon={<KeyRound size={16} />}
            >
              {resetBoardMutation.isPending ? 'Resetting...' : 'Reset Password'}
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* Snackbar feedback */}
      <Snackbar
        open={!!snackbar}
        autoHideDuration={4000}
        onClose={() => setSnackbar(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        {snackbar ? (
          <Alert severity={snackbar.severity} onClose={() => setSnackbar(null)}>
            {snackbar.message}
          </Alert>
        ) : undefined}
      </Snackbar>
    </Box>
  );
};

// ─── Helper Components ───────────────────────────────────────────────────────

const InfoTable: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
    {children}
  </Box>
);

const InfoRow: React.FC<{ label: string; value: string | number; isMobile?: boolean }> = ({ label, value, isMobile }) => (
  <Box component="tr" sx={{ borderBottom: '1px solid', borderColor: 'divider' }}>
    <Box
      component="td"
      sx={{
        py: 1.5,
        pr: 2,
        fontWeight: 600,
        color: 'text.secondary',
        width: isMobile ? 100 : 140,
        fontSize: isMobile ? '0.78rem' : '0.875rem',
        verticalAlign: 'top',
      }}
    >
      {label}
    </Box>
    <Box
      component="td"
      sx={{
        py: 1.5,
        color: 'text.primary',
        fontSize: isMobile ? '0.78rem' : '0.875rem',
        wordBreak: 'break-word',
      }}
    >
      {value}
    </Box>
  </Box>
);

export default SmartBoardDetail;
