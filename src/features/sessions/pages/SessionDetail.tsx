import React, { useState, useMemo, useCallback } from 'react';
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, Stack, Button,
  Grid, IconButton, Tooltip, LinearProgress, Snackbar, alpha,
  Table, TableHead, TableBody, TableRow, TableCell, TableContainer, Paper,
} from '@mui/material';
import {
  ArrowLeft, BookOpen, User, MapPin, RefreshCw, Users, GraduationCap,
  Copy, Check, UserCheck, UserX, Pencil, X, CalendarDays,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { Reveal } from '@shared/components/Reveal';
import { useTheme } from '@mui/material';
import { useSessionDetail, useUpdateSessionAttendance, useSectionDetail, useStudents } from '../../../hooks/useApi';
import type { SessionAttendanceRecord, AttendanceUpdatePayload } from '../../../hooks/useApi';
import { formatSessionDateIN, formatClockTime, formatTimeIN } from '../../../shared/utils/date';
import { useClasses, type ClassData } from '../../classes/hooks/useClasses';
import { useSlotDefinitions } from '../../classes/hooks/useSlotDefinitions';
import { TimetableSlotCell } from '../../classes/components/TimetableSlotCell';

const statusColors: Record<string, 'success' | 'warning' | 'info' | 'default' | 'error'> = {
  ACTIVE: 'success',
  IGNITING: 'warning',
  CLOSED: 'default',
  SCHEDULED: 'info',
  EXPIRED: 'default',
};

const copyToClipboard = async (text: string): Promise<boolean> => {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    throw new Error('no clipboard api');
  } catch {
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  }
};

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// "HH:MM" wall-clock time -> minutes since midnight (null if unparseable).
const toTimeMin = (t?: string | null): number | null => {
  if (!t) return null;
  const m = /^(\d{1,2}):(\d{2})/.exec(t.trim());
  if (!m) return null;
  return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
};

// Weekday name for an IST wall-clock date (YYYY-MM-DD). Parsed via UTC so the
// local browser timezone can never shift the day.
const weekdayFromISTDate = (iso?: string | null): string => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || '').slice(0, 10));
  if (!m) return '';
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return WEEKDAYS[d.getUTCDay()];
};

// Section match: same dept+section normalized (ignoring separator and the batch
// year suffix), plus an optional batch-year check when both sides carry one.
const sectionMatches = (slot: ClassData, sectionId?: string | null): boolean => {
  const norm = (id?: string | null) => String(id || '').replace(/_\d{4}$/, '').replace(/[-_]/g, '').toUpperCase();
  const sessionKey = norm(sectionId);
  const slotKey = norm(`${slot.department}-${slot.section}`);
  if (!sessionKey || !slotKey) return false;
  if (sessionKey !== slotKey) return false;
  const sessionYear = /_(\d{4})$/.exec(String(sectionId || ''));
  if (sessionYear && slot.year && Number(sessionYear[1]) !== slot.year) return false;
  return true;
};

