import { useMemo, useState } from 'react'
import {
  Box, Typography, Card, Button, Stack, Select, MenuItem, FormControl,
  InputLabel, TextField, CircularProgress, Alert, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Chip, alpha, useTheme,
} from '@mui/material'
import { Download, FileText, FileSpreadsheet, Calendar, Filter } from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import apiClient from '../../../config/apiClient'
import { generateAttendancePdf } from '@features/reports/utils/generatePdf'
import { generateDetailedAttendancePdf } from '@features/reports/utils/pdf/detailedPdf'
import { generateStyledExcel, type SectionExcelData } from '@features/reports/utils/excel/generateExcel'

// ── Types (match server responses) ──────────────────────────────────────────
interface FacultySection {
  course_code: string
  section_id: string
  section_name: string
}

interface SectionSummary {
  section_id: string
  section_name: string
  total_students: number
  present: number
  absent: number
  percentage: number
  sessions_count: number
}

interface DailySummary {
  date: string
  student_filter: string
  total_students: number
  total_present: number
  total_absent: number
  overall_percentage: number
  sections: SectionSummary[]
}

interface StudentDetailRow {
  roll: string
  name: string
  present_days: number
  total_days: number
  percentage: number
  daily: Record<string, string>
}

interface StudentDetailsResponse {
  section_id: string
  start_date: string
  end_date: string
  dates: string[]
  students: StudentDetailRow[]
}

function pad(n: number): string {
  return n.toString().padStart(2, '0')
}
function toDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
function addDays(d: Date, days: number): Date {
  const c = new Date(d)
  c.setDate(c.getDate() + days)
  return c
}

function dateRange(start: string, end: string): string[] {
  const out: string[] = []
  const s = new Date(start)
  const e = new Date(end)
  for (let d = new Date(s); d <= e; d = addDays(d, 1)) out.push(toDateStr(d))
  return out
}

const today = toDateStr(new Date())
const sevenDaysAgo = toDateStr(addDays(new Date(), -6))

/**
 * Faculty attendance report — date-range daily summaries + per-student details
 * with PDF / Excel export. Reuses the admin report generators so faculty can
 * download and submit reports exactly like the admin reports screen.
 */
