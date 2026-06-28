import React, { useState } from 'react';
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, Stack, Button,
  Grid, Avatar, IconButton, Tooltip,
  Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, MenuItem, Snackbar,
} from '@mui/material';
import {
  ArrowLeft, User, GraduationCap, RefreshCw, Send,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useStudents } from '../../../hooks/useApi';
import { useSendUserNotification } from '../../notifications/hooks/useNotifications';
import type { TargetedNotificationRequest } from '../../notifications/types';

const StudentDetail: React.FC = () => {
  const { studentId } = useParams<{ studentId: string }>();
  const navigate = useNavigate();
  const { data: students, isLoading, error, refetch } = useStudents(500);

  const student = students?.find((s) => s.id === studentId || s.student_id === studentId || s.roll_number === studentId);

  const sendNotif = useSendUserNotification();
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifForm, setNotifForm] = useState<TargetedNotificationRequest>({
    title: '',
    body: '',
    priority: 'P2',
    notification_type: 'system',
    requires_acknowledgement: false,
  });
  const [snackbar, setSnackbar] = useState<{ message: string; severity: 'success' | 'error' } | null>(null);

  const handleSendNotification = async () => {
    if (!student) return;
    try {
      await sendNotif.mutateAsync({
        userId: student.student_id || student.id,
        payload: notifForm,
      });
      setSnackbar({ message: 'Notification sent successfully', severity: 'success' });
      setNotifOpen(false);
      setNotifForm({ title: '', body: '', priority: 'P2', notification_type: 'system', requires_acknowledgement: false });
    } catch {
      setSnackbar({ message: 'Failed to send notification', severity: 'error' });
    }
  };

  if (error || (!isLoading && !student)) {
    return (
      <Box sx={{ p: 4 }}>
        <Button
          variant="text"
          startIcon={<ArrowLeft size={18} />}
          onClick={() => navigate(-1)}
          sx={{ mb: 3 }}
        >
          Back to Students
        </Button>
        <Alert severity="error">
          {error ? `Failed to load student: ${error.message}` : 'Student not found'}
        </Alert>
      </Box>
    );
  }

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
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
                <Typography variant="body2" color="text.secondary">Loading student details...</Typography>
              </Box>
            ) : student ? (
              <>
                <Avatar sx={{ width: 48, height: 48, bgcolor: 'primary.main', fontSize: 18 }}>
                  {getInitials(student.name || student.full_name || 'S')}
                </Avatar>
                <Box>
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>
                    {student.name || student.full_name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {student.roll_number || student.student_id} • {student.department || 'N/A'}
                  </Typography>
                </Box>
              </>
            ) : null}
          </Stack>

          {!isLoading && student && (
            <Stack direction="row" spacing={1}>
              <Button
                variant="contained"
                startIcon={<Send size={16} />}
                onClick={() => setNotifOpen(true)}
                sx={{ borderRadius: 3 }}
              >
                Send Notification
              </Button>
              <Chip
                label={student.status || 'active'}
                color={student.status === 'active' ? 'success' : 'default'}
                size="medium"
                sx={{ textTransform: 'capitalize' }}
              />
              <Tooltip title="Refresh data">
                <IconButton onClick={() => refetch()}>
                  <RefreshCw size={20} />
                </IconButton>
              </Tooltip>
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
        ) : student ? (
          <Grid container spacing={3}>
            {/* Student Info */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Card sx={{ p: 3, borderRadius: 3, height: '100%' }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <User size={20} /> Student Information
                </Typography>
                <InfoTable>
                  <InfoRow label="Student ID" value={student.student_id || '-'} />
                  <InfoRow label="Roll Number" value={student.roll_number || '-'} />
                  <InfoRow label="Full Name" value={student.name || student.full_name || '-'} />
                  <InfoRow label="Email" value={student.email || '-'} />
                  <InfoRow label="Department" value={student.department || '-'} />
                  <InfoRow label="Section" value={student.section || '-'} />
                  <InfoRow label="Year" value={student.year || '-'} />
                  <InfoRow label="Status" value={student.status || '-'} />
                </InfoTable>
              </Card>
            </Grid>

            {/* Academic Info */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Card sx={{ p: 3, borderRadius: 3, height: '100%' }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <GraduationCap size={20} /> Academic Details
                </Typography>
                <InfoTable>
                  <InfoRow label="Department ID" value={student.department_id || '-'} />
                  <InfoRow label="Section ID" value={student.section_id || '-'} />
                  <InfoRow label="Academic Year" value={student.year ? `Year ${student.year}` : '-'} />
                </InfoTable>
              </Card>
            </Grid>
          </Grid>
        ) : null}
      </Box>

      <Dialog open={notifOpen} onClose={() => setNotifOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 4 } }}>
        <DialogTitle sx={{ fontWeight: 800, px: 3, pt: 3 }}>
          Send Notification — {student?.name || student?.full_name}
        </DialogTitle>
        <DialogContent dividers sx={{ px: 3, py: 2 }}>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              label="Title"
              value={notifForm.title}
              onChange={(e) => setNotifForm(f => ({ ...f, title: e.target.value }))}
              fullWidth
              required
            />
            <TextField
              label="Message Body"
              value={notifForm.body}
              onChange={(e) => setNotifForm(f => ({ ...f, body: e.target.value }))}
              fullWidth
              required
              multiline
              rows={4}
            />
            <TextField
              select
              label="Priority"
              value={notifForm.priority}
              onChange={(e) => setNotifForm(f => ({ ...f, priority: e.target.value as 'P1' | 'P2' | 'P3' }))}
              fullWidth
            >
              <MenuItem value="P1">P1 — Emergency</MenuItem>
              <MenuItem value="P2">P2 — Important</MenuItem>
              <MenuItem value="P3">P3 — Informational</MenuItem>
            </TextField>
            <TextField
              select
              label="Type"
              value={notifForm.notification_type}
              onChange={(e) => setNotifForm(f => ({ ...f, notification_type: e.target.value as TargetedNotificationRequest['notification_type'] }))}
              fullWidth
            >
              <MenuItem value="system">System</MenuItem>
              <MenuItem value="broadcast">Broadcast</MenuItem>
              <MenuItem value="academic">Academic</MenuItem>
              <MenuItem value="attendance">Attendance</MenuItem>
              <MenuItem value="emergency">Emergency</MenuItem>
              <MenuItem value="placement">Placement</MenuItem>
              <MenuItem value="chat">Chat</MenuItem>
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setNotifOpen(false)} color="inherit" sx={{ borderRadius: 3 }}>
            Cancel
          </Button>
          <Button
            onClick={handleSendNotification}
            variant="contained"
            disabled={sendNotif.isPending || !notifForm.title || !notifForm.body}
            sx={{ borderRadius: 3, px: 3 }}
          >
            {sendNotif.isPending ? 'Sending...' : 'Send'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={!!snackbar}
        autoHideDuration={4000}
        onClose={() => setSnackbar(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert severity={snackbar?.severity || 'info'} variant="filled" sx={{ borderRadius: 3 }}>
          {snackbar?.message}
        </Alert>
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

export default StudentDetail;
