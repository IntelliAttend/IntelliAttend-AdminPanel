import React, { useEffect, useState } from 'react';
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, Stack, Button,
  Grid, Paper, LinearProgress, Avatar, IconButton, Tooltip, Snackbar,
} from '@mui/material';
import {
  ArrowLeft, Monitor, SendHorizonal, Cpu, HardDrive, Monitor as MonitorIcon,
  Wifi, Package, RefreshCw, Activity, CheckCircle,
  XCircle, Clock, Upload,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useSmartBoards, useTriggerBoardUpdate, type SmartBoardRecord } from '../../../hooks/useApi';

const SmartBoardDetail: React.FC = () => {
  const { boardId } = useParams<{ boardId: string }>();
  const navigate = useNavigate();
  const { data: boards, isLoading, error, refetch } = useSmartBoards();

  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  const board = boards?.find((b) => b.board_id === boardId);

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

  if (error || (!isLoading && !board)) {
    return (
      <Box sx={{ p: 4 }}>
        <Button
          variant="text"
          startIcon={<ArrowLeft size={18} />}
          onClick={() => navigate(-1)}
          sx={{ mb: 3 }}
        >
          Back to SmartBoards
        </Button>
        <Alert severity="error">
          {error ? `Failed to load board: ${error.message}` : 'Board not found'}
        </Alert>
      </Box>
    );
  }

  const online = board ? isOnline(board) : false;
  const health = board ? getHealthScore(board) : 0;

  const triggerUpdateMutation = useTriggerBoardUpdate();
  const [snackbar, setSnackbar] = useState<{ message: string; severity: 'success' | 'error' } | null>(null);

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

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      {/* Header */}
      <Box sx={{ p: 3, borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', maxWidth: 1400, mx: 'auto' }}>
          <Stack direction="row" spacing={2} alignItems="center">
            <IconButton onClick={() => navigate(-1)} aria-label="Go back">
              <ArrowLeft size={24} />
            </IconButton>
            {isLoading ? (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <CircularProgress size={24} />
                <Typography variant="body2" color="text.secondary">Loading SmartBoard details...</Typography>
              </Box>
            ) : board ? (
              <>
                <Avatar sx={{ width: 48, height: 48, bgcolor: online ? '#2e7d32' : '#757575' }}>
                  <Monitor size={24} />
                </Avatar>
                <Box>
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>
                    {board.device_name || board.board_id}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {board.building} • Room {board.room_number || 'N/A'}
                  </Typography>
                </Box>
              </>
            ) : null}
          </Stack>

          {!isLoading && board && (
            <Stack direction="row" spacing={1}>
              <Chip
                icon={online ? <CheckCircle size={16} /> : <XCircle size={16} />}
                label={online ? 'Online' : 'Offline'}
                color={online ? 'success' : 'default'}
                size="medium"
              />
              <Chip label={board.status} size="medium" />
              <Chip label={`v${board.app_version || '?'}`} size="medium" />
              <Tooltip title="Refresh data">
                <IconButton onClick={() => refetch()}>
                  <RefreshCw size={20} />
                </IconButton>
              </Tooltip>
              <Button
                variant="contained"
                startIcon={<SendHorizonal size={18} />}
                onClick={() => navigate('../smartboards/notify', { state: { board_id: board.board_id } })}
              >
                Send Alert
              </Button>
              <Button
                variant="outlined"
                color="warning"
                startIcon={<Upload size={18} />}
                onClick={handlePushUpdate}
                disabled={triggerUpdateMutation.isPending}
              >
                {triggerUpdateMutation.isPending ? 'Pushing...' : 'Push Update'}
              </Button>
            </Stack>
          )}
        </Box>
      </Box>

      {/* Content */}
      <Box sx={{ p: 3, maxWidth: 1400, mx: 'auto' }}>
        {isLoading ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}>
            <CircularProgress />
          </Box>
        ) : board ? (
          <>
            {/* Health Overview */}
            <Card sx={{ p: 3, mb: 3, borderRadius: 3 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Activity size={20} /> Health Overview
              </Typography>
              <Grid container spacing={3}>
                <Grid size={{ xs: 12, md: 4 }}>
                  <Box sx={{ textAlign: 'center' }}>
                    <Typography variant="h2" sx={{ fontWeight: 800, color: getHealthColor(health) }}>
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
                <Card sx={{ p: 3, borderRadius: 3, height: '100%' }}>
                  <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Package size={20} /> Board Information
                  </Typography>
                  <InfoTable>
                    <InfoRow label="Board ID" value={board.board_id} />
                    <InfoRow label="Device Name" value={board.device_name || '-'} />
                    <InfoRow label="Room" value={`${board.room_number || '-'}`} />
                    <InfoRow label="Building" value={board.building || '-'} />
                    <InfoRow label="Floor" value={board.floor || '-'} />
                    <InfoRow label="Assigned To" value={board.name || '-'} />
                    <InfoRow label="Registered" value={board.created_at ? new Date(board.created_at).toLocaleDateString() : '-'} />
                    <InfoRow label="Last Heartbeat" value={board.last_heartbeat_at ? new Date(board.last_heartbeat_at).toLocaleString() : 'Never'} />
                  </InfoTable>
                </Card>
              </Grid>

              {/* System Info */}
              <Grid size={{ xs: 12, md: 6 }}>
                <Card sx={{ p: 3, borderRadius: 3, height: '100%' }}>
                  <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Cpu size={20} /> System Information
                  </Typography>
                  <InfoTable>
                    <InfoRow label="OS" value={`${board.os_name || '-'} ${board.os_version || ''}`} />
                    <InfoRow label="Firmware" value={board.firmware_version || '-'} />
                    <InfoRow label="CPU Model" value={board.cpu_model || '-'} />
                    <InfoRow label="CPU Cores" value={board.cpu_cores || '-'} />
                    <InfoRow label="RAM Total" value={`${board.ram_gb || board.ram_total_gb || '-'} GB`} />
                    <InfoRow label="RAM Free" value={board.ram_free_gb != null ? `${board.ram_free_gb} GB` : '-'} />
                    <InfoRow label="Storage Type" value={board.storage_type || '-'} />
                    <InfoRow label="Storage Total" value={board.storage_total_gb != null ? `${board.storage_total_gb} GB` : '-'} />
                    <InfoRow label="Storage Free" value={board.storage_free_gb != null ? `${board.storage_free_gb} GB` : '-'} />
                  </InfoTable>
                </Card>
              </Grid>

              {/* Display Info */}
              <Grid size={{ xs: 12, md: 6 }}>
                <Card sx={{ p: 3, borderRadius: 3, height: '100%' }}>
                  <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <MonitorIcon size={20} /> Display Information
                  </Typography>
                  <InfoTable>
                    <InfoRow label="Resolution" value={board.screen_resolution || '-'} />
                    <InfoRow label="Screen Size" value={board.screen_size_inch ? `${board.screen_size_inch}"` : '-'} />
                    <InfoRow label="Touch Capable" value={board.touch_capable != null ? (board.touch_capable ? 'Yes' : 'No') : '-'} />
                    <InfoRow label="Screen State" value={board.screen_state || '-'} />
                  </InfoTable>
                </Card>
              </Grid>

              {/* Network Info */}
              <Grid size={{ xs: 12, md: 6 }}>
                <Card sx={{ p: 3, borderRadius: 3, height: '100%' }}>
                  <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Wifi size={20} /> Network Information
                  </Typography>
                  <InfoTable>
                    <InfoRow label="IP Address" value={board.network_ip || '-'} />
                    <InfoRow label="MAC Address" value={board.mac_address || '-'} />
                    <InfoRow label="WiFi MAC" value={board.network_wifi_mac || '-'} />
                    <InfoRow label="Latency" value={board.network_latency_ms != null ? `${board.network_latency_ms} ms` : '-'} />
                  </InfoTable>
                </Card>
              </Grid>
            </Grid>

            {/* Live Telemetry */}
            <Card sx={{ p: 3, mt: 3, borderRadius: 3 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                <Activity size={20} /> Live Telemetry
              </Typography>
              <Grid container spacing={3}>
                <Grid size={{ xs: 12, md: 6 }}>
                  <InfoTable>
                    <InfoRow label="CPU Load" value={board.cpu_load_percent != null ? `${board.cpu_load_percent}%` : '-'} />
                    <InfoRow label="Memory Usage" value={board.memory_usage_mb != null ? `${(board.memory_usage_mb / 1024).toFixed(1)} GB` : '-'} />
                    <InfoRow label="RAM Free" value={board.ram_free_gb != null ? `${board.ram_free_gb} GB` : '-'} />
                  </InfoTable>
                </Grid>
                <Grid size={{ xs: 12, md: 6 }}>
                  <InfoTable>
                    <InfoRow label="Storage Free" value={board.storage_free_gb != null ? `${board.storage_free_gb} GB` : '-'} />
                    <InfoRow label="Last Telemetry" value={board.last_telemetry_at ? new Date(board.last_telemetry_at).toLocaleString() : '-'} />
                  </InfoTable>
                </Grid>
              </Grid>
            </Card>
          </>
        ) : null}
      </Box>
      {/* Snackbar feedback for push update */}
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

// Helper Components
const InfoTable: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
    {children}
  </Box>
);

const InfoRow: React.FC<{ label: string; value: string | number }> = ({ label, value }) => (
  <Box component="tr" sx={{ borderBottom: '1px solid', borderColor: 'divider' }}>
    <Box
      component="td"
      sx={{
        py: 1.5,
        pr: 2,
        fontWeight: 600,
        color: 'text.secondary',
        width: 140,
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
      }}
    >
      {value}
    </Box>
  </Box>
);

export default SmartBoardDetail;
