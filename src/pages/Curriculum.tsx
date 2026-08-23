import React, { useState, useRef } from 'react'
import {
  Box, Typography, Card, Chip, TextField, MenuItem, CircularProgress,
  Tab, Tabs, Grid, List, ListItem, ListItemText, ListItemButton,
  LinearProgress, Checkbox, FormControlLabel, Accordion, AccordionSummary,
  AccordionDetails, alpha, useTheme, IconButton, Button, Snackbar, Alert
} from '@mui/material'
import {
  BookOpenCheck, ChevronDown, Award, PlayCircle, FileText,
  CheckCircle2, FileDown, ExternalLink, UploadCloud, BookOpen
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

const SEMESTERS = [
  { value: 1, label: 'I Year I Sem (Sem 1)' },
  { value: 2, label: 'I Year II Sem (Sem 2)' },
  { value: 3, label: 'II Year I Sem (Sem 3)' },
  { value: 4, label: 'II Year II Sem (Sem 4)' },
  { value: 5, label: 'III Year I Sem (Sem 5)' },
  { value: 6, label: 'III Year II Sem (Sem 6)' },
  { value: 7, label: 'IV Year I Sem (Sem 7)' },
  { value: 8, label: 'IV Year II Sem (Sem 8)' }
]

const SECTIONS = [
  { id: 'CSE-AIML-A', name: 'CSE AIML A' },
  { id: 'CSE-AIML-B', name: 'CSE AIML B' },
  { id: 'DS-A', name: 'Data Science A' },
]

const DUMMY_SUBJECTS = [
  {
    course_code: 'CS401',
    name: 'Machine Learning',
    credits: 4,
    type: 'Theory',
    progress: 45,
    units: [
      {
        id: 'u1',
        title: 'Unit I: Introduction to Machine Learning',
        topics: [
          { title: 'Supervised vs Unsupervised Learning', completed: true },
          { title: 'Linear Regression & Cost Functions', completed: true },
          { title: 'Gradient Descent Optimization', completed: true },
          { title: 'Logistic Regression & Classification', completed: false },
        ]
      },
      {
        id: 'u2',
        title: 'Unit II: Neural Networks & Deep Learning',
        topics: [
          { title: 'Perceptrons & Multi-layer Perceptrons', completed: false },
          { title: 'Backpropagation Algorithm', completed: false },
          { title: 'Activation Functions', completed: false },
        ]
      },
      {
        id: 'u3',
        title: 'Unit III: Support Vector Machines',
        topics: [
          { title: 'Margin Classification', completed: false },
          { title: 'Kernels and Non-linear SVMs', completed: false },
        ]
      }
    ],
    outcomes: [
      'CO1: Understand the core concepts of supervised and unsupervised learning.',
      'CO2: Apply mathematical optimization techniques to train models.',
      'CO3: Design and implement neural networks for complex classification tasks.',
    ]
  },
  {
    course_code: 'DS302',
    name: 'Data Structures',
    credits: 3,
    type: 'Theory',
    progress: 80,
    units: [
      {
        id: 'u1',
        title: 'Unit I: Arrays & Linked Lists',
        topics: [
          { title: 'Dynamic Arrays', completed: true },
          { title: 'Singly and Doubly Linked Lists', completed: true },
          { title: 'Circular Linked Lists', completed: true },
        ]
      },
      {
        id: 'u2',
        title: 'Unit II: Trees & Graphs',
        topics: [
          { title: 'Binary Search Trees', completed: true },
          { title: 'AVL Trees', completed: true },
          { title: 'Graph Traversal (BFS/DFS)', completed: false },
        ]
      }
    ],
    outcomes: [
      'CO1: Analyze time and space complexity of algorithms.',
      'CO2: Implement linear and non-linear data structures.',
    ]
  },
  {
    course_code: 'EC201',
    name: 'Digital Logic',
    credits: 3,
    type: 'Theory',
    progress: 25,
    units: [
      {
        id: 'u1',
        title: 'Unit I: Boolean Algebra',
        topics: [
          { title: 'Logic Gates & Truth Tables', completed: true },
          { title: 'Karnaugh Maps (K-Maps)', completed: false },
        ]
      }
    ],
    outcomes: [
      'CO1: Simplify boolean expressions using K-Maps and design combinational circuits.',
    ]
  }
]

const Curriculum: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const [selectedSem, setSelectedSem] = useState<number>(3)
  const [selectedSection, setSelectedSection] = useState<string>(SECTIONS[0].id)
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(DUMMY_SUBJECTS[0].course_code)
  const [activeTab, setActiveTab] = useState<number>(0)
  const [expandedUnit, setExpandedUnit] = useState<string | false>('u1')

  const fileInputRef = useRef<HTMLInputElement>(null)
  const [showToast, setShowToast] = useState(false)

  const [localProgress, setLocalProgress] = useState<Record<string, boolean>>({})

  const selectedSubject = DUMMY_SUBJECTS.find(s => s.course_code === selectedSubjectId) || DUMMY_SUBJECTS[0]

  const handleToggleTopic = (courseCode: string, unitId: string, topicIndex: number, defaultState: boolean) => {
    const key = `${courseCode}_${unitId}_${topicIndex}`
    const currentState = localProgress[key] !== undefined ? localProgress[key] : defaultState
    setLocalProgress(prev => ({ ...prev, [key]: !currentState }))
  }

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? alpha('#fff', 0.02) : '#f8fafc'
  const brandTeal = '#0d9488'

  // Calculate live completion % for any subject
  const getSubjectProgress = (subject: typeof DUMMY_SUBJECTS[0]) => {
    const total = subject.units.reduce((acc, u) => acc + u.topics.length, 0)
    if (total === 0) return subject.progress
    const completed = subject.units.reduce((acc, u) => {
      return acc + u.topics.filter((t, tIdx) => {
        const key = `${subject.course_code}_${u.id}_${tIdx}`
        return localProgress[key] !== undefined ? localProgress[key] : t.completed
      }).length
    }, 0)
    return Math.round((completed / total) * 100)
  }

  const currentProgress = getSubjectProgress(selectedSubject)

  return (
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      {/* ── Page Header ──────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
            Curriculum & Syllabus
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Track unit-wise topic completion, course outcomes, and learning materials.
          </Typography>
        </Box>

        <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap' }}>
          <TextField
            select
            size="small"
            value={selectedSem}
            onChange={(e) => setSelectedSem(Number(e.target.value))}
            sx={{ minWidth: 180 }}
            slotProps={{ input: { sx: { borderRadius: 2, fontSize: '0.85rem' } } }}
          >
            {SEMESTERS.map((sem) => (
              <MenuItem key={sem.value} value={sem.value} sx={{ fontSize: '0.85rem' }}>{sem.label}</MenuItem>
            ))}
          </TextField>

          <TextField
            select
            size="small"
            value={selectedSection}
            onChange={(e) => setSelectedSection(e.target.value)}
            sx={{ minWidth: 140 }}
            slotProps={{ input: { sx: { borderRadius: 2, fontSize: '0.85rem' } } }}
          >
            {SECTIONS.map((sec) => (
              <MenuItem key={sec.id} value={sec.id} sx={{ fontSize: '0.85rem' }}>{sec.name}</MenuItem>
            ))}
          </TextField>
        </Box>
      </Box>

      {/* ── Main Layout ──────────────────────────────────────────────── */}
      <Grid container spacing={2.5}>
        {/* Left Column: Subject Selector */}
        <Grid size={{ xs: 12, md: 3 }}>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.7, px: 0.5, mb: 1, display: 'block' }}>
            Assigned Courses ({DUMMY_SUBJECTS.length})
          </Typography>

          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.25 }}>
            {DUMMY_SUBJECTS.map((sub) => {
              const isSelected = selectedSubjectId === sub.course_code
              const progress = getSubjectProgress(sub)

              return (
                <Card
                  key={sub.course_code}
                  onClick={() => setSelectedSubjectId(sub.course_code)}
                  sx={{
                    p: 2,
                    borderRadius: 2.5,
                    boxShadow: 'none',
                    border: '1px solid',
                    borderColor: isSelected ? brandTeal : border,
                    bgcolor: isSelected ? (isDark ? alpha(brandTeal, 0.12) : alpha(brandTeal, 0.04)) : (isDark ? '#121212' : '#ffffff'),
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 1.5,
                    transition: 'all 0.15s ease',
                    '&:hover': {
                      borderColor: brandTeal,
                      bgcolor: isSelected ? undefined : (isDark ? '#1a1a1a' : '#f8fafc')
                    }
                  }}
                >
                  <Box sx={{ minWidth: 0, flex: 1 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 600, fontSize: '0.88rem', color: isSelected ? brandTeal : 'text.primary', mb: 0.25 }} noWrap>
                      {sub.name}
                    </Typography>
                    <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.72rem' }}>
                      {sub.course_code} · {sub.credits} Credits
                    </Typography>
                  </Box>

                  {/* Round Circular Progress Chart - Dynamic */}
                  <Box sx={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
                    {/* Background track circle */}
                    <CircularProgress
                      variant="determinate"
                      value={100}
                      size={42}
                      thickness={4.5}
                      sx={{ color: isDark ? alpha('#fff', 0.08) : '#e2e8f0' }}
                    />
                    {/* Active progress circle */}
                    <CircularProgress
                      variant="determinate"
                      value={progress}
                      size={42}
                      thickness={4.5}
                      sx={{
                        color: isSelected ? brandTeal : (progress >= 75 ? '#10b981' : progress >= 40 ? '#0d9488' : '#f59e0b'),
                        position: 'absolute',
                        left: 0,
                        strokeLinecap: 'round',
                        transition: 'value 0.3s ease, color 0.3s ease'
                      }}
                    />
                    <Box
                      sx={{
                        top: 0,
                        left: 0,
                        bottom: 0,
                        right: 0,
                        position: 'absolute',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center'
                      }}
                    >
                      <Typography
                        variant="caption"
                        sx={{
                          fontSize: '0.66rem',
                          fontWeight: 700,
                          color: isSelected ? brandTeal : 'text.primary',
                          lineHeight: 1
                        }}
                      >
                        {progress}%
                      </Typography>
                    </Box>
                  </Box>
                </Card>
              )
            })}
          </Box>
        </Grid>

        {/* Center Column: Syllabus & Unit Tracking */}
        <Grid size={{ xs: 12, md: 6 }}>
          <AnimatePresence mode="wait">
            <Box
              component={motion.div}
              key={selectedSubject.course_code}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
            >
              {/* Subject Overview Card */}
              <Card sx={{ p: 2.5, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 1.5, mb: 2 }}>
                  <Box>
                    <Typography variant="subtitle1" sx={{ fontWeight: 700, fontSize: '1.05rem', color: 'text.primary' }}>
                      {selectedSubject.name}
                    </Typography>
                    <Box sx={{ display: 'flex', gap: 1, mt: 0.5 }}>
                      <Chip label={selectedSubject.course_code} size="small" sx={{ height: 22, fontSize: '0.7rem', fontWeight: 600, borderRadius: 1, bgcolor: alpha(brandTeal, 0.1), color: brandTeal, border: 'none' }} />
                      <Chip label={`${selectedSubject.credits} Credits`} size="small" sx={{ height: 22, fontSize: '0.7rem', fontWeight: 500, borderRadius: 1, bgcolor: headerBg, border: `1px solid ${border}` }} />
                      <Chip label={selectedSubject.type} size="small" sx={{ height: 22, fontSize: '0.7rem', fontWeight: 500, borderRadius: 1, bgcolor: headerBg, border: `1px solid ${border}` }} />
                    </Box>
                  </Box>

                  <Box sx={{ textAlign: 'right' }}>
                    <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                      Completed
                    </Typography>
                    <Typography sx={{ fontWeight: 800, fontSize: '1.15rem', color: brandTeal, lineHeight: 1 }}>
                      {currentProgress}%
                    </Typography>
                  </Box>
                </Box>

                <LinearProgress
                  variant="determinate"
                  value={currentProgress}
                  sx={{
                    height: 4,
                    borderRadius: 99,
                    bgcolor: isDark ? alpha('#fff', 0.06) : '#e2e8f0',
                    '& .MuiLinearProgress-bar': { bgcolor: brandTeal, borderRadius: 99 }
                  }}
                />

                {/* Tab selector */}
                <Box sx={{ mt: 2, pt: 1.5, borderTop: '1px solid', borderColor: border }}>
                  <Tabs
                    value={activeTab}
                    onChange={(_, v) => setActiveTab(v)}
                    TabIndicatorProps={{ style: { backgroundColor: brandTeal, height: 2 } }}
                    sx={{ minHeight: 34 }}
                  >
                    <Tab
                      label="Syllabus Units"
                      sx={{ minHeight: 34, fontSize: '0.78rem', fontWeight: 600, textTransform: 'none', px: 1, mr: 2, color: activeTab === 0 ? `${brandTeal} !important` : 'text.secondary' }}
                    />
                    <Tab
                      label="Course Outcomes"
                      sx={{ minHeight: 34, fontSize: '0.78rem', fontWeight: 600, textTransform: 'none', px: 1, color: activeTab === 1 ? `${brandTeal} !important` : 'text.secondary' }}
                    />
                  </Tabs>
                </Box>
              </Card>

              {/* Tab 0: Units List */}
              {activeTab === 0 && (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  {selectedSubject.units.map((unit) => (
                    <Accordion
                      key={unit.id}
                      expanded={expandedUnit === unit.id}
                      onChange={(_, isExp) => setExpandedUnit(isExp ? unit.id : false)}
                      sx={{
                        borderRadius: '10px !important',
                        border: '1px solid',
                        borderColor: border,
                        boxShadow: 'none',
                        '&:before': { display: 'none' },
                        overflow: 'hidden',
                        bgcolor: isDark ? '#121212' : '#ffffff'
                      }}
                    >
                      <AccordionSummary
                        expandIcon={<ChevronDown size={16} />}
                        sx={{
                          px: 2,
                          py: 1.25,
                          minHeight: '48px !important',
                          bgcolor: expandedUnit === unit.id ? headerBg : 'transparent'
                        }}
                      >
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', pr: 1 }}>
                          <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.85rem' }}>
                            {unit.title}
                          </Typography>
                          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.72rem' }}>
                            {unit.topics.length} topics
                          </Typography>
                        </Box>
                      </AccordionSummary>

                      <AccordionDetails sx={{ p: 0, borderTop: '1px solid', borderColor: border }}>
                        <List disablePadding>
                          {unit.topics.map((topic, tIdx) => {
                            const key = `${selectedSubject.course_code}_${unit.id}_${tIdx}`
                            const isCompleted = localProgress[key] !== undefined ? localProgress[key] : topic.completed

                            return (
                              <ListItem
                                key={tIdx}
                                sx={{
                                  px: 2,
                                  py: 0.75,
                                  borderBottom: '1px solid',
                                  borderColor: border,
                                  '&:last-child': { borderBottom: 'none' },
                                  bgcolor: 'transparent',
                                  transition: 'background 0.15s ease',
                                  '&:hover': { bgcolor: isDark ? alpha('#fff', 0.015) : '#fafcff' }
                                }}
                              >
                                <FormControlLabel
                                  control={
                                    <Checkbox
                                      size="small"
                                      checked={isCompleted}
                                      onChange={() => handleToggleTopic(selectedSubject.course_code, unit.id, tIdx, topic.completed)}
                                      checkedIcon={<CheckCircle2 size={18} color="#10b981" />}
                                      sx={{ py: 0.5 }}
                                    />
                                  }
                                  label={
                                    <Typography
                                      variant="body2"
                                      sx={{
                                        fontSize: '0.82rem',
                                        fontWeight: 400,
                                        color: isCompleted ? 'text.disabled' : 'text.primary',
                                        textDecoration: 'none',
                                        transition: 'color 0.2s ease'
                                      }}
                                    >
                                      {topic.title}
                                    </Typography>
                                  }
                                  sx={{ flexGrow: 1, m: 0 }}
                                />
                              </ListItem>
                            )
                          })}
                        </List>
                      </AccordionDetails>
                    </Accordion>
                  ))}
                </Box>
              )}

              {/* Tab 1: Course Outcomes */}
              {activeTab === 1 && (
                <Card sx={{ p: 2, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border }}>
                  <List disablePadding>
                    {selectedSubject.outcomes.map((co, idx) => (
                      <ListItem
                        key={idx}
                        sx={{
                          py: 1.5,
                          px: 1,
                          borderBottom: idx !== selectedSubject.outcomes.length - 1 ? '1px solid' : 'none',
                          borderColor: border
                        }}
                      >
                        <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5 }}>
                          <Box sx={{ p: 0.75, borderRadius: 1.5, bgcolor: alpha(brandTeal, 0.1), color: brandTeal, mt: 0.25 }}>
                            <Award size={15} />
                          </Box>
                          <Typography variant="body2" sx={{ fontWeight: 400, fontSize: '0.83rem', lineHeight: 1.6, color: 'text.primary' }}>
                            {co}
                          </Typography>
                        </Box>
                      </ListItem>
                    ))}
                  </List>
                </Card>
              )}
            </Box>
          </AnimatePresence>
        </Grid>

        {/* Right Column: Course Resources & Upload */}
        <Grid size={{ xs: 12, md: 3 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', px: 0.5 }}>
              <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.7 }}>
                Course Materials
              </Typography>
              <input
                type="file"
                ref={fileInputRef}
                style={{ display: 'none' }}
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) setShowToast(true)
                }}
              />
              <Button
                variant="outlined"
                size="small"
                startIcon={<UploadCloud size={13} />}
                onClick={() => fileInputRef.current?.click()}
                sx={{
                  borderRadius: 1.5,
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  textTransform: 'none',
                  borderColor: border,
                  color: 'text.primary',
                  py: 0.4
                }}
              >
                Upload
              </Button>
            </Box>

            {/* Reference Docs Card */}
            <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden' }}>
              <Box sx={{ px: 2, py: 1.25, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg }}>
                <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>
                  Reference Syllabus & Documents
                </Typography>
              </Box>

              <List disablePadding>
                <ListItem sx={{ px: 2, py: 1.25, borderBottom: '1px solid', borderColor: border }}>
                  <Box sx={{ p: 0.75, borderRadius: 1, bgcolor: alpha('#ef4444', 0.1), color: '#ef4444', mr: 1.5 }}>
                    <FileText size={15} />
                  </Box>
                  <ListItemText
                    primary="Official Syllabus Copy"
                    secondary="PDF · 2.4 MB"
                    primaryTypographyProps={{ fontSize: '0.8rem', fontWeight: 500 }}
                    secondaryTypographyProps={{ fontSize: '0.7rem' }}
                  />
                  <IconButton size="small" sx={{ color: 'text.secondary' }}>
                    <FileDown size={14} />
                  </IconButton>
                </ListItem>

                <ListItem sx={{ px: 2, py: 1.25 }}>
                  <Box sx={{ p: 0.75, borderRadius: 1, bgcolor: alpha(brandTeal, 0.1), color: brandTeal, mr: 1.5 }}>
                    <FileText size={15} />
                  </Box>
                  <ListItemText
                    primary="Course Handout & Plan"
                    secondary="PDF · 1.1 MB"
                    primaryTypographyProps={{ fontSize: '0.8rem', fontWeight: 500 }}
                    secondaryTypographyProps={{ fontSize: '0.7rem' }}
                  />
                  <IconButton size="small" sx={{ color: 'text.secondary' }}>
                    <FileDown size={14} />
                  </IconButton>
                </ListItem>
              </List>
            </Card>

            {/* Unit Presentations Card */}
            <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden' }}>
              <Box sx={{ px: 2, py: 1.25, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg }}>
                <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>
                  Unit Slides & Notes
                </Typography>
              </Box>

              <List disablePadding>
                {selectedSubject.units.map((unit, idx) => (
                  <ListItem
                    key={unit.id}
                    sx={{
                      px: 2,
                      py: 1.25,
                      borderBottom: idx !== selectedSubject.units.length - 1 ? '1px solid' : 'none',
                      borderColor: border
                    }}
                  >
                    <Box sx={{ p: 0.75, borderRadius: 1, bgcolor: alpha(brandTeal, 0.08), color: brandTeal, mr: 1.5 }}>
                      <PlayCircle size={15} />
                    </Box>
                    <ListItemText
                      primary={`Unit ${idx + 1} Lecture Slides`}
                      secondary={`${unit.topics.length} topics · PPTX`}
                      primaryTypographyProps={{ fontSize: '0.8rem', fontWeight: 500 }}
                      secondaryTypographyProps={{ fontSize: '0.7rem' }}
                    />
                    <IconButton size="small" sx={{ color: 'text.secondary' }}>
                      <ExternalLink size={14} />
                    </IconButton>
                  </ListItem>
                ))}
              </List>
            </Card>
          </Box>
        </Grid>
      </Grid>

      {/* Upload Toast */}
      <Snackbar
        open={showToast}
        autoHideDuration={3500}
        onClose={() => setShowToast(false)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={() => setShowToast(false)} severity="success" sx={{ borderRadius: 2, fontSize: '0.82rem' }}>
          Resource file uploaded successfully!
        </Alert>
      </Snackbar>
    </Box>
  )
}

export default Curriculum
