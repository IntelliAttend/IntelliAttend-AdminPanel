import React, { useState, useEffect } from 'react';
import {
  Box, Typography, Card, CardContent, TextField, Button, Alert, Switch,
  FormControlLabel, Divider, CircularProgress, Stack,
} from '@mui/material';
import { Save } from 'lucide-react';
import apiClient from '../config/apiClient';

const Settings: React.FC = () => {
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    apiClient.get('/api/v2/admin/settings')
      .then((res) => setSettings(res.data))
      .catch((err) => {
        if (err.response?.status === 401) {
          setError('Sign in to view settings.');
        } else {
          setError('Failed to load settings.');
        }
      })
      .finally(() => setLoading(false));
  }, []);

  const handleChange = (field: string, value: any) => {
    setSettings((prev: any) => ({ ...prev, [field]: value }));
  };

  const handleSave = async () => {
    setSaving(true);
    setSuccess(false);
    setError(null);
    try {
      await apiClient.put('/api/v2/admin/settings', settings);
      setSuccess(true);
      setTimeout(() => setSuccess(false), 3000);
    } catch (err: any) {
      if (err.response?.status === 401) {
        setError('Authentication required.');
      } else {
        setError('Failed to save settings.');
      }
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Box>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
          System Settings
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Configure institutional parameters and system preferences.
        </Typography>
      </Box>

      {error && <Alert severity="warning" sx={{ mb: 3 }}>{error}</Alert>}
      {success && <Alert severity="success" sx={{ mb: 3 }}>Settings saved successfully.</Alert>}

      <Card>
        <CardContent>
          <Stack spacing={3}>
            <Typography variant="h6" sx={{ fontWeight: 600 }}>Configuration</Typography>
            <Divider />

            {settings && Object.entries(settings).map(([key, value]) => {
              if (typeof value === 'boolean') {
                return (
                  <FormControlLabel
                    key={key}
                    control={
                      <Switch
                        checked={value as boolean}
                        onChange={(e) => handleChange(key, e.target.checked)}
                      />
                    }
                    label={key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                  />
                );
              }
              if (typeof value === 'number') {
                return (
                  <TextField
                    key={key}
                    label={key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                    type="number"
                    value={value}
                    onChange={(e) => handleChange(key, Number(e.target.value))}
                    fullWidth
                  />
                );
              }
              return (
                <TextField
                  key={key}
                  label={key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                  value={value || ''}
                  onChange={(e) => handleChange(key, e.target.value)}
                  fullWidth
                />
              );
            })}

            <Box sx={{ pt: 2 }}>
              <Button
                variant="contained"
                startIcon={saving ? <CircularProgress size={18} /> : <Save size={18} />}
                onClick={handleSave}
                disabled={saving}
              >
                {saving ? 'Saving...' : 'Save Settings'}
              </Button>
            </Box>
          </Stack>
        </CardContent>
      </Card>
    </Box>
  );
};

export default Settings;