const SessionDetail: React.FC = () => {
  const { sessionId } = useParams<{ sessionId: string }>();
  const navigate = useNavigate();
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const [copiedType, setCopiedType] = useState<string | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [savedEdited, setSavedEdited] = useState(false);
  const [modifiedRecords, setModifiedRecords] = useState<Map<string, 'present' | 'absent'>>(new Map());
  // Snapshot of the attendance state the moment editing started — used to restore
  // the exact original statuses when the user cancels (discards) the edits.
  const [editingSnapshot, setEditingSnapshot] = useState<Map<string, 'present' | 'absent'>>(new Map());
  const [snackbar, setSnackbar] = useState<{ message: string; severity: 'success' | 'error' } | null>(null);
  const updateAttendance = useUpdateSessionAttendance();

  const { data: session, isLoading, error, refetch } = useSessionDetail(sessionId);

  // Reuse the SAME Admin Timetable data/query used by the Timetable page —
  // /api/v2/admin/timetable-slots — to find the timetable slot that produced
  // this session. No duplicate endpoint or mapping.
  const { classes: timetableSlots, loading: timetableLoading } = useClasses();
  const { slots: slotDefs } = useSlotDefinitions();

  // Match the exact timetable slot for this session using the session's real
  // section, course/subject, day-of-week and scheduled start/end time.
  const matchingTimetableSlot = useMemo<ClassData | null>(() => {
    if (!session) return null;
    const weekday = weekdayFromISTDate(session.started_at ?? session.created_at);
    const courseCode = (session.course_code || '').trim().toUpperCase();
    const slotStart = toTimeMin(session.slot_start_time);
    const slotEnd = toTimeMin(session.slot_end_time);

    const candidates = (timetableSlots || []).filter((slot) => {
      if (weekday && slot.dayOfWeek !== weekday) return false;
      if (!sectionMatches(slot, session.section_id)) return false;
      const code = (slot.subjectCode || '').trim().toUpperCase();
      if (courseCode && code && code !== courseCode) return false;
      return true;
    });

    if (candidates.length === 0) return null;
    if (slotStart == null && slotEnd == null) {
      return candidates[0];
    }

    // Prefer exact scheduled-time match; fall back to max overlap in minutes.
    const scored = candidates
      .map((slot) => {
        const cs = toTimeMin(slot.startTime);
        const ce = toTimeMin(slot.endTime);
        if (cs == null || ce == null || slotStart == null) return { slot, score: -Infinity };
        const end = slotEnd != null ? slotEnd : slotStart;
        const overlap = Math.max(0, Math.min(ce, end) - Math.max(cs, slotStart));
        const exact = cs === slotStart && ce === end ? 1_000_000 : 0;
        return { slot, score: exact + overlap };
      })
      .sort((a, b) => b.score - a.score);
    return scored[0].score > 0 ? scored[0].slot : null;
  }, [session, timetableSlots]);

  // When the session has no attendance records yet, load the complete class roster
  // for the session's exact section (existing section-detail source) so the admin
  // can manually record attendance for every student. Once records exist, the
  // roster query is disabled and the current record-driven UI is used unchanged.
  const noAttendanceRecords = (session?.attendance_records?.length ?? 0) === 0;
  const { data: sectionDetail, isLoading: rosterLoading } = useSectionDetail(
    noAttendanceRecords ? session?.section_id : undefined,
  );

  // Roll-number resolution for the manual-init roster: reuse the SAME mapping the
  // rest of the app uses for attendance pills (see AdminAttendance) — the students
  // master list keyed by student id / name — so the roster pills show the student's
  // actual roll number, never the section roster's internal id or a derived value.
  const { data: studentsList } = useStudents(2000, 0, noAttendanceRecords);

  const { rollByStudentId, rollByName } = useMemo(() => {
    const byId = new Map<string, string>()
    const byName = new Map<string, string>()
    for (const st of studentsList || []) {
      const id = st.id || st.student_id
      const roll = (st.roll_number || '').trim()
      if (!roll) continue
      if (id && !byId.has(id)) byId.set(id, roll)
      const name = (st.name || st.full_name || '').trim().toLowerCase()
      if (name && !byName.has(name)) byName.set(name, roll)
    }
    return { rollByStudentId: byId, rollByName: byName }
  }, [studentsList]);

  const rosterBaseRecords = useMemo<SessionAttendanceRecord[]>(() => {
    if (!sectionDetail) return [];
    return sectionDetail.students.map((st) => ({
      student_id: st.student_id,
      student_name: st.name || st.student_id,
      roll_number:
        rollByStudentId.get(st.student_id) ??
        rollByName.get((st.name || '').trim().toLowerCase()) ??
        st.roll_number ??
        st.student_id,
      status: 'present',
      confidence_score: null,
      scanned_at: null,
    }));
  }, [sectionDetail, rollByStudentId, rollByName]);

  const baseRecords = useMemo<SessionAttendanceRecord[]>(() => {
    if (!session) return [];
    return noAttendanceRecords ? rosterBaseRecords : session.attendance_records;
  }, [session, noAttendanceRecords, rosterBaseRecords]);

  const effectiveEditing = isEditing || noAttendanceRecords;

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
    return baseRecords
      .filter((r) => {
        const modifiedStatus = modifiedRecords.get(r.student_id);
        if (modifiedStatus !== undefined) return modifiedStatus === 'present';
        return r.status === 'present';
      })
      .sort(sortByRoll);
  }, [baseRecords, modifiedRecords]);

  const absentRecords = useMemo(() => {
    return baseRecords
      .filter((r) => {
        const modifiedStatus = modifiedRecords.get(r.student_id);
        if (modifiedStatus !== undefined) return modifiedStatus === 'absent';
        return r.status === 'absent';
      })
      .sort(sortByRoll);
  }, [baseRecords, modifiedRecords]);

  const getRollDisplay = (r: SessionAttendanceRecord) => {
    const roll = r.roll_number || r.student_id;
    const isLateral = roll.toUpperCase().includes('N35');
    const digits = roll.slice(-2);
    return isLateral ? `Le-${digits}` : digits;
  };

  const copyList = async (type: 'present' | 'absent' | 'all') => {
    if (!session) return;
    const sessionDate = formatSessionDateIN(session.created_at) === 'N/A'
      ? formatSessionDateIN(session.started_at)
      : formatSessionDateIN(session.created_at);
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

    const ok = await copyToClipboard(lines.join('\n'));
    if (ok) {
      setCopiedType(type);
      setTimeout(() => setCopiedType(null), 2000);
    }
  };

  const handleToggleAttendance = useCallback((studentId: string) => {
    setModifiedRecords((prev) => {
      const next = new Map(prev);
      const currentStatus = next.get(studentId);
      const originalRecord = baseRecords.find((r) => r.student_id === studentId);
      const originalStatus = originalRecord?.status as 'present' | 'absent' | undefined;
      const effectiveCurrent = currentStatus ?? originalStatus;
      if (effectiveCurrent === 'present') {
        next.set(studentId, 'absent');
      } else {
        next.set(studentId, 'present');
      }
      return next;
    });
  }, [baseRecords]);

