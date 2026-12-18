import { useState, useMemo } from 'react'
import {
  Box, Typography, Card, Button, Stack, CircularProgress, Alert, Chip,
  Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  useTheme, TextField, MenuItem, Grid, Snackbar
} from '@mui/material'
import { Filter, FileText, Table2, RefreshCw } from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import { usePrincipalDepartments } from '../hooks/usePrincipal'
import { useSections } from '../../../hooks/useApi'
import apiClient from '../../../config/apiClient'
import { generateAttendancePdf } from '../../reports/utils/generatePdf'
import { downloadCsvReport } from '@shared/utils/csv'

const toLocalDate = (d: Date) => {
  const y = d.getFullYear(); const m = String(d.getMonth() + 1).padStart(2, '0'); const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

interface DailySummary {
  date: string; total_students: number; total_present: number; total_absent: number; overall_percentage: number
  sections: { section_id: string; section_name: string; total_students: number; present: number; absent: number; percentage: number; sessions_count: number }[]
}

const CollegeReports = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const brandTeal = '#0d9488'

  const { data: departments } = usePrincipalDepartments()
  const { data: sections } = useSections()

  const [dateFrom, setDateFrom] = useState(() => { const d = new Date(); d.setDate(d.getDate() - 7); return toLocalDate(d) })
  const [dateTo, setDateTo] = useState(() => toLocalDate(new Date()))
  const [selectedSections, setSelectedSections] = useState<string[]>([])
  const [summary, setSummary] = useState<DailySummary | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' as 'success' | 'error' })

  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'

  const deptData = useMemo(() => (departments || []).map((d) => ({
    name: d.code || d.name.slice(0, 6), attendance: Number(d.avg_attendance ?? 0), students: d.total_students, faculty: d.total_faculty, defaulters: d.defaulters_count
  })), [departments])

  const handleGenerate = async () => {
    setLoading(true); setError(''); setSummary(null)
    try {
      const params: Record<string, string> = { start_date: dateFrom, end_date: dateTo, student_filter: 'active' }
      if (selectedSections.length > 0) params.section_ids = selectedSections.join(',')
      const { data } = await apiClient.get('/api/v2/admin/reports/range-summary', { params })
      setSummary(data)
    } catch {
      setError('Failed to generate report. Check date range and try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleExportPdf = async () => {
    if (!summary) return
    try {
      await generateAttendancePdf([{
        date: summary.date, student_filter: 'active', total_students: summary.total_students,
        total_present: summary.total_present, total_absent: summary.total_absent, overall_percentage: summary.overall_percentage,
        sections: summary.sections,
      }])
      setSnackbar({ open: true, message: 'PDF downloaded.', severity: 'success' })
    } catch { setSnackbar({ open: true, message: 'PDF generation failed.', severity: 'error' }) }
  }

  const handleExportExcel = () => {
    if (!summary) return
    downloadCsvReport({
      filename: `attendance-report-${dateFrom}-to-${dateTo}.csv`,
      title: 'Attendance Report',
      period: `${dateFrom} to ${dateTo}`,
      generatedAt: new Date().toLocaleString(),
      summary: [
        ['Total Students', summary.total_students],
        ['Present', summary.total_present],
        ['Absent', summary.total_absent],
        ['Overall Percentage', `${summary.overall_percentage.toFixed(1)}%`],
      ],
      columns: ['Section', 'Total Students', 'Present', 'Absent', 'Percentage'],
      rows: summary.sections.map((s) => [s.section_name, String(s.total_students), String(s.present), String(s.absent), `${s.percentage.toFixed(1)}%`]),
      totals: ['TOTAL', String(summary.total_students), String(summary.total_present), String(summary.total_absent), `${summary.overall_percentage.toFixed(1)}%`],
    })
    setSnackbar({ open: true, message: 'Excel exported.', severity: 'success' })
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, minHeight: '100%' }}>
      <Reveal as="div" delay={0.05} y={9}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'flex-start', sm: 'center' }} gap={2}>
        <Box>
          <Typography variant="h4" fontWeight="800" sx={{ letterSpacing: '-0.025em' }}>College Reports</Typography>
          <Typography variant="body2" color="text.secondary">Institution-wide attendance analytics and exports.</Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          {summary && (
            <>
              <Button variant="outlined" startIcon={<FileText size={16} />} onClick={handleExportPdf} sx={{ borderRadius: 3 }}>PDF</Button>
              <Button variant="outlined" startIcon={<Table2 size={16} />} onClick={handleExportExcel} sx={{ borderRadius: 3 }}>Excel</Button>
            </>
          )}
        </Stack>
      </Stack>
      </Reveal>

      {/* Filters */}
      <Reveal as="div" delay={0.12} y={9}>
      <Card sx={{ p: 3, borderRadius: 3 }}>
        <Stack direction="row" spacing={2} alignItems="center" mb={2}>
          <Filter size={18} color={brandTeal} />
          <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>Filters</Typography>
        </Stack>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField fullWidth size="small" label="From Date" type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }} />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField fullWidth size="small" label="To Date" type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }} />
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <TextField select fullWidth size="small" label="Sections (optional)" value={selectedSections} onChange={(e) => { const v = e.target.value; setSelectedSections(typeof v === 'string' ? v.split(',') : v) }}
              SelectProps={{ multiple: true, renderValue: (sel) => (sel as string[]).length === 0 ? 'All Sections' : `${(sel as string[]).length} selected` }}>
              {sections?.map((s: any) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, sm: 4 }}>
            <Button fullWidth variant="contained" startIcon={loading ? <CircularProgress size={16} /> : <RefreshCw size={16} />} onClick={handleGenerate} disabled={loading}
              sx={{ borderRadius: 3, height: 40, bgcolor: brandTeal, '&:hover': { bgcolor: '#0f766e' } }}>
              {loading ? 'Generating...' : 'Generate Report'}
            </Button>
          </Grid>
        </Grid>
      </Card>
      </Reveal>

      {error && <Alert severity="error">{error}</Alert>}

      {/* Department Overview */}
      <Reveal as="div" delay={0.19} y={9}>
      <Card sx={{ borderRadius: 3 }}>
        <Box sx={{ p: 3, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Typography variant="h6" sx={{ fontWeight: 700 }}>Department Overview</Typography>
        </Box>
        <TableContainer>
          <Table>
            <TableHead>
              <TableRow sx={{ bgcolor: headerBg }}>
                <TableCell sx={{ fontWeight: 700 }}>Department</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Students</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Faculty</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Attendance</TableCell>
                <TableCell align="right" sx={{ fontWeight: 700 }}>Defaulters</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {deptData.length === 0 ? (
                <TableRow><TableCell colSpan={5} align="center" sx={{ py: 6, color: 'text.secondary' }}>No department data available.</TableCell></TableRow>
              ) : deptData.map((d) => (
                <TableRow key={d.name} hover>
                  <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{d.name}</Typography></TableCell>
                  <TableCell align="right">{d.students}</TableCell>
                  <TableCell align="right">{d.faculty}</TableCell>
                  <TableCell align="right">
                    <Chip label={`${d.attendance.toFixed(1)}%`} size="small" color={d.attendance >= 75 ? 'success' : d.attendance >= 50 ? 'warning' : 'error'} variant="outlined" />
                  </TableCell>
                  <TableCell align="right">
                    <Chip label={d.defaulters} size="small" color={d.defaulters > 0 ? 'error' : 'success'} variant="outlined" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
      </Reveal>

      {/* Generated Report */}
      <Reveal as="div" delay={0.26} y={9}>
      {summary && (
        <Card sx={{ borderRadius: 3 }}>
          <Box sx={{ p: 3, borderBottom: '1px solid', borderColor: 'divider', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box>
              <Typography variant="h6" sx={{ fontWeight: 700 }}>Attendance Summary</Typography>
              <Typography variant="caption" color="text.secondary">{summary.date} &bull; {summary.total_present}/{summary.total_students} present ({summary.overall_percentage.toFixed(1)}%)</Typography>
            </Box>
            <Chip label={`${summary.overall_percentage.toFixed(1)}%`} size="medium" color={summary.overall_percentage >= 75 ? 'success' : summary.overall_percentage >= 50 ? 'warning' : 'error'} sx={{ fontWeight: 700 }} />
          </Box>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow sx={{ bgcolor: headerBg }}>
                  <TableCell sx={{ fontWeight: 700 }}>Section</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Students</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Present</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Absent</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>%</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700 }}>Sessions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {summary.sections.map((s) => (
                  <TableRow key={s.section_id} hover>
                    <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{s.section_name}</Typography></TableCell>
                    <TableCell align="right">{s.total_students}</TableCell>
                    <TableCell align="right" sx={{ color: 'success.main' }}>{s.present}</TableCell>
                    <TableCell align="right" sx={{ color: 'error.main' }}>{s.absent}</TableCell>
                    <TableCell align="right">
                      <Chip label={`${s.percentage.toFixed(1)}%`} size="small" color={s.percentage >= 75 ? 'success' : s.percentage >= 50 ? 'warning' : 'error'} variant="outlined" />
                    </TableCell>
                    <TableCell align="right">{s.sessions_count}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Card>
      )}
      </Reveal>

      <Snackbar open={snackbar.open} autoHideDuration={3000} onClose={() => setSnackbar((s) => ({ ...s, open: false }))}>
        <Alert severity={snackbar.severity} variant="filled">{snackbar.message}</Alert>
      </Snackbar>
    </Box>
  )
}

export default CollegeReports
