import React, { useState, useMemo } from 'react';
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, Stack, Button,
  Grid, IconButton, Tooltip, LinearProgress,
} from '@mui/material';
import {
  ArrowLeft, BookOpen, User, MapPin, RefreshCw, Users, GraduationCap,
  Copy, Check, UserCheck, UserX,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTheme } from '@mui/material';
import { useSessionDetail } from '../../../hooks/useApi';
import type { SessionAttendanceRecord } from '../../../hooks/useApi';
import { formatDateIN, formatTimeIN } from '../../../shared/utils/date';

const statusColors: Record<string, 'success' | 'warning' | 'info' | 'default' | 'error'> = {
  ACTIVE: 'success',
  IGNITING: 'warning',
  CLOSED: 'default',
  SCHEDULED: 'info',
  EXPIRED: 'default',
};

const SessionDetail: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const theme = useTheme();
  const [copiedType, setCopiedType] = useState<string | null>(null);

  const { data: session, isLoading, error, refetch } = useSessionDetail(sessionId);

  const sortByRoll = (a: SessionAttendanceRecord, b: SessionAttendanceRecord) => {
    const ra = (a.roll_number || a.student_id).toUpperCase();
    const rb = (b.roll_number || b.student_id).toUpperCase();
    const isLa = ra.includes('N35');
    const isLb = rb.includes('N35');
    if (isLa !== isLb) return isLa ? 1 : -1; // regular first, lateral last
    const da = ra.slice(-2);
    const db = rb.slice(-2);
    return da.localeCompare(db);
  };

  const presentRecords = useMemo(() => {
    if (!session) return [];
    return session.attendance_records.filter((r) => r.status === 'present').sort(sortByRoll);
  }, [session]);

  const absentRecords = useMemo(() => {
    if (!session) return [];
    return session.attendance_records.filter((r) => r.status === 'absent').sort(sortByRoll);
  }, [session]);

  const getRollDisplay = (r: SessionAttendanceRecord) => {
    const roll = r.roll_number || r.student_id;
    const isLateral = roll.toUpperCase().includes('N35');
    const digits = roll.slice(-2);
    return isLateral ? `Le-${digits}` : digits;
  };

  const copyList = (type: 'present' | 'absent' | 'all') => {
    if (!session) return;
    const sessionDate = formatDateIN(session.started_at);
    const section = session.section_name || session.section_id;

    const lines = [section, sessionDate, ''];

    if (type === 'all' || type === 'absent') {
      const rolls = absentRecords.map(getRollDisplay);
      lines.push(`Absentees :  ${rolls.join(', ')}`);
      lines.push('');
    }
    if (type === 'all' || type === 'present') {
      const rolls = presentRecords.map(getRollDisplay);
      lines.push(`Present :  ${rolls.join(', ')}`);
      lines.push('');
    }

    lines.push(`Absent : ${absentRecords.length}`);
    lines.push(`Present : ${presentRecords.length}`);
    lines.push(`Total : ${presentRecords.length + absentRecords.length}`);

    navigator.clipboard.writeText(lines.join('\n')).then(() => {
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2000);
    });
  };

  if (error || (!isLoading && !session)) {
    return (
      <Box sx={{ p: 4 }}>
        <Button variant="text" startIcon={<ArrowLeft size={18} />} onClick={() => navigate(-1)} sx={{ mb: 3 }}>
          Back to Sessions
        </Button>
        <Alert severity="error">
          {error ? `Failed to load session: ${error.message}` : 'Session not found'}
        </Alert>
      </Box>
    );
  }

  const presentPct = session
    ? session.summary.total_students > 0
      ? Math.round((session.summary.present / session.summary.total_students) * 100)
      : 0
    : 0;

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
                <Typography variant="body2" color="text.secondary">Loading session details...</Typography>
              </Box>
            ) : session ? (
              <>
                <Box sx={{ width: 48, height: 48, borderRadius: 2, bgcolor: 'primary.main', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <BookOpen size={24} color="#fff" />
                </Box>
                <Box>
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>{session.course_name || session.course_code}</Typography>
                  <Typography variant="body2" color="text.secondary">
                    {session.section_name || session.section_id} &bull; {session.course_code}
                  </Typography>
                </Box>
              </>
            ) : null}
          </Stack>
          {!isLoading && session && (
            <Stack direction="row" spacing={1} alignItems="center">
              <Chip label={session.status} color={statusColors[session.status] || 'default'} size="medium" sx={{ textTransform: 'capitalize', fontWeight: 750 }} />
              <Chip label={session.session_type} variant="outlined" size="medium" sx={{ fontWeight: 600, textTransform: 'capitalize' }} />
              <Tooltip title="Refresh data"><IconButton onClick={() => refetch()}><RefreshCw size={20} /></IconButton></Tooltip>
            </Stack>
          )}
        </Box>
      </Box>

      {/* Content */}
      <Box sx={{ p: 3, maxWidth: 1400, mx: 'auto' }}>
        {isLoading ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}><CircularProgress /></Box>
        ) : session ? (
          <Grid container spacing={3}>
            {/* Session Info */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Card sx={{ p: 3, borderRadius: 3, height: '100%' }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <BookOpen size={20} color={theme.palette.primary.main} /> Session Information
                </Typography>
                <InfoTable>
                  <InfoRow label="Session ID" value={session.id} />
                  <InfoRow label="Course" value={`${session.course_name} (${session.course_code})`} />
                  <InfoRow label="Section" value={session.section_name || session.section_id} />
                  <InfoRow label="Academic Year" value={session.academic_year || '-'} />
                  <InfoRow label="Semester" value={session.semester || '-'} />
                  <InfoRow label="Status" value={<Chip label={session.status} size="small" color={statusColors[session.status] || 'default'} sx={{ fontWeight: 600 }} />} />
                  <InfoRow label="Session Type" value={session.session_type} />
                </InfoTable>
              </Card>
            </Grid>

            {/* Faculty Info */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Card sx={{ p: 3, borderRadius: 3, height: '100%' }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <User size={20} color={theme.palette.primary.main} /> Faculty Details
                </Typography>
                <InfoTable>
                  <InfoRow label="Name" value={session.faculty_name || '-'} />
                  <InfoRow label="Email" value={session.faculty_email || '-'} />
                  <InfoRow label="Employee ID" value={session.faculty_employee_id || '-'} />
                  <InfoRow label="Designation" value={session.faculty_designation || '-'} />
                </InfoTable>
              </Card>
            </Grid>

            {/* Room & Time Info */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Card sx={{ p: 3, borderRadius: 3 }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <MapPin size={20} color={theme.palette.primary.main} /> Room & Schedule
                </Typography>
                <InfoTable>
                  <InfoRow label="Room" value={session.room_number || '-'} />
                  <InfoRow label="Building" value={session.room_building || '-'} />
                  <InfoRow label="Started At" value={
                    (() => {
                      const parts: string[] = []
                      if (session.started_at) {
                        parts.push(`${formatDateIN(session.started_at)}, ${formatTimeIN(session.started_at)}`)
                      }
                      if (session.slot_start_time && session.started_at) {
                        const [h, m] = session.slot_start_time.split(':')
                        const hr = parseInt(h, 10)
                        parts.push(`Scheduled: ${hr % 12 || 12}:${m} ${hr >= 12 ? 'PM' : 'AM'}`)
                      } else if (session.slot_start_time) {
                        const [h, m] = session.slot_start_time.split(':')
                        const hr = parseInt(h, 10)
                        parts.push(`${hr % 12 || 12}:${m} ${hr >= 12 ? 'PM' : 'AM'} (Scheduled)`)
                      }
                      return parts.length ? parts.join(' → ') : '-'
                    })()
                  } />
                  <InfoRow label="Ended At" value={
                    (() => {
                      const parts: string[] = []
                      if (session.ended_at) {
                        parts.push(`${formatDateIN(session.ended_at)}, ${formatTimeIN(session.ended_at)}`)
                      }
                      if (session.slot_end_time && session.ended_at) {
                        const [h, m] = session.slot_end_time.split(':')
                        const hr = parseInt(h, 10)
                        parts.push(`Scheduled: ${hr % 12 || 12}:${m} ${hr >= 12 ? 'PM' : 'AM'}`)
                      } else if (session.slot_end_time) {
                        const [h, m] = session.slot_end_time.split(':')
                        const hr = parseInt(h, 10)
                        parts.push(`${hr % 12 || 12}:${m} ${hr >= 12 ? 'PM' : 'AM'} (Scheduled)`)
                      }
                      return parts.length ? parts.join(' → ') : '-'
                    })()
                  } />
                </InfoTable>
              </Card>
            </Grid>

            {/* Attendance Summary */}
            <Grid size={{ xs: 12, md: 6 }}>
              <Card sx={{ p: 3, borderRadius: 3 }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Users size={20} color={theme.palette.primary.main} /> Attendance Summary
                </Typography>
                <Stack spacing={2}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="body2" color="text.secondary">Present</Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="h5" sx={{ fontWeight: 700, color: 'success.main' }}>{session.summary.present}</Typography>
                      <Tooltip title={copiedType === 'present' ? 'Copied!' : 'Copy present list'}>
                        <IconButton size="small" onClick={() => copyList('present')}>
                          {copiedType === 'present' ? <Check size={16} color="#16A34A" /> : <Copy size={16} color="#A8A29E" />}
                        </IconButton>
                      </Tooltip>
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="body2" color="text.secondary">Absent</Typography>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography variant="h5" sx={{ fontWeight: 700, color: 'error.main' }}>{session.summary.absent}</Typography>
                      <Tooltip title={copiedType === 'absent' ? 'Copied!' : 'Copy absent list'}>
                        <IconButton size="small" onClick={() => copyList('absent')}>
                          {copiedType === 'absent' ? <Check size={16} color="#DC2626" /> : <Copy size={16} color="#A8A29E" />}
                        </IconButton>
                      </Tooltip>
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="body2" color="text.secondary">Total</Typography>
                    <Typography variant="h5" sx={{ fontWeight: 700 }}>{session.summary.total_students}</Typography>
                  </Box>
                  <Box sx={{ mt: 1 }}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                      <Typography variant="caption" color="text.secondary">Attendance Rate</Typography>
                      <Typography variant="caption" sx={{ fontWeight: 700 }}>{presentPct}%</Typography>
                    </Box>
                    <LinearProgress variant="determinate" value={presentPct}
                      color={presentPct >= 75 ? 'success' : presentPct >= 50 ? 'warning' : 'error'}
                      sx={{ height: 10, borderRadius: 5 }} />
                  </Box>
                </Stack>
              </Card>
            </Grid>

            {/* Student Grid - sorted by status */}
            <Grid size={{ xs: 12 }}>
              <Card sx={{ borderRadius: 3 }}>
                <Box sx={{ p: 3, pb: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <GraduationCap size={20} color={theme.palette.primary.main} />
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>
                      Student Attendance ({session.attendance_records.length})
                    </Typography>
                  </Box>
                  <Tooltip title={copiedType === 'all' ? 'Copied!' : 'Copy all'}>
                    <IconButton size="small" onClick={() => copyList('all')}>
                      {copiedType === 'all' ? <Check size={18} color="#16A34A" /> : <Copy size={18} color="#A8A29E" />}
                    </IconButton>
                  </Tooltip>
                </Box>

                {session.attendance_records.length === 0 ? (
                  <Box sx={{ p: 4, textAlign: 'center' }}>
                    <Typography variant="body2" color="text.secondary">No attendance records found</Typography>
                  </Box>
                ) : (
                  <Box sx={{ px: 3, pb: 3 }}>
                    {/* Present Section */}
                    {presentRecords.length > 0 && (
                      <Box sx={{ mb: 3 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                          <UserCheck size={16} color="#16A34A" />
                          <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#16A34A' }}>
                            Present ({presentRecords.length})
                          </Typography>
                          <Tooltip title={copiedType === 'present' ? 'Copied!' : 'Copy present list'}>
                            <IconButton size="small" onClick={() => copyList('present')} sx={{ ml: 0.5 }}>
                              {copiedType === 'present' ? <Check size={14} color="#16A34A" /> : <Copy size={14} color="#A8A29E" />}
                            </IconButton>
                          </Tooltip>
                        </Box>
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', gap: 1 }}>
                          {presentRecords.map((record) => (
                            <StudentBox key={record.student_id} record={record} navigate={navigate} />
                          ))}
                        </Box>
                      </Box>
                    )}

                    {/* Absent Section */}
                    {absentRecords.length > 0 && (
                      <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                          <UserX size={16} color="#DC2626" />
                          <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#DC2626' }}>
                            Absent ({absentRecords.length})
                          </Typography>
                          <Tooltip title={copiedType === 'absent' ? 'Copied!' : 'Copy absent list'}>
                            <IconButton size="small" onClick={() => copyList('absent')} sx={{ ml: 0.5 }}>
                              {copiedType === 'absent' ? <Check size={14} color="#DC2626" /> : <Copy size={14} color="#A8A29E" />}
                            </IconButton>
                          </Tooltip>
                        </Box>
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(80px, 1fr))', gap: 1 }}>
                          {absentRecords.map((record) => (
                            <StudentBox key={record.student_id} record={record} navigate={navigate} />
                          ))}
                        </Box>
                      </Box>
                    )}
                  </Box>
                )}
              </Card>
            </Grid>
          </Grid>
        ) : null}
      </Box>
    </Box>
  );
};

// Student Box Component
const StudentBox: React.FC<{ record: SessionAttendanceRecord; navigate: (path: string) => void }> = ({ record, navigate }) => {
  const roll = record.roll_number || record.student_id;
  const isLateral = roll.toUpperCase().includes('N35');
  const digits = roll.slice(-2);
  const display = isLateral ? `Le-${digits}` : digits;
  const isPresent = record.status === 'present';
  return (
    <Box
      onClick={() => navigate(`/dashboard/academic/students/${record.student_id}`)}
      sx={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        p: 1, borderRadius: 2, cursor: 'pointer',
        border: '1px solid',
        borderColor: isPresent ? 'success.light' : 'error.light',
        bgcolor: isPresent ? 'success.50' : 'error.50',
        transition: 'all 0.15s ease',
        '&:hover': { transform: 'translateY(-2px)', boxShadow: 2, borderColor: isPresent ? 'success.main' : 'error.main' },
      }}
    >
      <Typography variant="h6" sx={{ fontWeight: 700, color: isPresent ? 'success.main' : 'error.main', lineHeight: 1 }}>
        {display}
      </Typography>
      <Typography variant="caption" sx={{ mt: 0.5, color: 'text.secondary', textAlign: 'center', lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
        {record.student_name || record.roll_number || record.student_id}
      </Typography>
    </Box>
  );
};

// Helper Components
const InfoTable: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}>
    <Box component="tbody">{children}</Box>
  </Box>
);

const InfoRow: React.FC<{ label: string; value: React.ReactNode }> = ({ label, value }) => (
  <Box component="tr" sx={{ borderBottom: '1px solid', borderColor: 'divider' }}>
    <Box component="td" sx={{ py: 1.5, pr: 2, fontWeight: 600, color: 'text.secondary', width: 160, verticalAlign: 'top' }}>{label}</Box>
    <Box component="td" sx={{ py: 1.5, color: 'text.primary' }}>{value}</Box>
  </Box>
);

export default SessionDetail;
