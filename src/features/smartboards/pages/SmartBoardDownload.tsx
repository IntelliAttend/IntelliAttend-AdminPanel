import React, { useEffect, useState } from 'react';
import {
  Box, Typography, Card, CardContent, Button, Stack, Chip,
  CircularProgress, Alert, Paper, Divider,
} from '@mui/material';
import {
  Download, Monitor, RefreshCw, CheckCircle, Info,
  ExternalLink, Calendar, HardDrive, Shield,
} from 'lucide-react';
import { useTheme } from '@mui/material/styles';

interface ReleaseAsset {
  name: string;
  size: number;
  downloadUrl: string;
  contentType: string;
}

interface GitHubRelease {
  tagName: string;
  name: string;
  publishedAt: string;
  assets: ReleaseAsset[];
  body: string;
}

const GITHUB_REPO = 'IntelliAttend/IntelliAttend-SmartBoard';
const GITHUB_API = `https://api.github.com/repos/${GITHUB_REPO}/releases/latest`;

const SmartBoardDownload: React.FC = () => {
  const theme = useTheme();
  const [release, setRelease] = useState<GitHubRelease | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLatestRelease = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(GITHUB_API);
      if (!response.ok) throw new Error('Failed to fetch release info');
      const data = await response.json();

      const msiAsset = data.assets?.find((a: any) => a.name.endsWith('.msi'));
      const sha256Asset = data.assets?.find((a: any) => a.name.endsWith('.sha256'));

      setRelease({
        tagName: data.tag_name,
        name: data.name,
        publishedAt: data.published_at,
        body: data.body || '',
        assets: [
          ...(msiAsset ? [{
            name: msiAsset.name,
            size: msiAsset.size,
            downloadUrl: msiAsset.browser_download_url,
            contentType: msiAsset.content_type,
          }] : []),
          ...(sha256Asset ? [{
            name: sha256Asset.name,
            size: sha256Asset.size,
            downloadUrl: sha256Asset.browser_download_url,
            contentType: sha256Asset.content_type,
          }] : []),
        ],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load release info');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLatestRelease();
  }, []);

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

  const msiAsset = release?.assets.find(a => a.name.endsWith('.msi'));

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
                <Stack direction="row" spacing={2} alignItems="center">
                  <Chip
                    label={`Latest: ${release.tagName}`}
                    color="primary"
                    icon={<CheckCircle />}
                    sx={{ fontWeight: 600 }}
                  />
                  <Chip
                    icon={<Calendar />}
                    label={`Released ${formatDate(release.publishedAt)}`}
                    variant="outlined"
                  />
                </Stack>

                {/* Download Button */}
                {msiAsset && (
                  <Button
                    variant="contained"
                    size="large"
                    startIcon={<Download />}
                    href={msiAsset.downloadUrl}
                    sx={{
                      py: 2,
                      fontSize: '1.1rem',
                      fontWeight: 600,
                      borderRadius: 2,
                      textTransform: 'none',
                    }}
                  >
                    Download {msiAsset.name}
                  </Button>
                )}

                {/* File Info */}
                {msiAsset && (
                  <Stack direction="row" spacing={3} sx={{ color: 'text.secondary' }}>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <HardDrive size={16} />
                      <Typography variant="body2">{formatSize(msiAsset.size)}</Typography>
                    </Stack>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Shield size={16} />
                      <Typography variant="body2">Windows Installer (.msi)</Typography>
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
          {release.assets.filter(a => !a.name.endsWith('.msi')).length > 0 && (
            <Card>
              <CardContent>
                <Typography variant="h6" gutterBottom fontWeight={600}>
                  Other Files
                </Typography>
                <Divider sx={{ mb: 2 }} />
                <Stack spacing={1}>
                  {release.assets
                    .filter(a => !a.name.endsWith('.msi'))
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
                          href={asset.downloadUrl}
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
                    Download the MSI installer from the button above
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={2}>
                  <Chip label="2" color="primary" size="small" />
                  <Typography variant="body2">
                    Run the installer on your SmartBoard Windows device
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={2}>
                  <Chip label="3" color="primary" size="small" />
                  <Typography variant="body2">
                    Follow the installation wizard prompts
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={2}>
                  <Chip label="4" color="primary" size="small" />
                  <Typography variant="body2">
                    Enter your SmartBoard ID when prompted (e.g., IASB-4208)
                  </Typography>
                </Stack>
                <Stack direction="row" spacing={2}>
                  <Chip label="5" color="primary" size="small" />
                  <Typography variant="body2">
                    The SmartBoard will automatically connect to the server
                  </Typography>
                </Stack>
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
    </Box>
  );
};

export default SmartBoardDownload;
