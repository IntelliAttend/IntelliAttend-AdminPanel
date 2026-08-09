import React, { useMemo, useState } from 'react';
import {
  Box, Typography, Card, Alert, CircularProgress, Chip, TextField, MenuItem,
  Stack, Button, IconButton, Tooltip, Dialog, DialogTitle, DialogContent,
  DialogActions, Paper, Tabs, Tab, Avatar, LinearProgress, TablePagination,
} from '@mui/material';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import {
  Plus, Trash2, BookOpen, Users, GraduationCap, Clock, Building2,
  Calendar, Layers, RefreshCw,
} from 'lucide-react';
import {
  useSubjects, useTimetableSlots, useSections, useCreateSection, useDeleteSection,
  useEnrollments,
} from '../hooks/useApi';
import { useTheme } from '@mui/material/styles';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

const DEPT_COLORS: Record<string, { color: string; bg: string }> = {
  'CSE': { color: '#7C3AED', bg: '#F5F3FF' },
  'AIML': { color: '#2563EB', bg: '#EFF6FF' },
  'ECE': { color: '#059669', bg: '#ECFDF5' },
  'EEE': { color: '#D97706', bg: '#FFFBEB' },
  'MECH': { color: '#DC2626', bg: '#FEF2F2' },
  'CIVIL': { color: '#0891B2', bg: '#ECFEFF' },
};

const getDeptColor = (name: string) => {
  const upper = name.toUpperCase();
  for (const [key, val] of Object.entries(DEPT_COLORS)) {
    if (upper.includes(key)) return val;
  }
  return { color: '#78716C', bg: '#F5F5F4' };
};

