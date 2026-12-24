import React, { useState, useMemo } from 'react';
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, Stack, Button,
  Grid, Avatar, IconButton, Tooltip,
  Dialog, DialogTitle, DialogContent, DialogActions,
  TextField, MenuItem, Snackbar, Divider
} from '@mui/material';
import {
  ArrowLeft, User, GraduationCap, RefreshCw, Pencil, CheckCircle2,
} from 'lucide-react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import { useTheme } from '@mui/material';
import { Reveal } from '@shared/components/Reveal';
import { normaliseApiError } from '@shared/lib/apiError';
import {
  useStudent, useUpdateStudent, useDeleteStudent,
  useResetStudentDevice, useToggleStudentStatus, useDepartments, useSections
} from '../../../hooks/useApi';
import { usePrograms } from '../../structure/api/useStructure';
import { useSendUserNotification } from '../../notifications/hooks/useNotifications';
import type { TargetedNotificationRequest } from '../../notifications/types';
import apiClient from '@config/apiClient';
import { uploadStudentPhoto } from '../../../features/id-cards/utils/photoUpload';
import { useAuthStore } from '@store/authStore';
import {
  readFacultyFollowups,
  todayFollowupDateKey,
} from '@shared/utils/facultyFollowups';
import StudentAttendanceCalendar from '../../faculty-self/components/StudentAttendanceCalendar'
import StudentLifecycle from '../components/StudentLifecycle';

const formatYear = (val: string | number | undefined | null) => {
  if (!val) return '-'
  const num = Number(val)
  if (isNaN(num)) return String(val)
  if (num === 1) return '1st Year'
  if (num === 2) return '2nd Year'
  if (num === 3) return '3rd Year'
  if (num >= 4) return `${num}th Year`
  return `${val} Year`
}

