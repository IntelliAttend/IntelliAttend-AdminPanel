import React, { useState, useMemo } from 'react'
import {
  Box, Typography, Card, CardContent, Stack, Chip,
  CircularProgress, Alert, LinearProgress, Tabs, Tab,
  alpha, useTheme, Button, Divider, ButtonGroup,
  Dialog, DialogTitle, DialogContent, IconButton,
} from '@mui/material'
import {
  BarChart3, Users, AlertTriangle, TrendingUp,
  Calendar, RefreshCw, ArrowRight, X,
} from 'lucide-react'
import {
  Tooltip as RechartsTooltip, ResponsiveContainer,
  Area, AreaChart, CartesianGrid, XAxis, YAxis,
} from 'recharts'
import { motion } from 'framer-motion'
import { DayPicker } from 'react-day-picker'
import 'react-day-picker/dist/style.css'
import { useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import {
  useSections,
  useStudents,
  useSettings,
  useDashboardStats,
  useSessions,
  useSessionDetail,
  useSectionSessions,
  type SectionRecord,
  type SessionRecord,
  type SessionDetailResponse,
} from '@hooks/useApi'

// ─── Local types ─────────────────────────────────────────────────────────────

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

// Per-student attendance over a date range for one section — the authoritative
// backend per-student cumulative percentage source (also used by Reports).
interface SectionStudentDetail {
  roll: string
  name: string
  present_days: number
  total_days: number
  percentage: number
  daily: Record<string, string>
}

interface SectionStudentDetailsResponse {
  section_id: string
  start_date: string
  end_date: string
  student_filter: string
  dates: string[]
  students: SectionStudentDetail[]
}

interface DefaulterRow {
  roll: string
  name: string
  section: string
  percentage: number
}

// ─── Helpers (mirrors Dashboard.tsx) ─────────────────────────────────────────

const SECTION_COLORS = [
  '#0d9488', '#6366f1', '#f59e0b', '#ef4444', '#ec4899',
  '#8b5cf6', '#0ea5e9', '#10b981', '#f97316', '#14b8a6',
  '#a855f7', '#e11d48', '#0284c7', '#84cc16', '#d946ef',
]

function getSectionColor(sectionId: string): string {
  let hash = 0
  for (let i = 0; i < sectionId.length; i++) {
    hash = sectionId.charCodeAt(i) + ((hash << 5) - hash)
  }
  return SECTION_COLORS[Math.abs(hash) % SECTION_COLORS.length]
}

function shortSectionName(name: string) {
  const parts = name.split('_')
  const last = parts[parts.length - 1] || name
  const num = parts.find((p) => /^\d+$/.test(p)) || ''
  return num ? `${num}${last}` : last
}

function extractSectionCode(str: string): string {
  if (!str) return ''
  const m = str.match(/(\d+)\s*[-_]?\s*([A-Za-z]+)/)
  if (m) {
    return `${m[1]}${m[2]}`.toLowerCase()
  }
  return str.toLowerCase().replace(/[^a-z0-9]/g, '')
}

function extractDepartment(str: string): string | null {
  if (!str) return null
  const cleaned = str.toLowerCase()
  const depts = ['cse', 'aiml', 'ece', 'eee', 'mech', 'civil', 'it', 'ds']
  for (const dept of depts) {
    const regex = new RegExp(`(^|[_-]|\\b)${dept}([_-]|\\b)`)
    if (regex.test(cleaned)) {
      return dept
    }
  }
  return null
}

const toLocalDate = (d: Date) => {
  const y = d.getFullYear()
  const mo = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${mo}-${day}`
}

// ─── IST date helpers ──────────────────────────────────────────────────────────
// The backend stores/returns session timestamps as timezone-qualified ISO
// strings and its sessions endpoint does no date filtering, so the frontend
// derives session dates itself. Deriving the calendar date with `new Date(iso)`
// plus browser-local getFullYear/getMonth/getDate uses the BROWSER's timezone,
// which maps a UTC session timestamp into a different calendar day whenever the
// browser is not Asia/Kolkata (a 00:30 IST session becomes "yesterday" in a UTC
// browser). That single inconsistency made "Today" render nothing and
// "Yesterday" render today's attendance. All date strings — the query dates AND
// the session-date filter — are therefore pinned to the IST (Asia/Kolkata)
// calendar below, independent of the browser's timezone.
const IST_TIME_ZONE = 'Asia/Kolkata'

// IST calendar date (YYYY-MM-DD) of an absolute instant.
const toISTDate = (d: Date) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d)
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? ''
  return `${get('year')}-${get('month')}-${get('day')}`
}

// Pure calendar arithmetic on a YYYY-MM-DD string (UTC components carry the day
// count, so no timezone can roll the date over).
const shiftISODate = (iso: string, days: number) => {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  const shifted = new Date(Date.UTC(y, m - 1, d + days))
  const mo = String(shifted.getUTCMonth() + 1).padStart(2, '0')
  const day = String(shifted.getUTCDate()).padStart(2, '0')
  return `${shifted.getUTCFullYear()}-${mo}-${day}`
}

// IST calendar date of a session's start/creation timestamp:
//  - 'YYYY-MM-DD' or a naive datetime with no zone → the date as written (the
//    backend writes IST wall-clock dates).
//  - a timezone-qualified ISO timestamp → the absolute instant converted to
//    its IST calendar date (never the browser's calendar date).
const toSessionDate = (iso?: string) => {
  if (!iso) return ''
  const datePart = iso.slice(0, 10)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return ''
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/.test(iso)
  if (!hasZone) return datePart
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? datePart : toISTDate(d)
}

const todayStr = () => toISTDate(new Date())

const yesterdayStr = () => shiftISODate(todayStr(), -1)

const daysBackRange = (n: number) => {
  const dates: string[] = []
  for (let i = n - 1; i >= 0; i--) {
    dates.push(shiftISODate(todayStr(), -i))
  }
  return dates
}


const getPctColor = (pct: number) => {
  if (pct >= 85) return '#10b981'
  if (pct >= 75) return '#f59e0b'
  return '#ef4444'
}

const formatDisplayDate = (d: string) => {
  const dt = new Date(d + 'T00:00:00')
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
}

// ─── Preset types ─────────────────────────────────────────────────────────────

type Preset = 'today' | 'yesterday' | '7d' | 'custom'
const PRESETS: { key: Preset; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'custom', label: 'Choose Date' },
]

// ─── KPI Card ─────────────────────────────────────────────────────────────────

interface KpiCardProps {
  icon: React.ReactNode
  label: string
  value: string | number
  sub?: string
  accent: string
  loading?: boolean
  onClick?: () => void
}

const KpiCard: React.FC<KpiCardProps> = ({ icon, label, value, sub, accent, loading, onClick }) => {
  const theme = useTheme()
  return (
    <Card
      onClick={onClick}
      sx={{
        borderRadius: 3,
        border: `1px solid ${theme.palette.divider}`,
        flex: 1,
        minWidth: 160,
        ...(onClick
          ? {
              cursor: 'pointer',
              transition: 'transform 0.15s ease, box-shadow 0.15s ease',
              '&:hover': { transform: 'translateY(-2px)', boxShadow: `0 6px 18px ${alpha(accent, 0.15)}` },
            }
          : {}),
      }}
    >
      <CardContent sx={{ p: 2.5, '&:last-child': { pb: 2.5 } }}>
        <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 1.5 }}>
          <Box sx={{ p: 1, borderRadius: 2, bgcolor: alpha(accent, 0.12), color: accent, display: 'flex' }}>
            {icon}
          </Box>
        </Box>
        {loading ? (
          <CircularProgress size={20} sx={{ color: accent }} />
        ) : (
          <>
            <Typography variant="h5" sx={{ fontWeight: 800, color: 'text.primary', letterSpacing: '-0.02em' }}>
              {value}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', mt: 0.25 }}>
              {label}
            </Typography>
            {sub && (
              <Typography variant="caption" sx={{ color: accent, fontWeight: 700, fontSize: '0.7rem' }}>
                {sub}
              </Typography>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}

// ─── Main page ────────────────────────────────────────────────────────────────

const AdminAttendance: React.FC = () => {
  const theme = useTheme()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  const [preset, setPreset] = useState<Preset>('today')
  // Custom "Choose Date" selection (single date or range, chosen in a calendar dialog)
  const [customDates, setCustomDates] = useState<Set<string>>(new Set())
  const [datePickerOpen, setDatePickerOpen] = useState(false)
  // Selected section id for card highlight + detail panel
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null)
  const [hoveredSectionId, setHoveredSectionId] = useState<string | null>(null)
  const [rosterTab, setRosterTab] = useState<'present' | 'absent'>('present')
  // Defaulter list modal state
  const [defaulterModalOpen, setDefaulterModalOpen] = useState(false)

  const dateRange = useMemo<string[]>(() => {
    if (preset === 'today') return [todayStr()]
    if (preset === 'yesterday') return [yesterdayStr()]
    if (preset === '7d')   return daysBackRange(7)
    if (preset === 'custom') return Array.from(customDates).sort()
    return []
  }, [preset, customDates])

  const presetLabel = useMemo(() => {
    if (preset !== 'custom' || !dateRange.length) {
      return PRESETS.find((p) => p.key === preset)?.label ?? ''
    }
    return dateRange.length === 1
      ? formatDisplayDate(dateRange[0])
      : `${formatDisplayDate(dateRange[0])} – ${formatDisplayDate(dateRange[dateRange.length - 1])}`
  }, [preset, dateRange])

  const { data: sections } = useSections()
  // Student master list only powers the selected-section roster pills, pill→profile
  // navigation, and the Defaulters modal — so load it lazily once one of those is
  // actually needed instead of blocking the initial page load.
  const { data: studentsList } = useStudents(2000, 0, defaulterModalOpen || !!selectedSectionId)
  // Configured defaulter attendance threshold (e.g. 75%)
  const { data: settings } = useSettings()
  const defaulterThreshold = useMemo(() => {
    const raw = settings?.defaulter_threshold ?? settings?.min_attendance_pct ?? 75
    const parsed = typeof raw === 'number' ? raw : Number(raw)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 75
  }, [settings])

  // Canonical student lookups for roll numbers and student profile navigation
  const { rollToStudentId, idToRoll, nameToRoll } = useMemo(() => {
    const rollToId = new Map<string, string>()
    const idToR = new Map<string, string>()
    const nameToR = new Map<string, string>()

    for (const st of studentsList || []) {
      const id = st.id || (st as any).student_id
      const roll = ((st as any).rollNumber || st.roll_number || (st as any).roll || '').trim().toUpperCase()
      const name = (st.name || (st as any).full_name || '').trim().toLowerCase()

      if (roll) {
        if (id && !rollToId.has(roll)) rollToId.set(roll, id)
        if (id && !idToR.has(id)) idToR.set(id, roll)
        if (name && !nameToR.has(name)) nameToR.set(name, roll)
      }
    }
    return { rollToStudentId: rollToId, idToRoll: idToR, nameToRoll: nameToR }
  }, [studentsList])

  const { data: summaryData, isLoading: summaryLoading } =
    useQuery<DailySummary>({
      queryKey: ['admin', 'attendance', 'daily-summary', dateRange],
      enabled: dateRange.length > 0,
      queryFn: async () => {
        const results = await Promise.all(
          dateRange.map((d) =>
            apiClient
              .get<DailySummary>('/api/v2/admin/reports/daily-summary', {
                params: { target_date: d, student_filter: 'active' },
              })
              .then((r) => r.data)
          )
        )

        // Sections with no session conducted contribute zero present/absent but preserve enrolled count
        const normalizeSection = (sec: SectionSummary): SectionSummary => {
          const hasSession = sec.sessions_count > 0
          return hasSession
            ? {
                ...sec,
                percentage:
                  sec.present + sec.absent > 0
                    ? Math.round((sec.present / (sec.present + sec.absent)) * 1000) / 10
                    : 0,
              }
            : { ...sec, present: 0, absent: 0, percentage: 0 }
        }

        const normalizedResults = results.map((res) => ({
          ...res,
          sections: res.sections.map(normalizeSection),
        }))

        if (normalizedResults.length === 1) {
          const only = normalizedResults[0]
          const tp = only.sections.reduce((a, s) => a + s.present, 0)
          const ta = only.sections.reduce((a, s) => a + s.absent, 0)
          const recordedStudents = tp + ta
          return {
            ...only,
            // total_students: backend's enrolled count (e.g. 1040) — NOT the evaluated count
            total_students: only.sections.reduce((a, s) => a + s.total_students, 0),
            total_present: tp,
            total_absent: ta,
            // overall_percentage: same formula as the trend graph — present / (present + absent)
            overall_percentage: recordedStudents > 0 ? (tp / recordedStudents) * 100 : 0,
          }
        }

        const sectionMap = new Map<string, SectionSummary>()
        for (const res of normalizedResults) {
          for (const sec of res.sections) {
            const ex = sectionMap.get(sec.section_id)
            if (ex) {
              ex.total_students = Math.max(ex.total_students, sec.total_students)
              ex.present += sec.present
              ex.absent  += sec.absent
              ex.sessions_count += sec.sessions_count
            } else {
              sectionMap.set(sec.section_id, { ...sec })
            }
          }
        }

        const mergedSections: SectionSummary[] = Array.from(sectionMap.values()).map((sec) => {
          const recs = sec.present + sec.absent
          const pct = recs > 0 ? (sec.present / recs) * 100 : 0
          return {
            ...sec,
            percentage: Math.round(pct * 10) / 10,
          }
        })

        const totalStudents  = mergedSections.reduce((a, s) => a + s.total_students, 0)
        const totalPresent   = mergedSections.reduce((a, s) => a + s.present, 0)
        const totalAbsent    = mergedSections.reduce((a, s) => a + s.absent, 0)
        const recordedStudents = totalPresent + totalAbsent

        return {
          ...results[results.length - 1],
          sections: mergedSections.sort((a, b) => b.percentage - a.percentage),
          // total_students: enrolled count (e.g. 1040), not evaluated students
          total_students: totalStudents,
          total_present: totalPresent,
          total_absent: totalAbsent,
          // same formula as trend graph
          overall_percentage: recordedStudents > 0 ? (totalPresent / recordedStudents) * 100 : 0,
        }
      },
      staleTime: 60_000,
    })

  /**
   * Defaulters — consumes the SAME authoritative backend value the Admin
   * Dashboard shows, so both pages can never diverge.
   *
   * CARD: the count IS `/api/v2/admin/dashboard/stats.defaulters_count`
   * (the Admin Dashboard renders this value directly). It is NOT recomputed
   * client-side and is not guessed from roster fields.
   *
* LIST/modal: the modal enumerates the actual students using the backend
    * per-student report `/api/v2/admin/reports/student-details` — the dataset
    * the Reports module and the dashboard's attendance analytics consume. Each
    * student's `percentage` is backend-computed over the section's sessions;
    * we apply the identical `< threshold` definition across the whole cohort
    * (student_filter: 'all') over the full available window — no active-only
    * restriction and no minimum-record guard — so the list represents the same
    * cumulative-attendance definition as the count. Student names come from
    * the report's native name field, never derived from roll numbers.
    *
    * The raw per-section responses are cached in `sectionAttendanceData` and
    * double as the fallback source for the selected section's Present/Absent
    * roll pills (same endpoint, per-date `daily` statuses), so the pills always
    * come from real attendance records already fetched by the page instead of
    * a separate date-scoped request that can come back empty.
    */
  const { data: dashboardStats, isLoading: dashboardStatsLoading } = useDashboardStats()
  const defaulterCount = dashboardStats?.defaulters_count ?? 0

  const sectionIds = useMemo(() => (sections ?? []).map((s) => s.id), [sections])
  const sectionNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const s of sections ?? []) map.set(s.id, s.name || s.id)
    return map
  }, [sections])

  const { data: allAdminSessions, isLoading: allAdminSessionsLoading } = useQuery<SessionRecord[]>({
    queryKey: ['admin', 'sessions', 'all'],
    // Heavy full-session dump (limit 10000). Only needed to augment the selected
    // section's exact per-section latest-recorded fallback or to derive the
    // cumulative window for the on-demand Defaulters list — never to render the
    // overview — so fire it lazily instead of blocking the initial page load.
    enabled: sectionIds.length > 0 && (defaulterModalOpen || !!selectedSectionId),
    queryFn: async () => {
      const { data } = await apiClient.get<any>('/api/v2/admin/sessions', {
        params: { limit: 10000, offset: 0 },
      })
      const rows = data?.sessions ?? data
      return Array.isArray(rows) ? rows : []
    },
    staleTime: 10 * 60_000,
    retry: 1,
  })

  // Reuse the EXACT query the Admin Dashboard reads for section attendance
  // (['admin','sessions',200,0]) so this panel and the Dashboard share one data
  // source and stay in sync via the same key, invalidations, and 30s refetch.
  const { data: dashboardSessions = [], isLoading: dashboardSessionsLoading } = useSessions(200)

  const earliestSessionDate = useMemo(() => {
    const dates = (allAdminSessions ?? [])
      .map((s) => toSessionDate(s.started_at ?? s.created_at))
      .filter((d): d is string => !!d)
    return dates.length > 0 ? dates.sort()[0] : undefined
  }, [allAdminSessions])

  const cumulativeStart = useMemo(() => {
    if (earliestSessionDate) return earliestSessionDate
    const today = todayStr()
    const year = Number(today.slice(0, 4))
    let start = `${year}-06-01`
    if (start > today) start = `${year - 1}-06-01`
    return start
  }, [earliestSessionDate])

  const {
    data: sectionAttendanceData,
    isLoading: defaulterListLoading,
  } = useQuery<SectionStudentDetailsResponse[]>({
    queryKey: ['admin', 'attendance', 'students', 'by-section', sectionIds, cumulativeStart],
    // Attendance details for EVERY section over the cumulative window. Consumed
    // only by the Defaulters modal, so fetch on demand rather than blocking the
    // initial page load (the modal already renders a graceful loading state).
    enabled: defaulterModalOpen && sectionIds.length > 0 && !!cumulativeStart,
    queryFn: async () => {
      return Promise.all(
        sectionIds.map((id) =>
          apiClient
            .get<SectionStudentDetailsResponse>('/api/v2/admin/reports/student-details', {
              params: {
                section_id: id,
                start_date: cumulativeStart,
                end_date: todayStr(),
                student_filter: 'all',
              },
            })
            .then((r) => r.data)
        )
      )
    },
    staleTime: 5 * 60_000,
  })

  // Defaulter modal list, derived from the raw per-student data above.
  const defaulterRows = useMemo(() => {
    if (!sectionAttendanceData) return []
    const rows: DefaulterRow[] = []
    for (const res of sectionAttendanceData) {
      const sectionLabel = sectionNameById.get(res.section_id) || res.section_id
      for (const st of res.students) {
        const pct =
          typeof st.percentage === 'number' && st.percentage >= 0
            ? st.percentage
            : st.total_days > 0
              ? (st.present_days / st.total_days) * 100
              : 0
        if (pct < defaulterThreshold) {
          const roll = (
            st.roll ||
            (st as any).roll_number ||
            idToRoll.get((st as any).student_id || (st as any).id) ||
            nameToRoll.get(st.name?.toLowerCase() ?? '') ||
            ''
          ).trim().toUpperCase() || st.roll || ''
          rows.push({
            roll,
            name: st.name || '',
            section: sectionLabel,
            percentage: Math.round(pct * 10) / 10,
          })
        }
      }
    }
    return rows.sort((a, b) => a.percentage - b.percentage)
  }, [sectionAttendanceData, sectionNameById, defaulterThreshold, idToRoll, nameToRoll])
  // Card loading reflects the authoritative stats endpoint, not the local list.
  const defaultersLoading = dashboardStatsLoading
  // Days with no recorded attendance reports 0% (never falls back to a filler value).
  const trendDates = useMemo(() => daysBackRange(30), [])
  const { data: trendData, isLoading: trendsLoading } =
    useQuery<{ date: string; avg_pct: number }[]>({
      queryKey: ['admin', 'attendance', 'trend', trendDates],
      queryFn: async () => {
        const results = await Promise.all(
          trendDates.map((d) =>
            apiClient
              .get<DailySummary>('/api/v2/admin/reports/daily-summary', {
                params: { target_date: d, student_filter: 'active' },
              })
              .then((r) => r.data)
          )
        )
        return results.map((res) => {
          const recordedStudents = res.sections.reduce((sum, s) => sum + s.present + s.absent, 0)
          const presentStudents = res.sections.reduce((sum, s) => sum + s.present, 0)
          const avgPct = recordedStudents > 0 ? (presentStudents / recordedStudents) * 100 : 0
          return { date: res.date, avg_pct: Math.round(avgPct * 10) / 10 }
        })
      },
      staleTime: 60_000,
    })

  // Group sections by academic year (mirrors Dashboard)
  const sectionsByYear = useMemo(() => {
    if (!sections) return []
    const grouped = new Map<number, SectionRecord[]>()
    for (const s of sections) {
      const year = parseInt(s.academic_year) || 1
      if (!grouped.has(year)) grouped.set(year, [])
      grouped.get(year)!.push(s)
    }
    return Array.from(grouped.entries())
      .sort(([a], [b]) => a - b)
      .map(([year, secs]) => ({
        year,
        label: `Year ${year}`,
        sections: secs.sort((a, b) => a.name.localeCompare(b.name)),
      }))
  }, [sections])

  const chartData = useMemo(() => {
    if (!trendData) return []
    return trendData.map((t) => ({ ...t, label: formatDisplayDate(t.date) }))
  }, [trendData])

  const sectionCount = sections?.length ?? 0

  // Real sessions across the selected range (sum of per-section session counts)
  const totalSessionsInRange = useMemo(() => {
    return (summaryData?.sections ?? []).reduce((a, s) => a + (s.sessions_count ?? 0), 0)
  }, [summaryData])

  const selectedDates = useMemo(() => new Set(dateRange), [dateRange])

  // Overall % — computed from the same per-section attendance records the
  // section cards/footer display: Σ present / (Σ present + Σ absent) over the
  // selected dates. Never present/total_students, never a raw backend field.
  const avgAttendanceInRange = useMemo(() => {
    const tp = (summaryData?.sections ?? []).reduce((a, s) => a + s.present, 0)
    const ta = (summaryData?.sections ?? []).reduce((a, s) => a + s.absent, 0)
    return tp + ta > 0 ? (tp / (tp + ta)) * 100 : 0
  }, [summaryData])

  // Overall % matching the SAME data source and calculation that produces the 30-Day Attendance Trend graph.
  // When viewing a date present on the trend graph, extracts the exact plotted percentage.
  const overallTrendPct = useMemo(() => {
    if (!trendData || trendData.length === 0) return null
    const matched = trendData.filter((t) => selectedDates.has(t.date))
    if (matched.length === 0) return null
    if (matched.length === 1) return matched[0].avg_pct
    const valid = matched.filter((t) => t.avg_pct > 0)
    if (valid.length === 0) return 0
    const sum = valid.reduce((acc, t) => acc + t.avg_pct, 0)
    return Math.round((sum / valid.length) * 10) / 10
  }, [trendData, selectedDates])

  const displayOverallPct = overallTrendPct !== null ? overallTrendPct : Math.round(avgAttendanceInRange * 10) / 10

  // Detail for the selected section. Headline stats (Students, Present,
  // Absent, Sessions, %) come from /api/v2/admin/reports/daily-summary — the
  // same backend, date-filtered source that drives the KPIs and the footer —
  // keyed by the EXACT selected date strings (target_date). The Present/Absent
  // student lists come from /api/v2/admin/reports/student-details for the same
  // section + date range; the backend keys each student's status by calendar
  // date (the `daily` map), so the frontend never infers a calendar date from a
  // session timestamp.
  //
  // ROOT CAUSE: the previous build derived the section detail from the raw
  // sessions list (/api/v2/admin/sessions), which accepts ONLY limit/offset/
  // status — no date/section params — and then filtered client-side using each
  // session's start/created timestamp. Any ambiguity in that timestamp
  // (scheduled-vs-conducted, UTC-vs-local) pinned a genuinely-today session to
  // the previous calendar day, so "Today" rendered nothing and "Yesterday"
  // rendered today's attendance. Both endpoints used here apply the selected
  // date range ON THE BACKEND, so the request and the displayed data share
  // identical calendar boundaries.
  const dateFrom = dateRange[0] ?? ''
  const dateTo = dateRange[dateRange.length - 1] ?? ''

  // Resolve the backend daily-summary row for the selected section. Section
  // identifiers are not always consistent across sources (some report rows are
  // keyed by the internal id, others by the display name), so match against
  // BOTH the card id and the card name.
  const selectedSectionSummary = useMemo(() => {
    if (!summaryData || !selectedSectionId) return undefined
    const card = sections?.find((s) => s.id === selectedSectionId)
    const cardId = (selectedSectionId || '').trim().toLowerCase()
    const cardName = ((card?.name || '') || '').trim().toLowerCase()
    const cardShort = (card?.name ? shortSectionName(card.name) : '').trim().toLowerCase()
    const clean = (str: string) => str.toLowerCase().replace(/[^a-z0-9]/g, '')
    const cardClean = clean(card?.name || '')
    const cardShortClean = clean(cardShort)

    return summaryData.sections.find((s) => {
      const sid = (s.section_id || '').trim().toLowerCase()
      const sname = (s.section_name || '').trim().toLowerCase()
      const sShort = shortSectionName(s.section_name || s.section_id || '').trim().toLowerCase()
      const sidClean = clean(sid)
      const snameClean = clean(sname)
      const sShortClean = clean(sShort)

      return (
        (cardId && (sid === cardId || sname === cardId)) ||
        (cardName && (sname === cardName || sid === cardName)) ||
        (cardShort && (sname === cardShort || sid === cardShort || sShort === cardShort)) ||
        (cardClean && (snameClean === cardClean || sidClean === cardClean)) ||
        (cardShortClean && (snameClean === cardShortClean || sidClean === cardShortClean || sShortClean === cardShortClean))
      )
    })
  }, [summaryData, selectedSectionId, sections])

  // The section key the reports endpoints actually use — the resolved row's own
  // section_id when found, else the card id — so the per-student report is
  // scoped to the selected section and never another's.
  const reportSectionId = selectedSectionSummary?.section_id || selectedSectionId || ''

  // Fetch sessions for the selected section
  const {
    data: sectionSessions,
    isLoading: sessionsLoading,
    isError: sessionsError,
  } = useSectionSessions(
    dateRange.length > 0 ? (selectedSectionId ?? undefined) : undefined,
    dateFrom || undefined,
    dateTo || undefined
  )

  // In case backend sessions are keyed by reportSectionId rather than selectedSectionId
  const {
    data: reportSectionSessions,
    isLoading: reportSessionsLoading,
  } = useSectionSessions(
    dateRange.length > 0 && reportSectionId && reportSectionId !== selectedSectionId
      ? reportSectionId
      : undefined,
    dateFrom || undefined,
    dateTo || undefined
  )

  const combinedSectionSessions = useMemo(() => {
    const map = new Map<string, SessionRecord>()
    for (const s of sectionSessions ?? []) {
      if (s?.id) map.set(s.id, s)
    }
    for (const s of reportSectionSessions ?? []) {
      if (s?.id && !map.has(s.id)) map.set(s.id, s)
    }
    for (const s of allAdminSessions ?? []) {
      if (s?.id && !map.has(s.id)) map.set(s.id, s)
    }
    return Array.from(map.values())
  }, [sectionSessions, reportSectionSessions, allAdminSessions])

  // Filter to conducted sessions within the selected dates.
  // CRITICAL: explicitly guard that the session belongs to the selected section
  // (the sessions API may return all sessions when section_id filtering is not
  // supported server-side, which would contaminate pills with students from
  // other sections). Also use a soft date check — only reject when we can
  // parse a date AND it falls outside the selected set; sessions with no
  // parseable timestamp are kept because the backend date_from/date_to already
  // scoped them.
  const conductedSessions = useMemo(() => {
    if (!selectedSectionId) return []
    const card = sections?.find((s) => s.id === selectedSectionId)
    const cardId = (selectedSectionId || '').trim().toLowerCase()
    const cardName = ((card?.name || '') || '').trim().toLowerCase()
    const cardShort = (card?.name ? shortSectionName(card.name) : '').trim().toLowerCase()
    const repId = (reportSectionId || '').trim().toLowerCase()
    const repShort = (reportSectionId ? shortSectionName(reportSectionId) : '').trim().toLowerCase()
    const summarySecName = (selectedSectionSummary?.section_name || '').trim().toLowerCase()
    const summaryShort = (selectedSectionSummary?.section_name ? shortSectionName(selectedSectionSummary.section_name) : '').trim().toLowerCase()

    const clean = (str: string) => str.toLowerCase().replace(/[^a-z0-9]/g, '')
    const targetSet = new Set([cardId, cardName, cardShort, repId, repShort, summarySecName, summaryShort].filter(Boolean))
    const cleanTargetSet = new Set(Array.from(targetSet).map(clean).filter(Boolean))

    const cardCode = extractSectionCode(card?.name || '') || extractSectionCode(selectedSectionId)
    const cardDept = ((card as any)?.department || '').toLowerCase() || extractDepartment(card?.name || '') || extractDepartment(selectedSectionId)

    return (combinedSectionSessions ?? []).filter((s) => {
      // Section guard: must belong to the selected section
      const sid = (s.section_id || '').trim().toLowerCase()
      const sname = (s.section_name || '').trim().toLowerCase()
      const sShort = shortSectionName(s.section_name || s.section_id || '').trim().toLowerCase()
      const sidClean = clean(sid)
      const snameClean = clean(sname)

      let matches =
        (sid && targetSet.has(sid)) ||
        (sname && targetSet.has(sname)) ||
        (sShort && (sShort === cardShort || (summaryShort && sShort === summaryShort) || (repShort && sShort === repShort) || targetSet.has(sShort))) ||
        (sidClean && cleanTargetSet.has(sidClean)) ||
        (snameClean && cleanTargetSet.has(snameClean))

      if (!matches && cardCode) {
        const sessionCode = extractSectionCode(s.section_name || '') || extractSectionCode(s.section_id || '')
        if (sessionCode && sessionCode === cardCode) {
          const sessionDept = ((s as any)?.department || '').toLowerCase() || extractDepartment(s.section_name || '') || extractDepartment(s.section_id || '')
          if (!cardDept || !sessionDept || cardDept === sessionDept) {
            matches = true
          }
        }
      }

      if (!matches) return false

      const st = (s.status || '').toLowerCase()
      if (st === 'cancelled') return false
      // Soft date check: only reject when we can parse an actual conduct/start date
      // AND it is outside the selected set. Do not use created_at to reject sessions.
      const d =
        toSessionDate(s.started_at) ||
        toSessionDate((s as any).ended_at) ||
        toSessionDate(s.slot_start_time)
      if (d && !selectedDates.has(d)) return false
      return true
    })
  }, [
    combinedSectionSessions,
    selectedDates,
    selectedSectionId,
    sections,
    reportSectionId,
    selectedSectionSummary,
  ])

  // Sort conducted sessions chronologically to determine the MOST RECENT conducted session.
  // Sessions with recorded attendance are prioritized over empty/unrecorded placeholders.
  // Primary ordering is newest actual session time first.
  const sortedConductedSessions = useMemo(() => {
    const getSessionTimestamp = (s: SessionRecord): number => {
      // 1. Prefer real session start timestamp: started_at
      if (s.started_at) {
        const ms = new Date(s.started_at).getTime()
        if (!Number.isNaN(ms) && ms > 0) return ms
      }

      // 2. ended_at if started_at is unavailable
      const endedAt = (s as any).ended_at as string | undefined
      if (endedAt) {
        const ms = new Date(endedAt).getTime()
        if (!Number.isNaN(ms) && ms > 0) return ms
      }

      // 3. slot_start_time only as a fallback
      const timeStr = (s.slot_start_time || s.slot_end_time || '').trim()
      const dateStr =
        toSessionDate(s.started_at) ||
        toSessionDate((s as any).ended_at) ||
        toSessionDate(s.slot_start_time) ||
        dateTo ||
        dateFrom ||
        todayStr()

      if (timeStr) {
        // Support 12-hour ("2:00 PM", "02:00 PM") and 24-hour ("14:00")
        const match = timeStr.match(/^(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?$/i)
        if (match) {
          let h = parseInt(match[1], 10)
          const m = parseInt(match[2], 10)
          const mod = match[3]?.toUpperCase()
          if (mod === 'PM' && h < 12) h += 12
          if (mod === 'AM' && h === 12) h = 0
          if (!Number.isNaN(h) && !Number.isNaN(m)) {
            const baseMs = new Date(`${dateStr}T00:00:00`).getTime()
            if (!Number.isNaN(baseMs)) {
              return baseMs + (h * 60 + m) * 60 * 1000
            }
          }
        }
      }

      if (dateStr) {
        const baseMs = new Date(`${dateStr}T00:00:00`).getTime()
        if (!Number.isNaN(baseMs)) return baseMs
      }

      return 0
    }

    return [...conductedSessions].sort((a, b) => {
      // 1. Primary ordering: actual session time, newest first
      const timeDiff = getSessionTimestamp(b) - getSessionTimestamp(a)
      if (timeDiff !== 0) return timeDiff

      // 2. Tie-breaker: active/conducted status over scheduled
      const stA = (a.status || '').toLowerCase()
      const stB = (b.status || '').toLowerCase()
      const isConductedA = ['completed', 'closed', 'ended', 'active', 'in_progress', 'submitted', 'done', 'close'].includes(stA) ? 1 : 0
      const isConductedB = ['completed', 'closed', 'ended', 'active', 'in_progress', 'submitted', 'done', 'close'].includes(stB) ? 1 : 0
      if (isConductedA !== isConductedB) return isConductedB - isConductedA

      return (b.id || '').localeCompare(a.id || '')
    })
  }, [conductedSessions, dateTo, dateFrom])

  // Candidate sessions ordered from newest to oldest for the selected section and date
  const candidateSessionIds = useMemo(() => {
    return sortedConductedSessions.map((s) => s.id).filter(Boolean)
  }, [sortedConductedSessions])

  // Fetch ALL conducted sessions for the selected section/date and aggregate
  // their attendance_records. Uses cache-first (queryClient.getQueryData) and
  // only fires network requests for sessions not yet cached.
  const {
    data: allSessionsAttendanceData,
    isLoading: sessionDetailLoading,
    isFetching: sessionDetailFetching,
  } = useQuery({
    queryKey: ['admin', 'all-sessions-attendance', selectedSectionId, candidateSessionIds],
    enabled: !!selectedSectionId && candidateSessionIds.length > 0,
    queryFn: async () => {
      // Collect session details for every candidate session (cache-first).
      const allDetails: SessionDetailResponse[] = []
      for (const s of sortedConductedSessions) {
        try {
          const cached = queryClient.getQueryData<SessionDetailResponse>(['admin', 'session', s.id])
          if (cached) {
            allDetails.push(cached)
            continue
          }
          const { data } = await apiClient.get<SessionDetailResponse>(`/api/v2/admin/sessions/${s.id}`)
          if (data) {
            queryClient.setQueryData(['admin', 'session', s.id], data)
            allDetails.push(data)
          }
        } catch {
          continue
        }
      }
      return allDetails
    },
    staleTime: 30_000,
  })

  // Aggregate attendance across ALL fetched sessions.
  // Deduplication key: student_id (preferred) or roll_number as fallback.
  // A student present in ANY session is classified present; absent only if absent in ALL sessions.
  const sessionAttendance = useMemo(() => {
    if (!allSessionsAttendanceData || allSessionsAttendanceData.length === 0) return undefined

    // Map: stableKey -> 'present' | 'absent'
    // 'present' wins over 'absent' — once marked present it stays present.
    const statusMap = new Map<string, 'present' | 'absent'>()
    // Map: stableKey -> display roll (for rendering pills)
    const rollMap = new Map<string, string>()

    for (const detail of allSessionsAttendanceData) {
      if (!detail?.attendance_records) continue
      for (const rec of detail.attendance_records) {
        // Prefer student_id as the stable deduplication key.
        const stableKey = rec.student_id?.trim() || rec.roll_number?.trim()
        if (!stableKey) continue

        // Resolve display roll for the pill label.
        const rawRoll = (
          rec.roll_number ||
          idToRoll.get(rec.student_id) ||
          nameToRoll.get(rec.student_name?.toLowerCase() ?? '') ||
          rec.student_id ||
          ''
        ).trim()
        const roll = rawRoll.toUpperCase()
        if (!roll) continue

        if (!rollMap.has(stableKey)) {
          rollMap.set(stableKey, roll)
        }

        const st = (rec.status || '').toLowerCase()
        if (st === 'present') {
          // Present in any session → always present overall.
          statusMap.set(stableKey, 'present')
        } else if (st === 'absent') {
          // Only set absent if not already marked present.
          if (!statusMap.has(stableKey)) {
            statusMap.set(stableKey, 'absent')
          }
        }
      }
    }

    const present: string[] = []
    const absent: string[] = []
    for (const [key, status] of statusMap.entries()) {
      const roll = rollMap.get(key) || key
      if (status === 'present') {
        present.push(roll)
      } else {
        absent.push(roll)
      }
    }

    const sortRolls = (ra: string, rb: string) => {
      const isLa = ra.includes('N35')
      const isLb = rb.includes('N35')
      if (isLa !== isLb) return isLa ? 1 : -1
      const da = ra.slice(-2)
      const db = rb.slice(-2)
      const cmp = da.localeCompare(db)
      if (cmp !== 0) return cmp
      return ra.localeCompare(rb, undefined, { numeric: true, sensitivity: 'base' })
    }

    return {
      present: present.sort(sortRolls),
      absent: absent.sort(sortRolls),
    }
  }, [allSessionsAttendanceData, idToRoll, nameToRoll])

  const hasRecordedAttendance = Boolean(
    sessionAttendance && (sessionAttendance.present.length + sessionAttendance.absent.length) > 0
  )

  // Per-student attendance for the SELECTED section over the selected range —
  // authoritative per-date statuses (`daily`) from /student-details, scoped by
  // the section key the reports endpoints use (reportSectionId).
  const { isError: sectionsError } =
    useQuery<SectionStudentDetailsResponse | null>({
      queryKey: ['admin', 'attendance', 'section-details', reportSectionId, dateFrom, dateTo],
      enabled: !!reportSectionId && dateRange.length > 0,
      queryFn: async () => {
        if (!reportSectionId) return null
        const { data } = await apiClient.get<SectionStudentDetailsResponse>(
          '/api/v2/admin/reports/student-details',
          {
            params: {
              section_id: reportSectionId,
              start_date: dateFrom,
              end_date: dateTo,
              student_filter: 'active',
            },
          }
        )
        return data
      },
      staleTime: 30_000,
    })

  const rosterLoading =
    sessionsLoading ||
    reportSessionsLoading ||
    allAdminSessionsLoading ||
    dashboardSessionsLoading ||
    sessionDetailLoading ||
    sessionDetailFetching

  // Per-section attendance mapping — mirrors the Admin Dashboard's exact lookup
  // (latest CONDUCTED session that recorded attendance, keyed by the session's
  // own section identifier). Keys are the exact section_id and exact
  // section_name — never display labels, wildcards, or short names — so each
  // section resolves independently and can never surface another section's data.
  // Built from the SAME ['admin','sessions',200,0] cache the Dashboard reads and
  // augmented with the page's already-loaded full session list for long ranges.
  const sectionLatestRecorded = useMemo(() => {
    const map = new Map<string, { inRange?: SessionRecord; overall?: SessionRecord }>()
    const tsOf = (s: SessionRecord) => new Date(s.started_at || s.created_at || 0).getTime() || 0
    const isConducted = (st: string) => ['active', 'in_progress', 'completed', 'ended', 'closed'].includes((st || '').toLowerCase())
    const push = (key: string, s: SessionRecord) => {
      if (!key) return
      let entry = map.get(key)
      if (!entry) {
        entry = {}
        map.set(key, entry)
      }
      if (!entry.overall || tsOf(s) > tsOf(entry.overall)) entry.overall = s
      const d = toSessionDate(s.started_at) || toSessionDate((s as any).ended_at) || toSessionDate(s.slot_start_time)
      if (d && selectedDates.has(d)) {
        if (!entry.inRange || tsOf(s) > tsOf(entry.inRange)) entry.inRange = s
      }
    }
    const index = (list: SessionRecord[]) => {
      for (const s of list) {
        if (!isConducted(s.status || '')) continue
        if ((s.present_count ?? 0) + (s.absent_count ?? 0) <= 0) continue
        const sid = (s.section_id || '').trim().toLowerCase()
        const sname = (s.section_name || '').trim().toLowerCase()
        push(sid, s)
        if (sname && sname !== sid) push(sname, s)
      }
    }
    index(dashboardSessions)
    index(allAdminSessions ?? [])
    return map
  }, [dashboardSessions, allAdminSessions, selectedDates])

  // The selected section's OWN attendance, resolved through its real identifiers
  // (the card id, the reports' section id, and the exact registered names)
  // against the per-section mapping above. Within-range conducted sessions win;
  // when the selected period has not started/recorded anything, the latest
  // recorded session for THAT SAME section is used — never a global figure,
  // never another section's value.
  const selectedSectionDashboardTotals = useMemo(() => {
    if (!selectedSectionId) return null
    const card = sections?.find((s) => s.id === selectedSectionId)
    const keys = new Set<string>(
      [
        (selectedSectionId || '').trim().toLowerCase(),
        (reportSectionId || '').trim().toLowerCase(),
        (card?.name || '').trim().toLowerCase(),
        (selectedSectionSummary?.section_name || '').trim().toLowerCase(),
      ].filter(Boolean)
    )
    const entries = Array.from(keys)
      .map((k) => sectionLatestRecorded.get(k))
      .filter((e): e is NonNullable<typeof e> => !!e)
    if (entries.length === 0) return null
    const chosen = entries.find((e) => e.inRange) ?? entries.find((e) => e.overall)
    const s = chosen?.inRange ?? chosen?.overall
    if (!s) return null
    return {
      present: s.present_count ?? 0,
      absent: s.absent_count ?? 0,
      total: (s.present_count ?? 0) + (s.absent_count ?? 0),
      sessionId: s.id,
    }
  }, [selectedSectionId, reportSectionId, sections, selectedSectionSummary, sectionLatestRecorded])

  // Single latest-session roster (roll pills) for the Dashboard-consistent fallback.
  const { data: dashboardSessionDetail } = useSessionDetail(selectedSectionDashboardTotals?.sessionId)

  const dashboardRoster = useMemo(() => {
    const recs = dashboardSessionDetail?.attendance_records
    if (!recs || recs.length === 0) return null
    const present: string[] = []
    const absent: string[] = []
    const seen = new Set<string>()
    for (const rec of recs) {
      const key = rec.student_id?.trim() || rec.roll_number?.trim()
      if (!key || seen.has(key)) continue
      seen.add(key)
      const roll = (
        rec.roll_number ||
        idToRoll.get(rec.student_id) ||
        nameToRoll.get(rec.student_name?.toLowerCase() ?? '') ||
        rec.student_id ||
        ''
      ).trim().toUpperCase()
      if (!roll) continue
      ;((rec.status || '').toLowerCase() === 'present' ? present : absent).push(roll)
    }
    return present.length + absent.length > 0 ? { present, absent } : null
  }, [dashboardSessionDetail, idToRoll, nameToRoll])

  // Section roster (roll pills) — single latest CONDUCTED session for the selected
  // section (the same one the counts come from, so pills and counts always agree).
  // The union aggregation is only used as a last resort when the exact per-section
  // mapping finds nothing, so the roster can never bring in another section's students.
  const sectionRoster = useMemo(() => {
    if (dashboardRoster) {
      return dashboardRoster
    }
    if (!selectedSectionDashboardTotals && sessionAttendance && hasRecordedAttendance) {
      return { present: sessionAttendance.present, absent: sessionAttendance.absent }
    }
    return { present: [], absent: [] }
  }, [
    dashboardRoster,
    selectedSectionDashboardTotals,
    sessionAttendance,
    hasRecordedAttendance,
  ])


  // Presets inside the "Choose Date" calendar dialog (IST calendar, same as the
  // preset dateRange — so custom ranges and presets always agree on dates).
  const applyCustomPreset = (daysBackStart: number, daysBackEnd: number) => {
    const next = new Set<string>()
    for (let i = daysBackStart; i >= daysBackEnd; i--) {
      next.add(shiftISODate(todayStr(), -i))
    }
    setCustomDates(next)
  }

  const applyCustomMonthPreset = (monthsBack: number) => {
    const current = todayStr()
    let year = Number(current.slice(0, 4))
    let month = Number(current.slice(5, 7)) - monthsBack
    while (month <= 0) {
      year -= 1
      month += 12
    }
    const mo = String(month).padStart(2, '0')
    const first = `${year}-${mo}-01`
    const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate()
    const end = `${year}-${mo}-${String(lastDay).padStart(2, '0')}`
    const next = new Set<string>()
    for (let d = first; d <= end; d = shiftISODate(d, 1)) {
      next.add(d)
    }
    setCustomDates(next)
  }

  const customDatesArray = useMemo(
    () => Array.from(customDates).sort().map((d) => new Date(d + 'T00:00:00')),
    [customDates]
  )

  return (
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      {/* ── Page header ──────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
            Attendance Overview
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Institution-wide attendance summary and section breakdown.
          </Typography>
        </Box>
        <Button
          size="small"
          variant="outlined"
          startIcon={<RefreshCw size={14} />}
          onClick={() => {
            queryClient.invalidateQueries({ queryKey: ['admin', 'attendance', 'trend'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['admin', 'attendance', 'cumulative'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['admin', 'sections'] })
            queryClient.invalidateQueries({ queryKey: ['admin', 'sessions'] })
            queryClient.invalidateQueries({ queryKey: ['admin', 'section-sessions'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['admin', 'attendance', 'section-roster'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['admin', 'attendance', 'daily-summary'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['admin', 'attendance', 'section-details'], exact: false })
            queryClient.invalidateQueries({ queryKey: ['admin', 'students'], exact: false })
          }}
          sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 600, fontSize: '0.8rem' }}
        >
          Refresh
        </Button>
      </Box>

      {/* ── KPI strip ────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
        <KpiCard
          icon={<TrendingUp size={20} />}
          label="Avg Attendance"
          value={summaryLoading || trendsLoading ? '—' : `${displayOverallPct.toFixed(1)}%`}
          sub={displayOverallPct > 0 ? (displayOverallPct >= 75 ? 'Above threshold' : 'Below threshold') : undefined}
          accent={brandTeal}
          loading={summaryLoading || trendsLoading}
        />
        <KpiCard
          icon={<Calendar size={20} />}
          label="Sessions Today"
          value={summaryLoading ? '—' : totalSessionsInRange}
          accent="#6366f1"
          loading={summaryLoading}
        />
        <KpiCard
          icon={<AlertTriangle size={20} />}
          label="Defaulters"
          value={defaultersLoading ? '—' : defaulterCount}
          sub={`Below ${defaulterThreshold}% attendance`}
          accent="#ef4444"
          loading={defaultersLoading}
          onClick={() => setDefaulterModalOpen(true)}
        />
        <KpiCard
          icon={<Users size={20} />}
          label="Total Sections"
          value={sectionCount}
          accent="#f59e0b"
        />
      </Box>

      {/* ── Trend chart ──────────────────────────────────────────── */}
      <Card sx={{ borderRadius: 3, border: `1px solid ${theme.palette.divider}` }}>
        <CardContent sx={{ p: 3, '&:last-child': { pb: 3 } }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5 }}>30-Day Attendance Trend</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 2 }}>
            Institution average attendance percentage over the last 30 days.
          </Typography>
          {trendsLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress size={28} /></Box>
          ) : !chartData.length ? (
            <Box sx={{ py: 6, textAlign: 'center' }}>
              <Typography color="text.secondary" variant="body2">No trend data available.</Typography>
            </Box>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <AreaChart data={chartData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%"  stopColor={brandTeal} stopOpacity={0.2} />
                    <stop offset="95%" stopColor={brandTeal} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={border} vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: theme.palette.text.secondary as string }}
                  tickLine={false} axisLine={false}
                  interval={Math.max(0, Math.floor(chartData.length / 8) - 1)}
                />
                <YAxis
                  domain={[0, 100]}
                  tick={{ fontSize: 11, fill: theme.palette.text.secondary as string }}
                  tickLine={false} axisLine={false}
                  tickFormatter={(v: number) => `${v}%`}
                />
                <RechartsTooltip
                  contentStyle={{
                    borderRadius: 10, border: `1px solid ${theme.palette.divider}`,
                    background: theme.palette.background.paper as string, fontSize: 12,
                  }}
                  formatter={(v) => [typeof v === 'number' ? `${v.toFixed(1)}%` : `${v}`, 'Avg Attendance']}
                  labelStyle={{ fontWeight: 700, color: theme.palette.text.primary as string }}
                />
                <Area
                  type="monotone" dataKey="avg_pct"
                  stroke={brandTeal} strokeWidth={2.5}
                  fill="url(#trendGrad)" dot={false}
                  activeDot={{ r: 4, fill: brandTeal }}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      {/* ── Section-wise Attendance — Dashboard card layout ──────── */}
      <Card
        sx={{
          borderRadius: 2.5,
          boxShadow: 'none',
          border: '1px solid',
          borderColor: selectedSectionId ? brandTeal : border,
          bgcolor: isDark ? '#121212' : '#ffffff',
          transition: 'border-color 0.2s ease',
        }}
      >
        {/* Card header */}
        <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.92rem' }}>
              Sections Overview
            </Typography>
            <Chip
              label={`${sectionCount} sections`}
              size="small"
              sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600, bgcolor: alpha('#6366f1', 0.12), color: '#6366f1', border: 'none' }}
            />
          </Box>
          {/* Date preset buttons */}
          <ButtonGroup size="small" variant="outlined">
            {PRESETS.map((p) => (
              <Button
                key={p.key}
                onClick={() => {
                  setPreset(p.key)
                  if (p.key === 'custom') setDatePickerOpen(true)
                }}
                variant={preset === p.key ? 'contained' : 'outlined'}
                sx={{
                  textTransform: 'none', fontWeight: 600, fontSize: '0.72rem', px: 1.25,
                  ...(preset === p.key
                    ? { bgcolor: brandTeal, borderColor: brandTeal, color: '#fff', '&:hover': { bgcolor: '#0b7a70' } }
                    : {}),
                }}
              >
                {p.label}
              </Button>
            ))}
          </ButtonGroup>
        </Box>

        {/* Custom date summary — opens the calendar dialog */}
        {preset === 'custom' && (
          <Box sx={{ px: 2, py: 1.5, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, borderBottom: '1px solid', borderColor: border, bgcolor: isDark ? '#18181b' : '#fafafa' }}>
            <Box sx={{ width: 26, height: 26, borderRadius: 1.5, bgcolor: alpha(brandTeal, 0.12), color: brandTeal, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Calendar size={14} />
            </Box>
            <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.72rem', color: 'text.secondary' }}>
              {customDates.size === 0
                ? 'No dates selected'
                : customDates.size === 1
                  ? formatDisplayDate(dateRange[0])
                  : `${formatDisplayDate(dateRange[0])} — ${formatDisplayDate(dateRange[dateRange.length - 1])}`}
            </Typography>
            <Chip
              label={`${customDates.size} day${customDates.size === 1 ? '' : 's'}`}
              size="small"
              sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600, bgcolor: alpha(brandTeal, 0.12), color: brandTeal, border: 'none' }}
            />
            <Button
              size="small"
              startIcon={<Calendar size={13} />}
              onClick={() => setDatePickerOpen(true)}
              sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.72rem', color: brandTeal, ml: 'auto' }}
            >
              Choose Dates
            </Button>
          </Box>
        )}

        {/* Section cards grid — identical visual to Dashboard */}
        <Box sx={{ p: 2 }}>
          {summaryLoading && !sections ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress size={28} /></Box>
          ) : !sections || sections.length === 0 ? (
            <Stack spacing={1.5} alignItems="center" sx={{ py: 6 }}>
              <Box sx={{ width: 48, height: 48, borderRadius: 2, bgcolor: alpha('#71717a', 0.08), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Users size={24} color="#71717a" />
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500, fontSize: '0.84rem' }}>
                No sections configured
              </Typography>
            </Stack>
          ) : (
            <Stack spacing={2.5}>
              {sectionsByYear.map(({ year, label, sections: yearSections }) => (
                <Box key={year}>
                  <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.7rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'text.secondary', mb: 1, display: 'block' }}>
                    {label}
                  </Typography>
                  <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 1 }}>
                    {yearSections.map((section) => {
                      const sectionColor = getSectionColor(section.id)
                      const isHovered = hoveredSectionId === section.id
                      const isSelected = selectedSectionId === section.id
                      const isActive = isHovered || isSelected

                      return (
                        <Box
                          key={section.id}
                          onMouseEnter={() => setHoveredSectionId(section.id)}
                          onMouseLeave={() => setHoveredSectionId(null)}
                          onClick={() => {
                            setRosterTab('present')
                            setSelectedSectionId(selectedSectionId === section.id ? null : section.id)
                          }}
                          sx={{
                            p: 1,
                            borderRadius: 2,
                            bgcolor: isActive ? alpha(sectionColor, 0.06) : (isDark ? '#18181b' : '#fafafa'),
                            border: '1px solid',
                            borderColor: isActive ? sectionColor : border,
                            cursor: 'pointer',
                            transition: 'all 0.15s ease',
                            '&:hover': { transform: 'translateY(-1px)', boxShadow: `0 4px 12px ${alpha(sectionColor, 0.2)}` },
                          }}
                        >
                          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                              <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: sectionColor, flexShrink: 0 }} />
                              <Typography sx={{ fontWeight: 700, fontSize: '0.82rem', color: 'text.primary', lineHeight: 1.2 }}>
                                {shortSectionName(section.name)}
                              </Typography>
                            </Box>
                            <Box
                              onClick={(e) => { e.stopPropagation(); navigate(`/dashboard/academic/classes/${section.id}`) }}
                              sx={{
                                width: 20, height: 20, borderRadius: 1,
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                color: 'text.secondary',
                                transition: 'all 0.15s',
                                '&:hover': { bgcolor: alpha(sectionColor, 0.15) },
                              }}
                            >
                              <ArrowRight size={12} />
                            </Box>
                          </Box>

                          <Typography variant="caption" sx={{ fontSize: '0.66rem', color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5, mt: 0.25, ml: '13px' }}>
                            <Users size={9} />
                            {section.student_count}
                          </Typography>
                        </Box>
                      )
                    })}
                  </Box>
                </Box>
              ))}
            </Stack>
          )}
        </Box>

        {/* ── Selected section detail panel ─────────────────── */}
        {selectedSectionId && (
          <Box
            sx={{
              borderTop: '1px solid', borderColor: alpha(brandTeal, 0.25),
              bgcolor: isDark ? alpha(brandTeal, 0.04) : alpha(brandTeal, 0.02),
              p: 2.5,
            }}
          >
            {(() => {
              const sectionColor = getSectionColor(selectedSectionId)
              const sectionLabel = sections?.find((s) => s.id === selectedSectionId)?.name ?? selectedSectionId
              const roster = sectionRoster ?? { present: [], absent: [] }

              const sectionSummary = selectedSectionSummary
              const enrolledCount =
                sections?.find((s) => s.id === selectedSectionId)?.student_count ??
                (sectionSummary?.total_students && sectionSummary.total_students > 0 ? sectionSummary.total_students : 0)

              const sessionsCount =
                sectionSummary?.sessions_count && sectionSummary.sessions_count > 0
                  ? sectionSummary.sessions_count
                  : conductedSessions.length

              const dashTotals = selectedSectionDashboardTotals
              // Present/Absent always come from the SELECTED section's own
              // attended session (same section-to-attendance resolution as the
              // Admin Dashboard). The union roster only fills in when the exact
              // per-section mapping has nothing, so different sections can never
              // show the same/stale values.
              const presentCount = dashTotals ? dashTotals.present : roster.present.length
              const absentCount = dashTotals ? dashTotals.absent : roster.absent.length

              const accounted = presentCount + absentCount

              const pct = accounted > 0 ? Math.round((presentCount / accounted) * 100) : 0
              const studentsCount = dashTotals ? dashTotals.total : (enrolledCount > 0 ? enrolledCount : (sectionSummary?.total_students ?? accounted))
              const detailLoading = summaryLoading || rosterLoading
              const rosterList = rosterTab === 'present' ? roster.present : roster.absent

              return (
                <>
                  {/* Detail header */}
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 2 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: sectionColor }} />
                      <Typography variant="subtitle2" sx={{ fontWeight: 700, color: sectionColor }}>
                        {shortSectionName(sectionLabel)}
                      </Typography>
                      <Chip
                        label={presetLabel}
                        size="small"
                        sx={{ height: 18, fontSize: '0.65rem', fontWeight: 600, bgcolor: alpha(sectionColor, 0.1), color: sectionColor, border: 'none' }}
                      />
                    </Box>
                    <Button
                      size="small" variant="text"
                      onClick={() => navigate(`/dashboard/academic/classes/${selectedSectionId}`)}
                      sx={{ textTransform: 'none', fontWeight: 700, color: sectionColor, fontSize: '0.78rem' }}
                    >
                      View class →
                    </Button>
                  </Box>

                  {sessionsError && sectionsError ? (
                    <Alert severity="error" sx={{ borderRadius: 2 }}>
                      Failed to load attendance for {shortSectionName(sectionLabel)}.
                    </Alert>
                  ) : !dateRange.length ? (
                    <Alert severity="info" sx={{ borderRadius: 2 }}>
                      Select a date range to view attendance for {shortSectionName(sectionLabel)}.
                    </Alert>
                  ) : detailLoading ? (
                    <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                      <CircularProgress size={26} />
                    </Box>
                  ) : (
                    <>
                      {accounted === 0 && (
                        <Box
                          sx={{
                            mb: 2, px: 1.5, py: 1.25, borderRadius: 2,
                            display: 'flex', alignItems: 'center', gap: 1.5,
                            bgcolor: alpha('#f59e0b', 0.08), border: '1px solid', borderColor: alpha('#f59e0b', 0.25),
                          }}
                        >
                          <BarChart3 size={18} color="#f59e0b" />
                          <Typography variant="body2" color="text.secondary">
                            No attendance recorded for <strong>{shortSectionName(sectionLabel)}</strong> in the selected period.
                          </Typography>
                        </Box>
                      )}
                      {/* Stats row */}
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mb: 2 }}>
                        {[
                          { label: 'Students', value: studentsCount, color: 'text.primary' },
                          { label: 'Present', value: presentCount, color: '#10b981' },
                          { label: 'Absent', value: absentCount, color: '#ef4444' },
                          { label: 'Sessions', value: sessionsCount, color: '#6366f1' },
                        ].map((item) => (
                          <Box key={item.label} sx={{ minWidth: 64 }}>
                            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', fontSize: '0.7rem' }}>
                              {item.label}
                            </Typography>
                            <Typography variant="h6" sx={{ fontWeight: 800, color: item.color, lineHeight: 1.1, fontSize: '1.2rem' }}>
                              {item.value}
                            </Typography>
                          </Box>
                        ))}
                      </Box>

                      {/* Progress bar — real present-vs-absent rate */}
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
                        <LinearProgress
                          variant="determinate"
                          value={Math.min(Math.round(pct), 100)}
                          sx={{
                            flex: 1, height: 8, borderRadius: 4,
                            bgcolor: alpha(getPctColor(pct), 0.15),
                            '& .MuiLinearProgress-bar': { bgcolor: getPctColor(pct), borderRadius: 4 },
                          }}
                        />
                        <Typography variant="body2" sx={{ fontWeight: 800, color: getPctColor(pct), minWidth: 40, textAlign: 'right' }}>
                          {Math.round(pct)}%
                        </Typography>
                      </Box>

                      {/* Present / Absent rosters */}
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1.5 }}>
                        <Tabs
                          value={rosterTab}
                          onChange={(_, v) => setRosterTab(v as 'present' | 'absent')}
                          TabIndicatorProps={{ style: { backgroundColor: rosterTab === 'present' ? '#10b981' : '#ef4444', height: 2 } }}
                          sx={{ minHeight: 32, '& .MuiTab-root': { minHeight: 32, fontSize: '0.72rem', fontWeight: 700, textTransform: 'none' } }}
                        >
                          <Tab value="present" label={`Present (${roster.present.length})`} sx={{ color: rosterTab === 'present' ? '#10b981 !important' : 'text.disabled', px: 0, mr: 2 }} />
                          <Tab value="absent" label={`Absent (${roster.absent.length})`} sx={{ color: rosterTab === 'absent' ? '#ef4444 !important' : 'text.disabled', px: 0 }} />
                        </Tabs>
                      </Box>

                      {rosterList.length === 0 ? (
                        <Typography variant="caption" color="text.disabled" sx={{ display: 'block', py: 2, textAlign: 'center' }}>
                          No {rosterTab} students in this period.
                        </Typography>
                      ) : (
                        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 1 }}>
                          {rosterList.map((roll) => {
                            const isPresent = rosterTab === 'present'
                            const pillColor = isPresent ? '#10b981' : '#ef4444'
                            const studentId = rollToStudentId.get(roll.trim().toUpperCase())
                            return (
                              <Box
                                key={roll}
                                component={studentId ? 'button' : 'div'}
                                type="button"
                                onClick={studentId ? () => navigate(`/dashboard/academic/students/${studentId}`) : undefined}
                                sx={{
                                  display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                                  py: 1.5, px: 1, borderRadius: 2, border: '1px solid',
                                  borderColor: alpha(pillColor, 0.4),
                                  bgcolor: alpha(pillColor, 0.08),
                                  transition: 'all 0.15s ease',
                                  cursor: studentId ? 'pointer' : 'default',
                                  fontFamily: 'inherit',
                                  '&:hover': studentId ? {
                                    transform: 'translateY(-2px)',
                                    boxShadow: `0 4px 12px ${alpha(pillColor, 0.2)}`,
                                    borderColor: pillColor,
                                    bgcolor: alpha(pillColor, 0.14),
                                  } : {},
                                }}
                              >
                                <Typography sx={{ fontWeight: 700, fontSize: '0.8rem', color: pillColor, fontFamily: 'monospace', lineHeight: 1.2, textAlign: 'center' }}>
                                  {roll}
                                </Typography>
                              </Box>
                            )
                          })}
                        </Box>
                      )}
                    </>
                  )}
                </>
              )
            })()}
          </Box>
        )}

        {/* Overall summary footer (only when no section selected) */}
        {!selectedSectionId && summaryData && summaryData.sections.length > 0 && (
          <>
            <Divider />
            <Box sx={{ px: 2.5, py: 2, display: 'flex', flexWrap: 'wrap', gap: 3 }}>
              {(() => {
                // Present and Absent come from the same section-level records the cards display.
                const tp = summaryData.sections.reduce((a, s) => a + s.present, 0)
                const ta = summaryData.sections.reduce((a, s) => a + s.absent, 0)
                // Total Students: institution-wide enrolled count from backend (e.g. 1040),
                // independent of how many were recorded present/absent on the selected day.
                const totalEnrolled = summaryData.total_students
                // Overall %: matches the SAME data source and calculation that produces
                // the 30-Day Attendance Trend graph (displayOverallPct).
                return [
                  { label: 'Total Students', value: totalEnrolled, color: 'text.primary' as const },
                  { label: 'Present',        value: tp, color: '#10b981' },
                  { label: 'Absent',         value: ta, color: '#ef4444' },
                  { label: 'Overall %',      value: `${displayOverallPct.toFixed(1)}%`, color: getPctColor(displayOverallPct) },
                ].map((item) => (
                  <Box key={item.label}>
                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600, display: 'block', fontSize: '0.7rem' }}>{item.label}</Typography>
                    <Typography variant="h6" sx={{ fontWeight: 800, color: item.color, lineHeight: 1.2 }}>{item.value}</Typography>
                  </Box>
                ))
              })()}
            </Box>
          </>
        )}
      </Card>

      {/* ── "Choose Date" calendar dialog ──────────────────────── */}
      <Dialog
        open={datePickerOpen}
        onClose={() => setDatePickerOpen(false)}
        maxWidth="md"
        PaperProps={{
          sx: {
            borderRadius: 2.5,
            border: '1px solid',
            borderColor: border,
            bgcolor: isDark ? '#121212' : '#ffffff',
            overflow: 'hidden',
          },
        }}
      >
        <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' } }}>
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
              bgcolor: headerBg,
            }}
          >
            <Button variant="text" size="small" onClick={() => applyCustomPreset(0, 0)} sx={{ justifyContent: 'flex-start', color: 'text.secondary', fontWeight: 500, textTransform: 'none', fontSize: '0.8rem' }}>Today</Button>
            <Button variant="text" size="small" onClick={() => applyCustomPreset(1, 1)} sx={{ justifyContent: 'flex-start', color: 'text.secondary', fontWeight: 500, textTransform: 'none', fontSize: '0.8rem' }}>Yesterday</Button>
            <Button variant="text" size="small" onClick={() => applyCustomPreset(6, 0)} sx={{ justifyContent: 'flex-start', color: 'text.secondary', fontWeight: 500, textTransform: 'none', fontSize: '0.8rem' }}>Last 7 days</Button>
            <Button variant="text" size="small" onClick={() => applyCustomMonthPreset(0)} sx={{ justifyContent: 'flex-start', color: 'text.secondary', fontWeight: 500, textTransform: 'none', fontSize: '0.8rem' }}>This month</Button>
            <Button variant="text" size="small" onClick={() => applyCustomMonthPreset(1)} sx={{ justifyContent: 'flex-start', color: 'text.secondary', fontWeight: 500, textTransform: 'none', fontSize: '0.8rem' }}>Last month</Button>
            <Button variant="text" size="small" onClick={() => setCustomDates(new Set())} sx={{ justifyContent: 'flex-start', color: '#ef4444', fontWeight: 500, textTransform: 'none', fontSize: '0.8rem' }}>Clear All</Button>
          </Box>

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
                margin: 0,
              },
              '& .rdp-button': { border: 'none !important', outline: 'none !important' },
              '& td.rdp-day_range_start': {
                background: isDark
                  ? 'linear-gradient(to right, transparent 50%, rgba(16, 185, 129, 0.2) 50%) !important'
                  : 'linear-gradient(to right, transparent 50%, #d1fae5 50%) !important',
                borderRadius: '0 !important',
              },
              '& .rdp-day_range_start .rdp-button': {
                backgroundColor: '#10b981 !important',
                color: '#ffffff !important',
                fontWeight: '700 !important',
                borderRadius: '50% !important',
                width: '36px !important',
                height: '36px !important',
              },
              '& td.rdp-day_range_end': {
                background: isDark
                  ? 'linear-gradient(to left, transparent 50%, rgba(16, 185, 129, 0.2) 50%) !important'
                  : 'linear-gradient(to left, transparent 50%, #d1fae5 50%) !important',
                borderRadius: '0 !important',
              },
              '& .rdp-day_range_end .rdp-button': {
                backgroundColor: '#10b981 !important',
                color: '#ffffff !important',
                fontWeight: '700 !important',
                borderRadius: '50% !important',
                width: '36px !important',
                height: '36px !important',
              },
              '& td.rdp-day_range_middle, & .rdp-day_range_middle': {
                backgroundColor: isDark ? 'rgba(16, 185, 129, 0.2) !important' : '#d1fae5 !important',
                borderRadius: '0 !important',
              },
              '& .rdp-day_range_middle .rdp-button': {
                backgroundColor: 'transparent !important',
                color: isDark ? '#a7f3d0 !important' : '#065f46 !important',
                fontWeight: '600 !important',
                borderRadius: '0 !important',
              },
              '& .rdp-day_selected:not(.rdp-day_range_middle):not(.rdp-day_range_start):not(.rdp-day_range_end) .rdp-button': {
                backgroundColor: '#10b981 !important',
                color: '#ffffff !important',
                fontWeight: '700 !important',
                borderRadius: '50% !important',
              },
              '& .rdp-button:hover:not(.rdp-day_selected):not(.rdp-day_range_start):not(.rdp-day_range_end)': {
                backgroundColor: isDark ? 'rgba(16, 185, 129, 0.15) !important' : 'rgba(16, 185, 129, 0.1) !important',
                borderRadius: '50% !important',
              },
              '& .rdp-head_cell': { color: 'text.secondary', fontWeight: 500, fontSize: '0.8rem' },
            }}
          >
            <DayPicker
              mode="multiple"
              selected={customDatesArray}
              onSelect={(days) => {
                if (!days) {
                  setCustomDates(new Set())
                } else {
                  const next = new Set(days.map((d) => toLocalDate(d)))
                  if (next.size > 60) return
                  setCustomDates(next)
                }
              }}
              disabled={{ after: new Date(todayStr() + 'T23:59:59') }}
            />
          </Box>
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', px: 2, py: 1.5, borderTop: '1px solid', borderColor: border }}>
          <Button onClick={() => setDatePickerOpen(false)} variant="contained" size="small" sx={{ borderRadius: 2, fontWeight: 600, textTransform: 'none', bgcolor: brandTeal, px: 2.5 }}>
            Done ({customDates.size} day{customDates.size !== 1 ? 's' : ''})
          </Button>
        </Box>
      </Dialog>

      {/* ── Defaulters modal ─────────────────────────────────── */}
      <Dialog
        open={defaulterModalOpen}
        onClose={() => setDefaulterModalOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 2.5, overflow: 'hidden' } }}
      >
        <DialogTitle sx={{ px: 2.5, py: 2, borderBottom: '1px solid', borderColor: border, display: 'flex', alignItems: 'center', justifyContent: 'space-between', bgcolor: headerBg }}>
          <Box>
            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>Defaulters</Typography>
            <Typography variant="caption" color="text.secondary">
              {defaultersLoading ? '…' : `${defaulterCount} `}students with cumulative attendance below {defaulterThreshold}%
            </Typography>
          </Box>
          <IconButton size="small" onClick={() => setDefaulterModalOpen(false)}>
            <X size={16} />
          </IconButton>
        </DialogTitle>
        <DialogContent dividers sx={{ p: 0 }}>
          {defaulterListLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress size={28} /></Box>
          ) : defaulterRows.length === 0 ? (
            <Box sx={{ p: 4, textAlign: 'center' }}>
              <Stack spacing={1.5} alignItems="center">
                <Box sx={{ width: 48, height: 48, borderRadius: 2, bgcolor: alpha('#10b981', 0.1), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Users size={24} color="#10b981" />
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500, fontSize: '0.84rem' }}>
                  No students below the attendance threshold.
                </Typography>
              </Stack>
            </Box>
          ) : (
            <Stack sx={{ maxHeight: '55vh', overflow: 'auto', p: 1.5 }} spacing={0.75}>
              {defaulterRows.map((d) => (
                <Box
                  key={`${d.section}-${d.roll}`}
                  sx={{
                    display: 'flex', alignItems: 'center', gap: 1.5,
                    p: 1.25, borderRadius: 2,
                    bgcolor: isDark ? '#18181b' : '#fafafa',
                    border: '1px solid', borderColor: border,
                  }}
                >
                  <Box sx={{ width: 32, height: 32, borderRadius: 1.5, bgcolor: alpha('#ef4444', 0.1), display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <AlertTriangle size={15} color="#ef4444" />
                  </Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography sx={{ fontWeight: 700, fontSize: '0.78rem', lineHeight: 1.2 }}>
                      {d.name || d.roll || '—'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem', fontFamily: 'monospace', display: 'block' }}>
                      {d.roll ? `${d.roll} · ` : ''}{shortSectionName(d.section)}
                    </Typography>
                  </Box>
                  <Typography sx={{ fontWeight: 800, fontSize: '0.78rem', color: '#ef4444', flexShrink: 0 }}>
                    {typeof d.percentage === 'number' ? `${d.percentage.toFixed(1)}%` : '—'}
                  </Typography>
                </Box>
              ))}
            </Stack>
          )}
        </DialogContent>
      </Dialog>
    </Box>
  )
}

export default AdminAttendance
