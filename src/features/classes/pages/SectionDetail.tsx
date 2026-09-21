import React, { useState, useMemo } from 'react';
import {
  Box, Typography, Card, CardContent, Alert, CircularProgress, Chip, Avatar,
  Stack, Button, Tabs, Tab, Paper, Grid, LinearProgress,
} from '@mui/material';
import {
  ArrowLeft, Users, BookOpen, Clock, UserSquare2, Layers, Calendar,
} from 'lucide-react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useSectionDetail, useSectionSessions, useFaculty as useAllFaculty } from '../../../hooks/useApi';
import { formatDateUS, formatTimeUS } from '../../../shared/utils/date';
import { useTheme } from '@mui/material/styles';
import { alpha } from '@mui/material/styles';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import type { Dayjs } from 'dayjs';
import { Reveal } from '@shared/components/Reveal';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const TabPanel = ({ children, value, index }: { children: React.ReactNode; value: number; index: number }) => (
  <Box sx={{ display: value === index ? 'block' : 'none' }}>{children}</Box>
);

const SectionDetail: React.FC = () => {
  const { sectionId } = useParams<{ sectionId: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  const theme = useTheme();
  const { data: section, isLoading, error } = useSectionDetail(sectionId);
  const [activeTab, setActiveTab] = useState(0);
  const [dateFrom, setDateFrom] = useState<Dayjs | null>(null);
  const [dateTo, setDateTo] = useState<Dayjs | null>(null);

  const { data: sectionSessions, isLoading: sessionsLoading } = useSectionSessions(
    sectionId,
    dateFrom?.format('YYYY-MM-DD'),
    dateTo?.format('YYYY-MM-DD')
  );
  const { data: allFaculty } = useAllFaculty(200);

  const facultyMap = useMemo(() => {
    if (!allFaculty) return new Map<string, string>()
    const map = new Map<string, string>()
    for (const f of allFaculty) map.set(f.id, f.name)
    return map
  }, [allFaculty])

  const basePath = location.pathname.replace(/\/classes\/[^/]+\/?$/, '');

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 12 }}>
        <CircularProgress size={32} />
      </Box>
    );
  }

  if (error || !section) {
    return (
      <Box>
        <Button startIcon={<ArrowLeft size={18} />} onClick={() => navigate(`${basePath}/classes`)} sx={{ mb: 2 }}>
          Back to Classes
        </Button>
        <Alert severity="error">Failed to load section details.</Alert>
      </Box>
    );
  }

  const timetableByDay: Record<string, typeof section.timetable_slots> = {};
  DAYS.forEach((d) => { timetableByDay[d] = []; });
  section.timetable_slots.forEach((slot) => {
    if (timetableByDay[slot.day_of_week]) {
      timetableByDay[slot.day_of_week].push(slot);
    }
  });

  const TABS = [
    { label: 'Overview', icon: <Layers size={16} /> },
    { label: `Students (${section.students.length})`, icon: <Users size={16} /> },
    { label: `Subjects (${section.subjects.length})`, icon: <BookOpen size={16} /> },
    { label: `Timetable (${section.timetable_slots.length})`, icon: <Clock size={16} /> },
    { label: `Faculty (${section.faculty.length})`, icon: <UserSquare2 size={16} /> },
    { label: `Sessions (${sectionSessions?.length ?? 0})`, icon: <Calendar size={16} /> },
  ];

  return (
    <Box>
      {/* Header */}
      <Reveal as="div" delay={0.05} y={9}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
        <Box>
          <Button
            startIcon={<ArrowLeft size={18} />}
            onClick={() => navigate(`${basePath}/classes`)}
            sx={{ mb: 1, textTransform: 'none', color: 'text.secondary', fontWeight: 600 }}
          >
            Back to Classes
          </Button>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2 }}>
            <Avatar sx={{ width: 48, height: 48, bgcolor: theme.palette.primary.light, color: theme.palette.primary.main, fontSize: '1rem', fontWeight: 700 }}>
              {section.name.slice(0, 3).toUpperCase()}
            </Avatar>
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
                {section.name}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {section.academic_year} &bull; {section.semester}
              </Typography>
            </Box>
          </Box>
        </Box>
      </Box>
      </Reveal>

      {/* Tabs */}
      <Reveal as="div" delay={0.12} y={9}>
      <Paper variant="outlined" sx={{ mb: 3, borderRadius: 2 }}>
        <Tabs
          value={activeTab}
          onChange={(_, v) => setActiveTab(v)}
          variant="scrollable"
          scrollButtons={false}
          sx={{
            px: 1,
            '& .MuiTab-root': { textTransform: 'none', fontWeight: 600, fontSize: '0.85rem', minHeight: 44 },
            '& .MuiTabs-indicator': { height: 2.5, borderRadius: 1.5 },
          }}
        >
          {TABS.map((tab, i) => (
            <Tab key={i} label={tab.label} icon={tab.icon} iconPosition="start" />
          ))}
        </Tabs>
      </Paper>
      </Reveal>

      {/* ═══ OVERVIEW TAB ═══ */}
      <Reveal as="div" delay={0.19} y={9}>
      <TabPanel value={activeTab} index={0}>
        <Grid container spacing={2}>
          {/* Stats */}
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <Card variant="outlined" sx={{ borderRadius: 2 }}>
              <CardContent sx={{ textAlign: 'center', py: 3 }}>
                <Avatar sx={{ width: 40, height: 40, bgcolor: '#F0FDF4', color: '#16A34A', mx: 'auto', mb: 1 }}>
                  <Users size={20} />
                </Avatar>
                <Typography variant="h4" sx={{ fontWeight: 800 }}>{section.student_count}</Typography>
                <Typography variant="caption" color="text.secondary">Students</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <Card variant="outlined" sx={{ borderRadius: 2 }}>
              <CardContent sx={{ textAlign: 'center', py: 3 }}>
                <Avatar sx={{ width: 40, height: 40, bgcolor: '#F5F3FF', color: '#7C3AED', mx: 'auto', mb: 1 }}>
                  <BookOpen size={20} />
                </Avatar>
                <Typography variant="h4" sx={{ fontWeight: 800 }}>{section.subjects.length}</Typography>
                <Typography variant="caption" color="text.secondary">Subjects</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <Card variant="outlined" sx={{ borderRadius: 2 }}>
              <CardContent sx={{ textAlign: 'center', py: 3 }}>
                <Avatar sx={{ width: 40, height: 40, bgcolor: '#ECFEFF', color: '#0891B2', mx: 'auto', mb: 1 }}>
                  <Clock size={20} />
                </Avatar>
                <Typography variant="h4" sx={{ fontWeight: 800 }}>{section.timetable_slots.length}</Typography>
                <Typography variant="caption" color="text.secondary">Timetable Slots</Typography>
              </CardContent>
            </Card>
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 3 }}>
            <Card variant="outlined" sx={{ borderRadius: 2 }}>
              <CardContent sx={{ textAlign: 'center', py: 3 }}>
                <Avatar sx={{ width: 40, height: 40, bgcolor: '#FFFBEB', color: '#F59E0B', mx: 'auto', mb: 1 }}>
                  <UserSquare2 size={20} />
                </Avatar>
                <Typography variant="h4" sx={{ fontWeight: 800 }}>{section.faculty.length}</Typography>
                <Typography variant="caption" color="text.secondary">Faculty</Typography>
              </CardContent>
            </Card>
          </Grid>

          {/* Quick Info */}
          <Grid size={{ xs: 12, md: 6 }}>
            <Card variant="outlined" sx={{ borderRadius: 2 }}>
              <CardContent>
                <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.secondary', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: 0.5, mb: 2 }}>
                  Section Information
                </Typography>
                <Box component="table" sx={{ width: '100%' }}>
                  <Box component="tbody">
                    {[
                      ['Section ID', section.id],
                      ['Academic Year', section.academic_year],
                      ['Semester', section.semester],
                      ['Created', section.created_at ? new Date(section.created_at).toLocaleDateString() : '-'],
                      ['Updated', section.updated_at ? new Date(section.updated_at).toLocaleDateString() : '-'],
                    ].map(([label, value]) => (
                      <Box component="tr" key={label}>
                        <Box component="td" sx={{ py: 1, pr: 2, color: 'text.secondary', fontSize: '0.82rem', whiteSpace: 'nowrap', borderBottom: '1px solid #F0F0F0' }}>{label}</Box>
                        <Box component="td" sx={{ py: 1, fontWeight: 600, fontSize: '0.82rem', borderBottom: '1px solid #F0F0F0', minWidth: 0, overflowWrap: 'break-word', wordBreak: 'break-word' }}>{value}</Box>
                      </Box>
                    ))}
                  </Box>
                </Box>
              </CardContent>
            </Card>
          </Grid>

          {/* Faculty list */}
          <Grid size={{ xs: 12, md: 6 }}>
            <Card variant="outlined" sx={{ borderRadius: 2 }}>
              <CardContent>
                <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.secondary', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: 0.5, mb: 2 }}>
                  Assigned Faculty
                </Typography>
                {section.faculty.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">No faculty assigned</Typography>
                ) : (
                  <Stack spacing={1}>
                    {section.faculty.map((f) => (
                      <Box key={f.faculty_id} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, p: 1, borderRadius: 1, bgcolor: '#FAFAFA' }}>
                        <Avatar sx={{ width: 28, height: 28, bgcolor: '#F5F3FF', color: '#7C3AED', fontSize: '0.65rem' }}>
                          {f.name?.slice(0, 2).toUpperCase() || f.faculty_id.slice(0, 2)}
                        </Avatar>
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem' }}>{f.name || f.faculty_id}</Typography>
                        </Box>
                      </Box>
                    ))}
                  </Stack>
                )}
              </CardContent>
            </Card>
          </Grid>
        </Grid>
      </TabPanel>

      {/* ═══ STUDENTS TAB ═══ */}
      <TabPanel value={activeTab} index={1}>
        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
          {section.students.length === 0 ? (
            <Box sx={{ py: 8, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">No students enrolled</Typography>
            </Box>
          ) : (
            <Box sx={{ py: 1 }}>
              {section.students.map((student, idx) => (
                <Box
                  key={student.student_id}
                  sx={{
                    mx: 1.5, mb: idx < section.students.length - 1 ? 0.5 : 0, p: 1.5, borderRadius: 1.5,
                    border: '1px solid', borderColor: '#E5E5E5',
                    display: 'flex', alignItems: 'center', gap: 1.5,
                    transition: 'all 0.12s',
                    '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' },
                  }}
                >
                  <Avatar sx={{ width: 28, height: 28, bgcolor: '#F0FDF4', color: '#16A34A', fontSize: '0.65rem' }}>
                    {student.student_id.slice(-2)}
                  </Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {student.name || student.student_id}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                      {student.student_id}
                    </Typography>
                  </Box>
                  <Chip label={`${student.course_count} courses`} size="small" sx={{ height: 22, fontSize: '0.65rem', fontWeight: 600, bgcolor: '#F5F5F4' }} />
                </Box>
              ))}
            </Box>
          )}
        </Paper>
      </TabPanel>
      </Reveal>

      {/* ═══ SUBJECTS TAB ═══ */}
      <Reveal as="div" delay={0.26} y={9}>
      <TabPanel value={activeTab} index={2}>
        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
          {section.subjects.length === 0 ? (
            <Box sx={{ py: 8, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">No subjects enrolled</Typography>
            </Box>
          ) : (
            <Box sx={{ py: 1 }}>
              {section.subjects.map((subject, idx) => {
                const pct = section.student_count > 0 ? Math.round((subject.enrolled_count / section.student_count) * 100) : 0;
                return (
                  <Box
                    key={subject.course_code}
                    sx={{
                      mx: 1.5, mb: idx < section.subjects.length - 1 ? 0.5 : 0, p: 2, borderRadius: 1.5,
                      border: '1px solid', borderColor: '#E5E5E5',
                      transition: 'all 0.12s',
                      '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' },
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Avatar sx={{ width: 32, height: 32, bgcolor: '#F5F3FF', color: '#7C3AED', fontSize: '0.65rem', fontWeight: 700 }}>
                          {subject.course_code}
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.85rem' }}>
                            {subject.course_name || subject.course_code}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                            {subject.course_code}
                          </Typography>
                        </Box>
                      </Box>
                      <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.72rem', color: '#16A34A' }}>
                        {subject.enrolled_count} enrolled
                      </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box sx={{ flex: 1 }}>
                        <LinearProgress variant="determinate" value={pct}
                          sx={{ height: 4, borderRadius: 1.5, bgcolor: '#F0F0F0',
                            '& .MuiLinearProgress-bar': { bgcolor: '#7C3AED', borderRadius: 1.5 } }} />
                      </Box>
                      <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.7rem', color: '#78716C', minWidth: 32, textAlign: 'right' }}>
                        {pct}%
                      </Typography>
                    </Box>
                  </Box>
                );
              })}
            </Box>
          )}
        </Paper>
      </TabPanel>

      {/* ═══ TIMETABLE TAB ═══ */}
      <TabPanel value={activeTab} index={3}>
        {section.timetable_slots.length === 0 ? (
          <Box sx={{ py: 8, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">No timetable slots configured</Typography>
          </Box>
        ) : (
          <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
            {DAYS.map((day) => {
              const daySlots = timetableByDay[day];
              if (!daySlots || daySlots.length === 0) return null;
              return (
                <Card key={day} variant="outlined" sx={{ flex: '1 1 auto', minWidth: 200, borderRadius: 2 }}>
                  <CardContent sx={{ pb: '12px !important' }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, color: theme.palette.primary.main, mb: 1.5, textTransform: 'capitalize' }}>
                      {day}
                    </Typography>
                    <Stack spacing={1}>
                      {daySlots.map((slot) => (
                        <Box key={slot.id} sx={{ p: 1, borderRadius: 1, bgcolor: '#FAFAFA', border: '1px solid #F0F0F0' }}>
                          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 0.25 }}>
                            <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.75rem' }}>
                              {slot.course_code}
                            </Typography>
                            <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.65rem', color: '#78716C' }}>
                              {slot.start_time} - {slot.end_time}
                            </Typography>
                          </Box>
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.65rem' }}>
                            {slot.faculty_id}
                          </Typography>
                        </Box>
                      ))}
                    </Stack>
                  </CardContent>
                </Card>
              );
            })}
          </Box>
        )}
      </TabPanel>
      </Reveal>

      {/* ═══ FACULTY TAB ═══ */}
      <Reveal as="div" delay={0.33} y={9}>
      <TabPanel value={activeTab} index={4}>
        <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
          {section.faculty.length === 0 ? (
            <Box sx={{ py: 8, textAlign: 'center' }}>
              <Typography variant="body2" color="text.secondary">No faculty assigned to this section</Typography>
            </Box>
          ) : (
            <Box sx={{ py: 1 }}>
              {section.faculty.map((f, idx) => {
                const facultySlots = section.timetable_slots.filter((s) => s.faculty_id === f.faculty_id);
                const uniqueCourses = [...new Set(facultySlots.map((s) => s.course_code))];
                return (
                  <Box
                    key={f.faculty_id}
                    sx={{
                      mx: 1.5, mb: idx < section.faculty.length - 1 ? 0.5 : 0, p: 2, borderRadius: 1.5,
                      border: '1px solid', borderColor: '#E5E5E5',
                      transition: 'all 0.12s',
                      '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' },
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 1 }}>
                      <Avatar sx={{ width: 36, height: 36, bgcolor: '#FFFBEB', color: '#F59E0B' }}>
                        <UserSquare2 size={18} />
                      </Avatar>
                      <Box>
                        <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.85rem' }}>
                          {f.name || f.faculty_id}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>
                          {f.faculty_id}
                        </Typography>
                      </Box>
                    </Box>
                    <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mt: 1 }}>
                      {uniqueCourses.map((code) => (
                        <Chip key={code} label={code} size="small" sx={{ height: 22, fontSize: '0.65rem', fontWeight: 600, bgcolor: '#F5F3FF', color: '#7C3AED' }} />
                      ))}
                      <Chip label={`${facultySlots.length} slots`} size="small" sx={{ height: 22, fontSize: '0.65rem', fontWeight: 600, bgcolor: '#F5F5F4' }} />
                    </Box>
                  </Box>
                );
              })}
            </Box>
          )}
        </Paper>
      </TabPanel>

      {/* ═══ SESSIONS TAB ═══ */}
      <TabPanel value={activeTab} index={5}>
        <LocalizationProvider dateAdapter={AdapterDayjs}>
          <Paper variant="outlined" sx={{ borderRadius: 2, mb: 2, p: 2 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
              <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.85rem', color: 'text.secondary' }}>
                Filter by date range:
              </Typography>
              <DatePicker
                label="From"
                value={dateFrom}
                onChange={(v) => setDateFrom(v)}
                slotProps={{ textField: { size: 'small', sx: { minWidth: { xs: '100%', sm: 140 } } } }}
              />
              <DatePicker
                label="To"
                value={dateTo}
                onChange={(v) => setDateTo(v)}
                slotProps={{ textField: { size: 'small', sx: { minWidth: { xs: '100%', sm: 140 } } } }}
              />
              {(dateFrom || dateTo) && (
                <Button size="small" onClick={() => { setDateFrom(null); setDateTo(null) }} sx={{ textTransform: 'none', fontSize: '0.78rem' }}>
                  Clear
                </Button>
              )}
            </Box>
          </Paper>
        </LocalizationProvider>

        {sessionsLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
            <CircularProgress size={28} />
          </Box>
        ) : !sectionSessions || sectionSessions.length === 0 ? (
          <Box sx={{ py: 8, textAlign: 'center' }}>
            <Calendar size={32} color="#94a3b8" style={{ margin: '0 auto 12px' }} />
            <Typography variant="body2" color="text.secondary">
              {dateFrom || dateTo ? 'No sessions found for the selected date range' : 'No sessions recorded for this section yet'}
            </Typography>
          </Box>
        ) : (
          <Stack spacing={1.5}>
            {sectionSessions.map((session) => {
              const status = (session.status || '').toLowerCase()
              const isActive = status === 'active' || status === 'in_progress'
              const isCompleted = status === 'completed' || status === 'ended' || status === 'closed'
              const total = (session.present_count ?? 0) + (session.absent_count ?? 0)
              const pct = total > 0 ? Math.round(((session.present_count ?? 0) / total) * 100) : 0

              return (
                <Card
                  key={session.id}
                  variant="outlined"
                  sx={{
                    borderRadius: 2,
                    borderLeft: `3px solid ${isActive ? '#10b981' : isCompleted ? '#94a3b8' : '#f59e0b'}`,
                    transition: 'all 0.12s',
                    cursor: 'pointer',
                    '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' },
                  }}
                  onClick={() => navigate(`/dashboard/academic/sessions/${session.id}`)}
                >
                  <CardContent sx={{ py: 1.5, px: 2, '&:last-child': { pb: 1.5 } }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.85rem' }} noWrap>
                          {session.subject_name || 'Session'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mt: 0.25 }}>
                          {session.course_code && <span>{session.course_code}</span>}
                          {session.faculty_id && facultyMap.get(session.faculty_id) && (
                            <span>&bull; {facultyMap.get(session.faculty_id)}</span>
                          )}
                          {session.started_at && (
                            <span>&bull; {formatDateUS(session.started_at)}</span>
                          )}
                          {session.slot_start_time ? (
                            <span>&bull; {(() => {
                              const [h, m] = session.slot_start_time!.split(':')
                              const hr = parseInt(h, 10)
                              return `${hr % 12 || 12}:${m} ${hr >= 12 ? 'PM' : 'AM'}`
                            })()}</span>
                          ) : session.started_at && (
                            <span>&bull; {formatTimeUS(session.started_at)}</span>
                          )}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexShrink: 0 }}>
                        {total > 0 && (
                          <Chip
                            label={`${session.present_count ?? 0}/${total} (${pct}%)`}
                            size="small"
                            sx={{
                              height: 22,
                              fontSize: '0.68rem',
                              fontWeight: 600,
                              bgcolor: pct >= 85 ? alpha('#10b981', 0.12) : pct >= 75 ? alpha('#f59e0b', 0.12) : alpha('#ef4444', 0.12),
                              color: pct >= 85 ? '#10b981' : pct >= 75 ? '#f59e0b' : '#ef4444',
                            }}
                          />
                        )}
                        <Chip
                          label={status}
                          size="small"
                          sx={{
                            height: 22,
                            fontSize: '0.65rem',
                            fontWeight: 600,
                            textTransform: 'capitalize',
                            bgcolor: isActive ? alpha('#10b981', 0.12) : isCompleted ? alpha('#71717a', 0.1) : alpha('#f59e0b', 0.12),
                            color: isActive ? '#10b981' : isCompleted ? '#71717a' : '#f59e0b',
                          }}
                        />
                      </Box>
                    </Box>
                  </CardContent>
                </Card>
              )
            })}
          </Stack>
        )}
      </TabPanel>
      </Reveal>
    </Box>
  );
};

export default SectionDetail;
