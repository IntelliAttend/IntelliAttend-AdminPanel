import React, { useState } from 'react';
import { 
  Box, 
  Typography, 
  Card, 
  CardContent, 
  TextField, 
  Button, 
  Grid, 
  Divider, 
  Switch, 
  FormControlLabel, 
  Stack,
  Alert,
  Snackbar
} from '@mui/material';
import { Save, Building2, Shield, Settings as SettingsIcon, Database, Upload } from 'lucide-react';
import { writeBatch, doc } from 'firebase/firestore';
import { db } from '../config/firebase';

const Settings: React.FC = () => {
  const [success, setSuccess] = useState(false);
  const [institution, setInstitution] = useState({
    name: 'Main Campus - Tech University',
    address: '123 Academic Lane, Knowledge City',
    contact: 'admin@techuniversity.edu',
    logo_url: ''
  });

  const [config, setConfig] = useState({
    attendanceRadius: 50,
    sessionTimeout: 60,
    trustThreshold: 0.75,
    autoBackup: true,
    realTimeSimulation: false
  });

  const handleSave = () => {
    // In a real app, we would write these to a 'settings' or 'config' collection in Firestore
    setSuccess(true);
  };

  return (
    <Box>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>
          System Settings
        </Typography>
        <Typography variant="body1" color="text.secondary">
          Configure global parameters and manage institutional identity.
        </Typography>
      </Box>

      <Grid container spacing={3}>
        {/* Institution Profile */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 3 }}>
                <Building2 size={20} />
                <Typography variant="h6" sx={{ fontWeight: 600 }}>Institution Profile</Typography>
              </Stack>
              <Stack spacing={3}>
                <TextField 
                  label="Institution Name" 
                  fullWidth 
                  value={institution.name}
                  onChange={(e) => setInstitution({ ...institution, name: e.target.value })}
                />
                <TextField 
                  label="Office Address" 
                  fullWidth 
                  multiline 
                  rows={2}
                  value={institution.address}
                  onChange={(e) => setInstitution({ ...institution, address: e.target.value })}
                />
                <TextField 
                  label="Administrative Email" 
                  fullWidth
                  value={institution.contact}
                  onChange={(e) => setInstitution({ ...institution, contact: e.target.value })}
                />
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        {/* Attendance Configuration */}
        <Grid item xs={12} md={6}>
          <Card>
            <CardContent>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 3 }}>
                <Shield size={20} />
                <Typography variant="h6" sx={{ fontWeight: 600 }}>Attendance Guardrails</Typography>
              </Stack>
              <Stack spacing={3}>
                <TextField 
                  label="Geofence Radius (meters)" 
                  type="number" 
                  fullWidth
                  helperText="Maximum allowed distance for student verification"
                  value={config.attendanceRadius}
                  onChange={(e) => setConfig({ ...config, attendanceRadius: parseInt(e.target.value) })}
                />
                <TextField 
                  label="Session Timeout (minutes)" 
                  type="number" 
                  fullWidth
                  helperText="Automatic closure of attendance sessions"
                  value={config.sessionTimeout}
                  onChange={(e) => setConfig({ ...config, sessionTimeout: parseInt(e.target.value) })}
                />
                <TextField 
                  label="Trust Score Threshold" 
                  type="number" 
                  fullWidth
                  helperText="Minimum score to be marked 'Present' automatically (0.0 - 1.0)"
                  value={config.trustThreshold}
                  onChange={(e) => setConfig({ ...config, trustThreshold: parseFloat(e.target.value) })}
                />
              </Stack>
            </CardContent>
          </Card>
        </Grid>

        {/* Bulk Data Management */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 3 }}>
                <Upload size={20} />
                <Typography variant="h6" sx={{ fontWeight: 600 }}>Bulk Data Onboarding</Typography>
              </Stack>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
                Upload a CSV file to add multiple students or faculty members at once. 
                The CSV must follow the standardized template (Email, Full Name, Department, Role).
              </Typography>
              <Box 
                sx={{ 
                  border: '2px dashed rgba(0,0,0,0.1)', 
                  borderRadius: 2, 
                  p: 4, 
                  textAlign: 'center',
                  bgcolor: 'rgba(0,0,0,0.01)',
                  cursor: 'pointer',
                  '&:hover': { bgcolor: 'rgba(0,0,0,0.03)' }
                }}
                onClick={() => document.getElementById('bulk-upload-input')?.click()}
              >
                <input 
                  type="file" 
                  id="bulk-upload-input" 
                  style={{ display: 'none' }} 
                  accept=".csv"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      alert(`File "${file.name}" received. In a production environment, this would be parsed and uploaded via Firestore writeBatch.`);
                    }
                  }}
                />
                <Upload size={32} style={{ opacity: 0.5, marginBottom: 8 }} />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Click to upload or drag and drop CSV
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Maximum file size: 5MB
                </Typography>
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* System Operations */}
        <Grid item xs={12}>
          <Card>
            <CardContent>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 3 }}>
                <Database size={20} />
                <Typography variant="h6" sx={{ fontWeight: 600 }}>Operational Control</Typography>
              </Stack>
              <Grid container spacing={3}>
                <Grid item xs={12} md={6}>
                  <FormControlLabel
                    control={<Switch checked={config.autoBackup} onChange={(e) => setConfig({ ...config, autoBackup: e.target.checked })} />}
                    label="Automated Nightly Backup"
                  />
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 4 }}>
                    Export whole database to JSON in Firebase Storage every 24 hours.
                  </Typography>
                </Grid>
                <Grid item xs={12} md={6}>
                  <FormControlLabel
                    control={<Switch checked={config.realTimeSimulation} onChange={(e) => setConfig({ ...config, realTimeSimulation: e.target.checked })} />}
                    label="Real-Time Verification Stream"
                  />
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', ml: 4 }}>
                    Enable high-frequency UI updates for live session progress.
                  </Typography>
                </Grid>
              </Grid>
            </CardContent>
            <Divider />
            <Box sx={{ p: 2, display: 'flex', justifyContent: 'flex-end', gap: 2 }}>
              <Button variant="outlined" color="inherit">Reset Defaults</Button>
              <Button 
                variant="contained" 
                startIcon={<Save size={18} />} 
                onClick={handleSave}
              >
                Save Configuration
              </Button>
            </Box>
          </Card>
        </Grid>
      </Grid>

      <Snackbar open={success} autoHideDuration={3000} onClose={() => setSuccess(false)}>
        <Alert severity="success" sx={{ width: '100%' }}>
          Settings updated successfully!
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default Settings;
