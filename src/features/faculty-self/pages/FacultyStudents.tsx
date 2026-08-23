import { useState, useMemo } from 'react'
import {
  Box, Typography, Card, TextField, MenuItem, Chip, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TablePagination, InputAdornment, CircularProgress,
  useTheme, Avatar, LinearProgress, IconButton, alpha, Tooltip,
  Dialog, DialogTitle, DialogContent, DialogActions, Button, Snackbar, Alert
} from '@mui/material'
import { Search, Users, Mail, Phone, AlertTriangle, X, Send, PhoneCall, User } from 'lucide-react'
import { motion } from 'framer-motion'
import { useFacultyStudents, useFacultyCohorts } from '../hooks/useFaculty'
import type { FacultyStudent } from '../types'
import { CircleProgress } from '@/components/ui/circle-progress'

const DUMMY_STUDENTS: FacultyStudent[] = [
  { student_id: 'stu-1', roll_number: '22XYZ1A0001', name: 'Emily Davis', email: 'student1@college.edu', section_id: 'CSE-A', course_code: 'EC201', attendance_pct: 92.6 },
  { student_id: 'stu-2', roll_number: '22XYZ1A0002', name: 'Benjamin Jackson', email: 'student2@college.edu', section_id: 'CSE-A', course_code: 'CS401', attendance_pct: 76.1 },
  { student_id: 'stu-3', roll_number: '22XYZ1A0003', name: 'Michael Brown', email: 'student3@college.edu', section_id: 'CSE-B', course_code: 'DS302', attendance_pct: 81.4 },
  { student_id: 'stu-4', roll_number: '22XYZ1A0004', name: 'Michael Brown', email: 'student4@college.edu', section_id: 'CSE-A', course_code: 'CS401', attendance_pct: 97.3 },
  { student_id: 'stu-5', roll_number: '22XYZ1A0005', name: 'John Doe', email: 'student5@college.edu', section_id: 'CSE-B', course_code: 'EC201', attendance_pct: 64.0 },
  { student_id: 'stu-6', roll_number: '22XYZ1A0006', name: 'Sophia Thomas', email: 'student6@college.edu', section_id: 'CSE-A', course_code: 'DS302', attendance_pct: 92.0 },
  { student_id: 'stu-7', roll_number: '22XYZ1A0007', name: 'Emily Davis', email: 'student7@college.edu', section_id: 'DS-A', course_code: 'CS401', attendance_pct: 45.8 },
  { student_id: 'stu-8', roll_number: '22XYZ1A0008', name: 'Alice Johnson', email: 'student8@college.edu', section_id: 'CSE-B', course_code: 'DS302', attendance_pct: 56.5 },
  { student_id: 'stu-9', roll_number: '22XYZ1A0009', name: 'Michael Brown', email: 'student9@college.edu', section_id: 'ECE-A', course_code: 'EC201', attendance_pct: 87.1 },
  { student_id: 'stu-10', roll_number: '22XYZ1A0010', name: 'Alice Johnson', email: 'student10@college.edu', section_id: 'CSE-B', course_code: 'EC201', attendance_pct: 75.5 },
  { student_id: 'stu-11', roll_number: '22XYZ1A0011', name: 'James Anderson', email: 'student11@college.edu', section_id: 'CSE-A', course_code: 'CS401', attendance_pct: 89.2 },
  { student_id: 'stu-12', roll_number: '22XYZ1A0012', name: 'Olivia Taylor', email: 'student12@college.edu', section_id: 'DS-A', course_code: 'DS302', attendance_pct: 71.4 },
]