const buildAttendanceSnapshot = useCallback(() => {
    const snap = new Map<string, 'present' | 'absent'>()
    for (const r of baseRecords) {
      snap.set(r.student_id, r.status as 'present' | 'absent')
    }
    return snap
  }, [baseRecords]);

  const handleStartEditing = useCallback(() => {
    // Capture the exact attendance state at edit-start so cancelling can restore it.
    setEditingSnapshot(buildAttendanceSnapshot())
    setModifiedRecords(new Map());
    setSavedEdited(false);
    setIsEditing(true);
  }, [buildAttendanceSnapshot]);

  const handleSaveEditing = useCallback(async () => {
    if (!sessionId) return;
    let attendance: AttendanceUpdatePayload[];
    if (noAttendanceRecords) {
      // No server records yet — submit the full roster state (defaults + toggles)
      // so the backend creates attendance for every student.
      attendance = baseRecords.map((r) => ({
        student_id: r.student_id,
        status: modifiedRecords.get(r.student_id) ?? (r.status === 'present' ? 'present' : 'absent'),
      }));
    } else {
      attendance = Array.from(modifiedRecords.entries()).map(([student_id, status]) => ({
        student_id,
        status,
      }));
    }
    if (attendance.length === 0) {
      setModifiedRecords(new Map());
      setEditingSnapshot(new Map());
      setIsEditing(false);
      return;
    }
    try {
      await updateAttendance.mutateAsync({ sessionId, attendance });
      await refetch();
      setSavedEdited(true);
      setSnackbar({ message: 'Attendance updated successfully', severity: 'success' });
    } catch (err: any) {
      const detail =
        err?.response?.data?.detail ||
        err?.message ||
        'Failed to save attendance. The attendance update endpoint is not available on the server.';
      setSnackbar({ message: detail, severity: 'error' });
      // Save failed — stay in edit mode so user can retry
      return;
    }
    setModifiedRecords(new Map());
    setEditingSnapshot(new Map());
    setIsEditing(false);
  }, [sessionId, noAttendanceRecords, baseRecords, modifiedRecords, updateAttendance, refetch]);

  const handleCancelEditing = useCallback(() => {
    // Discard ALL edits made this session and restore the exact state captured
    // when editing started. No save/update API is called.
    const baseStatuses = new Map<string, string>()
    for (const r of baseRecords) {
      baseStatuses.set(r.student_id, r.status)
    }
    // Re-apply the snapshot only where the current base has drifted (e.g. mid-edit
    // refetch); students toggled by the user simply fall back to their snapshot
    // status. Keeps modifiedRecords as pure deltas for any later save.
    const restored = new Map<string, 'present' | 'absent'>()
    for (const [studentId, snapshotStatus] of editingSnapshot) {
      if (baseStatuses.get(studentId) !== snapshotStatus) {
        restored.set(studentId, snapshotStatus)
      }
    }
    setModifiedRecords(restored);
    setEditingSnapshot(new Map());
    setIsEditing(false);
  }, [editingSnapshot, baseRecords]);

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

  const summaryTotal = noAttendanceRecords ? baseRecords.length : session?.summary.total_students ?? 0;

  // Attendance Summary must reflect ACTUAL saved attendance counts. Until an empty
  // session's attendance is initialized (saved), the roster's default-present rows
  // must NOT count — 0/70 present shows 0%, never a default 100%.
  const summaryPresentCount = noAttendanceRecords ? 0 : presentRecords.length;
  const summaryAbsentCount = noAttendanceRecords ? 0 : absentRecords.length;

  const presentPct = session
    ? summaryTotal > 0
      ? Math.round((summaryPresentCount / summaryTotal) * 100)
      : 0
    : 0;

  // Session date using the SAME convention as the Faculty Sessions list: the
  // record's created_at wall-clock date (started_at only as a fallback). This
  // keeps Session Detail's date identical to the Faculty list row for the same
  // session and never shifts it to the previous day via UTC/local conversion.
  const sessionDisplayDate = (iso?: string | null): string => {
    const created = formatSessionDateIN(session?.created_at ?? undefined);
    if (created !== 'N/A') return created;
    return formatSessionDateIN(iso ?? undefined);
  };

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      {/* Header */}
      <Reveal as="div" delay={0.05} y={9}>
      <Box sx={{ p: 3, borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, maxWidth: 1400, mx: 'auto' }}>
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
            <Stack direction="row" spacing={1} alignItems="center" sx={{ flexWrap: 'wrap' }}>
              <Chip label={session.status} color={statusColors[session.status] || 'default'} size="medium" sx={{ textTransform: 'capitalize', fontWeight: 750 }} />
              <Chip label={session.session_type} variant="outlined" size="medium" sx={{ fontWeight: 600, textTransform: 'capitalize' }} />
              <Tooltip title="Refresh data"><IconButton aria-label="Refresh data" onClick={() => refetch()}><RefreshCw size={20} /></IconButton></Tooltip>
            </Stack>
          )}
        </Box>
      </Box>
      </Reveal>

      {/* Content */}
      <Reveal as="div" delay={0.12} y={9}>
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
                      const sched = formatClockTime(session.slot_start_time)
                      if (sched) return `${sessionDisplayDate(session.started_at)}, ${sched}`
                      if (session.started_at) return `${formatSessionDateIN(session.started_at)}, ${formatTimeIN(session.started_at)}`
                      return '-'
                    })()
                  } />
                  <InfoRow label="Ended At" value={
                    (() => {
                      const sched = formatClockTime(session.slot_end_time)
                      if (sched) return `${sessionDisplayDate(session.ended_at)}, ${sched}`
                      if (session.ended_at) {
                        const date = formatSessionDateIN(session.ended_at)
                        return date === 'N/A'
                          ? formatTimeIN(session.ended_at)
                          : `${date}, ${formatTimeIN(session.ended_at)}`
                      }
                      return '-'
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
                      <Typography variant="h5" sx={{ fontWeight: 700, color: 'success.main' }}>{summaryPresentCount}</Typography>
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
                      <Typography variant="h5" sx={{ fontWeight: 700, color: 'error.main' }}>{summaryAbsentCount}</Typography>
                      <Tooltip title={copiedType === 'absent' ? 'Copied!' : 'Copy absent list'}>
                        <IconButton size="small" onClick={() => copyList('absent')}>
                          {copiedType === 'absent' ? <Check size={16} color="#DC2626" /> : <Copy size={16} color="#A8A29E" />}
                        </IconButton>
                      </Tooltip>
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Typography variant="body2" color="text.secondary">Total</Typography>
                    <Typography variant="h5" sx={{ fontWeight: 700 }}>{summaryTotal}</Typography>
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

            {/* Timetable Slot */}
            <Grid size={{ xs: 12 }}>
              <Card sx={{ p: 2, borderRadius: 3 }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 1.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <CalendarDays size={20} color={theme.palette.primary.main} /> Timetable Slot
                </Typography>
                {timetableLoading && !matchingTimetableSlot ? (
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 0.5 }}>
                    <CircularProgress size={18} />
                    <Typography variant="body2" color="text.secondary">Loading timetable slot...</Typography>
                  </Box>
                ) : matchingTimetableSlot ? (() => {
                    const isLab = matchingTimetableSlot.slotType === 'lab';
                    const effectiveFaculty = matchingTimetableSlot.overrideFacultyName || matchingTimetableSlot.classTeacher;
                    const effectiveSubjectName = matchingTimetableSlot.overrideSubjectName || matchingTimetableSlot.subjectName;
                    const effectiveSubjectCode = matchingTimetableSlot.overrideSubjectCode || matchingTimetableSlot.subjectCode;

                    // Build the grid columns EXACTLY like the Admin Timetable — same
                    // slot-definition blueprint, same filter/sort, same labels.
                    const gridColumns = slotDefs.length > 0
                      ? slotDefs
                          .filter((s) => !s.slot_type?.startsWith('lab:'))
                          .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
                          .map((s) => ({
                            type: (s.is_break ? 'break' : 'slot') as 'break' | 'slot',
                            label: s.period_name,
                            timeRange: `${s.start} - ${s.end}`,
                            slotDefId: s.id,
                            startTime: s.start,
                            endTime: s.end,
                          }))
                      : [{
                          type: 'slot' as const,
                          label: 'PERIOD 1',
                          timeRange: `${matchingTimetableSlot.startTime} - ${matchingTimetableSlot.endTime}`,
                          slotDefId: matchingTimetableSlot.slotDefId,
                          startTime: matchingTimetableSlot.startTime,
                          endTime: matchingTimetableSlot.endTime,
                        }];

                    // Same coversColumn rule as the Admin Timetable render plan:
                    // slotDefId equality first, then time-range coverage.
                    const coversColumn = (col: { slotDefId?: string | number; startTime: string; endTime: string }) =>
                      (matchingTimetableSlot.slotDefId && col.slotDefId && String(matchingTimetableSlot.slotDefId) === String(col.slotDefId)) ||
                      (matchingTimetableSlot.startTime <= col.startTime && matchingTimetableSlot.endTime >= col.endTime);

                    const colIdx = gridColumns.findIndex((c) => c.type === 'slot' && coversColumn(c));

                    // Lab visual span — mirrors the Admin Timetable render-plan rule.
                    // A lab owns every contiguous, non-break period column its own
                    // start/end times cover. Break columns between owned periods are
                    // preserved as their normal vertical BREAK cells, so a 3h lab
                    // starting at 09:30 visually covers Period 1 + Period 2 + Period 3
                    // (Bio Break stays between Period 2 and Period 3) exactly like the
                    // Admin Timetable. Single-period labs keep span 1 and still get the
                    // green lab styling.
                    const labBlockSpanAt = (startIdx: number): number => {
                      let span = 1;
                      for (let n = startIdx + 1; n < gridColumns.length; n++) {
                        const c = gridColumns[n];
                        if (c.type === 'break') break;
                        if (!coversColumn(c)) break;
                        span++;
                      }
                      return span;
                    };
                    const dayShort = { Monday: 'MON', Tuesday: 'TUE', Wednesday: 'WED', Thursday: 'THU', Friday: 'FRI', Saturday: 'SAT' }[matchingTimetableSlot.dayOfWeek] || matchingTimetableSlot.dayOfWeek.substring(0, 3).toUpperCase();
                    const headerCellSx = {
                      fontWeight: 800,
                      bgcolor: alpha(theme.palette.divider, 0.05),
                      borderBottom: `2px solid ${theme.palette.divider}`,
                      borderRight: `1px solid ${theme.palette.divider}`,
                    };

                    return (
                      <TableContainer
                        component={Paper}
                        sx={{
                          borderRadius: 3,
                          overflowX: 'auto',
                          border: `1px solid ${theme.palette.divider}`,
                          boxShadow: '0 4px 24px rgba(0,0,0,0.03)',
                          WebkitOverflowScrolling: 'touch',
                        }}
                      >
                        <Table sx={{ borderCollapse: 'collapse', minWidth: 800 }}>
                          <TableHead>
                            <TableRow>
                              <TableCell align="center" sx={{ ...headerCellSx, color: 'text.secondary' }}>
                                DAY / HR
                              </TableCell>
                              {gridColumns.map((col, idx) => (
                                <TableCell key={idx} align="center" sx={{ ...headerCellSx, whiteSpace: 'pre-line' }}>
                                  {col.type === 'slot' ? (
                                    <Box sx={{ py: 0.5 }}>
                                      <Typography
                                        variant="caption"
                                        sx={{ fontWeight: 800, display: 'block', color: '#14B8A6', mb: 0.5 }}
                                      >
                                        {col.label}
                                      </Typography>
                                      <Typography
                                        variant="body2"
                                        sx={{ fontWeight: 800, fontSize: '0.75rem', color: 'text.secondary' }}
                                      >
                                        {col.timeRange}
                                      </Typography>
                                    </Box>
                                  ) : (
                                    <Box sx={{ py: 0.5 }}>
                                      <Typography
                                        variant="caption"
                                        sx={{ fontWeight: 800, display: 'block', color: 'text.secondary', mb: 0.5 }}
                                      >
                                        BREAK
                                      </Typography>
                                      <Typography
                                        variant="body2"
                                        sx={{ fontWeight: 800, fontSize: '0.75rem', color: 'text.secondary' }}
                                      >
                                        {col.timeRange}
                                      </Typography>
                                    </Box>
                                  )}
                                </TableCell>
                              ))}
                            </TableRow>
                          </TableHead>
                          <TableBody>
                            <TableRow>
                              <TableCell
                                align="center"
                                sx={{
                                  fontWeight: 800,
                                  bgcolor: alpha(theme.palette.divider, 0.03),
                                  borderRight: `2px solid ${theme.palette.divider}`,
                                  borderBottom: `1px solid ${theme.palette.divider}`,
                                  width: 100,
                                  fontSize: '0.85rem',
                                  color: 'text.primary',
                                }}
                              >
                                {dayShort}
                              </TableCell>
                              {(() => {
                                // Columns already absorbed by a merged lab cell (mirrors
                                // the Admin render plan's lab-skip entries) — return null
                                // so the row stays aligned with the header.
                                let absorbUntil = -1;
                                return gridColumns.map((col, idx) => {
                                  if (col.type === 'break') {
                                    return (
                                      <TableCell
                                        key={idx}
                                        align="center"
                                        sx={{
                                          fontWeight: 800,
                                          bgcolor: alpha(theme.palette.divider, 0.04),
                                          border: `1px solid ${theme.palette.divider}`,
                                          borderTop: 'none',
                                          borderBottom: 'none',
                                          textTransform: 'uppercase',
                                          fontSize: '0.72rem',
                                          color: 'text.secondary',
                                          verticalAlign: 'middle',
                                          height: 75,
                                          p: 0,
                                          userSelect: 'none',
                                        }}
                                      >
                                        {col.label?.toUpperCase() || 'BREAK'}
                                      </TableCell>
                                    )
                                  }
                                  if (idx < absorbUntil) return null

                                  if (isLab) {
                                    const covered = colIdx >= 0 && coversColumn(col)
                                    if (!covered) {
                                      return (
                                        <TableCell
                                          key={idx}
                                          align="center"
                                          sx={{
                                            borderRight: `1px solid ${theme.palette.divider}`,
                                            borderBottom: `1px solid ${theme.palette.divider}`,
                                            p: 1.5,
                                            height: 75,
                                            bgcolor: 'transparent',
                                          }}
                                        />
                                      )
                                    }
                                    // Each contiguous non-break run of covered periods gets
                                    // its own green merged cell; break columns in between
                                    // stay as BREAK cells — same as the Admin Timetable.
                                    const span = labBlockSpanAt(idx)
                                    const isLabGroup = span > 1
                                    if (isLabGroup) absorbUntil = idx + span
                                    // Same exception as the Faculty Timetable: a lab starting
                                    // in Period 3 gets no blue/teal left accent border.
                                    const labStartsAtPeriod3 = Number((gridColumns[idx].label || '').match(/\d+/)?.[0]) === 3
                                    return (
                                      <TableCell
                                        key={idx}
                                        colSpan={span}
                                        align="center"
                                        sx={{
                                          borderRight: `1px solid ${theme.palette.divider}`,
                                          borderBottom: `1px solid ${theme.palette.divider}`,
                                          p: 1.5,
                                          height: 75,
                                          bgcolor: isDark ? alpha('#84cc16', 0.2) : alpha('#84cc16', 0.18),
                                          border: `1px solid ${isDark ? alpha('#84cc16', 0.35) : '#84cc16'}`,
                                          ...(labStartsAtPeriod3 ? {} : { borderLeft: `3px solid ${theme.palette.primary.main}` }),
                                          borderRadius: 0,
                                        }}
                                      >
                                        <TimetableSlotCell
                                          subjectName={effectiveSubjectName}
                                          subjectCode={effectiveSubjectCode}
                                          faculty={effectiveFaculty}
                                          room={matchingTimetableSlot.room}
                                          isLab={isLab}
                                          isLabGroup={isLabGroup}
                                          dbShortName={matchingTimetableSlot.shortName}
                                          hidePill
                                        />
                                      </TableCell>
                                    )
                                  }

                                  const isMatch = idx === colIdx
                                  return (
                                    <TableCell
                                      key={idx}
                                      align="center"
                                      sx={{
                                        borderRight: `1px solid ${theme.palette.divider}`,
                                        borderBottom: `1px solid ${theme.palette.divider}`,
                                        p: 1.5,
                                        height: 75,
                                        bgcolor: isMatch ? alpha(theme.palette.primary.main, 0.07) : 'transparent',
                                        ...(isMatch && { borderLeft: `3px solid ${theme.palette.primary.main}` }),
                                      }}
                                    >
                                      {isMatch && (
                                        <TimetableSlotCell
                                          subjectName={effectiveSubjectName}
                                          subjectCode={effectiveSubjectCode}
                                          faculty={effectiveFaculty}
                                          room={matchingTimetableSlot.room}
                                          isLab={isLab}
                                          isLabGroup={false}
                                          dbShortName={matchingTimetableSlot.shortName}
                                          hidePill
                                        />
                                      )}
                                    </TableCell>
                                  )
                                })
                              })()}
                            </TableRow>
                          </TableBody>
                        </Table>
                      </TableContainer>
                    );
                  })() : (
                  <Box sx={{ py: 1 }}>
                    <Typography variant="body2" color="text.secondary">
                      No timetable slot found for this session.
                    </Typography>
                  </Box>
                )}
              </Card>
            </Grid>

            {/* Student Grid - sorted by status */}
            <Grid size={{ xs: 12 }}>
              <Card sx={{ borderRadius: 3 }}>
                <Box sx={{ p: 3, pb: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <GraduationCap size={20} color={theme.palette.primary.main} />
                    <Typography variant="h6" sx={{ fontWeight: 700 }}>
                      Student Attendance ({baseRecords.length})
                    </Typography>
                    {effectiveEditing && (
                      <Chip label="Editing" size="small" color="warning" sx={{ fontWeight: 600, ml: 1 }} />
                    )}
                    {savedEdited && !effectiveEditing && (
                      <Chip label="Edited" size="small" color="success" sx={{ fontWeight: 600, ml: 1 }} />
                    )}
                  </Box>
                  {noAttendanceRecords ? (
                    <Button
                      variant="contained"
                      color="warning"
                      size="small"
                      startIcon={updateAttendance.isPending ? <CircularProgress size={14} color="inherit" /> : <Check size={16} />}
                      onClick={handleSaveEditing}
                      disabled={updateAttendance.isPending || baseRecords.length === 0}
                    >
                      Save Attendance
                    </Button>
                  ) : (
                  <Stack direction="row" spacing={0.5} alignItems="center">
                    <Tooltip title={isEditing ? (updateAttendance.isPending ? 'Saving...' : 'Save changes') : 'Edit attendance'}>
                      <IconButton
                        size="small"
                        onClick={isEditing ? handleSaveEditing : handleStartEditing}
                        disabled={updateAttendance.isPending}
                        sx={{
                          color: isEditing ? 'warning.main' : '#A8A29E',
                          '&:hover': { color: isEditing ? 'warning.dark' : 'text.primary' },
                        }}
                      >
                        {isEditing ? <Check size={18} /> : <Pencil size={18} />}
                      </IconButton>
                    </Tooltip>
                    {isEditing && (
                      <Tooltip title="Discard changes">
                        <IconButton aria-label="Discard changes"
                          size="small"
                          onClick={handleCancelEditing}
                          disabled={updateAttendance.isPending}
                          sx={{
                            color: 'error.main',
                            '&:hover': { color: 'error.dark' },
                          }}
                        >
                          <X size={18} />
                        </IconButton>
                      </Tooltip>
                    )}
                    <Tooltip title={copiedType === 'all' ? 'Copied!' : 'Copy all'}>
                      <IconButton size="small" onClick={() => copyList('all')}>
                        {copiedType === 'all' ? <Check size={18} color="#16A34A" /> : <Copy size={18} color="#A8A29E" />}
                      </IconButton>
                    </Tooltip>
                  </Stack>
                  )}
                </Box>

                {baseRecords.length === 0 ? (
                  <Box sx={{ p: 4, textAlign: 'center' }}>
                    {rosterLoading ? (
                      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1.5 }}>
                        <CircularProgress size={20} />
                        <Typography variant="body2" color="text.secondary">Loading class roster...</Typography>
                      </Box>
                    ) : (
                      <Typography variant="body2" color="text.secondary">
                        {noAttendanceRecords
                          ? 'No students are enrolled in this section yet.'
                          : 'No attendance records found'}
                      </Typography>
                    )}
                  </Box>
                ) : (
                  <Box sx={{ px: 3, pb: 3 }}>
                    {noAttendanceRecords && (
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
                        No attendance recorded yet — {baseRecords.length} student(s) loaded from the class roster.
                        Toggle Present/Absent for each student, then click &quot;Save Attendance&quot;.
                      </Typography>
                    )}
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
                            <StudentBox key={record.student_id} record={record} navigate={navigate} isEditing={effectiveEditing} onToggle={handleToggleAttendance} effectiveStatus="present" />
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
                            <StudentBox key={record.student_id} record={record} navigate={navigate} isEditing={effectiveEditing} onToggle={handleToggleAttendance} effectiveStatus="absent" />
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
      </Reveal>

      <Snackbar open={!!snackbar} autoHideDuration={4000} onClose={() => setSnackbar(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity={snackbar?.severity || 'info'} onClose={() => setSnackbar(null)} sx={{ borderRadius: 2, fontSize: '0.82rem' }}>
          {snackbar?.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

// Student Box Component
const StudentBox: React.FC<{
  record: SessionAttendanceRecord;
  navigate: (path: string) => void;
  isEditing?: boolean;
  onToggle?: (studentId: string) => void;
  effectiveStatus: 'present' | 'absent';
}> = ({ record, navigate, isEditing, onToggle, effectiveStatus }) => {
  const roll = record.roll_number || record.student_id;
  const isLateral = roll.toUpperCase().includes('N35');
  const digits = roll.slice(-2);
  const display = isLateral ? `Le-${digits}` : digits;
  const isPresent = effectiveStatus === 'present';
  return (
    <Box
      onClick={(e) => {
        if (isEditing && onToggle) {
          e.stopPropagation();
          onToggle(record.student_id);
        } else {
          navigate(`/dashboard/academic/students/${record.student_id}`);
        }
      }}
      sx={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        p: 1, borderRadius: 2, cursor: 'pointer',
        border: '1px solid',
        borderColor: isPresent ? 'success.light' : 'error.light',
        bgcolor: isPresent ? 'success.50' : 'error.50',
        transition: 'all 0.15s ease',
        opacity: isEditing ? 1 : 1,
        '&:hover': isEditing
          ? { transform: 'translateY(-2px)', boxShadow: 2, borderColor: isPresent ? 'error.main' : 'success.main', bgcolor: isPresent ? 'error.50' : 'success.50' }
          : { transform: 'translateY(-2px)', boxShadow: 2, borderColor: isPresent ? 'success.main' : 'error.main' },
      }}
    >
      <Typography variant="h6" sx={{ fontWeight: 700, color: isPresent ? 'success.main' : 'error.main', lineHeight: 1 }}>
        {display}
      </Typography>
      <Typography variant="caption" sx={{ mt: 0.5, color: 'text.secondary', textAlign: 'center', lineHeight: 1.2, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
        {record.roll_number || record.student_id}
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
    <Box component="td" sx={{ py: 1.5, pr: 2, fontWeight: 600, color: 'text.secondary', width: { xs: 104, sm: 160 }, verticalAlign: 'top' }}>{label}</Box>
    <Box component="td" sx={{ py: 1.5, color: 'text.primary', minWidth: 0, wordBreak: 'break-word' }}>{value}</Box>
  </Box>
);

export default SessionDetail;
