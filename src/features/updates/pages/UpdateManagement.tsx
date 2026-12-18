import React, { useState, useEffect, useCallback } from 'react';
import {
  Box,
  Card,
  CardContent,
  Typography,
  Button,
  LinearProgress,
  Alert,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Snackbar,
  Chip,
  Stack,
} from '@mui/material';
import { Upload, Rocket, RefreshCw } from 'lucide-react';
import { Reveal } from '@shared/components/Reveal';
import apiClient from '../../../config/apiClient';
import { validateBoardFirmware, isSafeVersionToken } from '@shared/utils/uploadValidation';
import { usePushUpdateAll, useSmartBoards } from '../../../hooks/useApi';

interface UpdateVersion {
  filename: string;
  size: number;
  uploaded_at: string;
}

interface VersionGroup {
  version: string;
  boards: { board_id: string; device_name: string | null; room_number: string | null; building: string | null; live: boolean }[];
}

export default function UpdateManagement() {
  const [versions, setVersions] = useState<UpdateVersion[]>([]);
  const [uploading, setUploading] = useState(false);
  const [snackbar, setSnackbar] = useState<{ message: string; severity: 'success' | 'error' | 'info' } | null>(null);

  const { data: boards, refetch: refetchBoards } = useSmartBoards();
  const pushAllMutation = usePushUpdateAll();

  const loadVersions = useCallback(async () => {
    try {
      const { data } = await apiClient.get('/api/v1/board/versions');
      setVersions(data);
    } catch (error) {
      console.error('Failed to load versions:', error);
    }
  }, []);

  useEffect(() => {
    loadVersions();
  }, [loadVersions]);

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // QE-012: .exe only, ≤50 MiB (backend middleware cap). Client-side is
    // usability only — backend has no type/signature check yet (tracked).
    const firmwareError = validateBoardFirmware(file);
    if (firmwareError) {
      setSnackbar({ message: firmwareError, severity: 'error' });
      event.target.value = '';
      return;
    }

    setUploading(true);
    setSnackbar(null);

    const rawVersion = file.name
      .replace('IntelliAttendSmartBoard-', '')
      .replace('-Setup.exe', '')
      .replace('.exe', '');

    const hasPlus = rawVersion.includes('+');
    const version = hasPlus ? rawVersion.replace('+', '.') : rawVersion;
    if (!isSafeVersionToken(version)) {
      setSnackbar({ message: 'Could not parse a safe release version from the filename.', severity: 'error' });
      event.target.value = '';
      return;
    }
    const flutterVersion = hasPlus ? rawVersion : '';

    const formData = new FormData();
    formData.append('file', file);
    formData.append('version', version);
    formData.append('flutter_version', flutterVersion);
    formData.append('release_notes', 'Uploaded via Admin Panel');
    formData.append('force', 'true');

    try {
      const { data } = await apiClient.post('/api/v1/board/upload-update', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setSnackbar({ message: data.message || 'Update uploaded successfully!', severity: 'success' });
      loadVersions();
    } catch (error: any) {
      const msg = error?.response?.data?.detail || 'Upload failed';
      setSnackbar({ message: msg, severity: 'error' });
    } finally {
      setUploading(false);
      event.target.value = '';
    }
  };

  const handlePushAll = () => {
    pushAllMutation.mutate(undefined, {
      onSuccess: (data) => {
        const msg = data.errors > 0
          ? `Update v${data.version} pushed: ${data.ws_delivered_count} via WebSocket, ${data.rest_fallback_count} will get it on next heartbeat. ${data.errors} errors.`
          : `Update v${data.version} pushed to all ${data.targeted_count} boards. ${data.ws_delivered_count} received instantly via WebSocket.`;
        setSnackbar({ message: msg, severity: data.errors > 0 ? 'info' : 'success' });
        refetchBoards();
      },
      onError: (err: any) => {
        setSnackbar({ message: err?.response?.data?.detail || 'Failed to push update', severity: 'error' });
      },
    });
  };

  const versionGroups: VersionGroup[] = [];
  if (boards) {
    const groupMap = new Map<string, VersionGroup>();
    for (const b of boards) {
      const v = b.app_version || 'unknown';
      if (!groupMap.has(v)) {
        groupMap.set(v, { version: v, boards: [] });
      }
      const isOnline = b.last_heartbeat_at
        ? (Date.now() - new Date(b.last_heartbeat_at).getTime()) < 20 * 60 * 1000
        : false;
      groupMap.get(v)!.boards.push({
        board_id: b.board_id,
        device_name: b.device_name,
        room_number: b.room_number,
        building: b.building,
        live: isOnline,
      });
    }
    versionGroups.push(...Array.from(groupMap.values()).sort((a, b) => b.boards.length - a.boards.length));
  }

  const latestVersion = versions.length > 0 ? versions[0] : null;

  return (
    <Box sx={{ p: 3 }}>
      <Reveal as="div" delay={0.05} y={9}>
      <Typography variant="h4" gutterBottom>
        SmartBoard Updates
      </Typography>
      </Reveal>

      {/* Upload Card */}
      <Reveal as="div" delay={0.12} y={9}>
      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Upload New Update
          </Typography>
          <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
            Select an installer file (.exe) to upload. Once uploaded, use the button below to push to all boards instantly.
          </Typography>

          <Button
            variant="contained"
            component="label"
            startIcon={<Upload size={18} />}
            disabled={uploading}
          >
            Select Installer
            <input type="file" hidden accept=".exe" onChange={handleUpload} />
          </Button>

          {uploading && <LinearProgress sx={{ mt: 2 }} />}
        </CardContent>
      </Card>
      </Reveal>

      {/* Push to All Card */}
      <Reveal as="div" delay={0.19} y={9}>
      {latestVersion && (
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Stack direction="row" alignItems="center" justifyContent="space-between">
              <Box>
                <Typography variant="h6" gutterBottom>
                  Staged Update
                </Typography>
                <Typography variant="body2" color="textSecondary">
                  Latest: <strong>{latestVersion.filename}</strong> ({(latestVersion.size / 1024 / 1024).toFixed(1)} MB) — uploaded {new Date(latestVersion.uploaded_at).toLocaleString()}
                </Typography>
              </Box>
              <Button
                variant="contained"
                color="primary"
                startIcon={<Rocket size={18} />}
                onClick={handlePushAll}
                disabled={pushAllMutation.isPending}
                size="large"
              >
                {pushAllMutation.isPending ? 'Pushing...' : 'Push Update to All Boards'}
              </Button>
            </Stack>
            {pushAllMutation.isPending && <LinearProgress sx={{ mt: 2 }} />}
          </CardContent>
        </Card>
      )}
      </Reveal>

      {/* Version Distribution */}
      <Reveal as="div" delay={0.26} y={9}>
      {versionGroups.length > 0 && (
        <Card sx={{ mb: 3 }}>
          <CardContent>
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
              <Typography variant="h6">
                Version Distribution ({boards?.length || 0} boards)
              </Typography>
              <Button
                size="small"
                startIcon={<RefreshCw size={14} />}
                onClick={() => refetchBoards()}
              >
                Refresh
              </Button>
            </Stack>
            <TableContainer component={Paper} sx={{ overflowX: 'auto' }}>
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Version</TableCell>
                    <TableCell align="right">Boards</TableCell>
                    <TableCell align="right">Online</TableCell>
                    <TableCell>Boards</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {versionGroups.map((group) => (
                    <TableRow key={group.version}>
                      <TableCell>
                        <Chip label={`v${group.version}`} size="small" color={group.version === (boards?.[0]?.app_version || '') ? 'primary' : 'default'} />
                      </TableCell>
                      <TableCell align="right">{group.boards.length}</TableCell>
                      <TableCell align="right">
                        <Chip
                          label={`${group.boards.filter(b => b.live).length}/${group.boards.length}`}
                          size="small"
                          color={group.boards.every(b => b.live) ? 'success' : 'warning'}
                          variant="outlined"
                        />
                      </TableCell>
                      <TableCell>
                        <Typography variant="caption" color="textSecondary">
                          {group.boards.slice(0, 5).map(b => b.room_number || b.board_id.substring(0, 8)).join(', ')}
                          {group.boards.length > 5 && ` +${group.boards.length - 5} more`}
                        </Typography>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </CardContent>
        </Card>
      )}
      </Reveal>

      {/* Uploaded Versions History */}
      <Reveal as="div" delay={0.33} y={9}>
      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Upload History
          </Typography>
          <TableContainer component={Paper}>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Filename</TableCell>
                  <TableCell>Size</TableCell>
                  <TableCell>Uploaded At</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {versions.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={3} align="center">
                      No updates uploaded yet
                    </TableCell>
                  </TableRow>
                ) : (
                  versions.map((version) => (
                    <TableRow key={version.filename}>
                      <TableCell>{version.filename}</TableCell>
                      <TableCell>{(version.size / 1024 / 1024).toFixed(2)} MB</TableCell>
                      <TableCell>{new Date(version.uploaded_at).toLocaleString()}</TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </CardContent>
      </Card>
      </Reveal>

      <Snackbar
        open={!!snackbar}
        autoHideDuration={8000}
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
}
