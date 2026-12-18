import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react'
import {
  Box, Typography, Card, CardContent, Button, Stack,
  CircularProgress, Alert, Chip, Divider, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, Radio, RadioGroup, FormControl,
  FormControlLabel, alpha,
  IconButton, Tooltip, useTheme, Dialog,
  Tabs, Tab
} from '@mui/material'
import {
  Download, Eye, CheckCircle2,
  UserX, Copy, Check, Calendar, Filter, Plus,
  FileText, Table2
} from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import { Reveal } from '@shared/components/Reveal'
import { useVirtualizer } from '@tanstack/react-virtual'
import { useQuery } from '@tanstack/react-query'
import { DayPicker } from 'react-day-picker'
import 'react-day-picker/dist/style.css'
import { useHolidays, useSettings, type SectionRecord } from '../../../hooks/useApi'
import apiClient from '../../../config/apiClient'
import { generateAttendancePdf } from '@features/reports/utils/generatePdf'
import { generateDetailedAttendancePdf } from '@features/reports/utils/pdf/detailedPdf'
import { generateStyledExcel, generateMultiSectionExcel, type SectionExcelData } from '@features/reports/utils/excel/generateExcel'
import { useMeContext } from '@hooks/useMeContext'


interface DailySummary {
  date: string
  student_filter: string
  total_students: number
  total_present: number
  total_absent: number
  overall_percentage: number
  sections: {
    section_id: string
    section_name: string
    total_students: number
    present: number
    absent: number
    percentage: number
    sessions_count: number
    recorded: boolean
  }[]
}

interface StudentDetail {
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
  student_filter: string
  dates: string[]
  students: StudentDetail[]
}

const getDepartmentConfig = (name: string) => {
  const m = name.match(/(?:.*_)?([A-Z]+)_(\d)([A-E])$/)
  const dept = m ? m[1] : 'Other'
  return { label: dept }
}

const getShortSectionName = (name: string) => {
  // Strip year suffix (e.g., _2029, _2026)
  const stripped = name.replace(/_\d{4}$/, '')
  // Match: department Semester-Year (e.g., CSE-AIML II-A)
  const m = stripped.match(/([A-Z][A-Z0-9-]+)\s+(\d+)([A-E])$/i)
  if (m) return `${m[1]} ${m[2]}-${m[3].toUpperCase()}`
  // Fallback: department + last letter
  const m2 = stripped.match(/([A-Z][A-Z0-9_-]+)[_-]([A-E])$/i)
  if (m2) return `${m2[1]} ${m2[2].toUpperCase()}`
  return name
}

const getPctColor = (pct: number) => {
  if (pct >= 75) return '#10b981'
  if (pct >= 50) return '#f59e0b'
  return '#ef4444'
}

const toLocalDate = (d: Date) => {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}
const today = () => toLocalDate(new Date())

interface SectionExcelCardProps {
  sectionData: StudentDetailsResponse & { selectedSectionId: string }
  sectionName: string
  border: string
  headerBg: string
  brandTeal: string
  studentFilter: 'active' | 'detained' | 'all'
  institutionName?: string
}