const FacultyStudents = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { data: apiStudents, isLoading } = useFacultyStudents()
  
  const students = apiStudents && apiStudents.length > 0 ? apiStudents : DUMMY_STUDENTS

  const [search, setSearch] = useState('')
  const [filterSection, setFilterSection] = useState('all')
  const [filterCourse, setFilterCourse] = useState('all')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(10)
  const [mailStudent, setMailStudent] = useState<FacultyStudent | null>(null)
  const [parentStudent, setParentStudent] = useState<FacultyStudent | null>(null)
  const [snack, setSnack] = useState<string | null>(null)
  const [emailSubject, setEmailSubject] = useState('')
  const [emailBody, setEmailBody] = useState('')

  const handleOpenEmailDialog = (s: FacultyStudent) => {
    setMailStudent(s)
    setEmailSubject(`Academic Attendance Notice — ${s.course_code}`)
    setEmailBody(`Dear ${s.name},\n\nThis is an official notice regarding your attendance record for course ${s.course_code} (${s.section_id}). Your current recorded attendance is ${s.attendance_pct?.toFixed(1) || '0.0'}%.\n\nPlease ensure your regular attendance in upcoming sessions to fulfill institutional requirements.\n\nRegards,\nDr. M. Sai Krishna\nDepartment of Computer Science & Engineering\nMRCET Hyderabad`)
  }

  const handleApplyTemplate = (type: 'warning' | 'meeting' | 'assignment') => {
    if (!mailStudent) return
    if (type === 'warning') {
      setEmailSubject(`URGENT: Low Attendance Defaulter Warning — ${mailStudent.course_code}`)
      setEmailBody(`Dear ${mailStudent.name},\n\nYour attendance in ${mailStudent.course_code} (${mailStudent.section_id}) has fallen below the mandatory 75% threshold (Current: ${mailStudent.attendance_pct?.toFixed(1)}%).\n\nYou are advised to meet the undersigned during faculty counseling hours immediately to avoid exam hall ticket withholding.\n\nRegards,\nDr. M. Sai Krishna\nDepartment of CSE`)
    } else if (type === 'meeting') {
      setEmailSubject(`Faculty Counseling Appointment — ${mailStudent.course_code}`)
      setEmailBody(`Dear ${mailStudent.name},\n\nPlease report to the CSE Department Faculty Room (Tech Block 3, Room 402) on Thursday between 03:00 PM and 04:00 PM for an academic performance counseling session.\n\nRegards,\nDr. M. Sai Krishna`)
    } else {
      setEmailSubject(`Lab Assignment & Submission Notice — ${mailStudent.course_code}`)
      setEmailBody(`Dear ${mailStudent.name},\n\nThis is a reminder to submit pending lab observation records and code assignments for ${mailStudent.course_code} before this Friday 05:00 PM.\n\nRegards,\nDr. M. Sai Krishna`)
    }
  }

  const handleSendEmail = () => {
    if (!mailStudent) return
    const recipientName = mailStudent.name
    const recipientEmail = mailStudent.email

    // Save to shared inbox store so the Student Dashboard receives it immediately
    const newNotice = {
      id: `notice-${Date.now()}`,
      student_email: recipientEmail,
      student_name: recipientName,
      sender_name: 'Dr. M. Sai Krishna',
      sender_email: 'm_sai_krishna@mrcet.ac.in',
      sender_role: 'Associate Professor (CSE)',
      course_code: mailStudent.course_code || 'CS401',
      subject: emailSubject,
      message: emailBody,
      sent_at: 'Just now',
      read: false
    }

    try {
      const existing = JSON.parse(localStorage.getItem('ia_student_messages') || '[]')
      localStorage.setItem('ia_student_messages', JSON.stringify([newNotice, ...existing]))
    } catch (e) {
      console.error(e)
    }

    const mailtoUrl = `mailto:${recipientEmail}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`
    window.open(mailtoUrl, '_blank')
    setMailStudent(null)
    setSnack(`Official email notice dispatched to ${recipientName} (${recipientEmail}).`)
  }

  const sections = useMemo(() => {
    return [...new Set(students.map((c) => c.section_id))].sort()
  }, [students])

  const courses = useMemo(() => {
    return [...new Set(students.map((c) => c.course_code))].sort()
  }, [students])

  const filtered = useMemo(() => {
    if (!students) return []
    return students.filter((s) => {
      if (filterSection !== 'all' && s.section_id !== filterSection) return false
      if (filterCourse !== 'all' && s.course_code !== filterCourse) return false
      if (search) {
        const q = search.toLowerCase()
        return (
          s.name.toLowerCase().includes(q) ||
          s.roll_number.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q) ||
          s.student_id.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [students, filterSection, filterCourse, search])

  const paged = filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)

  const getAttendanceColor = (pct?: number) => {
    if (pct === undefined) return '#94a3b8'
    if (pct >= 80) return '#10B981'
    if (pct >= 65) return '#F59E0B'
    return '#EF4444'
  }

  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const headerBg = isDark ? alpha('#fff', 0.025) : '#f8fafc'

  if (isLoading && !apiStudents) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '40vh' }}>
        <CircularProgress />
      </Box>
    )
  }

  const atRiskCount = students.filter(s => (s.attendance_pct || 0) < 75).length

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
            Student Directory
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontWeight: 400 }}>
            Attendance records and academic cohorts for assigned students.
          </Typography>
        </Box>

        {/* Header Stats */}
        <Box sx={{ display: 'flex', gap: 1.5 }}>
          <Box sx={{ px: 2, py: 1, borderRadius: 2, border: '1px solid', borderColor: border, bgcolor: headerBg, display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Users size={16} color={theme.palette.text.secondary} />
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Total Enrolled
              </Typography>
              <Typography sx={{ fontWeight: 700, fontSize: '0.95rem', lineHeight: 1.1 }}>
                {students.length}
              </Typography>
            </Box>
          </Box>

          <Box sx={{ px: 2, py: 1, borderRadius: 2, border: '1px solid', borderColor: border, bgcolor: headerBg, display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <AlertTriangle size={16} color="#EF4444" />
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                At Risk (&lt;75%)
              </Typography>
              <Typography sx={{ fontWeight: 700, fontSize: '0.95rem', color: '#EF4444', lineHeight: 1.1 }}>
                {atRiskCount}
              </Typography>
            </Box>
          </Box>
        </Box>
      </Box>

      {/* ── Filter Bar ───────────────────────────────────────────────── */}
      <Card sx={{ p: 1.75, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border }}>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, alignItems: 'center' }}>
          <TextField
            size="small"
            placeholder="Search by student name, roll number, or email..."
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0) }}
            sx={{ flexGrow: 1, minWidth: { xs: '100%', sm: 260 } }}
            slotProps={{
              input: {
                startAdornment: (
                  <InputAdornment position="start">
                    <Search size={15} color={theme.palette.text.disabled} />
                  </InputAdornment>
                ),
                sx: { borderRadius: 2, fontSize: '0.85rem' }
              },
            }}
          />
          <TextField
            select
            size="small"
            value={filterSection}
            onChange={(e) => { setFilterSection(e.target.value); setPage(0) }}
            sx={{ minWidth: 140 }}
            slotProps={{ input: { sx: { borderRadius: 2, fontSize: '0.85rem' } } }}
          >
            <MenuItem value="all">All Sections</MenuItem>
            {sections.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
          </TextField>

          <TextField
            select
            size="small"
            value={filterCourse}
            onChange={(e) => { setFilterCourse(e.target.value); setPage(0) }}
            sx={{ minWidth: 140 }}
            slotProps={{ input: { sx: { borderRadius: 2, fontSize: '0.85rem' } } }}
          >
            <MenuItem value="all">All Courses</MenuItem>
            {courses.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}
          </TextField>
        </Box>
      </Card>

      {/* ── Data Table ───────────────────────────────────────────────── */}
      <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden' }}>
        <TableContainer>
          <Table>
            <TableHead sx={{ bgcolor: headerBg }}>
              <TableRow>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.5 }}>
                  Student
                </TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.5 }}>
                  Roll Number
                </TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.5 }}>
                  Enrollment
                </TableCell>
                <TableCell sx={{ fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.5, minWidth: 160 }}>
                  Overall Attendance
                </TableCell>
                <TableCell align="right" sx={{ fontWeight: 700, fontSize: '0.72rem', color: 'text.disabled', textTransform: 'uppercase', letterSpacing: 0.7, py: 1.5 }}>
                  Actions
                </TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {paged.map((s, index) => {
                const color = getAttendanceColor(s.attendance_pct)
                const initials = s.name.split(' ').map((n: string) => n[0]).join('').slice(0, 2)

                return (
                  <TableRow
                    key={`${s.student_id}-${s.course_code}-${s.section_id}`}
                    hover
                    sx={{
                      '&:last-child td': { borderBottom: 'none' },
                      transition: 'background 0.1s'
                    }}
                  >
                    {/* Student Info */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <Avatar
                          sx={{
                            width: 32,
                            height: 32,
                            bgcolor: isDark ? '#262626' : '#f1f5f9',
                            color: isDark ? '#a3a3a3' : '#64748b',
                            border: `1px solid ${isDark ? '#383838' : '#e2e8f0'}`
                          }}
                        >
                          <User size={16} />
                        </Avatar>
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.85rem', color: 'text.primary' }}>
                            {s.name}
                          </Typography>
                          <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 400, fontSize: '0.75rem' }}>
                            {s.email}
                          </Typography>
                        </Box>
                      </Box>
                    </TableCell>

                    {/* Roll Number */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Typography
                        variant="caption"
                        sx={{
                          fontFamily: 'monospace',
                          fontWeight: 500,
                          fontSize: '0.78rem',
                          color: 'text.primary',
                          bgcolor: isDark ? alpha('#fff', 0.04) : '#f1f5f9',
                          px: 1,
                          py: 0.4,
                          borderRadius: 1,
                          border: `1px solid ${border}`
                        }}
                      >
                        {s.roll_number}
                      </Typography>
                    </TableCell>

                    {/* Enrollment */}
                    <TableCell sx={{ py: 1.5 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        <Chip
                          label={s.section_id}
                          size="small"
                          sx={{
                            height: 22,
                            fontSize: '0.7rem',
                            fontWeight: 600,
                            borderRadius: 1,
                            bgcolor: isDark ? alpha('#fff', 0.05) : '#f1f5f9',
                            color: 'text.secondary',
                            border: 'none'
                          }}
                        />
                        <Chip
                          label={s.course_code}
                          size="small"
                          sx={{
                            height: 22,
                            fontSize: '0.7rem',
                            fontWeight: 600,
                            borderRadius: 1,
                            bgcolor: isDark ? alpha(theme.palette.primary.main, 0.1) : alpha(theme.palette.primary.main, 0.06),
                            color: 'primary.main',
                            border: 'none'
                          }}
                        />
                      </Box>
                    </TableCell>

                    {/* Overall Attendance */}
                    <TableCell sx={{ py: 1.5 }}>
                      {s.attendance_pct !== undefined ? (
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                          <CircleProgress
                            value={Math.round(s.attendance_pct)}
                            maxValue={100}
                            size={32}
                            strokeWidth={3.5}
                            trackColor={isDark ? "rgba(255, 255, 255, 0.22)" : "#e2e8f0"}
                            useGradient={true}
                            gradientColors={
                              s.attendance_pct >= 80
                                ? ['#10b981', '#059669']
                                : s.attendance_pct >= 65
                                ? ['#f59e0b', '#d97706']
                                : ['#ef4444', '#dc2626']
                            }
                          />
                          <Box>
                            <Typography variant="body2" sx={{ fontWeight: 700, color, fontSize: '0.82rem', lineHeight: 1.1 }}>
                              {s.attendance_pct.toFixed(1)}%
                            </Typography>
                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
                              {s.attendance_pct >= 75 ? 'Good Standing' : 'At Risk (<75%)'}
                            </Typography>
                          </Box>
                        </Box>
                      ) : (
                        <Typography variant="caption" sx={{ color: 'text.disabled' }}>—</Typography>
                      )}
                    </TableCell>

                    {/* Actions */}
                    <TableCell align="right" sx={{ py: 1.5 }}>
                      <Box sx={{ display: 'inline-flex', gap: 0.5 }}>
                        <Tooltip title="Send Direct Email">
                          <IconButton
                            size="small"
                            onClick={() => handleOpenEmailDialog(s)}
                            sx={{ color: 'text.secondary', '&:hover': { color: 'primary.main', bgcolor: alpha(theme.palette.primary.main, 0.08) } }}
                          >
                            <Mail size={15} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Contact Guardian">
                          <IconButton
                            size="small"
                            onClick={() => setParentStudent(s)}
                            sx={{ color: 'text.secondary', '&:hover': { color: '#0284c7', bgcolor: alpha('#0284c7', 0.08) } }}
                          >
                            <Phone size={15} />
                          </IconButton>
                        </Tooltip>
                      </Box>
                    </TableCell>
                  </TableRow>
                )
              })}

              {filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} align="center" sx={{ py: 6 }}>
                    <Typography variant="body2" color="text.secondary">
                      No students found matching your criteria.
                    </Typography>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>

        <TablePagination
          component="div"
          count={filtered.length}
          page={page}
          onPageChange={(_, p) => setPage(p)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0) }}
          rowsPerPageOptions={[10, 25, 50]}
          sx={{ borderTop: '1px solid', borderColor: border, bgcolor: headerBg }}
        />
      </Card>

      {/* ── Direct Mail Dialog ───────────────────────────────────────── */}
      <Dialog
        open={!!mailStudent}
        onClose={() => setMailStudent(null)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 2.5, p: 0.5, bgcolor: isDark ? '#121212' : '#ffffff' } }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, borderBottom: '1px solid', borderColor: border }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
            Send Email Notice
          </Typography>
          <IconButton onClick={() => setMailStudent(null)} size="small">
            <X size={16} />
          </IconButton>
        </Box>

        <DialogContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {mailStudent && (
            <>
              {/* Recipient & Sender Banner */}
              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: `1px solid ${border}`, display: 'flex', flexDirection: 'column', gap: 0.75 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, fontSize: '0.74rem' }}>
                    <strong>To:</strong> {mailStudent.name} &lt;{mailStudent.email}&gt;
                  </Typography>
                  <Chip
                    label={`Roll: ${mailStudent.roll_number}`}
                    size="small"
                    sx={{ height: 20, fontSize: '0.68rem', fontFamily: 'monospace', fontWeight: 500 }}
                  />
                </Box>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, fontSize: '0.72rem' }}>
                  <strong>From:</strong> Dr. M. Sai Krishna &lt;m_sai_krishna@mrcet.ac.in&gt; (Faculty)
                </Typography>
              </Box>

              {/* Quick Template Chips */}
              <Box>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.75, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Quick Academic Templates:
                </Typography>
                <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                  <Chip
                    label="Attendance Warning (<75%)"
                    size="small"
                    onClick={() => handleApplyTemplate('warning')}
                    sx={{ fontSize: '0.72rem', cursor: 'pointer', '&:hover': { bgcolor: alpha('#ef4444', 0.12), color: '#ef4444' } }}
                  />
                  <Chip
                    label="Counseling Meeting"
                    size="small"
                    onClick={() => handleApplyTemplate('meeting')}
                    sx={{ fontSize: '0.72rem', cursor: 'pointer', '&:hover': { bgcolor: alpha('#0d9488', 0.12), color: '#0d9488' } }}
                  />
                  <Chip
                    label="Assignment Notice"
                    size="small"
                    onClick={() => handleApplyTemplate('assignment')}
                    sx={{ fontSize: '0.72rem', cursor: 'pointer', '&:hover': { bgcolor: alpha('#0284c7', 0.12), color: '#0284c7' } }}
                  />
                </Box>
              </Box>

              {/* Subject */}
              <Box>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.5, fontSize: '0.72rem' }}>
                  Subject Line
                </Typography>
                <TextField
                  size="small"
                  fullWidth
                  value={emailSubject}
                  onChange={(e) => setEmailSubject(e.target.value)}
                  slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.85rem' } } }}
                />
              </Box>

              {/* Message Body */}
              <Box>
                <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 500, display: 'block', mb: 0.5, fontSize: '0.72rem' }}>
                  Message Content
                </Typography>
                <TextField
                  multiline
                  rows={5}
                  fullWidth
                  value={emailBody}
                  onChange={(e) => setEmailBody(e.target.value)}
                  placeholder="Write message to student..."
                  slotProps={{ input: { sx: { borderRadius: 1.5, fontSize: '0.85rem' } } }}
                />
              </Box>
            </>
          )}
        </DialogContent>

        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button onClick={() => setMailStudent(null)} color="inherit" sx={{ fontWeight: 500, fontSize: '0.8rem' }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            endIcon={<Send size={14} />}
            onClick={handleSendEmail}
            sx={{ borderRadius: 2, fontWeight: 500, fontSize: '0.8rem', bgcolor: '#0d9488', '&:hover': { bgcolor: '#0f766e' } }}
          >
            Dispatch Email
          </Button>
        </DialogActions>
      </Dialog>

      {/* ── Guardian Contact Dialog ───────────────────────────────────── */}
      <Dialog
        open={!!parentStudent}
        onClose={() => setParentStudent(null)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 2.5, p: 0.5 } }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 2, borderBottom: '1px solid', borderColor: border }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
            Guardian Contact
          </Typography>
          <IconButton onClick={() => setParentStudent(null)} size="small">
            <X size={16} />
          </IconButton>
        </Box>
        <DialogContent sx={{ p: 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
          {parentStudent && (
            <>
              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: headerBg, border: '1px solid', borderColor: border }}>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  Student: {parentStudent.name}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Roll: {parentStudent.roll_number} · Overall: {parentStudent.attendance_pct?.toFixed(1)}%
                </Typography>
              </Box>

              <Card sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: border, boxShadow: 'none' }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Primary Guardian
                </Typography>
                <Typography variant="subtitle2" sx={{ fontWeight: 600, mt: 0.5 }}>
                  Mr. Richard {parentStudent.name.split(' ').pop()} (Father)
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Phone size={14} /> +1 (555) 987-6543
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Mail size={14} /> richard.parent@example.com
                </Typography>
              </Card>
            </>
          )}
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button onClick={() => setParentStudent(null)} color="inherit" sx={{ fontWeight: 600, fontSize: '0.8rem' }}>
            Close
          </Button>
          <Button
            variant="contained"
            startIcon={<PhoneCall size={14} />}
            onClick={() => setParentStudent(null)}
            sx={{ borderRadius: 2, fontWeight: 600, fontSize: '0.8rem' }}
          >
            Call Guardian
          </Button>
        </DialogActions>
      </Dialog>
      {/* ── Snackbar Alert ────────────────────────────────────────── */}
      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={3500}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={() => setSnack(null)} severity="success" sx={{ borderRadius: 2, fontSize: '0.82rem' }}>
          {snack}
        </Alert>
      </Snackbar>
    </Box>
  )
}

export default FacultyStudents
