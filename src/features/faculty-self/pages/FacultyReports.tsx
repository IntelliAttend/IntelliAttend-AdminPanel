import { useState } from 'react'
import {
  Box, Typography, Card, Chip, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Tabs, Tab, alpha, useTheme, IconButton, Tooltip,
  LinearProgress, Button, Snackbar, Alert, Menu, MenuItem, ListItemIcon, ListItemText, CircularProgress
} from '@mui/material'
import {
  BarChart3, AlertTriangle, Trophy, Flame, Download, Mail, BookOpen,
  Users, TrendingUp, FileSpreadsheet, FileText, ChevronDown
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { Reveal } from '@shared/components/Reveal'
import { useFacultyReportOverview, useFacultyAtRiskStudents, useFacultyTopStudents, useFacultyAbsentStreak } from '../hooks/useFaculty'
import FacultyAttendanceReport from '../components/FacultyAttendanceReport'

// ── Component ──────────────────────────────────────────────────────────────────
const FacultyReports = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const [tab, setTab] = useState(0)
  const [sentName, setSentName] = useState<string | null>(null)
  const [exportAnchor, setExportAnchor] = useState<null | HTMLElement>(null)

  const { data: overviewData, isLoading: overviewLoading } = useFacultyReportOverview()
  const { data: atRiskData = [], isLoading: atRiskLoading } = useFacultyAtRiskStudents()
  const { data: topData = [], isLoading: topLoading } = useFacultyTopStudents()
  const { data: streaksData = [], isLoading: streaksLoading } = useFacultyAbsentStreak()

  const OVERVIEW = {
    sessions: overviewData?.total_sessions || 0,
    students: overviewData?.total_students || 0,
    avg: overviewData?.avg_attendance_pct || 0,
  }

  const COURSES = overviewData?.courses || []
  const AT_RISK = atRiskData
  const TOP = topData
  const STREAKS = streaksData

  const isLoading = overviewLoading || atRiskLoading || topLoading || streaksLoading

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const barColor = (pct: number) => pct >= 80 ? '#10B981' : pct >= 65 ? '#F59E0B' : '#EF4444'

  const TABS = [
    { label: 'Course Breakdown', icon: <BarChart3 size={14} /> },
    { label: `At-Risk  ·  ${AT_RISK.length}`, icon: <AlertTriangle size={14} /> },
    { label: 'Top Performers', icon: <Trophy size={14} /> },
    { label: `Streaks  ·  ${STREAKS.length}`, icon: <Flame size={14} /> },
    { label: 'Attendance Report', icon: <FileText size={14} /> },
  ]

  const thCell = { fontWeight: 700, fontSize: '0.7rem', color: 'text.disabled', textTransform: 'uppercase' as const, letterSpacing: 0.7, py: 1.25 }

  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const headerBg = isDark ? alpha('#fff', 0.025) : '#f8fafc'

  const handleExportExcel = () => {
    setExportAnchor(null)
    const rows = [
      ['INTELLIATTEND - ACADEMIC ANALYTICS & FACULTY REPORT'],
      [`Generated On: ${new Date().toLocaleString()}`],
      [],
      ['--- EXECUTIVE SUMMARY ---'],
      ['Metric', 'Value'],
      ['Sessions Tracked', OVERVIEW.sessions],
      ['Enrolled Students', OVERVIEW.students],
      ['Average Attendance', `${OVERVIEW.avg}%`],
      [],
      ['--- COURSE BREAKDOWN ---'],
      ['Course Code', 'Section', 'Sessions Held', 'Avg Attendance (%)', 'Status'],
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ...COURSES.map((c: any) => [c.code || c.course_code, c.section || c.section_name, c.held || c.total_sessions, `${c.avg || c.avg_attendance || 0}%`, (c.avg || c.avg_attendance || 0) >= 80 ? 'Good' : (c.avg || c.avg_attendance || 0) >= 65 ? 'Fair' : 'Poor']),
      [],
      ['--- AT-RISK STUDENTS (< 75%) ---'],
      ['Rank', 'Student Name', 'Roll Number', 'Course Code', 'Section', 'Attendance (%)'],
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ...AT_RISK.map((s: any, idx: number) => [idx + 1, s.name || s.student_name, s.roll || s.roll_number, s.code || s.course_code, s.section || s.section_name, `${s.pct || s.attendance_pct || 0}%`]),
      [],
      ['--- TOP PERFORMERS ---'],
      ['Rank', 'Student Name', 'Roll Number', 'Course Code', 'Section', 'Attendance (%)'],
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ...TOP.map((s: any, idx: number) => [idx + 1, s.name || s.student_name, s.roll || s.roll_number, s.code || s.course_code, s.section || s.section_name, `${s.pct || s.attendance_pct || 0}%`]),
      [],
      ['--- ABSENT STREAKS ---'],
      ['Rank', 'Student Name', 'Roll Number', 'Course Code', 'Consecutive Absences'],
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ...STREAKS.map((s: any, idx: number) => [idx + 1, s.name || s.student_name, s.roll || s.roll_number, s.code || s.course_code, `${s.absences || s.streak || 0} classes`])
    ]

    const csvContent = '\uFEFF' + rows.map(e => e.map((cell: any) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.setAttribute('href', url)
    link.setAttribute('download', `Faculty_Analytics_Report_${new Date().toISOString().slice(0, 10)}.csv`)
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const handleExportPDF = () => {
    setExportAnchor(null)
    const printWindow = window.open('', '_blank')
    if (!printWindow) return

    const html = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>IntelliAttend - Faculty Analytics & Performance Report</title>
          <style>
            @page { size: A4; margin: 15mm; }
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1e293b; padding: 20px; }
            .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #0d9488; padding-bottom: 12px; margin-bottom: 20px; }
            .title { font-size: 22px; font-weight: 800; color: #0d9488; margin: 0; }
            .subtitle { font-size: 13px; color: #64748b; margin-top: 4px; }
            .stats-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; margin-bottom: 24px; }
            .stat-card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 12px; background: #f8fafc; }
            .stat-num { font-size: 20px; font-weight: 800; color: #0d9488; }
            .stat-label { font-size: 12px; font-weight: 600; color: #475569; text-transform: uppercase; }
            .section-title { font-size: 15px; font-weight: 700; margin: 20px 0 8px 0; color: #334155; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 18px; font-size: 12px; }
            th { background: #f1f5f9; text-align: left; padding: 8px 10px; font-weight: 700; color: #475569; border: 1px solid #cbd5e1; font-size: 11px; text-transform: uppercase; }
            td { padding: 8px 10px; border: 1px solid #e2e8f0; }
            tr:nth-child(even) td { background: #fafafa; }
            .badge-risk { color: #dc2626; font-weight: 700; }
            .badge-good { color: #16a34a; font-weight: 700; }
            .footer { margin-top: 30px; font-size: 11px; color: #94a3b8; text-align: center; border-top: 1px solid #e2e8f0; padding-top: 10px; }
          </style>
        </head>
        <body>
          <div class="header">
            <div>
              <h1 class="title">IntelliAttend Academic Analytics Report</h1>
              <div class="subtitle">Faculty Performance, Cohort Health & Student Attendance Summary</div>
            </div>
            <div style="text-align: right; font-size: 12px; color: #64748b;">
              <strong>Date:</strong> ${new Date().toLocaleDateString()}<br/>
              <strong>Time:</strong> ${new Date().toLocaleTimeString()}
            </div>
          </div>

          <div class="stats-grid">
            <div class="stat-card">
              <div class="stat-num">${OVERVIEW.sessions}</div>
              <div class="stat-label">Sessions Tracked</div>
            </div>
            <div class="stat-card">
              <div class="stat-num">${OVERVIEW.students}</div>
              <div class="stat-label">Enrolled Students</div>
            </div>
            <div class="stat-card">
              <div class="stat-num">${OVERVIEW.avg}%</div>
              <div class="stat-label">Average Attendance</div>
            </div>
          </div>

          <div class="section-title">1. Course Breakdown & Health</div>
          <table>
            <thead>
              <tr>
                <th>Course Code</th>
                <th>Section</th>
                <th>Sessions Held</th>
                <th>Avg Attendance</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${(COURSES as any[]).map(c => `
                <tr>
                  <td><strong>${c.code}</strong></td>
                  <td>${c.section}</td>
                  <td>${c.held}</td>
                  <td><strong>${c.avg}%</strong></td>
                  <td><span class="${c.avg >= 75 ? 'badge-good' : 'badge-risk'}">${c.avg >= 80 ? 'Good' : c.avg >= 65 ? 'Fair' : 'Poor'}</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div class="section-title">2. At-Risk Students (&lt; 75% Attendance)</div>
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Student Name</th>
                <th>Roll Number</th>
                <th>Course</th>
                <th>Attendance</th>
              </tr>
            </thead>
            <tbody>
              ${(AT_RISK as any[]).map((s: any, i: number) => `
                <tr>
                  <td>${i + 1}</td>
                  <td><strong>${s.name}</strong></td>
                  <td>${s.roll}</td>
                  <td>${s.code} (${s.section})</td>
                  <td><span class="badge-risk">${s.pct}%</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div class="section-title">3. Top Performing Students</div>
          <table>
            <thead>
              <tr>
                <th>Rank</th>
                <th>Student Name</th>
                <th>Roll Number</th>
                <th>Course</th>
                <th>Attendance</th>
              </tr>
            </thead>
            <tbody>
              ${(TOP as any[]).map((s: any, i: number) => `
                <tr>
                  <td>#${i + 1}</td>
                  <td><strong>${s.name}</strong></td>
                  <td>${s.roll}</td>
                  <td>${s.code} (${s.section})</td>
                  <td><span class="badge-good">${s.pct}%</span></td>
                </tr>
              `).join('')}
            </tbody>
          </table>

          <div class="footer">
            Generated automatically by IntelliAttend Smart Academic Management System &bull; Confidential
          </div>

          <script>
            window.onload = function() {
              window.print();
            }
          </script>
        </body>
      </html>
    `
    printWindow.document.write(html)
    printWindow.document.close()
  }

  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Reveal as="div" delay={0.05} y={9}>
      {/* ── Page header ────────────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>Analytics & Reports</Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Student performance, risk flags, and class engagement.
          </Typography>
        </Box>

        {/* Export Button with dropdown menu */}
        <Box>
          <Button
            variant="outlined"
            size="small"
            startIcon={<Download size={14} />}
            endIcon={<ChevronDown size={14} />}
            onClick={(e) => setExportAnchor(e.currentTarget)}
            sx={{
              borderRadius: 2,
              fontWeight: 700,
              fontSize: '0.78rem',
              borderColor: border,
              color: 'text.primary',
              bgcolor: headerBg,
              px: 1.75,
              py: 0.75,
              '&:hover': { borderColor: theme.palette.primary.main, bgcolor: alpha(theme.palette.primary.main, 0.05) }
            }}
          >
            Export Report
          </Button>

          <Menu
            anchorEl={exportAnchor}
            open={Boolean(exportAnchor)}
            onClose={() => setExportAnchor(null)}
            PaperProps={{
              sx: {
                borderRadius: 2,
                boxShadow: isDark ? '0 10px 30px rgba(0,0,0,0.6)' : '0 8px 24px rgba(0,0,0,0.08)',
                border: `1px solid ${border}`,
                minWidth: 190,
                mt: 1
              }
            }}
          >
            <MenuItem onClick={handleExportExcel} sx={{ py: 1, px: 2 }}>
              <ListItemIcon sx={{ color: '#10B981', minWidth: 32 }}>
                <FileSpreadsheet size={16} />
              </ListItemIcon>
              <ListItemText
                primary="Export to Excel"
                secondary=".csv / spreadsheet"
                primaryTypographyProps={{ fontSize: '0.82rem', fontWeight: 600 }}
                secondaryTypographyProps={{ fontSize: '0.7rem' }}
              />
            </MenuItem>

            <MenuItem onClick={handleExportPDF} sx={{ py: 1, px: 2 }}>
              <ListItemIcon sx={{ color: '#EF4444', minWidth: 32 }}>
                <FileText size={16} />
              </ListItemIcon>
              <ListItemText
                primary="Export to PDF"
                secondary="Print / Save document"
                primaryTypographyProps={{ fontSize: '0.82rem', fontWeight: 600 }}
                secondaryTypographyProps={{ fontSize: '0.7rem' }}
              />
            </MenuItem>
          </Menu>
        </Box>
      </Box>
      </Reveal>

      <Reveal as="div" delay={0.12} y={9}>
      {/* ── Summary cards ──────────────────────────────────────────────────── */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: 2 }}>
        {[
          { label: 'Sessions Tracked', value: OVERVIEW.sessions, icon: BookOpen,   color: theme.palette.primary.main, sub: 'Total classes recorded' },
          { label: 'Enrolled Students', value: OVERVIEW.students, icon: Users,      color: theme.palette.primary.main, sub: 'Across all courses' },
          { label: 'Avg Attendance',    value: `${OVERVIEW.avg}%`, icon: TrendingUp, color: barColor(OVERVIEW.avg),    sub: OVERVIEW.avg >= 80 ? 'On track' : 'Needs attention' },
        ].map(({ label, value, icon: Icon, color, sub }) => (
          <Card key={label} sx={{
            p: 2.5, borderRadius: 2.5, boxShadow: 'none',
            border: '1px solid', borderColor: border,
            display: 'flex', alignItems: 'center', gap: 2,
            transition: 'border-color 0.2s',
            '&:hover': { borderColor: alpha(color, 0.45) },
          }}>
            <Box sx={{ p: 1.25, borderRadius: 2, bgcolor: alpha(color, 0.1), flexShrink: 0 }}>
              <Icon size={20} color={color} strokeWidth={1.8} />
            </Box>
            <Box sx={{ minWidth: 0 }}>
              <Typography sx={{ fontWeight: 900, fontSize: '1.5rem', color, lineHeight: 1, mb: 0.25 }}>{value}</Typography>
              <Typography variant="body2" sx={{ fontWeight: 600, color: 'text.primary', fontSize: '0.8rem' }}>{label}</Typography>
              <Typography variant="caption" sx={{ color: 'text.disabled', fontSize: '0.68rem' }}>{sub}</Typography>
            </Box>
          </Card>
        ))}
      </Box>
      </Reveal>

      <Reveal as="div" delay={0.19} y={9}>
      {/* ── Tabs + content ─────────────────────────────────────────────────── */}
      <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden' }}>
        {/* Tab bar */}
        <Box sx={{ borderBottom: '1px solid', borderColor: border, bgcolor: headerBg, px: 2 }}>
          <Tabs
            value={tab}
            onChange={(_, v) => setTab(v)}
            variant="scrollable"
            scrollButtons={false}
            TabIndicatorProps={{ style: { height: 2, backgroundColor: theme.palette.primary.main } }}
            sx={{ minHeight: 42 }}
          >
            {TABS.map(({ label, icon }) => (
              <Tab
                key={label}
                icon={icon}
                iconPosition="start"
                label={label}
                sx={{
                  minHeight: 42, fontWeight: 700, fontSize: '0.75rem',
                  textTransform: 'none', gap: 0.75, px: 1.5, mr: 0.5,
                  color: 'text.secondary',
                  '&.Mui-selected': { color: 'primary.main' },
                }}
              />
            ))}
          </Tabs>
        </Box>

        <AnimatePresence mode="wait">
          <Box
            component={motion.div}
            key={tab}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            {isLoading ? (
              <Box sx={{ py: 6, display: 'flex', justifyContent: 'center' }}>
                <CircularProgress size={28} />
              </Box>
            ) : (<>
            {/* ── Tab 0: Course Breakdown ──────────────────────────────────── */}
            {tab === 0 && (
              <TableContainer>
                <Table>
                  <TableHead sx={{ bgcolor: headerBg }}>
                    <TableRow>
                      {['Course', 'Section', 'Sessions Held', 'Avg Attendance', 'Health'].map(h => (
                        <TableCell key={h} sx={thCell}>{h}</TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {COURSES.map((c: any, i: number) => {
                      const avg = c.avg || c.avg_attendance || 0
                      const color = barColor(avg)
                      const code = c.code || c.course_code || '-'
                      const section = c.section || c.section_name || '-'
                      const held = c.held || c.total_sessions || 0
                      return (
                        <TableRow key={i} hover sx={{ '&:last-child td': { borderBottom: 'none' } }}>
                          <TableCell sx={{ py: 1.75 }}>
                            <Typography variant="body2" sx={{ fontWeight: 700 }}>{code}</Typography>
                          </TableCell>
                          <TableCell>
                            <Chip label={section} size="small" sx={{ height: 20, fontSize: '0.66rem', fontWeight: 700, borderRadius: 1, bgcolor: isDark ? alpha('#fff', 0.06) : '#f1f5f9', color: 'text.secondary', border: 'none' }} />
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>{held}</Typography>
                          </TableCell>
                          <TableCell sx={{ minWidth: 160 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                              <LinearProgress
                                variant="determinate"
                                value={avg}
                                sx={{ flex: 1, height: 4, borderRadius: 99, bgcolor: isDark ? alpha('#fff', 0.06) : '#e2e8f0', '& .MuiLinearProgress-bar': { bgcolor: color, borderRadius: 99 } }}
                              />
                              <Typography variant="caption" sx={{ fontWeight: 800, color, minWidth: 36 }}>{avg.toFixed(1)}%</Typography>
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Typography variant="caption" sx={{ fontWeight: 700, color, fontSize: '0.72rem' }}>
                              {avg >= 80 ? 'Good' : avg >= 65 ? 'Fair' : 'Poor'}
                            </Typography>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}

            {/* ── Tab 1: At-Risk ──────────────────────────────────────────── */}
            {tab === 1 && (
              <TableContainer>
                <Table>
                  <TableHead sx={{ bgcolor: headerBg }}>
                    <TableRow>
                      {['#', 'Student', 'Roll No.', 'Course', 'Attendance', 'Action'].map(h => (
                        <TableCell key={h} sx={thCell}>{h}</TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {AT_RISK.map((s: any, i: number) => {
                      const pct = s.pct || s.attendance_pct || 0
                      const name = s.name || s.student_name || '-'
                      const roll = s.roll || s.roll_number || '-'
                      const code = s.code || s.course_code || '-'
                      const section = s.section || s.section_name || '-'
                      return (
                        <TableRow key={s.id || i} hover sx={{ '&:last-child td': { borderBottom: 'none' } }}>
                          <TableCell sx={{ py: 1.75 }}>
                            <Typography variant="caption" sx={{ color: 'text.disabled', fontFamily: 'monospace' }}>{i + 1}</Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontWeight: 700 }}>{name}</Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="caption" sx={{ fontFamily: 'monospace', color: 'text.disabled' }}>{roll}</Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>{code}</Typography>
                            <Typography variant="caption" color="text.disabled">{section}</Typography>
                          </TableCell>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: barColor(pct), flexShrink: 0 }} />
                              <Typography variant="body2" sx={{ fontWeight: 800, color: barColor(pct) }}>{pct.toFixed(1)}%</Typography>
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Tooltip title="Send warning email to student">
                              <IconButton
                                size="small"
                                onClick={() => {
                                  const email = s.email
                                  if (!email) { setSentName(name); return }
                                  window.location.href = `mailto:${email}?subject=${encodeURIComponent('Attendance Warning')}&body=${encodeURIComponent(`Dear ${name},\n\nYour attendance in ${code} is currently ${pct.toFixed(1)}%, which is below the required 75% threshold. Please attend upcoming classes regularly.\n\nRegards`) }`
                                  setSentName(name)
                                }}
                                sx={{ color: '#EF4444', '&:hover': { bgcolor: alpha('#EF4444', 0.08) } }}
                              >
                                <Mail size={15} />
                              </IconButton>
                            </Tooltip>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}

            {/* ── Tab 2: Top Performers ───────────────────────────────────── */}
            {tab === 2 && (
              <TableContainer>
                <Table>
                  <TableHead sx={{ bgcolor: headerBg }}>
                    <TableRow>
                      {['Rank', 'Student', 'Roll No.', 'Course', 'Attendance'].map(h => (
                        <TableCell key={h} sx={thCell}>{h}</TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {TOP.map((s: any, i: number) => {
                      const pct = s.pct || s.attendance_pct || 0
                      const name = s.name || s.student_name || '-'
                      const roll = s.roll || s.roll_number || '-'
                      const code = s.code || s.course_code || '-'
                      const section = s.section || s.section_name || '-'
                      return (
                        <TableRow key={s.id || i} hover sx={{ '&:last-child td': { borderBottom: 'none' } }}>
                          <TableCell sx={{ py: 1.75 }}>
                            <Typography variant="caption" sx={{ fontWeight: 800, color: i === 0 ? '#F59E0B' : i === 1 ? '#94A3B8' : '#CD7F32', fontFamily: 'monospace' }}>#{i + 1}</Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontWeight: 700 }}>{name}</Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="caption" sx={{ fontFamily: 'monospace', color: 'text.disabled' }}>{roll}</Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>{code}</Typography>
                            <Typography variant="caption" color="text.disabled">{section}</Typography>
                          </TableCell>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#10B981', flexShrink: 0 }} />
                              <Typography variant="body2" sx={{ fontWeight: 800, color: '#10B981' }}>{pct.toFixed(1)}%</Typography>
                            </Box>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}

            {/* ── Tab 3: Absent Streaks ───────────────────────────────────── */}
            {tab === 3 && (
              <TableContainer>
                <Table>
                  <TableHead sx={{ bgcolor: headerBg }}>
                    <TableRow>
                      {['#', 'Student', 'Roll No.', 'Course', 'Consecutive Absences'].map(h => (
                        <TableCell key={h} sx={thCell}>{h}</TableCell>
                      ))}
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    {STREAKS.map((s: any, i: number) => {
                      const absences = s.absences || s.streak || 0
                      const name = s.name || s.student_name || '-'
                      const roll = s.roll || s.roll_number || '-'
                      const code = s.code || s.course_code || '-'
                      return (
                        <TableRow key={s.id || i} hover sx={{ '&:last-child td': { borderBottom: 'none' } }}>
                          <TableCell sx={{ py: 1.75 }}>
                            <Typography variant="caption" sx={{ color: 'text.disabled', fontFamily: 'monospace' }}>{i + 1}</Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontWeight: 700 }}>{name}</Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="caption" sx={{ fontFamily: 'monospace', color: 'text.disabled' }}>{roll}</Typography>
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>{code}</Typography>
                          </TableCell>
                          <TableCell>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Flame size={13} color="#F59E0B" />
                              <Typography variant="body2" sx={{ fontWeight: 800, color: '#F59E0B' }}>{absences} classes</Typography>
                            </Box>
                          </TableCell>
                        </TableRow>
                      )
                    })}
                  </TableBody>
                </Table>
              </TableContainer>
            )}

            {/* ── Tab 4: Attendance Report (PDF/Excel export) ─────────────── */}
            {tab === 4 && <FacultyAttendanceReport />}
            </>)}
          </Box>
        </AnimatePresence>
      </Card>
      </Reveal>
      {/* ── Warning sent toast ─────────────────────────────────────────────── */}
      <Snackbar
        open={!!sentName}
        autoHideDuration={3500}
        onClose={() => setSentName(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert
          onClose={() => setSentName(null)}
          severity="success"
          variant="filled"
          sx={{ borderRadius: 2.5, fontWeight: 700, boxShadow: '0 8px 24px rgba(0,0,0,0.15)' }}
          icon={<Mail size={16} />}
        >
          Email draft opened for <strong>{sentName}</strong>
        </Alert>
      </Snackbar>
    </Box>
  )
}

export default FacultyReports