const Classes: React.FC = () => {
  const theme = useTheme();
  const { data: subjects, isLoading: subjectsLoading, isFetching: subjectsFetching } = useSubjects();
  const { data: slots, isLoading: slotsLoading, isFetching: slotsFetching } = useTimetableSlots();
  const { data: sections, isLoading: sectionsLoading, isFetching: sectionsFetching } = useSections();
  const { data: enrollments, isLoading: enrollmentsLoading, isFetching: enrollmentsFetching } = useEnrollments();
  const createSection = useCreateSection();
  const deleteSection = useDeleteSection();

  const [activeTab, setActiveTab] = useState(0);
  const [addSectionOpen, setAddSectionOpen] = useState(false);
  const [sectionName, setSectionName] = useState('');
  const [sectionYear, setSectionYear] = useState('2026-27');
  const [sectionSemester, setSectionSemester] = useState('Fall');
  const [sectionError, setSectionError] = useState<string | null>(null);

  const [filterDept, setFilterDept] = useState<string>('All');
  const [filterSection, setFilterSection] = useState<string>('All');
  const [filterDay, setFilterDay] = useState<string>('All');
  const [confirmDeleteSection, setConfirmDeleteSection] = useState<string | null>(null);

  const [sectionPage, setSectionPage] = useState(0);
  const [sectionRowsPerPage, setSectionRowsPerPage] = useState(20);

  // ── Derived data ────────────────────────────────────────────────

  const departments = useMemo(() => {
    const set = new Set<string>();
    slots?.forEach((s) => { if (s.department) set.add(s.department); });
    return ['All', ...Array.from(set).sort()];
  }, [slots]);

  const sectionNames = useMemo(() => {
    const set = new Set<string>();
    slots?.forEach((s) => { if (s.section) set.add(s.section); });
    return ['All', ...Array.from(set).sort()];
  }, [slots]);

  const days = useMemo(() => {
    const set = new Set<string>();
    slots?.forEach((s) => { if (s.day_of_week) set.add(s.day_of_week); });
    return ['All', ...DAYS.filter((d) => set.has(d))];
  }, [slots]);

  // ── Section metrics ─────────────────────────────────────────────

  const sectionMetrics = useMemo(() => {
    if (!sections) return { total: 0, totalStudents: 0, byYear: {} as Record<string, number> };
    const byYear: Record<string, number> = {};
    let totalStudents = 0;
    sections.forEach((s) => {
      totalStudents += s.student_count || 0;
      byYear[s.academic_year] = (byYear[s.academic_year] || 0) + 1;
    });
    return { total: sections.length, totalStudents, byYear };
  }, [sections]);

  const filteredSections = useMemo(() => {
    return (sections || []).filter((s) => {
      if (filterSection !== 'All' && s.name !== filterSection) return false;
      return true;
    });
  }, [sections, filterSection]);

  const paginatedSections = useMemo(() => {
    return filteredSections.slice(sectionPage * sectionRowsPerPage, sectionPage * sectionRowsPerPage + sectionRowsPerPage);
  }, [filteredSections, sectionPage, sectionRowsPerPage]);

  // ── Subject metrics ─────────────────────────────────────────────

  const subjectMetrics = useMemo(() => {
    if (!subjects) return { total: 0, byDept: {} as Record<string, number> };
    const byDept: Record<string, number> = {};
    subjects.forEach((s: any) => {
      const dept = s.department || 'Unassigned';
      byDept[dept] = (byDept[dept] || 0) + 1;
    });
    return { total: subjects.length, byDept };
  }, [subjects]);

  const deptStats = useMemo(() => {
    return Object.entries(subjectMetrics.byDept)
      .map(([name, count]) => ({ name, count, ...getDeptColor(name) }))
      .sort((a, b) => b.count - a.count);
  }, [subjectMetrics]);

  // ── Slot metrics ────────────────────────────────────────────────

  const slotMetrics = useMemo(() => {
    if (!slots) return { total: 0, byDay: {} as Record<string, number> };
    const byDay: Record<string, number> = {};
    slots.forEach((s) => {
      if (s.day_of_week) byDay[s.day_of_week] = (byDay[s.day_of_week] || 0) + 1;
    });
    return { total: slots.length, byDay };
  }, [slots]);

  const slotRows = useMemo(() => {
    return (slots || []).filter((s) => {
      if (filterDept !== 'All' && s.department !== filterDept) return false;
      if (filterSection !== 'All' && s.section !== filterSection) return false;
      if (filterDay !== 'All' && s.day_of_week !== filterDay) return false;
      return true;
    }).map((s) => ({ ...s, id: s.id }));
  }, [slots, filterDept, filterSection, filterDay]);

  // ── Enrollment metrics ──────────────────────────────────────────

  const enrollmentMetrics = useMemo(() => {
    if (!enrollments) return { total: 0, active: 0, dropped: 0, byCourse: {} as Record<string, number> };
    const byCourse: Record<string, number> = {};
    let active = 0;
    let dropped = 0;
    enrollments.forEach((e: any) => {
      if (e.status === 'active') active++;
      else dropped++;
      const course = e.course_code || e.course_name || 'Unknown';
      byCourse[course] = (byCourse[course] || 0) + 1;
    });
    return { total: enrollments.length, active, dropped, byCourse };
  }, [enrollments]);

  // ── Handlers ────────────────────────────────────────────────────

  const handleCreateSection = async () => {
    if (!sectionName.trim()) return;
    setSectionError(null);
    try {
      await createSection.mutateAsync({
        name: sectionName.trim(),
        academic_year: sectionYear,
        semester: sectionSemester,
      });
      setAddSectionOpen(false);
      setSectionName('');
    } catch (err: any) {
      setSectionError(err?.response?.data?.detail || 'Failed to create section');
    }
  };

  const handleDeleteSection = async (id: string) => {
    try {
      await deleteSection.mutateAsync(id);
      setConfirmDeleteSection(null);
    } catch (err: any) {
      alert(err?.response?.data?.detail || 'Failed to delete section');
    }
  };

  // ── Column definitions for DataGrid tabs ────────────────────────

  const slotColumns: GridColDef[] = [
    { field: 'subject_code', headerName: 'Code', flex: 0.8, minWidth: 80 },
    { field: 'subject_name', headerName: 'Subject', flex: 1.5, minWidth: 150 },
    { field: 'department', headerName: 'Dept', flex: 1, minWidth: 100 },
    { field: 'section', headerName: 'Section', flex: 0.8, minWidth: 80 },
    { field: 'class_teacher', headerName: 'Teacher', flex: 1.5, minWidth: 150 },
    { field: 'room', headerName: 'Room', flex: 0.8, minWidth: 80 },
    {
      field: 'day_of_week', headerName: 'Day', flex: 0.9, minWidth: 90,
      renderCell: (params) => (
        <Chip label={params.value} size="small" variant="outlined" sx={{ textTransform: 'capitalize' }} />
      ),
    },
    { field: 'start_time', headerName: 'Start', flex: 0.7, minWidth: 70 },
    { field: 'end_time', headerName: 'End', flex: 0.7, minWidth: 70 },
  ];

  const enrollmentColumns: GridColDef[] = [
    { field: 'student', headerName: 'Student', flex: 1.5, minWidth: 160 },
    { field: 'course', headerName: 'Course', flex: 1, minWidth: 100 },
    { field: 'section', headerName: 'Section', flex: 1, minWidth: 100 },
    {
      field: 'status', headerName: 'Status', flex: 0.8, minWidth: 90,
      renderCell: (params) => (
        <Chip label={params.value} size="small" color={params.value === 'active' ? 'success' : 'default'} variant="outlined"
          sx={{ textTransform: 'capitalize', fontWeight: 600, fontSize: '0.7rem' }} />
      ),
    },
  ];

  const enrollmentRows = useMemo(() => {
    return (enrollments || []).map((e: any, idx: number) => ({
      id: e.id || idx,
      student: e.student_name || e.student_id,
      course: e.course_code || e.course_name,
      section: e.section_id,
      status: e.status,
    }));
  }, [enrollments]);

  // ── Render helpers ──────────────────────────────────────────────

  const METRIC_CARDS = [
    { label: 'Sections', key: 'total', icon: <Layers size={20} />, color: theme.palette.primary.main, bg: theme.palette.primary.light, value: sectionMetrics.total },
    { label: 'Students', key: 'students', icon: <Users size={20} />, color: '#16A34A', bg: '#F0FDF4', value: sectionMetrics.totalStudents },
    { label: 'Subjects', key: 'subjects', icon: <BookOpen size={20} />, color: '#7C3AED', bg: '#F5F3FF', value: subjectMetrics.total },
    { label: 'Timetable Slots', key: 'slots', icon: <Clock size={20} />, color: '#F59E0B', bg: '#FFFBEB', value: slotMetrics.total },
    { label: 'Enrollments', key: 'enrollments', icon: <GraduationCap size={20} />, color: '#0891B2', bg: '#ECFEFF', value: enrollmentMetrics.total },
  ];

  return (
    <Box>
      {/* Header */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
            Classes
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
            Manage sections, subjects, timetable slots, and enrollments
          </Typography>
        </Box>
      </Box>

      {/* Global Metrics */}
      <Box sx={{ display: 'flex', gap: 1.5, mb: 3, flexWrap: 'wrap' }}>
        {METRIC_CARDS.map((m) => (
          <Paper
            key={m.key}
            variant="outlined"
            sx={{
              display: 'flex', alignItems: 'center', gap: 1.5,
              px: 2, py: 1.5, borderRadius: 2,
              minWidth: 140, flex: { xs: '1 1 calc(50% - 8px)', sm: '0 1 auto' },
            }}
          >
            <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: m.bg, color: m.color, display: 'flex' }}>
              {m.icon}
            </Box>
            <Box>
              <Typography variant="h5" sx={{ fontWeight: 800, lineHeight: 1.2 }}>
                {m.value}
              </Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', fontWeight: 500 }}>
                {m.label}
              </Typography>
            </Box>
          </Paper>
        ))}
      </Box>

      {/* Tabs */}
      <Paper variant="outlined" sx={{ mb: 3, borderRadius: 2 }}>
        <Tabs
          value={activeTab}
          onChange={(_, v) => setActiveTab(v)}
          sx={{
            px: 1,
            '& .MuiTab-root': { textTransform: 'none', fontWeight: 600, fontSize: '0.85rem', minHeight: 44 },
            '& .MuiTabs-indicator': { height: 2.5, borderRadius: 1.5 },
          }}
        >
          <Tab label="Sections" icon={<Layers size={16} />} iconPosition="start" />
          <Tab label="Subjects" icon={<BookOpen size={16} />} iconPosition="start" />
          <Tab label="Timetable" icon={<Clock size={16} />} iconPosition="start" />
          <Tab label="Enrollments" icon={<GraduationCap size={16} />} iconPosition="start" />
        </Tabs>
      </Paper>

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* SECTIONS TAB                                                  */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      {activeTab === 0 && (
        <Box>
          {/* Section overview cards */}
          {Object.keys(sectionMetrics.byYear).length > 0 && (
            <Card sx={{ mb: 2.5, borderRadius: 2 }} variant="outlined">
              <Box sx={{ px: 2.5, py: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                  <Calendar size={15} color="#78716C" />
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.secondary', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    By Academic Year
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
                  {Object.entries(sectionMetrics.byYear).sort().map(([year, count]) => (
                    <Paper key={year} variant="outlined" sx={{ px: 2, py: 1.5, borderRadius: 1.5, minWidth: 120 }}>
                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', fontWeight: 500 }}>{year}</Typography>
                      <Typography variant="h6" sx={{ fontWeight: 800 }}>{count}</Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.65rem' }}>sections</Typography>
                    </Paper>
                  ))}
                </Box>
              </Box>
            </Card>
          )}

          {/* Filter + Add */}
          <Paper variant="outlined" sx={{ mb: 2, p: 1.5, borderRadius: 2 }}>
            <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap alignItems="center">
              <TextField select size="small" label="Filter by name" value={filterSection}
                onChange={(e) => { setFilterSection(e.target.value); setSectionPage(0); }} sx={{ minWidth: 180 }}>
                <MenuItem value="All">All Sections</MenuItem>
                {sections?.map((s) => <MenuItem key={s.id} value={s.name}>{s.name}</MenuItem>)}
              </TextField>
              <Box sx={{ flexGrow: 1 }} />
              <Button
                variant="contained"
                color="primary"
                startIcon={<Plus size={16} />}
                onClick={() => setAddSectionOpen(true)}
                sx={{ borderRadius: 2, fontWeight: 700, boxShadow: 'none' }}
              >
                Add Section
              </Button>
            </Stack>
          </Paper>

          {/* Section cards */}
          <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
            {sectionsLoading && (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 8 }}>
                <CircularProgress size={28} />
              </Box>
            )}

            {filteredSections.length === 0 && !sectionsLoading && (
              <Box sx={{ py: 8, textAlign: 'center' }}>
                <Typography variant="body2" color="text.secondary">No sections found</Typography>
              </Box>
            )}

            <Box sx={{ py: 1 }}>
              {paginatedSections.map((section, idx) => {
                const deptColor = getDeptColor(section.name);
                const studentPct = section.student_count > 0 ? Math.min(100, (section.student_count / 100) * 100) : 0;
                return (
                  <Box
                    key={section.id}
                    sx={{
                      mx: 1.5, mb: idx < paginatedSections.length - 1 ? 1 : 0, p: 2, borderRadius: 1.5,
                      border: '1px solid', borderColor: '#E5E5E5',
                      transition: 'all 0.12s',
                      '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' },
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, overflow: 'hidden', minWidth: 0 }}>
                        <Avatar sx={{ width: 32, height: 32, bgcolor: deptColor.bg, color: deptColor.color, flexShrink: 0, fontSize: '0.75rem', fontWeight: 700 }}>
                          {section.name.slice(0, 2).toUpperCase()}
                        </Avatar>
                        <Box sx={{ overflow: 'hidden' }}>
                          <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.85rem', lineHeight: 1.3 }}>
                            {section.name}
                          </Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', lineHeight: 1.3 }}>
                            {section.academic_year} &bull; {section.semester}
                          </Typography>
                        </Box>
                      </Box>
                      <Tooltip title="Delete section">
                        <IconButton size="small" onClick={() => setConfirmDeleteSection(section.id)} sx={{ color: '#DC2626', opacity: 0.4, '&:hover': { opacity: 1 } }}>
                          <Trash2 size={14} />
                        </IconButton>
                      </Tooltip>
                    </Box>

                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
                      <Box sx={{ flex: 1, minWidth: 120 }}>
                        <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.25 }}>
                          <Typography variant="caption" sx={{ fontSize: '0.65rem', color: '#A8A29E', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.3 }}>Students</Typography>
                          <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.72rem', color: section.student_count > 0 ? '#16A34A' : '#A8A29E' }}>
                            {section.student_count || 0}
                          </Typography>
                        </Box>
                        <LinearProgress variant="determinate" value={studentPct}
                          sx={{ height: 4, borderRadius: 1.5, bgcolor: '#F0F0F0',
                            '& .MuiLinearProgress-bar': { bgcolor: section.student_count > 0 ? '#16A34A' : '#D4D4D4', borderRadius: 1.5 } }} />
                      </Box>
                    </Box>
                  </Box>
                );
              })}
            </Box>

            <TablePagination
              component="div"
              count={filteredSections.length}
              page={sectionPage}
              onPageChange={(_, newPage) => setSectionPage(newPage)}
              rowsPerPage={sectionRowsPerPage}
              onRowsPerPageChange={(e) => { setSectionRowsPerPage(parseInt(e.target.value, 10)); setSectionPage(0); }}
              sx={{ borderTop: '1px solid #E5E5E5' }}
            />
          </Paper>

          {/* Add Section Dialog */}
          <Dialog open={addSectionOpen} onClose={() => setAddSectionOpen(false)} maxWidth="sm" fullWidth>
            <DialogTitle sx={{ fontWeight: 700 }}>Add Section</DialogTitle>
            <DialogContent>
              {sectionError && <Alert severity="error" sx={{ mb: 2 }}>{sectionError}</Alert>}
              <Stack spacing={2.5} sx={{ mt: 1 }}>
                <TextField label="Section Name" value={sectionName} onChange={(e) => setSectionName(e.target.value)}
                  fullWidth required placeholder="e.g. CSE-A, ECE-1" />
                <TextField label="Academic Year" value={sectionYear} onChange={(e) => setSectionYear(e.target.value)}
                  fullWidth placeholder="e.g. 2026-27" />
                <TextField select label="Semester" value={sectionSemester} onChange={(e) => setSectionSemester(e.target.value)} fullWidth>
                  <MenuItem value="Fall">Fall</MenuItem>
                  <MenuItem value="Spring">Spring</MenuItem>
                  <MenuItem value="Summer">Summer</MenuItem>
                </TextField>
              </Stack>
            </DialogContent>
            <DialogActions sx={{ p: 2, pt: 0 }}>
              <Button onClick={() => setAddSectionOpen(false)}>Cancel</Button>
              <Button onClick={handleCreateSection} variant="contained" color="primary" disabled={!sectionName.trim() || createSection.isPending}>
                {createSection.isPending ? 'Creating...' : 'Add Section'}
              </Button>
            </DialogActions>
          </Dialog>

          {/* Delete Confirmation */}
          <Dialog open={!!confirmDeleteSection} onClose={() => setConfirmDeleteSection(null)} maxWidth="xs">
            <DialogTitle sx={{ fontWeight: 700 }}>Delete Section?</DialogTitle>
            <DialogContent>
              <Typography variant="body2">This section must have no active enrollments to be deleted.</Typography>
            </DialogContent>
            <DialogActions>
              <Button onClick={() => setConfirmDeleteSection(null)}>Cancel</Button>
              <Button onClick={() => handleDeleteSection(confirmDeleteSection!)} variant="contained" color="error"
                disabled={deleteSection.isPending}>
                {deleteSection.isPending ? 'Deleting...' : 'Delete'}
              </Button>
            </DialogActions>
          </Dialog>
        </Box>
      )}

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* SUBJECTS TAB                                                  */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      {activeTab === 1 && (
        <Box>
          {/* Department overview */}
          {deptStats.length > 0 && (
            <Card sx={{ mb: 2.5, borderRadius: 2 }} variant="outlined">
              <Box sx={{ px: 2.5, py: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                  <Building2 size={15} color="#78716C" />
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.secondary', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    By Department
                  </Typography>
                </Box>
                <Box sx={{ border: '1px solid', borderColor: '#E5E5E5', borderRadius: 1.5, overflow: 'hidden' }}>
                  {deptStats.map((dept, idx) => {
                    const pct = subjectMetrics.total > 0 ? Math.round((dept.count / subjectMetrics.total) * 100) : 0;
                    return (
                      <Box
                        key={dept.name}
                        sx={{
                          display: 'flex', alignItems: 'center', gap: 2, px: 2, py: 1.25,
                          borderBottom: idx < deptStats.length - 1 ? '1px solid #F0F0F0' : 'none',
                          transition: 'all 0.1s',
                          '&:hover': { bgcolor: '#F8FAFC' },
                        }}
                      >
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flex: 1, minWidth: 0 }}>
                          <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: dept.color, flexShrink: 0 }} />
                          <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.82rem' }}>
                            {dept.name}
                          </Typography>
                        </Box>
                        <Typography variant="caption" sx={{ fontWeight: 500, color: '#78716C', whiteSpace: 'nowrap' }}>
                          {dept.count} subjects
                        </Typography>
                        <Box sx={{ width: 80 }}>
                          <Box sx={{ height: 4, borderRadius: 2, bgcolor: '#F0F0F0', overflow: 'hidden' }}>
                            <Box sx={{ height: '100%', width: `${pct}%`, borderRadius: 2, bgcolor: dept.color, transition: 'width 0.3s' }} />
                          </Box>
                        </Box>
                        <Box sx={{ width: 36, textAlign: 'right' }}>
                          <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.72rem', color: dept.color }}>
                            {pct}%
                          </Typography>
                        </Box>
                      </Box>
                    );
                  })}
                </Box>
              </Box>
            </Card>
          )}

          {/* Subject list */}
          <Paper variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
            {subjectsLoading && (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', py: 8 }}>
                <CircularProgress size={28} />
              </Box>
            )}

            {!subjectsLoading && (!subjects || subjects.length === 0) && (
              <Box sx={{ py: 8, textAlign: 'center' }}>
                <Typography variant="body2" color="text.secondary">No subjects found</Typography>
              </Box>
            )}

            <Box sx={{ py: 1 }}>
              {(subjects || []).map((subject: any, idx: number) => {
                const deptColor = getDeptColor(subject.department || '');
                return (
                  <Box
                    key={subject.code || subject.id || idx}
                    sx={{
                      mx: 1.5, mb: 1, p: 2, borderRadius: 1.5,
                      border: '1px solid', borderColor: '#E5E5E5',
                      transition: 'all 0.12s',
                      '&:hover': { borderColor: 'primary.main', bgcolor: 'action.hover' },
                    }}
                  >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Avatar sx={{ width: 32, height: 32, bgcolor: deptColor.bg, color: deptColor.color, flexShrink: 0, fontSize: '0.7rem', fontWeight: 700 }}>
                        {subject.code || subject.subject_code || '?'}
                      </Avatar>
                      <Box sx={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
                        <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.85rem', lineHeight: 1.3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {subject.name || subject.subject_name}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', lineHeight: 1.3 }}>
                          {subject.department || 'No department'}
                        </Typography>
                      </Box>
                      {subject.credits != null && (
                        <Chip label={`${subject.credits} cr`} size="small" sx={{ height: 22, fontSize: '0.65rem', fontWeight: 600, bgcolor: '#F5F5F4' }} />
                      )}
                    </Box>
                  </Box>
                );
              })}
            </Box>
          </Paper>
        </Box>
      )}

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* TIMETABLE TAB                                                 */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      {activeTab === 2 && (
        <Box>
          {/* Day distribution */}
          {Object.keys(slotMetrics.byDay).length > 0 && (
            <Card sx={{ mb: 2.5, borderRadius: 2 }} variant="outlined">
              <Box sx={{ px: 2.5, py: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                  <Clock size={15} color="#78716C" />
                  <Typography variant="subtitle2" sx={{ fontWeight: 600, color: 'text.secondary', fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    Slots by Day
                  </Typography>
                </Box>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  {DAYS.filter((d) => slotMetrics.byDay[d]).map((day) => {
                    const count = slotMetrics.byDay[day] || 0;
                    const maxCount = Math.max(...Object.values(slotMetrics.byDay));
                    const pct = maxCount > 0 ? (count / maxCount) * 100 : 0;
                    return (
                      <Paper key={day} variant="outlined" sx={{ flex: '1 1 auto', minWidth: 80, px: 1.5, py: 1, borderRadius: 1.5, textAlign: 'center' }}>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.65rem', fontWeight: 500, textTransform: 'capitalize' }}>{day.slice(0, 3)}</Typography>
                        <Typography variant="h6" sx={{ fontWeight: 800, lineHeight: 1.2 }}>{count}</Typography>
                        <Box sx={{ height: 3, borderRadius: 1.5, bgcolor: '#F0F0F0', overflow: 'hidden', mt: 0.5 }}>
                          <Box sx={{ height: '100%', width: `${pct}%`, borderRadius: 1.5, bgcolor: theme.palette.primary.main }} />
                        </Box>
                      </Paper>
                    );
                  })}
                </Box>
              </Box>
            </Card>
          )}

          {/* Filters */}
          <Paper variant="outlined" sx={{ mb: 2, p: 1.5, borderRadius: 2 }}>
            <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap alignItems="center">
              <TextField select size="small" label="Department" value={filterDept} onChange={(e) => setFilterDept(e.target.value)} sx={{ minWidth: 160 }}>
                {departments.map((d) => <MenuItem key={d} value={d}>{d === 'All' ? 'All Departments' : d}</MenuItem>)}
              </TextField>
              <TextField select size="small" label="Section" value={filterSection} onChange={(e) => setFilterSection(e.target.value)} sx={{ minWidth: 120 }}>
                {sectionNames.map((s) => <MenuItem key={s} value={s}>{s === 'All' ? 'All Sections' : `Section ${s}`}</MenuItem>)}
              </TextField>
              <TextField select size="small" label="Day" value={filterDay} onChange={(e) => setFilterDay(e.target.value)} sx={{ minWidth: 130 }}>
                {days.map((d) => <MenuItem key={d} value={d}>{d === 'All' ? 'All Days' : d}</MenuItem>)}
              </TextField>
            </Stack>
          </Paper>

          {/* DataGrid */}
          <Card sx={{ height: 500, width: '100%', position: 'relative' }}>
            {slotsLoading && (
              <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1, bgcolor: (theme) => theme.palette.mode === 'light' ? 'rgba(255,255,255,0.7)' : 'rgba(5,5,5,0.7)' }}>
                <CircularProgress />
              </Box>
            )}
            <DataGrid
              rows={slotRows}
              columns={slotColumns}
              initialState={{ pagination: { paginationModel: { page: 0, pageSize: 20 } } }}
              pageSizeOptions={[10, 20, 50, 100]}
              disableRowSelectionOnClick
              sx={{ border: 'none', '& .MuiDataGrid-columnHeaders': { bgcolor: 'rgba(0,0,0,0.02)', borderBottom: '1px solid', borderColor: 'divider' } }}
            />
          </Card>
        </Box>
      )}

      {/* ═══════════════════════════════════════════════════════════════ */}
      {/* ENROLLMENTS TAB                                               */}
      {/* ═══════════════════════════════════════════════════════════════ */}
      {activeTab === 3 && (
        <Box>
          {/* Enrollment metrics */}
          <Box sx={{ display: 'flex', gap: 1.5, mb: 3, flexWrap: 'wrap' }}>
            <Paper variant="outlined" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1.5, borderRadius: 2, minWidth: 140 }}>
              <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: '#F0FDF4', color: '#16A34A', display: 'flex' }}><GraduationCap size={20} /></Box>
              <Box>
                <Typography variant="h5" sx={{ fontWeight: 800, lineHeight: 1.2 }}>{enrollmentMetrics.total}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', fontWeight: 500 }}>Total</Typography>
              </Box>
            </Paper>
            <Paper variant="outlined" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1.5, borderRadius: 2, minWidth: 140 }}>
              <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: '#F0FDF4', color: '#16A34A', display: 'flex' }}><Users size={20} /></Box>
              <Box>
                <Typography variant="h5" sx={{ fontWeight: 800, lineHeight: 1.2, color: '#16A34A' }}>{enrollmentMetrics.active}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', fontWeight: 500 }}>Active</Typography>
              </Box>
            </Paper>
            <Paper variant="outlined" sx={{ display: 'flex', alignItems: 'center', gap: 1.5, px: 2, py: 1.5, borderRadius: 2, minWidth: 140 }}>
              <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: '#FEF2F2', color: '#DC2626', display: 'flex' }}><Users size={20} /></Box>
              <Box>
                <Typography variant="h5" sx={{ fontWeight: 800, lineHeight: 1.2, color: '#DC2626' }}>{enrollmentMetrics.dropped}</Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', fontWeight: 500 }}>Dropped</Typography>
              </Box>
            </Paper>
          </Box>

          {/* DataGrid */}
          <Card sx={{ height: 500, width: '100%', position: 'relative' }}>
            {enrollmentsLoading && (
              <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1, bgcolor: (theme) => theme.palette.mode === 'light' ? 'rgba(255,255,255,0.7)' : 'rgba(5,5,5,0.7)' }}>
                <CircularProgress />
              </Box>
            )}
            <DataGrid
              rows={enrollmentRows}
              columns={enrollmentColumns}
              initialState={{ pagination: { paginationModel: { page: 0, pageSize: 20 } } }}
              pageSizeOptions={[10, 20, 50, 100]}
              disableRowSelectionOnClick
              sx={{ border: 'none', '& .MuiDataGrid-columnHeaders': { bgcolor: 'rgba(0,0,0,0.02)', borderBottom: '1px solid', borderColor: 'divider' } }}
            />
          </Card>
        </Box>
      )}
    </Box>
  );
};

export default Classes;