const FacultyAttendanceReport = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const headerBg = isDark ? alpha('#fff', 0.025) : '#f8fafc'

  const [sections, setSections] = useState<FacultySection[]>([])
  const [sectionId, setSectionId] = useState('')
  const [startDate, setStartDate] = useState(sevenDaysAgo)
  const [endDate, setEndDate] = useState(today)

  const [loadingSections, setLoadingSections] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [summaries, setSummaries] = useState<DailySummary[]>([])
  const [details, setDetails] = useState<StudentDetailsResponse | null>(null)

  const loadSections = async () => {
    if (sections.length > 0) return
    setLoadingSections(true)
    try {
      const { data } = await apiClient.get<FacultySection[]>('/api/v1/faculty/reports/sections')
      setSections(data || [])
      if (data && data.length > 0) setSectionId(data[0].section_id)
    } catch (e) {
      setError('Could not load your sections. Please refresh.')
      console.error('[FacultyReport] sections:', e)
    } finally {
      setLoadingSections(false)
    }
  }

  const selectedSection = useMemo(
    () => sections.find((s) => s.section_id === sectionId),
    [sections, sectionId],
  )

  const generate = async () => {
    if (!sectionId) {
      setError('Select a section first.')
      return
    }
    if (startDate > endDate) {
      setError('Start date must be before end date.')
      return
    }
    setLoading(true)
    setError(null)
    try {
      const dates = dateRange(startDate, endDate)
      // Daily summary for the faculty's sections on each selected date.
      const daily = await Promise.all(
        dates.map((d) =>
          apiClient
            .get<DailySummary>('/api/v1/faculty/reports/daily-summary', {
              params: { target_date: d, student_filter: 'active' },
            })
            .then((r) => r.data),
        ),
      )
      // Per-student details for the chosen section across the range.
      const { data: studentDetails } = await apiClient.get<StudentDetailsResponse>(
        '/api/v1/faculty/reports/student-details',
        { params: { section_id: sectionId, start_date: startDate, end_date: endDate, student_filter: 'active' } },
      )
      setSummaries(daily)
      setDetails(studentDetails)
    } catch (e) {
      console.error('[FacultyReport] generate:', e)
      setError('Failed to load report data. Try again.')
    } finally {
      setLoading(false)
    }
  }

  const handlePdfSummary = async () => {
    const valid = summaries.filter((s) => s.sections.length > 0)
    if (valid.length === 0) return
    await generateAttendancePdf(valid, { preview: false })
  }

  const handlePdfDetailed = async () => {
    if (!details || details.students.length === 0) return
    // Map server status ("present"/"absent") to the PDF's P/A/- codes.
    const toCode = (v: string): 'P' | 'A' | '-' =>
      v === 'present' ? 'P' : v === 'absent' ? 'A' : '-'
    await generateDetailedAttendancePdf(
      {
        department: selectedSection?.section_name || 'Faculty Report',
        academicYear: String(new Date().getFullYear()),
        dates: details.dates,
        studentFilter: 'active',
        sections: [
          {
            sectionId: details.section_id,
            sectionName: selectedSection?.section_name || details.section_id,
            dates: details.dates,
            students: details.students.map((s, i) => ({
              sNo: i + 1,
              rollNumber: s.roll,
              studentName: s.name,
              attendanceByDate: Object.fromEntries(
                Object.entries(s.daily).map(([d, v]) => [d, toCode(v)]),
              ),
              totalPresent: s.present_days,
              totalClasses: s.total_days,
              percentage: s.percentage,
            })),
            overallStats: {
              totalStudents: details.students.length,
              averagePercentage:
                details.students.length > 0
                  ? Math.round((details.students.reduce((a, s) => a + s.percentage, 0) / details.students.length) * 10) / 10
                  : 0,
              eligibleCount: 0,
              condonationCount: 0,
              detainedCount: 0,
            },
          },
        ],
      },
      { preview: false },
    )
  }

  const handleExcel = async () => {
    if (!details) return
    const excelData: SectionExcelData = {
      section_id: details.section_id,
      section_name: selectedSection?.section_name || details.section_id,
      dates: details.dates,
      students: details.students.map((s) => ({
        roll: s.roll,
        name: s.name,
        present_days: s.present_days,
        total_days: s.total_days,
        percentage: s.percentage,
        daily: s.daily,
      })),
      student_filter: 'active',
      start_date: startDate,
      end_date: endDate,
    }
    await generateStyledExcel(excelData, 'active')
  }

  return (
    <Box>
      {/* Controls */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', mb: 2 }}>
        <FormControl size="small" sx={{ minWidth: 240 }}>
          <InputLabel id="fac-report-section">Section</InputLabel>
          <Select
            labelId="fac-report-section"
            value={sectionId}
            label="Section"
            onChange={(e) => setSectionId(e.target.value)}
            onOpen={loadSections}
            disabled={loadingSections}
          >
            {sections.map((s) => (
              <MenuItem key={s.section_id} value={s.section_id}>
                {s.section_name} · {s.course_code}
              </MenuItem>
            ))}
          </Select>
        </FormControl>
        <TextField
          label="From"
          type="date"
          size="small"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          InputLabelProps={{ shrink: true }}
        />
        <TextField
          label="To"
          type="date"
          size="small"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          InputLabelProps={{ shrink: true }}
        />
        <Button
          variant="contained"
          onClick={generate}
          disabled={loading}
          startIcon={loading ? <CircularProgress size={16} color="inherit" /> : <Filter size={15} />}
          sx={{ textTransform: 'none' }}
        >
          Generate Report
        </Button>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setError(null)}>
          {error}
        </Alert>
      )}

      {/* Export buttons */}
      {(summaries.length > 0 || details) && (
        <Stack direction="row" spacing={1.5} sx={{ mb: 2, flexWrap: 'wrap' }}>
          <Button
            size="small"
            variant="outlined"
            onClick={handlePdfSummary}
            disabled={summaries.filter((s) => s.sections.length > 0).length === 0}
            startIcon={<FileText size={15} />}
            sx={{ textTransform: 'none' }}
          >
            PDF · Daily Summary
          </Button>
          <Button
            size="small"
            variant="outlined"
            onClick={handlePdfDetailed}
            disabled={!details || details.students.length === 0}
            startIcon={<FileText size={15} />}
            sx={{ textTransform: 'none' }}
          >
            PDF · Student Details
          </Button>
          <Button
            size="small"
            variant="outlined"
            onClick={handleExcel}
            disabled={!details}
            startIcon={<FileSpreadsheet size={15} />}
            sx={{ textTransform: 'none' }}
          >
            Excel
          </Button>
        </Stack>
      )}

      {/* Daily summary table */}
      {summaries.length > 0 && (
        <Reveal as="div" delay={0.05} y={8}>
          <TableContainer component={Card} sx={{ borderRadius: 2, border: `1px solid ${border}`, boxShadow: 'none', mb: 3 }}>
            <Table size="small">
              <TableHead sx={{ bgcolor: headerBg }}>
                <TableRow>
                  {['Date', 'Total Students', 'Present', 'Absent', 'Attendance %'].map((h) => (
                    <TableCell key={h} sx={{ fontWeight: 700, fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {summaries.map((s) => (
                  <TableRow key={s.date} hover>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.8rem' }}>{s.date}</TableCell>
                    <TableCell>{s.total_students}</TableCell>
                    <TableCell sx={{ color: '#10B981', fontWeight: 700 }}>{s.total_present}</TableCell>
                    <TableCell sx={{ color: '#EF4444', fontWeight: 700 }}>{s.total_absent}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={`${s.overall_percentage.toFixed(1)}%`}
                        color={s.overall_percentage >= 80 ? 'success' : s.overall_percentage >= 65 ? 'warning' : 'error'}
                        variant="outlined"
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Reveal>
      )}

      {/* Student details table */}
      {details && details.students.length > 0 && (
        <Reveal as="div" delay={0.1} y={8}>
          <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1, display: 'flex', alignItems: 'center', gap: 1 }}>
            <Calendar size={14} /> {selectedSection?.section_name || details.section_id} · Student-wise Attendance ({details.dates.length} session days)
          </Typography>
          <TableContainer component={Card} sx={{ borderRadius: 2, border: `1px solid ${border}`, boxShadow: 'none', maxHeight: 420 }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  {['#', 'Roll No.', 'Student', 'Present Days', 'Total Days', 'Attendance %'].map((h) => (
                    <TableCell key={h} sx={{ bgcolor: headerBg, fontWeight: 700, fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: 0.5 }}>{h}</TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody>
                {details.students.map((s, i) => (
                  <TableRow key={s.roll || i} hover>
                    <TableCell sx={{ color: 'text.disabled', fontSize: '0.78rem' }}>{i + 1}</TableCell>
                    <TableCell sx={{ fontFamily: 'monospace', fontSize: '0.78rem' }}>{s.roll}</TableCell>
                    <TableCell sx={{ fontSize: '0.82rem', fontWeight: 600 }}>{s.name}</TableCell>
                    <TableCell>{s.present_days}</TableCell>
                    <TableCell>{s.total_days}</TableCell>
                    <TableCell>
                      <Chip
                        size="small"
                        label={`${s.percentage.toFixed(1)}%`}
                        color={s.percentage >= 75 ? 'success' : s.percentage >= 65 ? 'warning' : 'error'}
                        variant="outlined"
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Reveal>
      )}

      {!loading && summaries.length === 0 && !details && !error && (
        <Box sx={{ textAlign: 'center', py: 6, color: 'text.disabled' }}>
          <Download size={28} style={{ marginBottom: 8, opacity: 0.6 }} />
          <Typography variant="body2">Pick a section and date range, then Generate Report to download PDF / Excel.</Typography>
        </Box>
      )}
    </Box>
  )
}

export default FacultyAttendanceReport