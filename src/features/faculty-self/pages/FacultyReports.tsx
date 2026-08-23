import { useState } from 'react'
import {
  Box, Typography, Card, Chip, Table, TableBody, TableCell, TableContainer,
  TableHead, TableRow, Tabs, Tab, alpha, useTheme, IconButton, Tooltip,
  LinearProgress, Button, Snackbar, Alert, Menu, MenuItem, ListItemIcon, ListItemText
} from '@mui/material'
import {
  BarChart3, AlertTriangle, Trophy, Flame, Download, Mail, BookOpen,
  Users, TrendingUp, FileSpreadsheet, FileText, ChevronDown
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'

// ── Data ───────────────────────────────────────────────────────────────────────
const OVERVIEW = { sessions: 142, students: 239, avg: 86.4 }

const COURSES = [
  { code: 'CS401', section: 'CSE-AIML-A', held: 42, avg: 88.5 },
  { code: 'DS302', section: 'DS-A',        held: 28, avg: 91.0 },
  { code: 'EC201', section: 'ECE-B',       held: 36, avg: 74.5 },
]

const AT_RISK = [
  { id: 'STU-001', name: 'John Doe',      roll: '22XYZ1A001', code: 'EC201', section: 'ECE-B',       pct: 62.5 },
  { id: 'STU-042', name: 'Alice Smith',   roll: '22XYZ1A042', code: 'EC201', section: 'ECE-B',       pct: 71.0 },
  { id: 'STU-109', name: 'Mike Johnson',  roll: '22XYZ1A109', code: 'CS401', section: 'CSE-AIML-A',  pct: 68.2 },
]

const TOP = [
  { id: 'STU-201', name: 'Sarah Connor',  roll: '22XYZ1A201', code: 'DS302', section: 'DS-A',        pct: 100  },
  { id: 'STU-205', name: 'David Bowman',  roll: '22XYZ1A205', code: 'CS401', section: 'CSE-AIML-A',  pct: 98.5 },
  { id: 'STU-211', name: 'Ellen Ripley',  roll: '22XYZ1A211', code: 'DS302', section: 'DS-A',        pct: 97.2 },
]

const STREAKS = [
  { id: 'STU-001', name: 'John Doe',     roll: '22XYZ1A001', code: 'EC201', absences: 4 },
  { id: 'STU-109', name: 'Mike Johnson', roll: '22XYZ1A109', code: 'CS401', absences: 3 },
]

// ── Helpers ────────────────────────────────────────────────────────────────────
const barColor = (pct: number) => pct >= 80 ? '#10B981' : pct >= 65 ? '#F59E0B' : '#EF4444'

const TABS = [
  { label: 'Course Breakdown', icon: <BarChart3 size={14} /> },
  { label: `At-Risk  ·  ${AT_RISK.length}`, icon: <AlertTriangle size={14} /> },
  { label: 'Top Performers', icon: <Trophy size={14} /> },
  { label: `Streaks  ·  ${STREAKS.length}`, icon: <Flame size={14} /> },
]

const thCell = { fontWeight: 700, fontSize: '0.7rem', color: 'text.disabled', textTransform: 'uppercase' as const, letterSpacing: 0.7, py: 1.25 }

// ── Component ──────────────────────────────────────────────────────────────────
const FacultyReports = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const [tab, setTab] = useState(0)
  const [sentName, setSentName] = useState<string | null>(null)
  const [exportAnchor, setExportAnchor] = useState<null | HTMLElement>(null)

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
      ...COURSES.map(c => [c.code, c.section, c.held, `${c.avg}%`, c.avg >= 80 ? 'Good' : c.avg >= 65 ? 'Fair' : 'Poor']),
      [],
      ['--- AT-RISK STUDENTS (< 75%) ---'],
      ['Rank', 'Student Name', 'Roll Number', 'Course Code', 'Section', 'Attendance (%)'],
      ...AT_RISK.map((s, idx) => [idx + 1, s.name, s.roll, s.code, s.section, `${s.pct}%`]),
      [],
      ['--- TOP PERFORMERS ---'],
      ['Rank', 'Student Name', 'Roll Number', 'Course Code', 'Section', 'Attendance (%)'],
      ...TOP.map((s, idx) => [idx + 1, s.name, s.roll, s.code, s.section, `${s.pct}%`]),
      [],
      ['--- ABSENT STREAKS ---'],
      ['Rank', 'Student Name', 'Roll Number', 'Course Code', 'Consecutive Absences'],
      ...STREAKS.map((s, idx) => [idx + 1, s.name, s.roll, s.code, `${s.absences} classes`])
    ]

    const csvContent = '\uFEFF' + rows.map(e => e.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n')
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
              ${COURSES.map(c => `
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
              ${AT_RISK.map((s, i) => `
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
              ${TOP.map((s, i) => `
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
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      {/* ── Page header ────────────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <Box>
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

      {/* ── Summary cards ──────────────────────────────────────────────────── */}
      <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2 }}>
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

      {/* ── Tabs + content ─────────────────────────────────────────────────── */}
      <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden' }}>
        {/* Tab bar */}
        <Box sx={{ borderBottom: '1px solid', borderColor: border, bgcolor: headerBg, px: 2 }}>
          <Tabs
            value={tab}
            onChange={(_, v) => setTab(v)}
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
                    {COURSES.map((c, i) => {
                      const color = barColor(c.avg)
                      return (
                        <TableRow key={i} hover sx={{ '&:last-child td': { borderBottom: 'none' } }}>
                          <TableCell sx={{ py: 1.75 }}>
                            <Typography variant="body2" sx={{ fontWeight: 700 }}>{c.code}</Typography>
                          </TableCell>
                          <TableCell>
                            <Chip label={c.section} size="small" sx={{ height: 20, fontSize: '0.66rem', fontWeight: 700, borderRadius: 1, bgcolor: isDark ? alpha('#fff', 0.06) : '#f1f5f9', color: 'text.secondary', border: 'none' }} />
                          </TableCell>
                          <TableCell>
                            <Typography variant="body2" sx={{ fontWeight: 600 }}>{c.held}</Typography>
                          </TableCell>
                          <TableCell sx={{ minWidth: 160 }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                              <LinearProgress
                                variant="determinate"
                                value={c.avg}
                                sx={{ flex: 1, height: 4, borderRadius: 99, bgcolor: isDark ? alpha('#fff', 0.06) : '#e2e8f0', '& .MuiLinearProgress-bar': { bgcolor: color, borderRadius: 99 } }}
                              />
                              <Typography variant="caption" sx={{ fontWeight: 800, color, minWidth: 36 }}>{c.avg.toFixed(1)}%</Typography>
                            </Box>
                          </TableCell>
                          <TableCell>
                            <Typography variant="caption" sx={{ fontWeight: 700, color, fontSize: '0.72rem' }}>
                              {c.avg >= 80 ? 'Good' : c.avg >= 65 ? 'Fair' : 'Poor'}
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
                    {AT_RISK.map((s, i) => (
                      <TableRow key={s.id} hover sx={{ '&:last-child td': { borderBottom: 'none' } }}>
                        <TableCell sx={{ py: 1.75 }}>
                          <Typography variant="caption" sx={{ color: 'text.disabled', fontFamily: 'monospace' }}>{i + 1}</Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>{s.name}</Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="caption" sx={{ fontFamily: 'monospace', color: 'text.disabled' }}>{s.roll}</Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>{s.code}</Typography>
                          <Typography variant="caption" color="text.disabled">{s.section}</Typography>
                        </TableCell>
                        <TableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: barColor(s.pct), flexShrink: 0 }} />
                            <Typography variant="body2" sx={{ fontWeight: 800, color: barColor(s.pct) }}>{s.pct.toFixed(1)}%</Typography>
                          </Box>
                        </TableCell>
                        <TableCell>
                          <Tooltip title="Send warning email to student">
                            <IconButton
                              size="small"
                              onClick={() => setSentName(s.name)}
                              sx={{ color: '#EF4444', '&:hover': { bgcolor: alpha('#EF4444', 0.08) } }}
                            >
                              <Mail size={15} />
                            </IconButton>
                          </Tooltip>
                        </TableCell>
                      </TableRow>
                    ))}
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
                    {TOP.map((s, i) => (
                      <TableRow key={s.id} hover sx={{ '&:last-child td': { borderBottom: 'none' } }}>
                        <TableCell sx={{ py: 1.75 }}>
                          <Typography variant="caption" sx={{ fontWeight: 800, color: i === 0 ? '#F59E0B' : i === 1 ? '#94A3B8' : '#CD7F32', fontFamily: 'monospace' }}>#{i + 1}</Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>{s.name}</Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="caption" sx={{ fontFamily: 'monospace', color: 'text.disabled' }}>{s.roll}</Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>{s.code}</Typography>
                          <Typography variant="caption" color="text.disabled">{s.section}</Typography>
                        </TableCell>
                        <TableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#10B981', flexShrink: 0 }} />
                            <Typography variant="body2" sx={{ fontWeight: 800, color: '#10B981' }}>{s.pct.toFixed(1)}%</Typography>
                          </Box>
                        </TableCell>
                      </TableRow>
                    ))}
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
                    {STREAKS.map((s, i) => (
                      <TableRow key={s.id} hover sx={{ '&:last-child td': { borderBottom: 'none' } }}>
                        <TableCell sx={{ py: 1.75 }}>
                          <Typography variant="caption" sx={{ color: 'text.disabled', fontFamily: 'monospace' }}>{i + 1}</Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>{s.name}</Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="caption" sx={{ fontFamily: 'monospace', color: 'text.disabled' }}>{s.roll}</Typography>
                        </TableCell>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>{s.code}</Typography>
                        </TableCell>
                        <TableCell>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Flame size={13} color="#F59E0B" />
                            <Typography variant="body2" sx={{ fontWeight: 800, color: '#F59E0B' }}>{s.absences} classes</Typography>
                          </Box>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </Box>
        </AnimatePresence>
      </Card>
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
          Warning email sent to <strong>{sentName}</strong>
        </Alert>
      </Snackbar>
    </Box>
  )
}

export default FacultyReports