const StudentDetail: React.FC = () => {
  const { studentId } = useParams<{ studentId: string }>();
  const navigate = useNavigate();
  const theme = useTheme();

  const { data: student, isLoading, error, refetch } = useStudent(studentId);
  const { data: departmentsList } = useDepartments();
  const { data: sectionsList } = useSections();
  const { data: programsList } = usePrograms();

  const updateStudent = useUpdateStudent();
  const deleteStudent = useDeleteStudent();
  const resetDevice = useResetStudentDevice();
  const toggleStatus = useToggleStudentStatus();

  // Faculty Absentee "Called" status — read the SAME frontend-only followup
  // store used by Faculty Absentees (no duplicated/mock data). Student-specific
  // via the followup store keyed by faculty + date + student_id.
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const facultyKey = user?.uid || user?.email || '';
  // Attendance calendar is a faculty-axis feature; gate it so the admin/hod/
  // oversight/infra Student Detail views render exactly as before.
  const isFacultyRoute = location.pathname.includes('/faculty/');
  const followupDateKey = useMemo(() => {
    const stateDate = (location.state as { followupDateKey?: string } | null)?.followupDateKey;
    return stateDate || todayFollowupDateKey();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.key]);
  const markedCalled = useMemo(
    () => Boolean(studentId && readFacultyFollowups(facultyKey, followupDateKey)[studentId]?.called),
    [studentId, facultyKey, followupDateKey]
  );


  // Edit Form State
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [editFormError, setEditFormError] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    name: '',
    department_id: '',
    section_id: '',
    year: 4,
    enrollment_year: 2023,
    phone: '',
    dob: '',
    gender: '',
    personal_email: '',
    father_name: '',
    father_phone: '',
    permanent_address: '',
    admission_type: '',
    entrance_rank: 0,
    ssc_school: '',
    ssc_score: 0.0,
    ssc_passout_year: 2020,
    inter_college: '',
    inter_score: 0.0,
    inter_passout_year: 2022,
    diploma_college: '',
    diploma_score: 0.0,
    diploma_passout_year: 2022,
    btech_cgpa: 0.0,
    backlogs_count: 0,
    // Optional ID-card fields (flower_new_one theme).
    village: '',
    category: '',
    photo_url: '',
  });
  const [photoUploading, setPhotoUploading] = useState(false);

  // UI-014: sections are filtered by the selected department (through the
  // department's programmes) instead of offering every section in the tenant.
  const visibleSections = useMemo(() => {
    const all = sectionsList || [];
    const dept = editForm.department_id;
    if (!dept) return all;
    const programIds = new Set(
      (programsList || []).filter((p) => p.department_id === dept).map((p) => p.id),
    );
    return all.filter((s) => !s.program_id || programIds.has(s.program_id));
  }, [sectionsList, programsList, editForm.department_id]);

  // Action Dialog States
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmDeviceReset, setConfirmDeviceReset] = useState(false);
  const [confirmStatusToggle, setConfirmStatusToggle] = useState(false);

  // Notification Dialog States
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

  const handleOpenEdit = () => {
    if (!student) return;
    setEditForm({
      name: student.name || '',
      department_id: student.department_id || '',
      section_id: student.section_id || '',
      year: student.year || 4,
      enrollment_year: student.enrollment_year || 2023,
      phone: student.phone || '',
      dob: student.dob || '',
      gender: student.gender || '',
      personal_email: student.personal_email || '',
      father_name: student.father_name || '',
      father_phone: student.father_phone || '',
      permanent_address: student.permanent_address || '',
      admission_type: student.admission_type || '',
      entrance_rank: student.entrance_rank || 0,
      ssc_school: student.ssc_school || '',
      ssc_score: student.ssc_score || 0.0,
      ssc_passout_year: student.ssc_passout_year || 2020,
      inter_college: student.inter_college || '',
      inter_score: student.inter_score || 0.0,
      inter_passout_year: student.inter_passout_year || 2022,
      diploma_college: student.diploma_college || '',
      diploma_score: student.diploma_score || 0.0,
      diploma_passout_year: student.diploma_passout_year || 2022,
      btech_cgpa: student.btech_cgpa || 0.0,
      backlogs_count: student.backlogs_count || 0,
      village: (student as any).village || '',
      category: (student as any).category || '',
      photo_url: (student as any).photo_url || '',
    });
    setEditDialogOpen(true);
  };

  const handleEditPhotoSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setPhotoUploading(true);
    try {
      const url = await uploadStudentPhoto(file, apiClient);
      setEditForm((f) => ({ ...f, photo_url: url }));
    } catch (err: any) {
      setEditFormError(err?.message || err?.response?.data?.detail || 'Photo upload failed.');
    } finally {
      setPhotoUploading(false);
    }
  };

  const handleUpdateStudent = async () => {
    if (!student) return;
    try {
      setEditFormError(null);
      await updateStudent.mutateAsync({
        id: student.id,
        // ADMIN-004: send the version we loaded so a stale save gets 409.
        expected_updated_at: student.updated_at || undefined,
        name: editForm.name.trim() || undefined,
        department_id: editForm.department_id || undefined,
        section_id: editForm.section_id || undefined,
        year: editForm.year,
        enrollment_year: editForm.enrollment_year,
        phone: editForm.phone.trim() || undefined,
        dob: editForm.dob || undefined,
        gender: editForm.gender || undefined,
        personal_email: editForm.personal_email.trim() || undefined,
        father_name: editForm.father_name.trim() || undefined,
        father_phone: editForm.father_phone.trim() || undefined,
        permanent_address: editForm.permanent_address.trim() || undefined,
        admission_type: editForm.admission_type || undefined,
        entrance_rank: editForm.entrance_rank || undefined,
        ssc_school: editForm.ssc_school.trim() || undefined,
        ssc_score: editForm.ssc_score || undefined,
        ssc_passout_year: editForm.ssc_passout_year || undefined,
        inter_college: editForm.inter_college.trim() || undefined,
        inter_score: editForm.inter_score || undefined,
        inter_passout_year: editForm.inter_passout_year || undefined,
        diploma_college: editForm.diploma_college.trim() || undefined,
        diploma_score: editForm.diploma_score || undefined,
        diploma_passout_year: editForm.diploma_passout_year || undefined,
        btech_cgpa: editForm.btech_cgpa || undefined,
        backlogs_count: editForm.backlogs_count || undefined,
        village: editForm.village.trim() || undefined,
        category: editForm.category.trim() || undefined,
        photo_url: editForm.photo_url || undefined,
      });
      setSnackbar({ message: 'Student profile updated successfully', severity: 'success' });
      setEditDialogOpen(false);
      refetch();
    } catch (err: any) {
      setEditFormError(err?.response?.data?.detail || 'Failed to update student profile.');
    }
  };

  const handleDelete = async () => {
    if (!student) return;
    try {
      await deleteStudent.mutateAsync(student.id);
      setSnackbar({ message: 'Student archived successfully', severity: 'success' });
      setConfirmDelete(false);
      setTimeout(() => navigate(-1), 1000);
    } catch (err) {
      setSnackbar({ message: normaliseApiError(err, 'Failed to archive student'), severity: 'error' });
    }
  };

  const handleResetDevice = async () => {
    if (!student) return;
    try {
      await resetDevice.mutateAsync(student.id);
      setSnackbar({ message: 'Device binding cleared successfully', severity: 'success' });
      setConfirmDeviceReset(false);
    } catch (err) {
      setSnackbar({ message: normaliseApiError(err, 'Failed to clear device binding'), severity: 'error' });
    }
  };

  const handleToggleStatus = async () => {
    if (!student) return;
    try {
      const currentStatus = student.status === 'active' ? 'ACTIVE' : 'BLOCKED';
      await toggleStatus.mutateAsync({ userId: student.id, currentStatus });
      setSnackbar({ message: 'Access status toggled successfully', severity: 'success' });
      setConfirmStatusToggle(false);
      refetch();
    } catch (err) {
      setSnackbar({ message: normaliseApiError(err, 'Failed to toggle access status'), severity: 'error' });
    }
  };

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
    } catch (err) {
      setSnackbar({ message: normaliseApiError(err, 'Failed to send notification'), severity: 'error' });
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
                <Typography variant="body2" color="text.secondary">Loading student details...</Typography>
              </Box>
            ) : student ? (
              <>
                <Avatar sx={{ width: 48, height: 48, bgcolor: 'primary.main', fontSize: 18, flexShrink: 0 }}>
                  {getInitials(student.name || student.full_name || 'S')}
                </Avatar>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="h5" sx={{ fontWeight: 700, fontSize: { xs: '1.2rem', sm: '1.5rem' }, overflow: 'hidden', textOverflow: 'ellipsis' }}>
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
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} alignItems={{ xs: 'stretch', sm: 'center' }} sx={{ width: { xs: '100%', md: 'auto' } }}>
              {markedCalled && (
                <Chip
                  label="Called"
                  icon={<CheckCircle2 size={14} />}
                  color="success"
                  size="medium"
                  sx={{ fontWeight: 750, textTransform: 'uppercase', alignSelf: { xs: 'flex-start', sm: 'center' }, flexShrink: 0 }}
                />
              )}
              <Button
                variant="outlined"
                color="inherit"
                startIcon={<Pencil size={16} />}
                onClick={handleOpenEdit}
                sx={{ borderRadius: 2.5, width: { xs: '100%', sm: 'auto' } }}
              >
                Edit Profile
              </Button>
              <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
                <Chip
                  label={student.status || 'active'}
                  color={student.status === 'active' ? 'success' : 'default'}
                  size="medium"
                  sx={{ textTransform: 'capitalize', fontWeight: 750 }}
                />
                <Tooltip title="Refresh data">
                  <IconButton onClick={() => refetch()}>
                    <RefreshCw size={20} />
                  </IconButton>
                </Tooltip>
              </Stack>
            </Stack>
          )}
        </Box>
      </Box>
      </Reveal>

      {/* Content */}
      <Reveal as="div" delay={0.12} y={9}>
      <Box sx={{ p: 3, maxWidth: 1400, mx: 'auto' }}>
        {isLoading ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}>
            <CircularProgress />
          </Box>
        ) : student ? (
          <>
          <Grid container spacing={3}>
            {/* Student Info */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Card sx={{ p: 3, borderRadius: 3, height: '100%' }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <User size={20} color={theme.palette.primary.main} /> Student Information
                </Typography>
                <InfoTable>
                  <InfoRow label="Student ID" value={student.student_id || '-'} />
                  <InfoRow label="Roll Number" value={student.roll_number || '-'} />
                  <InfoRow label="Full Name" value={student.name || student.full_name || '-'} />
                  <InfoRow label="Email" value={student.email || '-'} />
                  <InfoRow label="Phone" value={student.phone || '-'} />
                  <InfoRow label="Gender" value={student.gender || '-'} />
                  <InfoRow label="Date of Birth" value={student.dob || '-'} />
                  <InfoRow label="Personal Email" value={student.personal_email || '-'} />
                </InfoTable>
              </Card>
            </Grid>

            {/* Academic Info */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Card sx={{ p: 3, borderRadius: 3, height: '100%' }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <GraduationCap size={20} color={theme.palette.primary.main} /> Academic Details
                </Typography>
                <InfoTable>
                  <InfoRow label="Department" value={student.department || '-'} />
                  <InfoRow label="Section" value={student.section || '-'} />
                  <InfoRow label="Year of Study" value={formatYear(student.year)} />
                  <InfoRow label="Enrollment Year" value={student.enrollment_year || '-'} />
                  <InfoRow label="Admission Type" value={student.admission_type || '-'} />
                  <InfoRow label="Entrance Rank" value={student.entrance_rank || '-'} />
                  <InfoRow label="B.Tech CGPA" value={student.btech_cgpa != null ? `${student.btech_cgpa} / 10` : '-'} />
                  <InfoRow label="Active Backlogs" value={student.backlogs_count != null ? student.backlogs_count : '-'} />
                </InfoTable>
              </Card>
            </Grid>

            {/* Admission & Committed Fee — read-only context from unified intake */}
            {(student as any)?.admission_context && (
              <Grid size={{ xs: 12, md: 6 }}>
                <Card sx={{ p: 3, borderRadius: 3, height: '100%' }}>
                  <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
                    Admission & Committed Fee
                  </Typography>
                  <InfoTable>
                    <InfoRow label="Admission Number" value={(student as any).admission_context.admission_no || '-'} />
                    <InfoRow label="Application Number" value={(student as any).admission_context.application_no || '-'} />
                    <InfoRow
                      label="Committed Fee Structure"
                      value={(student as any).admission_context.fee_structure_name
                        || (student as any).admission_context.fee_structure_id || '-'}
                    />
                    <InfoRow
                      label="Fee Agreed On"
                      value={(student as any).admission_context.fee_selected_at
                        ? new Date((student as any).admission_context.fee_selected_at).toLocaleDateString()
                        : '-'}
                    />
                  </InfoTable>
                </Card>
              </Grid>
            )}

            {/* Guardian & Address Info */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Card sx={{ p: 3, borderRadius: 3 }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>Parent / Guardian Details</Typography>
                <InfoTable>
                  <InfoRow label="Father's Name" value={student.father_name || '-'} />
                  <InfoRow label="Father's Phone" value={student.father_phone || '-'} />
                  <InfoRow label="Permanent Address" value={student.permanent_address || '-'} />
                </InfoTable>
              </Card>
            </Grid>

            {/* School Education Details */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Card sx={{ p: 3, borderRadius: 3 }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>Prior Academic History</Typography>
                <InfoTable>
                  <InfoRow label="SSC School" value={student.ssc_school || '-'} />
                  <InfoRow label="SSC Score" value={student.ssc_score || '-'} />
                  <InfoRow label="SSC Passout Year" value={student.ssc_passout_year || '-'} />
                  <Divider sx={{ my: 1 }} />
                  <InfoRow label="Inter College" value={student.inter_college || '-'} />
                  <InfoRow label="Inter Score" value={student.inter_score || '-'} />
                  <InfoRow label="Inter Passout Year" value={student.inter_passout_year || '-'} />
                  <Divider sx={{ my: 1 }} />
                  <InfoRow label="Diploma College" value={student.diploma_college || '-'} />
                  <InfoRow label="Diploma Score" value={student.diploma_score || '-'} />
                  <InfoRow label="Diploma Passout" value={student.diploma_passout_year || '-'} />
                </InfoTable>
              </Card>
            </Grid>

          </Grid>

          {/* The whole spine for one student: admission, fees, results,
              conduct and where their exit stands. */}
          <Box sx={{ mt: 3 }}>
            <StudentLifecycle studentId={student.student_id || studentId || ''} />
          </Box>

          {isFacultyRoute && (
            <Box sx={{ mt: 3 }}>
              <StudentAttendanceCalendar studentId={studentId || ''} studentName={student?.name || student?.full_name} />
            </Box>
          )}
          </>
        ) : null}
      </Box>
      </Reveal>

      {/* Edit Student Profile Dialog */}
      <Dialog open={editDialogOpen} onClose={() => setEditDialogOpen(false)} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: 4 } }}>
        <DialogTitle sx={{ fontWeight: 800, px: 3, pt: 3 }}>
          Edit Profile — {student?.name || student?.full_name}
        </DialogTitle>
        <DialogContent dividers sx={{ px: 3, py: 2 }}>
          {editFormError && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{editFormError}</Alert>}
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField label="Name" fullWidth required value={editForm.name} onChange={(e) => setEditForm(f => ({ ...f, name: e.target.value }))} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField label="Phone" fullWidth value={editForm.phone} onChange={(e) => setEditForm(f => ({ ...f, phone: e.target.value }))} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField select label="Department" fullWidth value={editForm.department_id} onChange={(e) => setEditForm(f => ({ ...f, department_id: e.target.value, section_id: '' }))}>
                <MenuItem value="">None</MenuItem>
                {departmentsList?.map((d) => <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField select label="Section" fullWidth value={editForm.section_id} onChange={(e) => setEditForm(f => ({ ...f, section_id: e.target.value }))}>
                <MenuItem value="">None</MenuItem>
                {visibleSections.map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField select label="Year of Study" fullWidth value={editForm.year} onChange={(e) => setEditForm(f => ({ ...f, year: Number(e.target.value) }))}>
                {[1, 2, 3, 4, 5].map(y => <MenuItem key={y} value={y}>{y}rd/th Year</MenuItem>)}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField label="Enrollment Year" type="number" fullWidth value={editForm.enrollment_year} onChange={(e) => setEditForm(f => ({ ...f, enrollment_year: Number(e.target.value) }))} />
            </Grid>

            {/* Extended Profile Fields */}
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Date of Birth"
                type="date"
                fullWidth
                slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: new Date().toISOString().slice(0, 10) } }}
                value={editForm.dob}
                onChange={(e) => setEditForm(f => ({ ...f, dob: e.target.value }))}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField select label="Gender" fullWidth value={editForm.gender} onChange={(e) => setEditForm(f => ({ ...f, gender: e.target.value }))}>
                <MenuItem value="">Unspecified</MenuItem>
                <MenuItem value="MALE">Male</MenuItem>
                <MenuItem value="FEMALE">Female</MenuItem>
                <MenuItem value="OTHER">Other</MenuItem>
              </TextField>
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField label="Personal Email" type="email" fullWidth value={editForm.personal_email} onChange={(e) => setEditForm(f => ({ ...f, personal_email: e.target.value }))} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField label="Father's Name" fullWidth value={editForm.father_name} onChange={(e) => setEditForm(f => ({ ...f, father_name: e.target.value }))} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField label="Father's Phone" fullWidth value={editForm.father_phone} onChange={(e) => setEditForm(f => ({ ...f, father_phone: e.target.value }))} />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField label="Permanent Address" fullWidth multiline rows={2} value={editForm.permanent_address} onChange={(e) => setEditForm(f => ({ ...f, permanent_address: e.target.value }))} />
            </Grid>
            {/* Optional ID-card fields — used by the flower_new_one theme. */}
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField label="Village" fullWidth value={editForm.village} onChange={(e) => setEditForm(f => ({ ...f, village: e.target.value }))} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField label="Category" fullWidth value={editForm.category} onChange={(e) => setEditForm(f => ({ ...f, category: e.target.value }))} />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500 }}>
                Card Photo (JPG / PNG / WEBP, max 2 MB, cropped to 3:4)
              </Typography>
              <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mt: 0.5 }}>
                <Button component="label" size="small" variant="outlined" disabled={photoUploading}
                  sx={{ borderRadius: 1.5, textTransform: 'none' }}>
                  {photoUploading ? 'Uploading…' : 'Choose Photo'}
                  <input hidden type="file" accept="image/jpeg,image/png,image/webp" onChange={handleEditPhotoSelected} />
                </Button>
                {photoUploading && <CircularProgress size={18} />}
                {editForm.photo_url && <Avatar src={editForm.photo_url} alt="Student photo" sx={{ width: 34, height: 34 }} />}
              </Stack>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField select label="Admission Type" fullWidth value={editForm.admission_type} onChange={(e) => setEditForm(f => ({ ...f, admission_type: e.target.value }))}>
                <MenuItem value="COUNSELING">Counseling</MenuItem>
                <MenuItem value="MANAGEMENT">Management</MenuItem>
                <MenuItem value="LATERAL_ENTRY">Lateral Entry</MenuItem>
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField label="Entrance Rank" type="number" fullWidth value={editForm.entrance_rank} onChange={(e) => setEditForm(f => ({ ...f, entrance_rank: Number(e.target.value) }))} />
            </Grid>

            {/* Prior Academics */}
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField label="SSC School Name" fullWidth value={editForm.ssc_school} onChange={(e) => setEditForm(f => ({ ...f, ssc_school: e.target.value }))} />
            </Grid>
            <Grid size={{ xs: 12, sm: 3 }}>
              <TextField label="SSC Score" type="number" fullWidth value={editForm.ssc_score} onChange={(e) => setEditForm(f => ({ ...f, ssc_score: Number(e.target.value) }))} />
            </Grid>
            <Grid size={{ xs: 12, sm: 3 }}>
              <TextField label="SSC Year" type="number" fullWidth value={editForm.ssc_passout_year} onChange={(e) => setEditForm(f => ({ ...f, ssc_passout_year: Number(e.target.value) }))} />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField label="Inter College Name" fullWidth value={editForm.inter_college} onChange={(e) => setEditForm(f => ({ ...f, inter_college: e.target.value }))} />
            </Grid>
            <Grid size={{ xs: 12, sm: 3 }}>
              <TextField label="Inter Score" type="number" fullWidth value={editForm.inter_score} onChange={(e) => setEditForm(f => ({ ...f, inter_score: Number(e.target.value) }))} />
            </Grid>
            <Grid size={{ xs: 12, sm: 3 }}>
              <TextField label="Inter Year" type="number" fullWidth value={editForm.inter_passout_year} onChange={(e) => setEditForm(f => ({ ...f, inter_passout_year: Number(e.target.value) }))} />
            </Grid>

            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField label="Diploma College Name" fullWidth value={editForm.diploma_college} onChange={(e) => setEditForm(f => ({ ...f, diploma_college: e.target.value }))} />
            </Grid>
            <Grid size={{ xs: 12, sm: 3 }}>
              <TextField label="Diploma Score" type="number" fullWidth value={editForm.diploma_score} onChange={(e) => setEditForm(f => ({ ...f, diploma_score: Number(e.target.value) }))} />
            </Grid>
            <Grid size={{ xs: 12, sm: 3 }}>
              <TextField label="Diploma Year" type="number" fullWidth value={editForm.diploma_passout_year} onChange={(e) => setEditForm(f => ({ ...f, diploma_passout_year: Number(e.target.value) }))} />
            </Grid>

            {/* Btech Stats */}
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField label="B.Tech CGPA" type="number" fullWidth value={editForm.btech_cgpa} onChange={(e) => setEditForm(f => ({ ...f, btech_cgpa: Number(e.target.value) }))} />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField label="Backlogs Count" type="number" fullWidth value={editForm.backlogs_count} onChange={(e) => setEditForm(f => ({ ...f, backlogs_count: Number(e.target.value) }))} />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setEditDialogOpen(false)} color="inherit" sx={{ borderRadius: 3 }}>
            Cancel
          </Button>
          <Button
            onClick={handleUpdateStudent}
            variant="contained"
            color="primary"
            disabled={updateStudent.isPending}
            sx={{ borderRadius: 3, px: 3 }}
          >
            {updateStudent.isPending ? 'Saving...' : 'Save Changes'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Confirmation Dialogs */}
      <Dialog open={confirmDelete} onClose={() => setConfirmDelete(false)}>
        <DialogTitle sx={{ fontWeight: 700 }}>Archive Student Record?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            Are you sure you want to archive {student?.name}? The student will be set to inactive and hidden from active rosters. This operation is fully reversible.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setConfirmDelete(false)}>Cancel</Button>
          <Button onClick={handleDelete} variant="contained" color="error" disabled={deleteStudent.isPending}>
            {deleteStudent.isPending ? 'Archiving...' : 'Archive'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={confirmDeviceReset} onClose={() => setConfirmDeviceReset(false)}>
        <DialogTitle sx={{ fontWeight: 700 }}>Clear Device Binding?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            Clear registered active device for {student?.name}? The student will be prompted to re-authenticate their device upon next login.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setConfirmDeviceReset(false)}>Cancel</Button>
          <Button onClick={handleResetDevice} variant="contained" color="warning" disabled={resetDevice.isPending}>
            {resetDevice.isPending ? 'Clearing...' : 'Clear Device'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={confirmStatusToggle} onClose={() => setConfirmStatusToggle(false)}>
        <DialogTitle sx={{ fontWeight: 700 }}>
          {student?.status === 'active' ? 'Deactivate Student Account?' : 'Activate Student Account?'}
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            Are you sure you want to {student?.status === 'active' ? 'deactivate' : 'reactivate'} {student?.name}'s account?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setConfirmStatusToggle(false)}>Cancel</Button>
          <Button onClick={handleToggleStatus} variant="contained" color="primary" disabled={toggleStatus.isPending}>
            {toggleStatus.isPending ? 'Toggling...' : 'Confirm'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Send Notification Dialog */}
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
            color="primary"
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
    <Box component="tbody">
      {children}
    </Box>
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
        width: { xs: '38%', sm: 160 },
        fontSize: { xs: '0.82rem', sm: '0.875rem' },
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
        fontSize: { xs: '0.82rem', sm: '0.875rem' },
        wordBreak: 'break-word',
      }}
    >
      {value}
    </Box>
  </Box>
);

export default StudentDetail;
