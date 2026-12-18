import React, { useState } from 'react';
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, Stack, Button,
  Grid, Avatar, IconButton, Tooltip, Dialog, DialogTitle, DialogContent,
  DialogActions, TextField, MenuItem, Snackbar,
} from '@mui/material';
import {
  ArrowLeft, User, Briefcase, RefreshCw, Edit3, Trash2, Send,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { Reveal } from '@shared/components/Reveal';
import { useFaculty, useUpdateFaculty, useDeleteFaculty } from '../../../hooks/useApi';
import { useSendUserNotification } from '../../notifications/hooks/useNotifications';
import type { TargetedNotificationRequest } from '../../notifications/types';

const FacultyDetail: React.FC = () => {
  const { facultyId } = useParams<{ facultyId: string }>();
  const navigate = useNavigate();
  const { data: faculty, isLoading, error, refetch } = useFaculty(200);

  const sendNotif = useSendUserNotification();
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifForm, setNotifForm] = useState<TargetedNotificationRequest>({
    title: '',
    body: '',
    priority: 'P2',
    notification_type: 'system',
    requires_acknowledgement: false,
  });

  const departments = React.useMemo(() => {
    if (!faculty) return [];
    const seen = new Set<string>();
    const result: { id: string; name: string }[] = [];
    faculty.forEach((f) => {
      if (f.department_id && f.department && !seen.has(f.department_id)) {
        seen.add(f.department_id);
        result.push({ id: f.department_id, name: f.department });
      }
    });
    return result;
  }, [faculty]);

  const updateMutation = useUpdateFaculty();
  const deleteMutation = useDeleteFaculty();

  const member = faculty?.find((f) => f.id === facultyId || f.employee_id === facultyId);

  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState<Record<string, string>>({});
  const [snackbar, setSnackbar] = useState<{ message: string; severity: 'success' | 'error' } | null>(null);

  const openEdit = () => {
    if (!member) return;
    setEditForm({
      name: member.name || '',
      email: member.email || '',
      phone: member.phone || '',
      employee_id: member.employee_id || '',
      designation: member.designation || '',
      department_id: member.department_id || '',
    });
    setEditOpen(true);
  };

  const handleSave = async () => {
    if (!member) return;
    try {
      await updateMutation.mutateAsync({ id: member.id, ...editForm });
      setSnackbar({ message: 'Faculty updated successfully', severity: 'success' });
      setEditOpen(false);
      refetch();
    } catch {
      setSnackbar({ message: 'Failed to update faculty', severity: 'error' });
    }
  };

  const handleDelete = () => {
    if (!member) return;
    if (window.confirm(`Delete ${member.name}? This will deactivate their account.`)) {
      deleteMutation.mutate(member.id, {
        onSuccess: () => {
          setSnackbar({ message: 'Faculty deleted', severity: 'success' });
          setTimeout(() => navigate(-1), 1000);
        },
        onError: () => {
          setSnackbar({ message: 'Failed to delete faculty', severity: 'error' });
        },
      });
    }
  };

  if (error || (!isLoading && !member)) {
    return (
      <Box sx={{ p: 4 }}>
        <Button
          variant="text"
          startIcon={<ArrowLeft size={18} />}
          onClick={() => navigate(-1)}
          sx={{ mb: 3 }}
        >
          Back to Faculty
        </Button>
        <Alert severity="error">
          {error ? `Failed to load faculty: ${error.message}` : 'Faculty member not found'}
        </Alert>
      </Box>
    );
  }

  const getInitials = (name: string) => {
    return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <Reveal as="div" delay={0.05} y={9}>
      <Box sx={{ p: { xs: 2, sm: 3 }, borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, justifyContent: 'space-between', alignItems: { xs: 'stretch', md: 'center' }, gap: 2, maxWidth: 1400, mx: 'auto' }}>
          <Stack direction="row" spacing={2} alignItems="center">
            <IconButton onClick={() => navigate(-1)} aria-label="Go back">
              <ArrowLeft size={24} />
            </IconButton>
            {isLoading ? (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <CircularProgress size={24} />
                <Typography variant="body2" color="text.secondary">Loading faculty details...</Typography>
              </Box>
            ) : member ? (
              <>
                <Avatar sx={{ width: 48, height: 48, bgcolor: 'secondary.main', fontSize: 18, flexShrink: 0 }}>
                  {getInitials(member.name || 'F')}
                </Avatar>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="h5" sx={{ fontWeight: 700, fontSize: { xs: '1.2rem', sm: '1.5rem' }, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {member.name}
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    {member.employee_id || 'N/A'} • {member.department || 'N/A'}
                  </Typography>
                </Box>
              </>
            ) : null}
          </Stack>

          {!isLoading && member && (
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ xs: 'stretch', sm: 'center' }} sx={{ width: { xs: '100%', md: 'auto' } }}>
              <Button
                variant="contained"
                startIcon={<Send size={16} />}
                onClick={() => setNotifOpen(true)}
                sx={{ borderRadius: 3, width: { xs: '100%', sm: 'auto' } }}
              >
                Send Notification
              </Button>
              <Button
                variant="outlined"
                startIcon={<Edit3 size={16} />}
                onClick={openEdit}
                sx={{ borderRadius: 3, width: { xs: '100%', sm: 'auto' } }}
              >
                Edit
              </Button>
              <Button
                variant="outlined"
                color="error"
                startIcon={<Trash2 size={16} />}
                onClick={handleDelete}
                disabled={deleteMutation.isPending}
                sx={{ borderRadius: 3, width: { xs: '100%', sm: 'auto' } }}
              >
                {deleteMutation.isPending ? 'Deleting...' : 'Delete'}
              </Button>
              <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
                <Chip
                  label={member.status || 'active'}
                  color={member.status === 'active' ? 'success' : 'default'}
                  size="medium"
                  sx={{ textTransform: 'capitalize' }}
                />
                <Tooltip title="Refresh data">
                  <IconButton aria-label="Refresh data" onClick={() => refetch()}>
                    <RefreshCw size={20} />
                  </IconButton>
                </Tooltip>
              </Stack>
            </Stack>
          )}
        </Box>
      </Box>
      </Reveal>

      <Reveal as="div" delay={0.12} y={9}>
      <Box sx={{ p: 3, maxWidth: 1400, mx: 'auto' }}>
        {isLoading ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}>
            <CircularProgress />
          </Box>
        ) : member ? (
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, md: 6 }}>
              <Card sx={{ p: 3, borderRadius: 3, height: '100%' }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <User size={20} /> Faculty Information
                </Typography>
                <InfoTable>
                  <InfoRow label="Employee ID" value={member.employee_id || '-'} />
                  <InfoRow label="Full Name" value={member.name || '-'} />
                  <InfoRow label="Email" value={member.email || '-'} />
                  <InfoRow label="Phone" value={member.phone || '-'} />
                  <InfoRow label="Department" value={member.department || '-'} />
                  <InfoRow label="Designation" value={member.designation || '-'} />
                  <InfoRow label="Status" value={member.status || '-'} />
                </InfoTable>
              </Card>
            </Grid>

            <Grid size={{ xs: 12, md: 6 }}>
              <Card sx={{ p: 3, borderRadius: 3, height: '100%' }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Briefcase size={20} /> Employment Details
                </Typography>
                <InfoTable>
                  <InfoRow label="Department ID" value={member.department_id || '-'} />
                  <InfoRow label="Role" value={member.designation || 'Faculty'} />
                </InfoTable>
              </Card>
            </Grid>
          </Grid>
        ) : null}
      </Box>
      </Reveal>

      <Dialog aria-labelledby="dialog-title-1" open={notifOpen} onClose={() => setNotifOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 4 } }}>
        <DialogTitle id="dialog-title-1" sx={{ fontWeight: 800, px: 3, pt: 3 }}>
          Send Notification — {member?.name}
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
            onClick={async () => {
              if (!member) return;
              try {
                await sendNotif.mutateAsync({
                  userId: member.id,
                  payload: notifForm,
                });
                setSnackbar({ message: 'Notification sent successfully', severity: 'success' });
                setNotifOpen(false);
                setNotifForm({ title: '', body: '', priority: 'P2', notification_type: 'system', requires_acknowledgement: false });
              } catch {
                setSnackbar({ message: 'Failed to send notification', severity: 'error' });
              }
            }}
            variant="contained"
            disabled={sendNotif.isPending || !notifForm.title || !notifForm.body}
            sx={{ borderRadius: 3, px: 3 }}
          >
            {sendNotif.isPending ? 'Sending...' : 'Send'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog aria-labelledby="dialog-title-2" open={editOpen} onClose={() => setEditOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 4 } }}>
        <DialogTitle id="dialog-title-2" sx={{ fontWeight: 800, px: 3, pt: 3 }}>Edit Faculty</DialogTitle>
        <DialogContent dividers sx={{ px: 3, py: 2 }}>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Full Name" value={editForm.name || ''} onChange={(e) => setEditForm(f => ({ ...f, name: e.target.value }))} fullWidth />
            <TextField label="Email" value={editForm.email || ''} onChange={(e) => setEditForm(f => ({ ...f, email: e.target.value }))} fullWidth />
            <TextField label="Phone" value={editForm.phone || ''} onChange={(e) => setEditForm(f => ({ ...f, phone: e.target.value }))} fullWidth />
            <TextField label="Employee ID" value={editForm.employee_id || ''} onChange={(e) => setEditForm(f => ({ ...f, employee_id: e.target.value }))} fullWidth />
            <TextField label="Designation" value={editForm.designation || ''} onChange={(e) => setEditForm(f => ({ ...f, designation: e.target.value }))} fullWidth />
            <TextField select label="Department" value={editForm.department_id || ''} onChange={(e) => setEditForm(f => ({ ...f, department_id: e.target.value }))} fullWidth>
              <MenuItem value="">None</MenuItem>
              {departments.map((d) => (
                <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>
              ))}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setEditOpen(false)} color="inherit" sx={{ borderRadius: 3 }}>Cancel</Button>
          <Button onClick={handleSave} variant="contained" disabled={updateMutation.isPending || !editForm.name} sx={{ borderRadius: 3, px: 3 }}>
            {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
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

const InfoTable: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
    {children}
  </Box>
);

const InfoRow: React.FC<{ label: string; value: string | number }> = ({ label, value }) => (
  <Box component="tr" sx={{ borderBottom: '1px solid', borderColor: 'divider' }}>
    <Box component="td" sx={{ py: 1.5, pr: 2, fontWeight: 600, color: 'text.secondary', width: { xs: '38%', sm: 140 }, fontSize: { xs: '0.82rem', sm: '0.875rem' }, verticalAlign: 'top' }}>{label}</Box>
    <Box component="td" sx={{ py: 1.5, color: 'text.primary', fontSize: { xs: '0.82rem', sm: '0.875rem' }, wordBreak: 'break-word' }}>{value}</Box>
  </Box>
);

export default FacultyDetail;
