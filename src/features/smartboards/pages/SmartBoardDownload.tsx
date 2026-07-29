import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Box, Typography, Card, CardContent, Button, Stack, Chip,
  CircularProgress, Alert, Paper, Divider, Snackbar,
} from '@mui/material';
import {
  Download, Monitor, RefreshCw, CheckCircle, Info,
  ExternalLink, Calendar, HardDrive, Shield, Sparkles,
} from 'lucide-react';
import { useTheme } from '@mui/material/styles';

interface ReleaseAsset {
  name: string;
  size: number;
  download_url: string;
  content_type: string;
}

interface GitHubRelease {
  tagName: string;
  name: string;
  publishedAt: string;
  assets: ReleaseAsset[];
  body: string;
  commitHash: string;
}

const GITHUB_REPO = 'IntelliAttend/IntelliAttend-SmartBoard';
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'https://api.intelliattend.app';
const BACKEND_RELEASE_URL = `${API_BASE_URL}/api/v1/board/release/latest`;
const BACKEND_DOWNLOAD_URL = `${API_BASE_URL}/api/v1/board/download/latest`;
const POLL_INTERVAL_MS = 60_000;

const SmartBoardDownload: React.FC = () => {
  const theme = useTheme();
  const [release, setRelease] = useState<GitHubRelease | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newVersionAvailable, setNewVersionAvailable] = useState(false);
  const previousTagRef = useRef<string | null>(null);

  const fetchLatestRelease = useCallback(async () => {
    setError(null);
    try {
      const response = await fetch(BACKEND_RELEASE_URL);
      if (!response.ok) throw new Error('Failed to fetch release info');
      const data = await response.json();

      const newTag = data.tag_name;
      if (previousTagRef.current && previousTagRef.current !== newTag) {
        setNewVersionAvailable(true);
      }
      previousTagRef.current = newTag;

      setRelease({
        tagName: newTag,
        name: data.name,
        publishedAt: data.published_at,
        body: data.body || '',
        assets: data.assets || [],
        commitHash: data.commit_hash || '',
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load release info');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLatestRelease();
    const interval = setInterval(fetchLatestRelease, POLL_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [fetchLatestRelease]);

  const formatSize = (bytes: number) => {
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const installerAsset = release?.assets.find(a => a.name.endsWith('.exe'));

  return (
    <Box sx={{ p: 3, maxWidth: 900, mx: 'auto' }}>
      {/* Header */}
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 3 }}>
        <Stack direction="row" spacing={2} alignItems="center">
          <Monitor size={28} color={theme.palette.primary.main} />
          <Box>
            <Typography variant="h4" fontWeight={700}>SmartBoard Software</Typography>
            <Typography variant="body2" color="text.secondary">
              Download the latest version for your SmartBoard devices
            </Typography>
          </Box>
        </Stack>
        <Button
          variant="outlined"
          startIcon={<RefreshCw size={16} />}
          onClick={fetchLatestRelease}
          disabled={loading}
        >
          Refresh
        </Button>
      </Stack>

      {/* Loading State */}
      {loading && (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      )}

      {/* Error State */}
      {error && !loading && (
        <Alert severity="error" sx={{ mb: 3 }}>
          {error}
          <Button size="small" onClick={fetchLatestRelease} sx={{ ml: 1 }}>
            Retry
          </Button>
        </Alert>
      )}

      {/* Release Info */}
      {release && !loading && (
        <Stack spacing={3}>
          {/* Main Download Card */}
          <Card sx={{ border: `2px solid ${theme.palette.primary.main}`, borderRadius: 3 }}>
            <CardContent sx={{ p: 4 }}>
              <Stack spacing={3}>
                {/* Version Badge */}
                <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
                  <Chip
                    label={`Latest: ${release.tagName}`}
                    color="primary"
                    icon={<CheckCircle />}
                    sx={{ fontWeight: 600, fontSize: '0.95rem' }}
                  />
                  <Chip
                    icon={<Calendar />}
                    label={`Released ${formatDate(release.publishedAt)}`}
                    variant="outlined"
                  />
                  <Chip
                    label={`Build ${release.tagName?.replace('v', '') || '—'}`}
                    variant="outlined"
                    color="secondary"
                    sx={{ fontWeight: 600, fontFamily: 'monospace' }}
                  />
                  {release.commitHash && (
                    <Chip
                      label={`Commit ${release.commitHash.substring(0, 7)}`}
                      variant="outlined"
                      sx={{
                        fontWeight: 500,
                        fontFamily: 'monospace',
                        fontSize: '0.75rem',
                        bgcolor: 'grey.100',
                      }}
                    />
                  )}
                </Stack>

                {/* Download Button */}
                {installerAsset && (
                  <Button
                    variant="contained"
                    size="large"
                    startIcon={<Download />}
                    href={BACKEND_DOWNLOAD_URL}
                    sx={{
                      py: 2,
                      fontSize: '1.1rem',
                      fontWeight: 600,
                      borderRadius: 2,
                      textTransform: 'none',
                    }}
                  >
                    Download {installerAsset.name}
                  </Button>
                )}

                {/* File Info */}
                {installerAsset && (
                  <Stack direction="row" spacing={3} sx={{ color: 'text.secondary' }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <HardDrive size={16} />
                      <Typography variant="body2">{formatSize(installerAsset.size)}</Typography>
                    </Stack>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Shield size={16} />
                      <Typography variant="body2">Windows Installer (.exe)</Typography>
                    </Stack>
                  </Stack>
                )}
              </Stack>
            </CardContent>
          </Card>

          {/* Release Notes */}
          {release.body && (
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom fontWeight={600}>
                  Release Notes
                </Typography>
                <Divider sx={{ mb: 2 }} />
                <Paper variant="outlined" sx={{ p: 2, maxHeight: 300, overflow: 'auto' }}>
                  <Typography
                    variant="body2"
                    sx={{ whiteSpace: 'pre-wrap', fontFamily: 'monospace' }}
                  >
                    {release.body}
                  </Typography>
                </Paper>
              </CardContent>
            </Card>
          )}

          {/* Other Assets */}
          {release.assets.filter(a => !a.name.endsWith('.exe')).length > 0 && (
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom fontWeight={600}>
                  Other Files
                </Typography>
                <Divider sx={{ mb: 2 }} />
                <Stack spacing={1}>
                  {release.assets
                    .filter(a => !a.name.endsWith('.exe'))
                    .map(asset => (
                      <Stack
                        key={asset.name}
                        direction="row"
                        alignItems="center"
                        justifyContent="space-between"
                        sx={{ p: 1.5, bgcolor: 'background.default', borderRadius: 1 }}
                      >
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Info size={16} color="action.active" />
                          <Typography variant="body2">{asset.name}</Typography>
                          <Typography variant="caption" color="text.secondary">
                            ({formatSize(asset.size)})
                          </Typography>
                        </Stack>
                        <Button
                          size="small"
                          startIcon={<Download size={14} />}
                          href={asset.download_url}
                        >
                          Download
                        </Button>
                      </Stack>
                    ))}
                </Stack>
              </CardContent>
            </Card>
          )}

          {/* Installation Instructions */}
          <Card>
            <CardContent>
              <Typography variant="h6" gutterBottom fontWeight={600}>
                Installation Instructions
              </Typography>
              <Divider sx={{ mb: 2 }} />
              <Stack spacing={2}>
                <Stack direction="row" spacing={2}>
                  <Chip label="1" color="primary" size="small" />
                  <Typography variant="body2">
                    Click the <strong>Download</strong> button above
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={2}>
                  <Chip label="2" color="primary" size="small" />
                  <Typography variant="body2">
                    Right-click the downloaded <strong>.exe</strong> file → <strong>Properties</strong> → check <strong>Unblock</strong> → click <strong>OK</strong>
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={2}>
                  <Chip label="3" color="primary" size="small" />
                  <Typography variant="body2">
                    Run the <strong>.exe</strong> installer
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={2}>
                  <Chip label="4" color="primary" size="small" />
                  <Typography variant="body2">
                    Follow the installation wizard (click Next → Install)
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={2}>
                  <Chip label="5" color="primary" size="small" />
                  <Typography variant="body2">
                    The app will <strong>auto-launch</strong> after installation
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={2}>
                  <Chip label="6" color="primary" size="small" />
                  <Typography variant="body2">
                    Enter your SmartBoard ID when prompted (e.g., IASB-4208)
                  </Typography>
                </Stack>
                <Alert severity="info" sx={{ mt: 1 }}>
                  <Typography variant="body2">
                    <strong>Note:</strong> When installed via the auto-update system, no manual steps are needed — the app updates silently in the background. The Unblock step is only required when downloading manually from this page.
                  </Typography>
                </Alert>
              </Stack>
            </CardContent>
          </Card>

          {/* GitHub Link */}
          <Button
            variant="text"
            startIcon={<ExternalLink />}
            href={`https://github.com/${GITHUB_REPO}/releases`}
            target="_blank"
            sx={{ textTransform: 'none' }}
          >
            View all releases on GitHub
          </Button>
        </Stack>
      )}

      {/* New Version Snackbar */}
      <Snackbar
        open={newVersionAvailable}
        autoHideDuration={10000}
        onClose={() => setNewVersionAvailable(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          severity="info"
          icon={<Sparkles />}
          onClose={() => setNewVersionAvailable(false)}
          action={
            <Button size="small" onClick={fetchLatestRelease}>
              Update
            </Button>
          }
        >
          New version available! Click Refresh to see details.
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default SmartBoardDownload;
