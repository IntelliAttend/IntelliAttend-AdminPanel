import React, { useState, useMemo } from 'react';
import {
  Box, Typography, Card, CircularProgress, Chip, TextField, MenuItem,
  Stack, Tab, Tabs, Grid, CardContent,
  List, ListItem, ListItemText, ListItemButton, LinearProgress, Alert,
  Checkbox, FormControlLabel, Accordion, AccordionSummary, AccordionDetails
} from '@mui/material';
import { BookOpenCheck, Bookmark, FlaskConical, ChevronDown, Award } from 'lucide-react';
import {
  useSemesterSyllabus,
  useSubjectSyllabus,
  useSyllabusProgress,
  useMarkTopicCompletion,
  useTopicCompletions,
  useSections
} from '../hooks/useApi';
import { useAuthStore } from '@features/auth/store/authStore';

const SEMESTERS = [
  { value: 1, label: 'I Year I Sem (Sem 1)' },
  { value: 2, label: 'I Year II Sem (Sem 2)' },
  { value: 3, label: 'II Year I Sem (Sem 3)' },
  { value: 4, label: 'II Year II Sem (Sem 4)' },
  { value: 5, label: 'III Year I Sem (Sem 5)' },
  { value: 6, label: 'III Year II Sem (Sem 6)' },
  { value: 7, label: 'IV Year I Sem (Sem 7)' },
  { value: 8, label: 'IV Year II Sem (Sem 8)' }
];

