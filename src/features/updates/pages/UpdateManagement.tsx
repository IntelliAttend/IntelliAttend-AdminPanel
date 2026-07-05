import React, { useState, useEffect } from 'react';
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
} from '@mui/material';

const CloudUploadIcon = () => (
  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12"/>
  </svg>
);

interface UpdateVersion {
  filename: string;
  size: number;
  uploaded_at: string;
}

export default function UpdateManagement() {
  const [versions, setVersions] = useState<UpdateVersion[]>([]);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    loadVersions();
  }, []);

  const loadVersions = async () => {
    try {
      const response = await fetch('/api/v1/board/versions');
      if (response.ok) {
        const data = await response.json();
        setVersions(data);
      }
    } catch (error) {
      console.error('Failed to load versions:', error);
    }
  };

  const handleUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setMessage(null);

    const formData = new FormData();
    formData.append('file', file);
    formData.append('version', file.name.replace('intelliattend_smartboard-', '').replace('.msi', ''));
    formData.append('release_notes', 'Uploaded via Admin Panel');
    formData.append('force', 'true');

    try {
      const response = await fetch('/api/v1/board/upload-update', {
        method: 'POST',
        body: formData,
      });

      if (response.ok) {
        setMessage({ type: 'success', text: 'Update uploaded successfully! SmartBoard devices will auto-update within 15 minutes.' });
        loadVersions();
      } else {
        setMessage({ type: 'error', text: 'Upload failed' });
      }
    } catch (error) {
      setMessage({ type: 'error', text: 'Upload failed' });
    } finally {
      setUploading(false);
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h4" gutterBottom>
        SmartBoard Updates
      </Typography>

      <Card sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Upload New Update
          </Typography>
          <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
            Select an MSI file to upload. SmartBoard devices will automatically download and install the update within 15 minutes.
          </Typography>
          
          <Button
            variant="contained"
            component="label"
            startIcon={<CloudUploadIcon />}
            disabled={uploading}
          >
            Select MSI File
            <input type="file" hidden accept=".msi" onChange={handleUpload} />
          </Button>
          
          {uploading && <LinearProgress sx={{ mt: 2 }} />}
          {message && (
            <Alert 
              severity={message.type} 
              sx={{ mt: 2 }}
            >
              {message.text}
            </Alert>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent>
          <Typography variant="h6" gutterBottom>
            Uploaded Versions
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
    </Box>
  );
}