const SectionExcelCard: React.FC<SectionExcelCardProps> = ({ sectionData, sectionName, border, headerBg, brandTeal, studentFilter, institutionName }) => (
  <Card sx={{ borderRadius: 2, boxShadow: 'none', border: `1px solid ${border}`, overflow: 'hidden' }}>
    <Box sx={{ px: 2, py: 1, borderBottom: `1px solid ${border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', bgcolor: alpha(brandTeal, 0.04) }}>
      <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.8rem', color: brandTeal }}>
        {sectionName}
      </Typography>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
        <Chip label={`${sectionData.students.length} students`} size="small"
          sx={{ height: 20, fontSize: '0.62rem', fontWeight: 600, bgcolor: alpha(brandTeal, 0.1), color: brandTeal, border: 'none', '& .MuiChip-label': { px: 0.75 } }} />
        <Tooltip title={`Download ${sectionData.selectedSectionId}`}>
          <IconButton size="small" onClick={() => {
            generateStyledExcel({ ...(sectionData as any), institution_name: institutionName ?? (sectionData as any).institution_name }, studentFilter).catch(console.error)
          }} sx={{ color: brandTeal, '&:hover': { bgcolor: alpha(brandTeal, 0.1) } }}>
            <Download size={14} />
          </IconButton>
        </Tooltip>
      </Box>
    </Box>
    <TableContainer sx={{ maxHeight: 400 }}>
      <Table stickyHeader size="small">
        <TableHead>
          <TableRow>
            <TableCell sx={{ fontWeight: 700, fontSize: '0.65rem', bgcolor: headerBg, color: 'text.secondary', width: 30, borderBottom: `2px solid ${alpha(brandTeal, 0.2)}` }}>#</TableCell>
            <TableCell sx={{ fontWeight: 700, fontSize: '0.65rem', bgcolor: headerBg, color: 'text.secondary', whiteSpace: 'nowrap', borderBottom: `2px solid ${alpha(brandTeal, 0.2)}` }}>Roll</TableCell>
            <TableCell sx={{ fontWeight: 700, fontSize: '0.65rem', bgcolor: headerBg, color: 'text.secondary', whiteSpace: 'nowrap', borderBottom: `2px solid ${alpha(brandTeal, 0.2)}` }}>Name</TableCell>
            {sectionData.dates.map((d) => (
              <TableCell key={d} sx={{ fontWeight: 700, fontSize: '0.62rem', bgcolor: headerBg, color: 'text.secondary', textAlign: 'center', minWidth: 30, p: 0.5, borderBottom: `2px solid ${alpha(brandTeal, 0.2)}` }}>
                {new Date(d + 'T00:00:00').getDate()}/{new Date(d + 'T00:00:00').getMonth() + 1}
              </TableCell>
            ))}
            <TableCell sx={{ fontWeight: 700, fontSize: '0.65rem', bgcolor: headerBg, color: 'text.secondary', textAlign: 'center', whiteSpace: 'nowrap', borderBottom: `2px solid ${alpha(brandTeal, 0.2)}` }}>Attended</TableCell>
            {sectionData.dates.length > 1 && (
              <TableCell sx={{ fontWeight: 700, fontSize: '0.65rem', bgcolor: headerBg, color: 'text.secondary', textAlign: 'center', borderBottom: `2px solid ${alpha(brandTeal, 0.2)}` }}>%</TableCell>
            )}
          </TableRow>
        </TableHead>
        <TableBody>
          {sectionData.students.map((s, idx) => (
            <TableRow key={s.roll} hover sx={{ '&:last-child td, &:last-child th': { border: 0 }, '&:hover': { bgcolor: alpha(brandTeal, 0.02) } }}>
              <TableCell sx={{ color: 'text.secondary', fontSize: '0.68rem', py: 0.75 }}>{idx + 1}</TableCell>
              <TableCell sx={{ fontWeight: 600, fontSize: '0.7rem', fontFamily: '"SF Mono", "Fira Code", monospace', whiteSpace: 'nowrap', py: 0.75 }}>{s.roll}</TableCell>
              <TableCell sx={{ fontWeight: 500, fontSize: '0.72rem', whiteSpace: 'nowrap', py: 0.75 }}>{s.name}</TableCell>
              {sectionData.dates.map((d) => (
                <TableCell key={d} sx={{ textAlign: 'center', p: 0.5, py: 0.75 }}>
                  {s.daily[d] === 'present' ? <Box sx={{ width: 20, height: 20, borderRadius: '50%', bgcolor: alpha('#10b981', 0.1), display: 'flex', alignItems: 'center', justifyContent: 'center', mx: 'auto' }}><CheckCircle2 size={12} color="#10b981" /></Box>
                    : s.daily[d] === 'absent' ? <Box sx={{ width: 20, height: 20, borderRadius: '50%', bgcolor: alpha('#ef4444', 0.1), display: 'flex', alignItems: 'center', justifyContent: 'center', mx: 'auto' }}><UserX size={12} color="#ef4444" /></Box>
                    : <Typography variant="caption" color="text.disabled" sx={{ fontSize: '0.65rem' }}>-</Typography>}
                </TableCell>
              ))}
              <TableCell sx={{ fontWeight: 700, fontSize: '0.7rem', textAlign: 'center', py: 0.75 }}>{s.present_days}</TableCell>
              {sectionData.dates.length > 1 && (
                <TableCell sx={{ fontWeight: 700, fontSize: '0.7rem', textAlign: 'center', color: getPctColor(s.percentage), py: 0.75 }}>{s.percentage}%</TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  </Card>
)

const FacultyReports: React.FC = () => {
  const { data: me } = useMeContext()
  const institutionName = me?.institution?.name
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  // Faculty's own sections (scoped) — same SectionRecord shape the admin
  // report screen consumes, so the UI is identical.
  const { data: apiSections } = useQuery<SectionRecord[]>({
    queryKey: ['faculty', 'report', 'sections'],
    queryFn: async () => {
      const { data } = await apiClient.get<
        { course_code: string; section_id: string; section_name: string; student_count?: number }[]
      >('/api/v1/faculty/reports/sections')
      return (data || []).map((s) => ({
        id: s.section_id,
        name: s.section_name,
        academic_year: '',
        semester: '',
        student_count: s.student_count || 0,
      }))
    },
  })
  const sections = apiSections || []
  const { data: settings } = useSettings()

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  const [selectedDates, setSelectedDates] = useState<Set<string>>(new Set([today()]))
  const [selectedSections, setSelectedSections] = useState<string[]>([])
  const [studentFilter, setStudentFilter] = useState<'active' | 'detained' | 'all'>('active')

  const [dailySummary, setDailySummary] = useState<DailySummary | null>(null)
  const [individualSummaries, setIndividualSummaries] = useState<DailySummary[]>([])
  const [studentDetails, setStudentDetails] = useState<StudentDetailsResponse | null>(null)
  const [loadingPreview, setLoadingPreview] = useState(false)
  const [loadingDetails, setLoadingDetails] = useState(false)
  const [downloading, setDownloading] = useState(false)
  const [error, setError] = useState('')
  const [allSectionDetails, setAllSectionDetails] = useState<(StudentDetailsResponse & { selectedSectionId: string })[]>([])
  const [loadingExcelDetails, setLoadingExcelDetails] = useState(false)
  const [previewSection, setPreviewSection] = useState<string>('')
  const [copiedId, setCopiedId] = useState<string | null>(null)

  const [selectedDeptTab, setSelectedDeptTab] = useState<string>('')
  const [generated, setGenerated] = useState(false)
  const [inlinePdfUrl, setInlinePdfUrl] = useState<string>('')
  const [reportType, setReportType] = useState<'summary' | 'detail'>('summary')
  const [previewFormat, setPreviewFormat] = useState<'pdf' | 'excel'>('pdf')

  const [dateAnchorEl, setDateAnchorEl] = useState<HTMLElement | null>(null)

  // ── Excel preview: windowed sections + scroll reveal ────────────────────────
  const scrollElRef = useRef<HTMLDivElement | null>(null)
  const [scrollReady, setScrollReady] = useState(false)
  const revealedIdsRef = useRef<Set<string>>(new Set())

  const excelPreviewActive = previewFormat === 'excel' && allSectionDetails.length > 0

  const virtualizer = useVirtualizer({
    count: excelPreviewActive ? allSectionDetails.length : 0,
    getScrollElement: () => scrollElRef.current,
    estimateSize: () => 320,
    overscan: 2,
    getItemKey: (index) => allSectionDetails[index]?.selectedSectionId ?? index,
  })

  useEffect(() => {
    revealedIdsRef.current.clear()
  }, [allSectionDetails])

  useEffect(() => {
    if (!excelPreviewActive) setScrollReady(false)
  }, [excelPreviewActive])

  // Convert selectedDates Set to sorted array of Date objects for DayPicker
  const selectedDatesArray = useMemo(() => {
    return Array.from(selectedDates).sort().map((d) => new Date(d + 'T00:00:00'))
  }, [selectedDates])

  // ── Holidays + Sundays ──────────────────────────────────────────────────────
  const currentYear = new Date().getFullYear()
  const { data: holidaysCurrentYear } = useHolidays(currentYear)
  const { data: holidaysPrevYear } = useHolidays(currentYear - 1)
  const { data: holidaysNextYear } = useHolidays(currentYear + 1)

  const holidayDates = useMemo(() => {
    const set = new Set<string>()
    for (const h of [...(holidaysPrevYear || []), ...(holidaysCurrentYear || []), ...(holidaysNextYear || [])]) {
      set.add(h.date)
    }
    return set
  }, [holidaysCurrentYear, holidaysPrevYear, holidaysNextYear])

  const isDisabledDate = useCallback((date: Date) => {
    // Disable future dates
    if (date > new Date()) return true
    // Disable Sundays (day 0)
    if (date.getDay() === 0) return true
    // Disable holidays
    if (holidayDates.has(toLocalDate(date))) return true
    // Disable today until cutoff time (default 09:30) — sessions may still be in progress
    const now = new Date()
    const isToday = toLocalDate(date) === toLocalDate(now)
    if (isToday) {
      const cutoffStr = (settings?.report_cutoff_time as string) || '09:30'
      const [cutoffH, cutoffM] = cutoffStr.split(':').map(Number)
      const cutoff = new Date(now)
      cutoff.setHours(cutoffH, cutoffM, 0, 0)
      if (now < cutoff) return true
    }
    return false
  }, [holidayDates, settings])

  // Group consecutive dates into ranges for display and API calls
  const groupedRanges = useMemo(() => {
    const sorted = Array.from(selectedDates).sort()
    if (sorted.length === 0) return []
    const ranges: { start: string; end: string; dates: string[] }[] = []
    let current = { start: sorted[0], end: sorted[0], dates: [sorted[0]] }
    for (let i = 1; i < sorted.length; i++) {
      const prev = new Date(sorted[i - 1] + 'T00:00:00')
      const curr = new Date(sorted[i] + 'T00:00:00')
      const diffDays = (curr.getTime() - prev.getTime()) / (1000 * 60 * 60 * 24)
      if (diffDays === 1) {
        current.end = sorted[i]
        current.dates.push(sorted[i])
      } else {
        ranges.push(current)
        current = { start: sorted[i], end: sorted[i], dates: [sorted[i]] }
      }
    }
    ranges.push(current)
    return ranges
  }, [selectedDates])

  // Format grouped ranges for display
  const formatDateRanges = () => {
    if (groupedRanges.length === 0) return 'No dates selected'
    return groupedRanges.map((r) => {
      if (r.start === r.end) {
        return formatDateDisplay(r.start)
      }
      return `${formatDateDisplay(r.start)} — ${formatDateDisplay(r.end)}`
    }).join(', ')
  }

  // Flatten all selected dates into a single sorted array for API calls
  const allSelectedDates = useMemo(() => {
    return Array.from(selectedDates).sort()
  }, [selectedDates])

  const handleOpenDatePicker = (e: React.MouseEvent<HTMLElement>) => {
    setDateAnchorEl(e.currentTarget)
  }

  const handleCloseDatePicker = () => {
    setDateAnchorEl(null)
  }

  const applyPreset = (daysBackStart: number, daysBackEnd: number) => {
    const now = new Date()
    const dates = new Set<string>()
    for (let i = daysBackStart; i >= daysBackEnd; i--) {
      const d = new Date(now)
      d.setDate(now.getDate() - i)
      if (!isDisabledDate(d)) {
        dates.add(toLocalDate(d))
      }
    }
    setSelectedDates(dates)
  }

  const applyMonthPreset = (monthsBack: number) => {
    const now = new Date()
    const start = new Date(now.getFullYear(), now.getMonth() - monthsBack, 1)
    const end = new Date(now.getFullYear(), now.getMonth() - monthsBack + 1, 0)
    const dates = new Set<string>()
    const cur = new Date(start)
    while (cur <= end) {
      if (!isDisabledDate(cur)) {
        dates.add(toLocalDate(cur))
      }
      cur.setDate(cur.getDate() + 1)
    }
    setSelectedDates(dates)
  }

  const clearDates = () => setSelectedDates(new Set())

  // Fetch daily-summary for each date and return both individual + merged
  const fetchAndMergeDailySummaries = async (dates: string[], filter: string): Promise<{ merged: DailySummary; individual: DailySummary[] }> => {
    const results = await Promise.all(
      dates.map((d) =>
        apiClient.get('/api/v1/faculty/reports/daily-summary', {
          params: { target_date: d, student_filter: filter },
        }).then((r) => r.data as DailySummary)
      )
    )

    // Filter to only selected sections for each individual result and recalculate totals
    const individual = results.map((res) => {
      const filteredSections = res.sections.filter((s) => selectedSections.includes(s.section_id))
      const totalStudents = filteredSections.reduce((s, x) => s + x.total_students, 0)
      const totalPresent = filteredSections.reduce((s, x) => s + x.present, 0)
      return {
        ...res,
        sections: filteredSections,
        total_students: totalStudents,
        total_present: totalPresent,
        total_absent: totalStudents - totalPresent,
        overall_percentage: totalStudents > 0 ? (totalPresent / totalStudents) * 100 : 0,
      }
    })

    // Merge all dates into one summary
    const merged = { ...results[results.length - 1] }
    merged.date = `${dates[0]}_to_${dates[dates.length - 1]}`

    const sectionMap = new Map<string, DailySummary['sections'][0] & { days_counted: number; recorded_count: number }>()
    for (const res of results) {
      for (const sec of res.sections) {
        if (!selectedSections.includes(sec.section_id)) continue
        const existing = sectionMap.get(sec.section_id)
        if (existing) {
          // total_students is class size — keep it constant (take max)
          existing.total_students = Math.max(existing.total_students, sec.total_students)
          existing.present += sec.present
          existing.absent += sec.absent
          existing.sessions_count += sec.sessions_count
          existing.days_counted += 1
          if (sec.recorded !== false) existing.recorded_count += 1
        } else {
          sectionMap.set(sec.section_id, {
            ...sec,
            days_counted: 1,
            recorded_count: sec.recorded !== false ? 1 : 0,
          })
        }
      }
    }

    // Calculate percentage as average daily attendance rate
    // Use recorded_count (days with actual attendance data) instead of days_counted
    const totalRecordedDays = Array.from(sectionMap.values()).reduce((s, sec) => s + sec.recorded_count, 0)
    const avgRecordedDays = sectionMap.size > 0 ? Math.max(totalRecordedDays / sectionMap.size, 1) : 1

    merged.sections = Array.from(sectionMap.values()).map((sec) => {
      const { recorded_count, ...sectionData } = sec
      return {
        ...sectionData,
        recorded: recorded_count > 0,
        percentage: sec.total_students > 0 && recorded_count > 0
          ? (sec.present / sec.total_students / recorded_count) * 100
          : 0,
      }
    })

    merged.total_students = merged.sections.reduce((s, x) => s + x.total_students, 0)
    merged.total_present = merged.sections.reduce((s, x) => s + x.present, 0)
    merged.total_absent = merged.sections.reduce((s, x) => s + x.absent, 0)
    // Use only dates with recorded sessions (not all selected dates) to avoid diluting the percentage
    merged.overall_percentage = merged.total_students > 0
      ? (merged.total_present / merged.total_students / avgRecordedDays) * 100
      : 0

    return { merged, individual }
  }

  useEffect(() => { setGenerated(false) }, [selectedDates, selectedSections, studentFilter, reportType])

  const departmentGroups = useMemo(() => {
    const groups: Record<string, SectionRecord[]> = {}
    ;(sections || []).forEach((s) => {
      const config = getDepartmentConfig(s.name)
      groups[config.label] = groups[config.label] || []
      groups[config.label].push(s)
    })
    return groups
  }, [sections])

  const sortedDepartments = useMemo(() => {
    return Object.keys(departmentGroups).sort((a, b) => {
      if (a === 'Other') return 1
      if (b === 'Other') return -1
      return a.localeCompare(b)
    })
  }, [departmentGroups])

  const toggleSection = (id: string) => {
    setSelectedSections((prev) => prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id])
  }

  const toggleDepartment = (dept: string) => {
    const ids = (departmentGroups[dept] || []).map((s) => s.id)
    const allSelected = ids.every((id) => selectedSections.includes(id))
    setSelectedSections((prev) =>
      allSelected ? prev.filter((id) => !ids.includes(id)) : [...new Set([...prev, ...ids])]
    )
  }

  const loadStudentDetailsFor = async (sectionId: string) => {
    setPreviewSection(sectionId)
    setLoadingDetails(true)
    try {
      // Use the full range of selected dates for student details
      const sorted = allSelectedDates
      const startDate = sorted[0]
      const endDate = sorted[sorted.length - 1]
      const res = await apiClient.get('/api/v1/faculty/reports/student-details', {
        params: { section_id: sectionId, start_date: startDate, end_date: endDate, student_filter: studentFilter },
      })
      setStudentDetails(res.data)
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load student details')
    } finally {
      setLoadingDetails(false)
    }
  }

  const loadAllSectionDetails = useCallback(async () => {
    if (selectedSections.length === 0 || allSelectedDates.length === 0) return
    setLoadingExcelDetails(true)
    try {
      const sorted = allSelectedDates
      const startDate = sorted[0]
      const endDate = sorted[sorted.length - 1]
      const results = await Promise.all(
        selectedSections.map(async (sectionId) => {
          const res = await apiClient.get('/api/v1/faculty/reports/student-details', {
            params: { section_id: sectionId, start_date: startDate, end_date: endDate, student_filter: studentFilter },
          })
          return { ...res.data as StudentDetailsResponse, selectedSectionId: sectionId }
        }),
      )
      setAllSectionDetails(results)
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Failed to load student details')
    } finally {
      setLoadingExcelDetails(false)
    }
  }, [selectedSections, allSelectedDates, studentFilter])

  useEffect(() => {
    if (generated && previewFormat === 'excel') {
      loadAllSectionDetails()
    }
  }, [generated, previewFormat, loadAllSectionDetails])

  const loadPreview = useCallback(async () => {
    if (selectedSections.length === 0) { setError('Select at least one section'); return }
    if (allSelectedDates.length === 0) { setError('Select at least one date'); return }
    setLoadingPreview(true)
    setError('')
    setStudentDetails(null)
    setAllSectionDetails([])
    setPreviewSection('')
    setInlinePdfUrl('')
    try {
      // Fetch daily-summary for each selected date and merge
      if (allSelectedDates.length > 90) {
        setError('Maximum 90 dates allowed for summary reports.')
        setLoadingPreview(false)
        return
      }
      const { merged, individual } = await fetchAndMergeDailySummaries(allSelectedDates, studentFilter)
      setDailySummary(merged)
      setIndividualSummaries(individual)
      setGenerated(true)
      // Generate inline PDF preview
      try {
        const pdfUrl = await generateAttendancePdf(individual, { preview: true })
        if (pdfUrl) setInlinePdfUrl(pdfUrl)
      } catch { /* non-fatal */ }
      if (reportType === 'detail') {
        loadStudentDetailsFor(selectedSections[0])
      }
    } catch (err: any) {
      setError(err.response?.data?.detail || err.message || 'Failed to load data')
    } finally {
      setLoadingPreview(false)
    }
  }, [selectedSections, allSelectedDates, studentFilter, reportType])

  const handleDownload = async () => {
    if (groupedRanges.length === 0) { setError('Select at least one date'); return }
    setDownloading(true)
    setError('')
    try {
      const sorted = allSelectedDates
      const startDate = sorted[0]
      const endDate = sorted[sorted.length - 1]

      // Fetch student details for each selected section
      const sectionDetails = await Promise.all(
        selectedSections.map(async (sectionId) => {
          const res = await apiClient.get('/api/v1/faculty/reports/student-details', {
            params: { section_id: sectionId, start_date: startDate, end_date: endDate, student_filter: studentFilter },
          })
          return { ...(res.data as SectionExcelData), institution_name: institutionName }
        }),
      )

      if (sectionDetails.length === 1) {
        await generateStyledExcel(sectionDetails[0], studentFilter)
      } else {
        await generateMultiSectionExcel(sectionDetails, studentFilter)
      }
    } catch (err: any) {
      console.error('[Excel Export]', err)
      setError(err.response?.data?.detail || err.message || 'Failed to generate Excel')
    } finally { setDownloading(false) }
  }

  const getCopyText = () => {
    if (individualSummaries.length === 0) return ''
    const dateStr = formatDateRanges()

    if (individualSummaries.length === 1) {
      // Single date — simple format
      const day = individualSummaries[0]
      const filtered = day.sections.filter((s) => selectedSections.includes(s.section_id))
      if (filtered.length === 0) return ''
      const lines = filtered.map((s) => s.recorded === false
        ? `${getShortSectionName(s.section_name)} - Not Recorded`
        : `${getShortSectionName(s.section_name)} - ${s.present}/${s.total_students} (${s.percentage.toFixed(1)}%)`
      )
      const recorded = filtered.filter((s) => s.recorded !== false)
      const tp = recorded.reduce((s, x) => s + x.present, 0)
      const ts = recorded.reduce((s, x) => s + x.total_students, 0)
      const pct = ts > 0 ? ((tp / ts) * 100).toFixed(1) : '0'
      return `Attendance Report\n\n*Date: ${dateStr}*\n\n${lines.join('\n')}\n\n*Total: ${tp}/${ts} (${pct}%)*`
    }

    // Multiple dates — per-day breakdown
    const lines: string[] = []
    lines.push(`Attendance Report (${individualSummaries.length} days)`)
    lines.push('')
    lines.push(`*Date Range: ${dateStr}*`)
    lines.push('')

    let grandPresent = 0
    let grandTotal = 0

    for (const day of individualSummaries) {
      const filtered = day.sections.filter((s) => selectedSections.includes(s.section_id))
      const recorded = filtered.filter((s) => s.recorded !== false)
      const dayPresent = recorded.reduce((s, x) => s + x.present, 0)
      const dayTotal = recorded.reduce((s, x) => s + x.total_students, 0)
      grandPresent += dayPresent
      grandTotal += dayTotal

      const dayDate = formatDateDisplay(day.date)
      lines.push(`📅 *${dayDate}*`)
      for (const s of filtered) {
        const notRec = s.recorded === false
        if (notRec) {
          lines.push(`  ${getShortSectionName(s.section_name)} - Not Recorded`)
        } else {
          lines.push(`  ${getShortSectionName(s.section_name)} - ${s.present}/${s.total_students} (${s.percentage.toFixed(1)}%)`)
        }
      }
      const dayPct = dayTotal > 0 ? ((dayPresent / dayTotal) * 100).toFixed(1) : '0'
      lines.push(`  *Day Total: ${dayPresent}/${dayTotal} (${dayPct}%)*`)
      lines.push('')
    }

    // Overall = sum(present) / sum(enrolled) across recorded days (matches the PDF summary header).
    const avgPct = grandTotal > 0 ? ((grandPresent / grandTotal) * 100).toFixed(1) : '0'
    lines.push(`*Overall Average: ${avgPct}% (across ${individualSummaries.length} days)*`)
    return lines.join('\n')
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(getCopyText()).then(() => {
      setCopiedId('summary')
      setTimeout(() => setCopiedId(null), 2000)
    }).catch(() => setError('Failed to copy'))
  }

  const filteredSections = useMemo(() => {
    if (!dailySummary) return []
    return dailySummary.sections.filter((s) => selectedSections.includes(s.section_id))
  }, [dailySummary, selectedSections])

  const filteredTotal = useMemo(() => {
    // Aggregate across the selected days, counting only sections with recorded
    // attendance so unrecorded days never dilute the rate. Matches the PDF
    // summary's grandOverallPct: sum(present) / sum(enrolled) over the days.
    let present = 0
    let total = 0
    for (const day of individualSummaries) {
      const recorded = day.sections.filter(
        (s) => selectedSections.includes(s.section_id) && s.recorded !== false,
      )
      present += recorded.reduce((s, x) => s + x.present, 0)
      total += recorded.reduce((s, x) => s + x.total_students, 0)
    }
    const days = Math.max(individualSummaries.length, 1)
    const pct = total > 0 ? ((present / total) * 100).toFixed(1) : '0'
    return { present, total, pct, days }
  }, [individualSummaries, selectedSections])

  const formatDateDisplay = (d: string) => {
    return new Date(d + 'T00:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
  }

  // Build the detailed dossier payload from the fetched student details
  const buildDetailedData = useCallback(() => {
    if (!studentDetails) return null
    const d = studentDetails as any
    const { section_id, section_name, dates, students, student_filter } = d
    return {
      department: section_name || 'Faculty Attendance Report',
      dates,
      studentFilter: student_filter || studentFilter,
      sections: [{
        sectionId: section_id,
        sectionName: section_name || section_id,
        dates,
        students: (students || []).map((s: any, i: number) => ({
          sNo: i + 1,
          rollNumber: s.roll,
          studentName: s.name,
          attendanceByDate: s.daily || {},
          totalPresent: s.present_days,
          totalClasses: s.total_days,
          percentage: s.percentage,
        })),
        overallStats: {
          totalStudents: (students || []).length,
          averagePercentage: (students || []).reduce((a: number, s: any) => a + (s.percentage || 0), 0) / Math.max(1, (students || []).length),
          eligibleCount: (students || []).filter((s: any) => s.percentage >= 75).length,
          condonationCount: (students || []).filter((s: any) => s.percentage >= 65 && s.percentage < 75).length,
          detainedCount: (students || []).filter((s: any) => s.percentage < 65).length,
        },
      }],
    }
  }, [studentDetails, studentFilter])

  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      {/* ── Page Header ──────────────────────────────────────────────── */}
      <Reveal as="div" delay={0.05} y={9}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>
            Academic Attendance Reports
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontSize: '0.84rem' }}>
            Generate section breakdowns, student-level histories, and institutional attendance exports.
          </Typography>
        </Box>
      </Box>
      </Reveal>

      <AnimatePresence>
        {error && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
            <Alert severity="error" sx={{ borderRadius: 2, fontSize: '0.82rem' }} onClose={() => setError('')}>
              {error}
            </Alert>
          </motion.div>
        )}
      </AnimatePresence>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: generated ? '400px 1fr' : '320px 1fr' }, gap: generated ? 2 : 3, transition: 'all 0.35s cubic-bezier(0.4, 0, 0.2, 1)' }}>
        {/* Left Column: Filter Controls */}
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
          {!generated ? (
            <>
          <Card
            sx={{
              p: 2.5,
              borderRadius: 2.5,
              boxShadow: 'none',
              border: '1px solid',
              borderColor: border,
              bgcolor: isDark ? '#121212' : '#ffffff'
            }}
          >
            <Typography variant="subtitle2" sx={{ fontWeight: 600, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}>
              <Filter size={15} color={brandTeal} />
              Report Parameters
            </Typography>

            <Stack spacing={2.5}>
              <Box>
                <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', display: 'block', mb: 1, fontSize: '0.72rem', letterSpacing: '0.04em' }}>
                  SELECT DATES
                </Typography>
                <Box
                  onClick={handleOpenDatePicker}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    cursor: 'pointer',
                    border: '1px solid',
                    borderColor: border,
                    borderRadius: 2,
                    p: 1,
                    px: 1.5,
                    bgcolor: isDark ? '#18181b' : '#f8fafc',
                    transition: 'border-color 0.15s ease',
                    '&:hover': { borderColor: brandTeal }
                  }}
                >
                  <Calendar size={15} color={brandTeal} />
                  <Typography sx={{ ml: 1, fontSize: '0.82rem', fontWeight: 500, color: 'text.primary', flex: 1, textAlign: 'center', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {selectedDates.size === 0 ? 'Select dates...' : `${selectedDates.size} day${selectedDates.size > 1 ? 's' : ''} selected`}
                  </Typography>
                  <Chip label={selectedDates.size} size="small"
                    sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600, bgcolor: alpha(brandTeal, 0.12), color: brandTeal, border: 'none', '& .MuiChip-label': { px: 0.75 } }} />
                </Box>

                <Dialog
                  open={Boolean(dateAnchorEl)}
                  onClose={handleCloseDatePicker}
                  maxWidth="md"
                  PaperProps={{
                    sx: {
                      borderRadius: 2.5,
                      border: '1px solid',
                      borderColor: border,
                      bgcolor: isDark ? '#121212' : '#ffffff',
                      overflow: 'hidden'
                    }
                  }}
                >
                  <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' } }}>
                    {/* Presets Sidebar */}
                    <Box
                      sx={{
                        width: { xs: '100%', sm: 160 },
                        borderRight: { sm: '1px solid' },
                        borderBottom: { xs: '1px solid', sm: 'none' },
                        borderColor: border,
                        p: 2,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 0.5,
                        bgcolor: headerBg
                      }}
                    >
                      <Button variant="text" size="small" onClick={() => { const d = new Date(); if (!isDisabledDate(d)) setSelectedDates(new Set([today()])) }} sx={{ justifyContent: 'flex-start', color: 'text.secondary', fontWeight: 500, textTransform: 'none', fontSize: '0.8rem' }}>Today</Button>
                      <Button variant="text" size="small" onClick={() => applyPreset(1, 1)} sx={{ justifyContent: 'flex-start', color: 'text.secondary', fontWeight: 500, textTransform: 'none', fontSize: '0.8rem' }}>Yesterday</Button>
                      <Button variant="text" size="small" onClick={() => applyPreset(6, 0)} sx={{ justifyContent: 'flex-start', color: 'text.secondary', fontWeight: 500, textTransform: 'none', fontSize: '0.8rem' }}>Last 7 days</Button>
                      <Button variant="text" size="small" onClick={() => applyPreset(29, 0)} sx={{ justifyContent: 'flex-start', color: 'text.secondary', fontWeight: 500, textTransform: 'none', fontSize: '0.8rem' }}>Last 30 days</Button>
                      <Button variant="text" size="small" onClick={() => applyMonthPreset(0)} sx={{ justifyContent: 'flex-start', color: 'text.secondary', fontWeight: 500, textTransform: 'none', fontSize: '0.8rem' }}>This month</Button>
                      <Button variant="text" size="small" onClick={() => applyMonthPreset(1)} sx={{ justifyContent: 'flex-start', color: 'text.secondary', fontWeight: 500, textTransform: 'none', fontSize: '0.8rem' }}>Last month</Button>
                      <Button variant="text" size="small" onClick={clearDates} sx={{ justifyContent: 'flex-start', color: '#ef4444', fontWeight: 500, textTransform: 'none', fontSize: '0.8rem' }}>Clear All</Button>
                    </Box>

                    {/* Calendar */}
                    <Box
                      sx={{
                        p: 2.5,
                        display: 'flex',
                        justifyContent: 'center',
                        '& .rdp': {
                          '--rdp-accent-color': '#10b981 !important',
                          '--rdp-background-color': 'transparent !important',
                          '--rdp-accent-color-dark': '#059669 !important',
                          '--rdp-selected-color': '#ffffff !important',
                          '--rdp-range_start-color': '#ffffff !important',
                          '--rdp-range_end-color': '#ffffff !important',
                          '--rdp-range_start-background': 'transparent !important',
                          '--rdp-range_end-background': 'transparent !important',
                          '--rdp-range_middle-background-color': isDark ? 'rgba(16, 185, 129, 0.2)' : '#d1fae5',
                          '--rdp-range_middle-color': isDark ? '#a7f3d0' : '#065f46',
                          color: 'text.primary',
                          margin: 0
                        },
                        '& .rdp-button': {
                          border: 'none !important',
                          outline: 'none !important'
                        },
                        // Start Day Cell & Button
                        '& td.rdp-day_range_start': {
                          background: isDark
                            ? 'linear-gradient(to right, transparent 50%, rgba(16, 185, 129, 0.2) 50%) !important'
                            : 'linear-gradient(to right, transparent 50%, #d1fae5 50%) !important',
                          borderRadius: '0 !important'
                        },
                        '& .rdp-day_range_start .rdp-button, & td.rdp-day_range_start button': {
                          backgroundColor: '#10b981 !important',
                          background: '#10b981 !important',
                          color: '#ffffff !important',
                          fontWeight: '700 !important',
                          borderRadius: '50% !important',
                          width: '36px !important',
                          height: '36px !important',
                          minWidth: '36px !important',
                          margin: 'auto !important',
                          display: 'flex !important',
                          alignItems: 'center !important',
                          justifyContent: 'center !important',
                          zIndex: 2,
                          position: 'relative'
                        },
                        // End Day Cell & Button
                        '& td.rdp-day_range_end': {
                          background: isDark
                            ? 'linear-gradient(to left, transparent 50%, rgba(16, 185, 129, 0.2) 50%) !important'
                            : 'linear-gradient(to left, transparent 50%, #d1fae5 50%) !important',
                          borderRadius: '0 !important'
                        },
                        '& .rdp-day_range_end .rdp-button, & td.rdp-day_range_end button': {
                          backgroundColor: '#10b981 !important',
                          background: '#10b981 !important',
                          color: '#ffffff !important',
                          fontWeight: '700 !important',
                          borderRadius: '50% !important',
                          width: '36px !important',
                          height: '36px !important',
                          minWidth: '36px !important',
                          margin: 'auto !important',
                          display: 'flex !important',
                          alignItems: 'center !important',
                          justifyContent: 'center !important',
                          zIndex: 2,
                          position: 'relative'
                        },
                        // In-between Range Track
                        '& td.rdp-day_range_middle, & .rdp-day_range_middle': {
                          backgroundColor: isDark ? 'rgba(16, 185, 129, 0.2) !important' : '#d1fae5 !important',
                          background: isDark ? 'rgba(16, 185, 129, 0.2) !important' : '#d1fae5 !important',
                          borderRadius: '0 !important'
                        },
                        '& .rdp-day_range_middle .rdp-button, & td.rdp-day_range_middle button': {
                          backgroundColor: 'transparent !important',
                          background: 'transparent !important',
                          color: isDark ? '#a7f3d0 !important' : '#065f46 !important',
                          fontWeight: '600 !important',
                          borderRadius: '0 !important'
                        },
                        // Single selected day (start === end)
                        '& .rdp-day_selected:not(.rdp-day_range_middle):not(.rdp-day_range_start):not(.rdp-day_range_end) .rdp-button, & td.rdp-day_selected:not(.rdp-day_range_middle):not(.rdp-day_range_start):not(.rdp-day_range_end) button': {
                          backgroundColor: '#10b981 !important',
                          background: '#10b981 !important',
                          color: '#ffffff !important',
                          fontWeight: '700 !important',
                          borderRadius: '50% !important'
                        },
                        '& .rdp-button:hover:not(.rdp-day_selected):not(.rdp-day_range_start):not(.rdp-day_range_end)': {
                          backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15) !important' : 'rgba(16, 185, 129, 0.1) !important',
                          borderRadius: '50% !important'
                        },
                        '& .rdp-head_cell': {
                          color: 'text.secondary',
                          fontWeight: 500,
                          fontSize: '0.8rem'
                        }
                      }}
                    >
                      <DayPicker
                        mode="multiple"
                        selected={selectedDatesArray}
                        onSelect={(days) => {
                          if (!days) {
                            setSelectedDates(new Set())
                          } else {
                            setSelectedDates(new Set(days.map((d) => toLocalDate(d))))
                          }
                        }}
                        disabled={isDisabledDate}
                      />
                    </Box>
                  </Box>
                  <Box sx={{ display: 'flex', justifyContent: 'flex-end', px: 2, py: 1.5, borderTop: '1px solid', borderColor: border }}>
                    <Button onClick={handleCloseDatePicker} variant="contained" size="small" sx={{ borderRadius: 2, fontWeight: 500, textTransform: 'none', bgcolor: brandTeal, px: 2.5 }}>
                      Done ({selectedDates.size} day{selectedDates.size !== 1 ? 's' : ''})
                    </Button>
                  </Box>
                </Dialog>
              </Box>

              <Divider sx={{ borderColor: border }} />

              <Box>
                <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', display: 'block', mb: 1, fontSize: '0.72rem', letterSpacing: '0.04em' }}>
                  STUDENT COHORT
                </Typography>
                <FormControl component="fieldset">
                  <RadioGroup value={studentFilter} onChange={(e) => setStudentFilter(e.target.value as any)}>
                    <FormControlLabel value="active" control={<Radio size="small" sx={{ color: border, '&.Mui-checked': { color: brandTeal } }} />} label={<Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.82rem' }}>Active Students Only</Typography>} />
                    <FormControlLabel value="detained" control={<Radio size="small" sx={{ color: border, '&.Mui-checked': { color: brandTeal } }} />} label={<Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.82rem' }}>Detained Cohort Only</Typography>} />
                    <FormControlLabel value="all" control={<Radio size="small" sx={{ color: border, '&.Mui-checked': { color: brandTeal } }} />} label={<Typography variant="body2" sx={{ fontWeight: 500, fontSize: '0.82rem' }}>All Enrolled Students</Typography>} />
                  </RadioGroup>
                </FormControl>
              </Box>
            </Stack>
          </Card>

          <Button
            variant="contained"
            size="medium"
            onClick={loadPreview}
            disabled={selectedSections.length === 0 || loadingPreview}
            startIcon={loadingPreview ? <CircularProgress size={15} color="inherit" /> : <Eye size={15} />}
            sx={{
              borderRadius: 2,
              py: 1.2,
              fontWeight: 500,
              fontSize: '0.84rem',
              bgcolor: brandTeal,
              '&:hover': { bgcolor: '#0f766e' }
            }}
          >
            {loadingPreview ? 'Generating...' : `Generate Report`}
          </Button>
            </>
          ) : (
            dailySummary ? (
            <Card
              component={motion.div}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3 }}
              sx={{ p: 0, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', overflow: 'hidden' }}
            >
              <Box sx={{ px: 2.5, pt: 2, pb: 1.5, borderBottom: `1px solid ${border}`, display: 'flex', alignItems: 'center', justifyContent: 'space-between', bgcolor: isDark ? alpha('#fff', 0.02) : alpha(brandTeal, 0.03) }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Box sx={{ width: 30, height: 30, borderRadius: 1.5, bgcolor: alpha(brandTeal, 0.12), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                    <CheckCircle2 size={16} color={brandTeal} />
                  </Box>
                  <Box>
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.85rem' }}>Attendance Summary</Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
                      {formatDateRanges()}
                    </Typography>
                  </Box>
                </Box>
                <Button size="small" onClick={() => setGenerated(false)} sx={{ fontSize: '0.7rem', textTransform: 'none', color: brandTeal, fontWeight: 600, minWidth: 0 }}>
                  Edit
                </Button>
              </Box>

              <Box sx={{ p: 2, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                {/* Filter pills */}
                <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap' }}>
                  <Chip size="small" label={formatDateRanges()}
                    sx={{ height: 22, fontSize: '0.65rem', fontWeight: 600, bgcolor: alpha(brandTeal, 0.08), color: brandTeal, '& .MuiChip-label': { px: 0.75 } }} />
                  <Chip size="small" label={studentFilter === 'active' ? 'Active' : studentFilter === 'detained' ? 'Detained' : 'All'}
                    sx={{ height: 22, fontSize: '0.65rem', fontWeight: 600, bgcolor: alpha('#6366f1', 0.08), color: '#6366f1', '& .MuiChip-label': { px: 0.75 } }} />
                  <Chip size="small" label={`${selectedSections.length} sections`}
                    sx={{ height: 22, fontSize: '0.65rem', fontWeight: 600, bgcolor: alpha('#f59e0b', 0.08), color: '#f59e0b', '& .MuiChip-label': { px: 0.75 } }} />
                </Box>

                {filteredSections.length === 0 ? (
                  <Alert severity="info" sx={{ borderRadius: 2, fontSize: '0.78rem' }}>No attendance data found.</Alert>
                ) : (
                  <>
                    {/* Section cards */}
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 1 }}>
                      {filteredSections.map((sec) => {
                        const isSelected = previewSection === sec.section_id
                        return (
                          <Box key={sec.section_id} onClick={() => reportType === 'detail' && loadStudentDetailsFor(sec.section_id)}
                            sx={{
                              p: 1.25, borderRadius: 1.5, cursor: 'pointer', position: 'relative', overflow: 'hidden',
                              bgcolor: isSelected ? alpha(brandTeal, 0.06) : (isDark ? '#1a1a1a' : '#fafafa'),
                              border: '1.5px solid', borderColor: isSelected ? brandTeal : alpha('#000', 0.06),
                              transition: 'all 0.2s ease',
                              '&:hover': { borderColor: brandTeal, transform: 'translateY(-1px)', boxShadow: `0 4px 12px ${alpha(brandTeal, 0.08)}` },
                            }}>
                            {isSelected && <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2.5, bgcolor: brandTeal }} />}
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 0.5 }}>
                              <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.82rem', color: isSelected ? brandTeal : 'text.primary' }}>
                                {sec.section_name}
                              </Typography>
                            </Box>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                              {sec.recorded === false ? (
                                <Typography variant="caption" sx={{ fontWeight: 500, fontSize: '0.68rem', color: 'text.secondary', fontStyle: 'italic' }}>
                                  Not Recorded
                                </Typography>
                              ) : (
                                <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.68rem', color: 'text.secondary' }}>
                                  {individualSummaries.length > 1
                                    ? `Avg ${Math.round(sec.present / Math.max(individualSummaries.length, 1))}/${sec.total_students}`
                                    : `${sec.present}/${sec.total_students}`
                                  }
                                </Typography>
                              )}
                            </Box>
                          </Box>
                        )
                      })}
                    </Box>

                    {/* Aggregate */}
                    <Box sx={{ p: 1.5, borderRadius: 1.5, bgcolor: isDark ? alpha('#fff', 0.03) : alpha(brandTeal, 0.04), border: `1px solid ${alpha(brandTeal, 0.15)}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Box>
                        <Typography variant="caption" sx={{ color: brandTeal, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '0.6rem' }}>Aggregate</Typography>
                        <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.8rem', mt: 0.1 }}>
                          {filteredTotal.days > 1
                            ? `Avg ${Math.round(filteredTotal.present / filteredTotal.days)}/day · ${filteredTotal.total} enrolled-days`
                            : `${filteredTotal.present} of ${filteredTotal.total} Present`
                          }
                        </Typography>
                      </Box>
                      <Typography sx={{ fontWeight: 800, fontSize: '1.3rem', color: getPctColor(parseFloat(filteredTotal.pct)) }}>
                        {filteredTotal.pct}%
                      </Typography>
                    </Box>

                    {/* Actions */}
                    <Box sx={{ display: 'flex', gap: 1 }}>
                      <Tooltip title={copiedId ? 'Copied!' : 'Copy Summary'}>
                        <IconButton size="small" onClick={handleCopy}
                          sx={{ width: 32, height: 32, borderRadius: 1.5, border: `1px solid ${border}`, color: 'text.secondary', '&:hover': { color: brandTeal, borderColor: brandTeal } }}>
                          {copiedId ? <Check size={14} color={brandTeal} /> : <Copy size={14} />}
                        </IconButton>
                      </Tooltip>
                      <Button variant={previewFormat === 'pdf' ? 'contained' : 'outlined'} size="small"
                        onClick={() => setPreviewFormat('pdf')}
                        sx={{ flex: 1, borderRadius: 1.5, py: 0.7, fontWeight: 600, fontSize: '0.76rem', textTransform: 'none',
                          bgcolor: previewFormat === 'pdf' ? brandTeal : 'transparent',
                          borderColor: brandTeal, color: previewFormat === 'pdf' ? '#fff' : brandTeal,
                          '&:hover': { bgcolor: previewFormat === 'pdf' ? '#0f766e' : alpha(brandTeal, 0.08) } }}>
                        PDF Report
                      </Button>
                      <Button variant={previewFormat === 'excel' ? 'contained' : 'outlined'} size="small"
                        onClick={() => setPreviewFormat('excel')}
                        sx={{ flex: 1, borderRadius: 1.5, py: 0.7, fontWeight: 600, fontSize: '0.76rem', textTransform: 'none',
                          bgcolor: previewFormat === 'excel' ? brandTeal : 'transparent',
                          borderColor: brandTeal, color: previewFormat === 'excel' ? '#fff' : brandTeal,
                          '&:hover': { bgcolor: previewFormat === 'excel' ? '#0f766e' : alpha(brandTeal, 0.08) } }}>
                        Excel
                      </Button>
                    </Box>
                    <Button
                      variant="contained" size="small"
                      disabled={downloading || selectedSections.length === 0}
                      onClick={() => {
                        if (previewFormat === 'pdf') {
                          generateAttendancePdf(individualSummaries).catch(console.error)
                        } else {
                          handleDownload()
                        }
                      }}
                      startIcon={downloading ? <CircularProgress size={14} color="inherit" /> : <Download size={14} />}
                      sx={{ mt: 1, borderRadius: 2, py: 1, fontWeight: 600, fontSize: '0.82rem', textTransform: 'none', bgcolor: brandTeal, '&:hover': { bgcolor: '#0f766e' }, '&:disabled': { opacity: 0.5 } }}
                    >
                      {downloading ? 'Generating...' : `Download ${previewFormat === 'pdf' ? 'PDF' : 'Excel'}`}
                    </Button>
                  </>
                )}
              </Box>
            </Card>
            ) : loadingPreview ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
                <CircularProgress size={32} />
              </Box>
            ) : (
              <Card sx={{ p: 0, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', overflow: 'hidden' }}>
                <Box sx={{ py: 8, textAlign: 'center' }}>
                  <Eye size={28} color="#94a3b8" style={{ margin: '0 auto 8px' }} />
                  <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.82rem' }}>Select sections and generate a report</Typography>
                </Box>
              </Card>
            )
            )}
        </Box>

        {/* Right Column */}
        {!generated ? (
        <Card
          sx={{
            borderRadius: 2.5,
            boxShadow: 'none',
            border: '1px solid',
            borderColor: border,
            bgcolor: isDark ? '#121212' : '#ffffff',
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          <CardContent sx={{ p: 2.5, flex: 1, display: 'flex', flexDirection: 'column' }}>
            {/* Report Type Selector */}
            <Box sx={{ mb: 2.5 }}>
              <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', display: 'block', mb: 1, fontSize: '0.72rem', letterSpacing: '0.04em' }}>
                REPORT TYPE
              </Typography>
              <Box sx={{ display: 'flex', gap: 1 }}>
                <Box onClick={() => setReportType('summary')}
                  sx={{
                    flex: 1, p: 1.2, borderRadius: 2, cursor: 'pointer', textAlign: 'center',
                    border: '1.5px solid', borderColor: reportType === 'summary' ? brandTeal : border,
                    bgcolor: reportType === 'summary' ? alpha(brandTeal, 0.06) : 'transparent',
                    transition: 'all 0.15s ease',
                    '&:hover': { borderColor: brandTeal }
                  }}>
                  <FileText size={16} color={reportType === 'summary' ? brandTeal : 'text.secondary'} style={{ margin: '0 auto 4px' }} />
                  <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.78rem', color: reportType === 'summary' ? brandTeal : 'text.secondary' }}>Summary</Typography>
                  <Typography variant="caption" sx={{ fontSize: '0.62rem', color: 'text.secondary' }}>Section-level overview</Typography>
                </Box>
                <Box onClick={() => setReportType('detail')}
                  sx={{
                    flex: 1, p: 1.2, borderRadius: 2, cursor: 'pointer', textAlign: 'center',
                    border: '1.5px solid', borderColor: reportType === 'detail' ? brandTeal : border,
                    bgcolor: reportType === 'detail' ? alpha(brandTeal, 0.06) : 'transparent',
                    transition: 'all 0.15s ease',
                    '&:hover': { borderColor: brandTeal }
                  }}>
                  <Table2 size={16} color={reportType === 'detail' ? brandTeal : 'text.secondary'} style={{ margin: '0 auto 4px' }} />
                  <Typography variant="body2" sx={{ fontWeight: 600, fontSize: '0.78rem', color: reportType === 'detail' ? brandTeal : 'text.secondary' }}>Detail</Typography>
                  <Typography variant="caption" sx={{ fontSize: '0.62rem', color: 'text.secondary' }}>Student-level records</Typography>
                </Box>
              </Box>
            </Box>

            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
              <Typography variant="subtitle2" sx={{ fontWeight: 600, display: 'flex', alignItems: 'center', gap: 1 }}>
                Target Sections
                <Chip label={`${selectedSections.length} selected`} size="small" sx={{ height: 20, fontSize: '0.68rem', fontWeight: 500, bgcolor: alpha(brandTeal, 0.12), color: brandTeal, border: 'none' }} />
              </Typography>
              <Stack direction="row" spacing={1}>
                <Button size="small" variant="text" onClick={() => setSelectedSections((sections || []).map((s) => s.id))} sx={{ fontSize: '0.74rem', textTransform: 'none', color: brandTeal }}>
                  Select All
                </Button>
                <Button size="small" variant="text" onClick={() => setSelectedSections([])} sx={{ fontSize: '0.74rem', textTransform: 'none', color: 'text.secondary' }}>
                  Clear
                </Button>
              </Stack>
            </Box>

            <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
              <Box sx={{ borderBottom: 1, borderColor: border, mb: 2 }}>
                <Tabs
                  value={selectedDeptTab && sortedDepartments.includes(selectedDeptTab) ? selectedDeptTab : (sortedDepartments[0] || false)}
                  onChange={(_, newValue) => setSelectedDeptTab(newValue)}
                  variant="scrollable"
                  scrollButtons="auto"
                  sx={{
                    minHeight: 36,
                    '& .MuiTab-root': { fontWeight: 500, fontSize: '0.8rem', textTransform: 'none', minWidth: 'auto', px: 2, py: 0.75, minHeight: 36 },
                    '& .Mui-selected': { color: brandTeal },
                    '& .MuiTabs-indicator': { backgroundColor: brandTeal, height: 2 }
                  }}
                >
                  {sortedDepartments.map(dept => (
                    <Tab key={dept} label={dept} value={dept} />
                  ))}
                </Tabs>
              </Box>

              <Box sx={{ flex: 1, overflowY: 'auto', pr: 1, maxHeight: 420 }}>
                {sortedDepartments
                  .filter(dept => dept === (selectedDeptTab && sortedDepartments.includes(selectedDeptTab) ? selectedDeptTab : sortedDepartments[0]))
                  .map((dept) => {
                    const secs = departmentGroups[dept] || []
                    const allSelected = secs.every((s) => selectedSections.includes(s.id))
                    return (
                      <Box key={dept} sx={{ mb: 2 }}>
                        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                          <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.04em', fontSize: '0.7rem' }}>
                            {dept} Cohorts
                          </Typography>
                          <Button size="small" onClick={() => toggleDepartment(dept)} sx={{ minWidth: 0, fontSize: '0.72rem', textTransform: 'none', color: brandTeal, p: 0 }}>
                            {allSelected ? 'Deselect All' : 'Select All'}
                          </Button>
                        </Box>
                        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(auto-fill, minmax(130px, 1fr))', sm: 'repeat(auto-fill, minmax(160px, 1fr))' }, gap: 1.25 }}>
                          {secs.map((s) => {
                            const isSelected = selectedSections.includes(s.id)
                            return (
                              <Box
                                key={s.id}
                                onClick={() => toggleSection(s.id)}
                                sx={{
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  p: 1.2,
                                  px: 1.5,
                                  borderRadius: 2,
                                  bgcolor: isSelected ? alpha(brandTeal, 0.08) : (isDark ? '#18181b' : '#f8fafc'),
                                  border: '1px solid',
                                  borderColor: isSelected ? brandTeal : border,
                                  cursor: 'pointer',
                                  transition: 'all 0.15s ease',
                                  '&:hover': { borderColor: brandTeal }
                                }}
                              >
                                <Box sx={{ minWidth: 0 }}>
                                  <Typography variant="body2" noWrap sx={{ fontWeight: 600, fontSize: '0.8rem', color: isSelected ? brandTeal : 'text.primary' }}>
                                    {s.name}
                                  </Typography>
                                  <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.68rem' }}>
                                    {s.student_count} students
                                  </Typography>
                                </Box>
                                <Box
                                  sx={{
                                    width: 20,
                                    height: 20,
                                    borderRadius: '50%',
                                    bgcolor: isSelected ? '#10b981' : (isDark ? alpha('#fff', 0.08) : alpha('#000', 0.06)),
                                    color: isSelected ? '#ffffff' : 'text.secondary',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    flexShrink: 0,
                                    transition: 'all 0.15s ease'
                                  }}
                                >
                                  {isSelected ? <Check size={12} strokeWidth={3} /> : <Plus size={12} strokeWidth={2} />}
                                </Box>
                              </Box>
                            )
                          })}
                        </Box>
                      </Box>
                    )
                  })}
              </Box>
            </Box>
          </CardContent>
        </Card>
        ) : (
          <Box
            component={motion.div}
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
            sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}
          >
            {loadingPreview && !dailySummary && (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
                <CircularProgress size={36} />
              </Box>
            )}
            {dailySummary && (
              <>
                {reportType === 'summary' ? (
                  <>
                    {/* Preview Content */}
                    <Card sx={{ p: 0, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
                      <Box sx={{ px: 2.5, py: 1.5, borderBottom: `1px solid ${border}`, display: 'flex', alignItems: 'center', gap: 1, bgcolor: isDark ? alpha('#fff', 0.02) : alpha(brandTeal, 0.03) }}>
                        {previewFormat === 'pdf' ? <FileText size={16} color={brandTeal} /> : <Table2 size={16} color={brandTeal} />}
                        <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.85rem' }}>
                          {previewFormat === 'pdf' ? 'PDF Report Preview' : 'Excel Export Preview'}
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem', ml: 'auto' }}>Summary</Typography>
                      </Box>

                      {previewFormat === 'pdf' ? (
                        inlinePdfUrl ? (
                          <iframe
                            src={inlinePdfUrl}
                            title="PDF Preview"
                            style={{ width: '100%', flex: 1, minHeight: 500, border: 'none', background: '#525659' }}
                          />
                        ) : (
                          <Box sx={{ p: 6, textAlign: 'center' }}>
                            <CircularProgress size={28} />
                            <Typography variant="body2" color="text.secondary" sx={{ mt: 2, fontSize: '0.82rem' }}>Generating PDF…</Typography>
                          </Box>
                        )
                      ) : (
                        loadingExcelDetails ? (
                          <Box sx={{ p: 6, textAlign: 'center' }}>
                            <CircularProgress size={28} />
                            <Typography variant="body2" color="text.secondary" sx={{ mt: 2, fontSize: '0.82rem' }}>Loading student details…</Typography>
                          </Box>
                        ) : allSectionDetails.length === 0 ? (
                          <Box sx={{ p: 6, textAlign: 'center' }}>
                            <Table2 size={32} color="#94a3b8" style={{ margin: '0 auto 12px' }} />
                            <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.82rem' }}>No student data available</Typography>
                          </Box>
                        ) : (
                          <Box
                            ref={(node: HTMLDivElement | null) => {
                              scrollElRef.current = node
                              if (node) setScrollReady(true)
                            }}
                            sx={{ overflow: 'auto', maxHeight: 560, p: 2 }}
                          >
                            {!scrollReady ? (
                              <Box sx={{ p: 6, textAlign: 'center' }}>
                                <CircularProgress size={28} />
                              </Box>
                            ) : (
                              <Box sx={{ position: 'relative', width: '100%', height: virtualizer.getTotalSize() }}>
                                {virtualizer.getVirtualItems().map((virtualItem) => {
                                  const sectionData = allSectionDetails[virtualItem.index]
                                  if (!sectionData) return null
                                  const sectionId = sectionData.selectedSectionId
                                  const revealed = revealedIdsRef.current.has(sectionId)
                                  return (
                                    <Box
                                      key={virtualItem.key}
                                      ref={virtualizer.measureElement}
                                      data-index={virtualItem.index}
                                      sx={{
                                        position: 'absolute', top: 0, left: 0, width: '100%', pb: 2,
                                        transform: `translateY(${virtualItem.start}px)`,
                                      }}
                                    >
                                      <motion.div
                                        initial={revealed ? false : { opacity: 0, y: 24 }}
                                        animate={revealed ? { opacity: 1, y: 0 } : undefined}
                                        whileInView={revealed ? undefined : { opacity: 1, y: 0 }}
                                        viewport={{ once: true, amount: 0.15, margin: '0px 0px -40px 0px' }}
                                        onViewportEnter={revealed ? undefined : () => { revealedIdsRef.current.add(sectionId) }}
                                        transition={{ duration: 0.45, ease: 'easeOut' }}
                                      >
                                        <SectionExcelCard
                                          sectionData={sectionData}
                                          sectionName={sections.find((s) => s.id === sectionId)?.name || sectionId}
                                          border={border}
                                          headerBg={headerBg}
                                          brandTeal={brandTeal}
                                          studentFilter={studentFilter}
                                          institutionName={institutionName}
                                        />
                                      </motion.div>
                                    </Box>
                                  )
                                })}
                              </Box>
                            )}
                          </Box>
                        )
                      )}
                      {previewFormat === 'excel' && allSectionDetails.length > 0 && (
                        <Box sx={{ px: 2.5, py: 1.5, borderTop: `1px solid ${border}` }}>
                          <Button
                            variant="contained" size="small"
                            onClick={() => {
                              const sorted = allSelectedDates
                              const startDate = sorted[0]
                              const endDate = sorted[sorted.length - 1]
                              Promise.all(
                                selectedSections.map(async (sectionId) => {
                                  const res = await apiClient.get('/api/v1/faculty/reports/student-details', {
                                    params: { section_id: sectionId, start_date: startDate, end_date: endDate, student_filter: studentFilter },
                                  })
                                  return { ...(res.data as SectionExcelData), institution_name: institutionName }
                                }),
                              ).then((details) => {
                                if (details.length === 1) generateStyledExcel(details[0], studentFilter)
                                else generateMultiSectionExcel(details, studentFilter)
                              }).catch(console.error)
                            }}
                            startIcon={<Download size={14} />}
                            sx={{ borderRadius: 2, py: 1, fontWeight: 600, fontSize: '0.82rem', textTransform: 'none', bgcolor: brandTeal, '&:hover': { bgcolor: '#0f766e' } }}
                          >
                            Download Excel
                          </Button>
                        </Box>
                      )}
                    </Card>
                  </>
                ) : (
                  <>
                    {loadingDetails && (
                      <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
                        <CircularProgress size={32} />
                      </Box>
                    )}
                    {!loadingDetails && !studentDetails && (
                      <Card sx={{ p: 0, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', overflow: 'hidden' }}>
                        <Box sx={{ p: 6, textAlign: 'center' }}>
                          <Eye size={32} color="#94a3b8" style={{ margin: '0 auto 12px' }} />
                          <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.85rem' }}>
                            Click a section on the left to view student breakdown
                          </Typography>
                        </Box>
                      </Card>
                    )}
                    {!loadingDetails && studentDetails && (
                      <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', overflow: 'hidden' }}>
                        <Box sx={{ px: 2.5, py: 1.5, borderBottom: `1px solid ${border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', bgcolor: isDark ? alpha('#fff', 0.02) : alpha(brandTeal, 0.03) }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                            <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.85rem' }}>
                              {getShortSectionName(previewSection)}
                            </Typography>
                            <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>Student Breakdown</Typography>
                          </Box>
                          <Chip label={`${studentDetails.students.length} students`} size="small"
                            sx={{ height: 20, fontSize: '0.65rem', fontWeight: 600, bgcolor: alpha(brandTeal, 0.1), color: brandTeal, border: 'none', '& .MuiChip-label': { px: 0.75 } }} />
                        </Box>
                        <TableContainer sx={{ maxHeight: 'calc(100vh - 200px)' }}>
                          <Table stickyHeader size="small">
                            <TableHead>
                              <TableRow>
                                <TableCell sx={{ fontWeight: 700, fontSize: '0.7rem', bgcolor: headerBg, color: 'text.secondary', width: 36, borderBottom: `2px solid ${alpha(brandTeal, 0.2)}` }}>#</TableCell>
                                <TableCell sx={{ fontWeight: 700, fontSize: '0.7rem', bgcolor: headerBg, color: 'text.secondary', whiteSpace: 'nowrap', borderBottom: `2px solid ${alpha(brandTeal, 0.2)}` }}>Roll</TableCell>
                                <TableCell sx={{ fontWeight: 700, fontSize: '0.7rem', bgcolor: headerBg, color: 'text.secondary', whiteSpace: 'nowrap', borderBottom: `2px solid ${alpha(brandTeal, 0.2)}` }}>Name</TableCell>
                                {studentDetails.dates.map((d) => (
                                  <TableCell key={d} sx={{ fontWeight: 700, fontSize: '0.68rem', bgcolor: headerBg, color: 'text.secondary', textAlign: 'center', minWidth: 36, p: 0.75, borderBottom: `2px solid ${alpha(brandTeal, 0.2)}` }}>
                                    {new Date(d + 'T00:00:00').getDate()}/{new Date(d + 'T00:00:00').getMonth() + 1}
                                  </TableCell>
                                ))}
                                <TableCell sx={{ fontWeight: 700, fontSize: '0.7rem', bgcolor: headerBg, color: 'text.secondary', textAlign: 'center', whiteSpace: 'nowrap', borderBottom: `2px solid ${alpha(brandTeal, 0.2)}` }}>Attended</TableCell>
                                {allSelectedDates.length > 1 && <TableCell sx={{ fontWeight: 700, fontSize: '0.7rem', bgcolor: headerBg, color: 'text.secondary', textAlign: 'center', borderBottom: `2px solid ${alpha(brandTeal, 0.2)}` }}>%</TableCell>}
                              </TableRow>
                            </TableHead>
                            <TableBody>
                              {studentDetails.students.map((s, idx) => (
                                <TableRow key={s.roll} hover sx={{ '&:last-child td, &:last-child th': { border: 0 }, '&:hover': { bgcolor: alpha(brandTeal, 0.02) } }}>
                                  <TableCell sx={{ color: 'text.secondary', fontSize: '0.72rem', py: 1 }}>{idx + 1}</TableCell>
                                  <TableCell sx={{ fontWeight: 600, fontSize: '0.76rem', fontFamily: '"SF Mono", "Fira Code", monospace', whiteSpace: 'nowrap', py: 1 }}>{s.roll}</TableCell>
                                  <TableCell sx={{ fontWeight: 500, fontSize: '0.78rem', whiteSpace: 'nowrap', py: 1 }}>{s.name}</TableCell>
                                  {studentDetails.dates.map((d) => (
                                    <TableCell key={d} sx={{ textAlign: 'center', p: 0.75, py: 1 }}>
                                      {s.daily[d] === 'present' ? <Box sx={{ width: 22, height: 22, borderRadius: '50%', bgcolor: alpha('#10b981', 0.1), display: 'flex', alignItems: 'center', justifyContent: 'center', mx: 'auto' }}><CheckCircle2 size={13} color="#10b981" /></Box>
                                        : s.daily[d] === 'absent' ? <Box sx={{ width: 22, height: 22, borderRadius: '50%', bgcolor: alpha('#ef4444', 0.1), display: 'flex', alignItems: 'center', justifyContent: 'center', mx: 'auto' }}><UserX size={13} color="#ef4444" /></Box>
                                        : <Typography variant="caption" color="text.disabled" sx={{ fontSize: '0.7rem' }}>-</Typography>}
                                    </TableCell>
                                  ))}
                                  <TableCell sx={{ fontWeight: 700, fontSize: '0.76rem', textAlign: 'center', py: 1 }}>{s.present_days}</TableCell>
                                  {allSelectedDates.length > 1 && <TableCell sx={{ fontWeight: 700, fontSize: '0.76rem', textAlign: 'center', color: getPctColor(s.percentage), py: 1 }}>{s.percentage}%</TableCell>}
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        </TableContainer>
                      </Card>
                    )}

                    {/* Detail Download Button */}
                    {studentDetails && (
                      <Button
                        variant="contained"
                        size="small"
                        disabled={downloading}
                        onClick={() => {
                          if (!studentDetails) return
                          const data = buildDetailedData()
                          if (!data) return
                          generateDetailedAttendancePdf(data).catch(console.error)
                        }}
                        startIcon={downloading ? <CircularProgress size={14} color="inherit" /> : <Download size={14} />}
                        sx={{ borderRadius: 2, py: 1, fontWeight: 600, fontSize: '0.82rem', textTransform: 'none', bgcolor: brandTeal, '&:hover': { bgcolor: '#0f766e' }, '&:disabled': { opacity: 0.5 } }}
                      >
                        {downloading ? 'Generating...' : 'Download PDF Dossier'}
                      </Button>
                    )}
                  </>
                )}
              </>
            )}
          </Box>
        )}
      </Box>
    </Box>
  )
}

export default FacultyReports