const Curriculum: React.FC = () => {
  const { role, user } = useAuthStore();
  const isReadOnly = role !== 'faculty';

  const [selectedSem, setSelectedSem] = useState<number>(7); // Default to current IV Year I Sem
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);
  const [selectedSection, setSelectedSection] = useState<string>('CSE-AIML-A_2026');
  const [activeTab, setActiveTab] = useState<number>(0);

  const { data: semSubjects, isLoading: semSubjectsLoading } = useSemesterSyllabus(selectedSem);
  const { data: syllabus, isLoading: syllabusLoading } = useSubjectSyllabus(selectedSubject || undefined);
  const { data: progress } = useSyllabusProgress(selectedSubject || undefined, selectedSection);
  const { data: completions } = useTopicCompletions(selectedSubject || undefined, selectedSection);
  const { data: sections } = useSections()
  const toggleTopicCompletion = useMarkTopicCompletion()

  // Dynamically resolve first available section from API if current selection is empty
  React.useEffect(() => {
    if (sections && sections.length > 0) {
      setSelectedSection((prev) => (prev ? prev : sections[0].id || sections[0].name))
    }
  }, [sections])

  // Pick first subject when semester subjects load
  React.useEffect(() => {
    if (semSubjects && semSubjects.length > 0) {
      setSelectedSubject(semSubjects[0].course_code)
    } else {
      setSelectedSubject(null)
    }
  }, [semSubjects])

  const handleToggleTopic = async (unitId: string, topicIndex: number, isCompleted: boolean) => {
    if (!selectedSubject) return;
    try {
      await toggleTopicCompletion.mutateAsync({
        courseCode: selectedSubject,
        syllabus_unit_id: unitId,
        topic_index: topicIndex,
        faculty_id: user?.email || '',
        section_id: selectedSection,
        is_completed: !isCompleted
      });
    } catch (e) {
      console.error("Failed to update topic status", e);
    }
  };

  const isLabCourse = useMemo(() => {
    if (!syllabus) return false;
    return syllabus.metadata?.subject_type === 'lab' || syllabus.lab_experiments.length > 0;
  }, [syllabus]);

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 4, minHeight: '100%', bgcolor: 'background.default' }}>
      {/* Header Section */}
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} gap={2}>
        <Box>
          <Typography variant="h4" fontWeight="800" sx={{ mb: 1, letterSpacing: '-0.025em' }}>
            Academic Curriculum & Syllabus
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Ingested R22 academic structure. Live checklist completion syncs in real-time.
          </Typography>
        </Box>
        <Chip
          label="Regulation: R22 (MRCET)"
          color="primary"
          variant="outlined"
          sx={{ fontWeight: '700', px: 1, borderRadius: 2 }}
        />
      </Stack>

      <Grid container spacing={4}>
        {/* Left Sidebar: Filters & Course List */}
        <Grid size={{ xs: 12, md: 4 }}>
          <Stack spacing={3}>
            {/* Filter Card */}
            <Card sx={{ borderRadius: 4, boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
              <CardContent sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Typography variant="subtitle1" fontWeight="700">
                  Target Scope
                </Typography>
                <TextField
                  select
                  fullWidth
                  label="Academic Semester"
                  value={selectedSem}
                  onChange={(e) => setSelectedSem(Number(e.target.value))}
                >
                  {SEMESTERS.map((sem) => (
                    <MenuItem key={sem.value} value={sem.value}>
                      {sem.label}
                    </MenuItem>
                  ))}
                </TextField>

                <TextField
                  select
                  fullWidth
                  label="Target Section"
                  value={selectedSection}
                  onChange={(e) => setSelectedSection(e.target.value)}
                >
                  {sections?.map((sec) => (
                    <MenuItem key={sec.id} value={sec.id}>
                      {sec.name} ({sec.academic_year})
                    </MenuItem>
                  )) || <MenuItem value="CSE-AIML-A_2026">CSE_AIML_A (2026-27)</MenuItem>}
                </TextField>
              </CardContent>
            </Card>

            {/* Subjects List */}
            <Card sx={{ borderRadius: 4, boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
              <CardContent sx={{ p: 2 }}>
                <Typography variant="subtitle2" color="text.secondary" fontWeight="700" sx={{ px: 2, mb: 1 }}>
                  Subjects in Semester ({semSubjects?.length || 0})
                </Typography>

                {semSubjectsLoading ? (
                  <Box display="flex" justifyContent="center" p={4}><CircularProgress size={30} /></Box>
                ) : (
                  <List sx={{ width: '100%', borderRadius: 2 }}>
                    {semSubjects?.map((sub) => {
                      const isSelected = selectedSubject === sub.course_code;
                      return (
                        <ListItem
                          disablePadding
                          key={sub.course_code}
                          sx={{ mb: 0.5, borderRadius: 2 }}
                        >
                          <ListItemButton
                            selected={isSelected}
                            onClick={() => setSelectedSubject(sub.course_code)}
                            sx={{
                              borderRadius: 2.5,
                              py: 1.5,
                              '&.Mui-selected': {
                                backgroundColor: 'primary.light',
                                color: 'primary.contrastText',
                                '& .MuiListItemText-secondary': {
                                  color: 'rgba(255,255,255,0.7)'
                                }
                              }
                            }}
                          >
                            <ListItemText
                              primary={sub.name}
                              secondary={`${sub.course_code} • Credits: ${sub.credits}`}
                              primaryTypographyProps={{ fontWeight: isSelected ? '700' : '600', variant: 'body2' }}
                              secondaryTypographyProps={{ variant: 'caption' }}
                            />
                          </ListItemButton>
                        </ListItem>
                      );
                    })}
                    {(!semSubjects || semSubjects.length === 0) && (
                      <Alert severity="info" sx={{ m: 2, borderRadius: 3 }}>No subjects configured for this semester.</Alert>
                    )}
                  </List>
                )}
              </CardContent>
            </Card>
          </Stack>
        </Grid>

        {/* Right Main Content: Interactive Syllabus & Tabs */}
        <Grid size={{ xs: 12, md: 8 }}>
          {selectedSubject ? (
            <Stack spacing={3}>
              {syllabusLoading ? (
                <Card sx={{ p: 6, display: 'flex', justifyContent: 'center', borderRadius: 4 }}><CircularProgress /></Card>
              ) : (
                syllabus && (
                  <>
                    {/* Course Summary & Progress Header */}
                    <Card sx={{ borderRadius: 4, boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
                      <CardContent sx={{ p: 3 }}>
                        <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems="flex-start" gap={2}>
                          <Box>
                            <Typography variant="h5" fontWeight="800" sx={{ letterSpacing: '-0.02em' }}>
                              {syllabus.name}
                            </Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
                              Code: {syllabus.course_code} | Credits: {syllabus.credits} | L-T-P: {syllabus.metadata?.lectures_per_week || 0}-{syllabus.metadata?.tutorials_per_week || 0}-{syllabus.metadata?.practicals_per_week || 0}
                            </Typography>
                          </Box>
                          <Chip
                            label={syllabus.metadata?.subject_type?.toUpperCase() || 'THEORY'}
                            color="secondary"
                            size="small"
                            sx={{ fontWeight: '700', borderRadius: 2 }}
                          />
                        </Stack>

                        {/* Live Coverage Stats */}
                        {progress && (
                          <Box sx={{ mt: 3, pt: 3, borderTop: '1px solid', borderColor: 'divider' }}>
                            <Stack direction="row" justifyContent="space-between" sx={{ mb: 1 }}>
                              <Typography variant="body2" fontWeight="700" color="text.secondary">
                                Syllabus Coverage Progress
                              </Typography>
                              <Typography variant="body2" fontWeight="800" color="primary">
                                {progress.overall_percentage}% Covered
                              </Typography>
                            </Stack>
                            <LinearProgress
                              variant="determinate"
                              value={progress.overall_percentage}
                              sx={{ height: 8, borderRadius: 4, bgcolor: 'rgba(20, 184, 166, 0.1)' }}
                            />
                            <Typography variant="caption" color="text.secondary" sx={{ mt: 1, display: 'block' }}>
                              {progress.completed_topics} of {progress.total_topics} total topics marked off as completed for section {selectedSection}.
                            </Typography>
                          </Box>
                        )}
                      </CardContent>
                    </Card>

                    {/* Interactive Content Panels */}
                    <Card sx={{ borderRadius: 4, boxShadow: '0 4px 20px rgba(0,0,0,0.02)' }}>
                      <Tabs
                        value={activeTab}
                        onChange={(_, v) => setActiveTab(v)}
                        variant="fullWidth"
                        sx={{ borderBottom: 1, borderColor: 'divider' }}
                      >
                        <Tab icon={<BookOpenCheck size={18} />} iconPosition="start" label="Syllabus Checklist" />
                        {isLabCourse && <Tab icon={<FlaskConical size={18} />} iconPosition="start" label="Lab Experiments" />}
                        <Tab icon={<Bookmark size={18} />} iconPosition="start" label="Textbooks" />
                        <Tab icon={<Award size={18} />} iconPosition="start" label="Course Outcomes" />
                      </Tabs>

                      {/* Tab 0: Syllabus Checklist (Ticking system) */}
                      {activeTab === 0 && (
                        <Box sx={{ p: 3 }}>
                          {isReadOnly ? (
                            <Alert severity="warning" sx={{ mb: 3, borderRadius: 3 }}>
                              <strong>Read-Only Access:</strong> Viewing real-time syllabus coverage progress. Toggling completion states is restricted to faculty members only.
                            </Alert>
                          ) : (
                            <Alert severity="info" sx={{ mb: 3, borderRadius: 3 }}>
                              Click on the checkboxes below to toggle topic completion. Updates sync instantly across all faculty and student dashboards.
                            </Alert>
                          )}
                          {syllabus.units.map((unit) => {
                            const unitProgress = progress?.units?.find(u => u.unit_id === unit.id);
                            return (
                              <Accordion
                                key={unit.id}
                                defaultExpanded
                                sx={{
                                  mb: 2,
                                  boxShadow: 'none',
                                  border: '1px solid',
                                  borderColor: 'divider',
                                  borderRadius: '12px !important',
                                  '&::before': { display: 'none' }
                                }}
                              >
                                <AccordionSummary expandIcon={<ChevronDown size={18} />}>
                                  <Stack direction="row" justifyContent="space-between" width="100%" alignItems="center" sx={{ pr: 2 }}>
                                    <Typography fontWeight="800" variant="subtitle2">
                                      {unit.title}
                                    </Typography>
                                    {unitProgress && (
                                      <Chip
                                        label={`${unitProgress.completed_topics}/${unitProgress.total_topics} Done`}
                                        size="small"
                                        color={unitProgress.percentage === 100 ? "success" : "primary"}
                                        sx={{ fontWeight: '700', borderRadius: 1.5 }}
                                      />
                                    )}
                                  </Stack>
                                </AccordionSummary>
                                <AccordionDetails sx={{ p: 0, borderTop: '1px solid', borderColor: 'divider' }}>
                                  <List disablePadding>
                                    {unit.topics.map((topic, idx) => {
                                      const isCompleted = completions?.some(
                                        c => c.syllabus_unit_id === unit.id && c.topic_index === idx
                                      ) ?? false;

                                      return (
                                        <ListItem
                                          key={idx}
                                          divider={idx < unit.topics.length - 1}
                                          sx={{ py: 1.5, px: 3, transition: 'background-color 0.2s', '&:hover': { bgcolor: 'rgba(0,0,0,0.01)' } }}
                                        >
                                          <FormControlLabel
                                            control={
                                              <Checkbox
                                                checked={isCompleted}
                                                onChange={() => handleToggleTopic(unit.id, idx, isCompleted)}
                                                disabled={isReadOnly}
                                                color="primary"
                                              />
                                            }
                                            label={
                                              <Typography
                                                variant="body2"
                                                sx={{
                                                  fontWeight: isCompleted ? '500' : '600',
                                                  textDecoration: isCompleted ? 'line-through' : 'none',
                                                  color: isCompleted ? 'text.disabled' : 'text.primary'
                                                }}
                                              >
                                                {topic}
                                              </Typography>
                                            }
                                            sx={{ width: '100%', m: 0 }}
                                          />
                                        </ListItem>
                                      );
                                    })}
                                  </List>
                                </AccordionDetails>
                              </Accordion>
                            );
                          })}
                        </Box>
                      )}

                      {/* Tab 1: Lab Experiments */}
                      {activeTab === 1 && isLabCourse && (
                        <Box sx={{ p: 3 }}>
                          <Typography variant="h6" fontWeight="800" sx={{ mb: 2 }}>
                            Prescribed Lab Experiments
                          </Typography>
                          {syllabus.lab_experiments.length > 0 ? (
                            <List>
                              {syllabus.lab_experiments.map((lab) => (
                                <ListItem
                                  key={lab.id}
                                  sx={{
                                    mb: 2,
                                    border: '1px solid',
                                    borderColor: 'divider',
                                    borderRadius: 3,
                                    bgcolor: 'background.paper',
                                    py: 2
                                  }}
                                >
                                  <ListItemText
                                    primary={`Week ${lab.week_number}: ${lab.title}`}
                                    secondary={lab.description}
                                    primaryTypographyProps={{ fontWeight: '800', variant: 'body2', color: 'primary' }}
                                    secondaryTypographyProps={{ sx: { mt: 0.5, color: 'text.secondary' }, variant: 'caption' }}
                                  />
                                </ListItem>
                              ))}
                            </List>
                          ) : (
                            <Alert severity="info" sx={{ borderRadius: 3 }}>No lab experiments seeded for this course.</Alert>
                          )}
                        </Box>
                      )}

                      {/* Tab 2: Textbooks */}
                      {activeTab === 2 && (
                        <Box sx={{ p: 3 }}>
                          <Typography variant="h6" fontWeight="800" sx={{ mb: 2 }}>
                            Reference & Textbooks
                          </Typography>
                          {syllabus.textbooks.length > 0 ? (
                            <Grid container spacing={2}>
                              {syllabus.textbooks.map((book) => (
                                <Grid size={{ xs: 12, sm: 6 }} key={book.id}>
                                  <Card variant="outlined" sx={{ borderRadius: 3, height: '100%', borderColor: 'divider' }}>
                                    <CardContent>
                                      <Chip
                                        label={book.book_type === 'textbook' ? 'Textbook' : 'Reference'}
                                        size="small"
                                        color={book.book_type === 'textbook' ? 'primary' : 'secondary'}
                                        sx={{ mb: 1, fontWeight: '700', borderRadius: 1.5 }}
                                      />
                                      <Typography variant="body2" fontWeight="800" color="text.primary">
                                        {book.title}
                                      </Typography>
                                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
                                        Author(s): {book.authors || 'Unknown'}
                                      </Typography>
                                      {book.publisher && (
                                        <Typography variant="caption" color="text.secondary" display="block">
                                          Publisher: {book.publisher} {book.edition ? `(${book.edition})` : ''}
                                        </Typography>
                                      )}
                                    </CardContent>
                                  </Card>
                                </Grid>
                              ))}
                            </Grid>
                          ) : (
                            <Alert severity="info" sx={{ borderRadius: 3 }}>No textbooks or reference materials configured for this course.</Alert>
                          )}
                        </Box>
                      )}

                      {/* Tab 3: Course Outcomes */}
                      {activeTab === 3 && (
                        <Box sx={{ p: 3 }}>
                          <Typography variant="h6" fontWeight="800" sx={{ mb: 2 }}>
                            Course Outcomes (COs)
                          </Typography>
                          {syllabus.course_outcomes.length > 0 ? (
                            <List>
                              {syllabus.course_outcomes.map((co) => (
                                <ListItem
                                  key={co.id}
                                  sx={{
                                    mb: 1.5,
                                    border: '1px solid',
                                    borderColor: 'divider',
                                    borderRadius: 3,
                                    bgcolor: 'background.paper',
                                    px: 3,
                                    py: 2
                                  }}
                                >
                                  <ListItemText
                                    primary={`CO${co.co_number}`}
                                    secondary={co.description}
                                    primaryTypographyProps={{ fontWeight: '800', variant: 'body2', color: 'primary', sx: { mb: 0.5 } }}
                                    secondaryTypographyProps={{ variant: 'body2', color: 'text.primary' }}
                                  />
                                </ListItem>
                              ))}
                            </List>
                          ) : (
                            <Alert severity="info" sx={{ borderRadius: 3 }}>No course outcomes registered for this course.</Alert>
                          )}
                        </Box>
                      )}
                    </Card>
                  </>
                )
              )}
            </Stack>
          ) : (
            <Card sx={{ p: 6, textAlign: 'center', color: 'text.secondary', borderRadius: 4 }}>
              <Typography>Select a subject from the left panel to inspect the syllabus checklist.</Typography>
            </Card>
          )}
        </Grid>
      </Grid>
    </Box>
  );
};

export default Curriculum;
