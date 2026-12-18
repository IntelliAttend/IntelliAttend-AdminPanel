import React, { useState, useMemo, useCallback } from 'react'
import {
  Box, Typography, Card, CardContent, Stack,
  CircularProgress, alpha, useTheme, Button, ButtonGroup,
  Dialog, DialogTitle, DialogContent, IconButton,
} from '@mui/material'
import {
  Users, AlertTriangle, TrendingUp,
  Calendar, RefreshCw, X,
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
import { SectionOverview } from '../components/SectionOverview'
import {
  shortSectionName,
  getPctColor,
  type SectionOverviewDetail,
  type SectionOverviewFooterStat,
} from '../components/sectionOverviewUtils'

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


const formatDisplayDate = (d: string) => {
  const dt = new Date(d + 'T00:00:00')
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
}

const formatCopyDate = (iso: string) => {
  const [y, m, d] = iso.split('-')
  return [d, m, y].join('/')
}

const ROMAN_TOKENS = new Set(['I', 'II', 'III', 'IV', 'V'])
const sectionTitleForCopy = (section: { name?: string; academic_year?: string | number } | undefined): string => {
  const tokens = String(section?.name || '').split(' ').filter(Boolean)
  const year = String(section?.academic_year ?? '').trim()
  const rest = ROMAN_TOKENS.has(tokens[0]) ? tokens.slice(1) : tokens
  if (rest.length <= 1) return rest.join('_').toUpperCase()
  const letter = rest[rest.length - 1]
  const dept = rest.slice(0, -1)
  const last = /^[a-zA-Z]+$/.test(letter) && year ? `${year}${letter}` : letter
  return [...dept, last].join('_').toUpperCase()
}

const getRollDisplay = (roll: string): string => {
  const isLateral = roll.toUpperCase().includes('N35')
  const digits = roll.slice(-2)
  return isLateral ? `Le-${digits}` : digits
}

const copyToClipboard = async (text: string): Promise<boolean> => {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // fallback below
  }
  try {
    const textarea = document.createElement('textarea')
    textarea.value = text
    textarea.style.position = 'fixed'
    textarea.style.left = '-9999px'
    textarea.style.top = '-9999px'
    document.body.appendChild(textarea)
    textarea.focus()
    textarea.select()
    const ok = document.execCommand('copy')
    document.body.removeChild(textarea)
    return ok
  } catch {
    return false
  }
}

// ─── Preset types ─────────────────────────────────────────────────────────────

type Preset = 'today' | 'yesterday' | 'custom'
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
  // Custom "Choose Date" selection — multiple IST dates (YYYY-MM-DD),
  // but attendance is computed for ONE exact date at a time (activeDate).
  const [customDates, setCustomDates] = useState<string[]>([])
  const [activeDate, setActiveDate] = useState<string | null>(null)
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
    if (preset === 'custom') return activeDate ? [activeDate] : []
    return []
  }, [preset, activeDate])

  const presetLabel = useMemo(() => {
    if (preset !== 'custom' || !activeDate) {
      return PRESETS.find((p) => p.key === preset)?.label ?? ''
    }
    return formatDisplayDate(activeDate)
  }, [preset, activeDate])

  // The picked IST dates as Date objects for the multi-date calendar.
  const customSelectedDates = useMemo(
    () => customDates.map((d) => new Date(d + 'T00:00:00')),
    [customDates]
  )

  const activeViewDate =
    preset === 'today' ? todayStr() : preset === 'yesterday' ? yesterdayStr() : activeDate

  const sectionDateChips = (() => {
    const items: { key: string; label: string; value: string }[] =
      preset === 'yesterday'
        ? [{ key: 'yesterday', label: 'Yesterday', value: yesterdayStr() }]
        : [
            { key: 'today', label: 'Today', value: todayStr() },
            ...[...customDates]
              .filter((d) => d !== todayStr())
              .sort((a, b) => b.localeCompare(a))
              .map((d) => ({ key: d, label: formatDisplayDate(d), value: d })),
          ]
    return items.map((it) => ({
      key: it.key,
      label: it.label,
      active: !!activeViewDate && activeViewDate === it.value,
      onClick: () => setActiveDate(it.value),
    }))
  })()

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
  // keyed by the internal id, others by the section name), so match against BOTH
  // — but only as EXACT identifiers, exactly like the Admin Dashboard resolves
  // a section. Short names, cleaned strings, or code guesses are display-label
  // logic and can resolve a DIFFERENT section's row, which would feed that
  // section's counts back into the selected section.
  const selectedSectionSummary = useMemo(() => {
    if (!summaryData || !selectedSectionId) return undefined
    const card = sections?.find((s) => s.id === selectedSectionId)
    const cardId = (selectedSectionId || '').trim().toLowerCase()
    const cardName = ((card?.name || '') || '').trim().toLowerCase()

    return summaryData.sections.find((s) => {
      const sid = (s.section_id || '').trim().toLowerCase()
      const sname = (s.section_name || '').trim().toLowerCase()
      return sid === cardId || sname === cardId || (cardName && (sname === cardName || sid === cardName))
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

  // Conducted sessions FOR THE SELECTED SECTION within the selected dates,
  // using the EXACT criteria the Admin Dashboard's Sections Overview uses
  // (its `dateConductedSessions`): the session must carry the section's real
  // identifier, its status must be conducted, and the IST calendar date of its
  // `started_at` (`created_at` fallback) must lie inside the selected dates.
  // No short names, cleaned labels, or code/department guessing — a section
  // with no conducted session on the selected date yields an EMPTY list, so it
  // can never surface another section's or another day's attendance.
  const conductedSessions = useMemo(() => {
    if (!selectedSectionId) return []
    const card = sections?.find((s) => s.id === selectedSectionId)
    const sectionIds = new Set([selectedSectionId, reportSectionId].filter(Boolean))
    const sectionNames = new Set([card?.name, selectedSectionSummary?.section_name].filter(Boolean))
    const isConducted = (st: string) => ['active', 'in_progress', 'completed', 'ended', 'closed'].includes((st || '').toLowerCase())

    return (combinedSectionSessions ?? []).filter((s) => {
      // Section guard — exact real identifiers only (never display labels).
      if (!sectionIds.has((s.section_id || '').trim()) && !sectionNames.has((s.section_name || '').trim())) return false
      if (!isConducted(s.status || '')) return false
      // Date guard — the Dashboard's convention: IST date of started_at /
      // created_at must be inside the selected set. Strict: sessions whose date
      // cannot be resolved are excluded rather than kept.
      const d = toSessionDate(s.started_at || s.created_at)
      return !!d && selectedDates.has(d)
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

  // Candidate sessions ordered from newest to oldest for the selected section and date.
  // ONLY sessions that are genuinely CONDUCTED and whose session date is confirmed
  // within the selected dates qualify as attendance sources: a scheduled/placeholder
  // session, or a session with no parseable date, is never treated as
  // conducted-in-range — so a section with no conducted session on the selected
  // date contributes zero attendance (no fallback to another day).
  const conductedInRangeSessions = useMemo(() => {
    const isConductedStatus = (st: string) => ['active', 'in_progress', 'completed', 'ended', 'closed'].includes((st || '').toLowerCase())
    return sortedConductedSessions.filter((s) => {
      if (!isConductedStatus(s.status || '')) return false
      const d = toSessionDate(s.started_at || s.created_at)
      return !!d && selectedDates.has(d)
    })
  }, [sortedConductedSessions, selectedDates])

  const candidateSessionIds = useMemo(() => {
    return conductedInRangeSessions.map((s) => s.id).filter(Boolean)
  }, [conductedInRangeSessions])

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
      for (const s of conductedInRangeSessions) {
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
  // Only sessions conducted within the selected date range are recorded: a
  // section with no conducted session in the range resolves to nothing, so a
  // selected section never falls back to a previous day's attendance.
  // Built from the SAME ['admin','sessions',200,0] cache the Dashboard reads and
  // augmented with the page's already-loaded full session list for long ranges.
  const sectionLatestRecorded = useMemo(() => {
    const map = new Map<string, SessionRecord>()
    const tsOf = (s: SessionRecord) => new Date(s.started_at || s.created_at || 0).getTime() || 0
    const isConducted = (st: string) => ['active', 'in_progress', 'completed', 'ended', 'closed'].includes((st || '').toLowerCase())
    const push = (key: string, s: SessionRecord) => {
      if (!key) return
      const d = toSessionDate(s.started_at || s.created_at)
      if (d && selectedDates.has(d)) {
        const entry = map.get(key)
        if (!entry || tsOf(s) > tsOf(entry)) map.set(key, s)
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
  // against the per-section mapping above. Only a conducted session WITHIN the
  // selected date range is shown for the section — never a previous day's
  // recorded session when the selected period has none.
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
    const tsOf = (s: SessionRecord) => new Date(s.started_at || s.created_at || 0).getTime() || 0
    const chosen = Array.from(keys)
      .map((k) => sectionLatestRecorded.get(k))
      .filter((s): s is SessionRecord => !!s)
      .sort((a, b) => tsOf(b) - tsOf(a))[0]
    if (!chosen) return null
    return {
      present: chosen.present_count ?? 0,
      absent: chosen.absent_count ?? 0,
      total: (chosen.present_count ?? 0) + (chosen.absent_count ?? 0),
      sessionId: chosen.id,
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


  // Lightweight detail builder for ANY section id — used for BOTH the locked
  // (clicked) detail AND the temporary hover detail so both views are identical.
  // For hover we use summaryData (already loaded for all sections) which gives
  // present/absent/sessions counts. Roster pills are empty on hover (no extra
  // API call) — they only populate once the section is clicked and locked,
  // which triggers the per-session fetches already wired below.
  const buildAdminDetailForSection = useCallback(
    (sectionId: string): SectionOverviewDetail => {
      const card = sections?.find((s) => s.id === sectionId)
      const enrolledCount = card?.student_count ?? 0
      const cardId = sectionId.trim().toLowerCase()
      const cardName = (card?.name || '').trim().toLowerCase()

      // Resolve the daily-summary row for this section (same logic as selectedSectionSummary).
      const summaryRow = summaryData?.sections.find((s) => {
        const sid = (s.section_id || '').trim().toLowerCase()
        const sname = (s.section_name || '').trim().toLowerCase()
        return sid === cardId || sname === cardId || (cardName && (sname === cardName || sid === cardName))
      })

      const sessionsCount = summaryRow?.sessions_count ?? 0
      const hasConducted = sessionsCount > 0

      const presentCount = hasConducted ? (summaryRow?.present ?? 0) : 0
      const absentCount = hasConducted ? (summaryRow?.absent ?? 0) : 0
      const accounted = presentCount + absentCount
      const pct = accounted > 0 ? Math.round((presentCount / accounted) * 100) : 0
      const studentsCount = enrolledCount > 0 ? enrolledCount : (summaryRow?.total_students ?? accounted)

      return {
        sectionLabel: card?.name ?? sectionId,
        presentCount,
        absentCount,
        studentsCount,
        sessionsCount,
        pct,
        // Roster pills are intentionally empty for the hover preview — they
        // load only when the section is locked (clicked), which triggers the
        // per-session detail fetches. The counts above are always accurate.
        roster: { present: [], absent: [] },
      }
    },
    [sections, summaryData]
  )

  // Hovered-section detail — drives the temporary preview in the detail panel
  // while nothing is locked. Computed from already-loaded summaryData so
  // hovering NEVER fires a new network request.
  const adminHoveredDetail = useMemo<SectionOverviewDetail | null>(
    () => (hoveredSectionId ? buildAdminDetailForSection(hoveredSectionId) : null),
    [hoveredSectionId, buildAdminDetailForSection]
  )

  // Props for the shared Sections Overview card (see ./SectionOverview). All
  // values are derived exactly as the card previously computed them inline.
  const adminSectionOverviewDetail = useMemo<SectionOverviewDetail | null>(() => {
    if (!selectedSectionId) return null
    const card = sections?.find((s) => s.id === selectedSectionId)
    const roster = sectionRoster ?? { present: [], absent: [] }
    const enrolledCount =
      card?.student_count ??
      (selectedSectionSummary?.total_students && selectedSectionSummary.total_students > 0 ? selectedSectionSummary.total_students : 0)

    // GUARD: if no conducted session exists for this section on the selected
    // date(s), treat ALL attendance as zero — never fall back to a stale
    // dashboard session or a previous day's summary row.
    const hasConductedInRange = conductedInRangeSessions.length > 0

    const sessionsCount = hasConductedInRange
      ? (selectedSectionSummary?.sessions_count && selectedSectionSummary.sessions_count > 0
          ? selectedSectionSummary.sessions_count
          : conductedInRangeSessions.length)
      : 0

    // Only use dashTotals when there are confirmed conducted sessions for this
    // section on the selected date — never when conductedInRangeSessions is empty.
    const dashTotals = hasConductedInRange ? selectedSectionDashboardTotals : null
    const presentCount = hasConductedInRange
      ? (dashTotals ? dashTotals.present : roster.present.length)
      : 0
    const absentCount = hasConductedInRange
      ? (dashTotals ? dashTotals.absent : roster.absent.length)
      : 0
    const accounted = presentCount + absentCount
    const pct = accounted > 0 ? Math.round((presentCount / accounted) * 100) : 0
    const studentsCount = dashTotals
      ? dashTotals.total
      : enrolledCount > 0
        ? enrolledCount
        : (selectedSectionSummary?.total_students ?? accounted)
    return {
      sectionLabel: card?.name ?? selectedSectionId,
      presentCount,
      absentCount,
      studentsCount,
      sessionsCount,
      pct,
      roster: hasConductedInRange ? roster : { present: [], absent: [] },
    }
  }, [
    selectedSectionId,
    sections,
    selectedSectionSummary,
    conductedInRangeSessions,
    sectionRoster,
    selectedSectionDashboardTotals,
  ])

  // Copies ONE exact date's attendance summary for the selected section in the
  // requested plain-text format with the exact student identifier displayed on the pill.
  const copyAttendanceForDate = useCallback(
    async (date: string) => {
      if (!selectedSectionId || !sections) return false
      const card = sections.find((s) => s.id === selectedSectionId)
      const title = sectionTitleForCopy(card)
      const sectionName = card?.name || title
      const roster = adminSectionOverviewDetail?.roster ?? { present: [], absent: [] }

      const text =
        roster.present.length + roster.absent.length === 0
          ? [
              title,
              formatCopyDate(date),
              `No attendance recorded for ${sectionName} in the selected period.`,
            ].join('\n')
          : [
              title,
              formatCopyDate(date),
              '',
              `Absentees: ${roster.absent.map(getRollDisplay).join(', ')}`,
              '',
              `Present: ${roster.present.map(getRollDisplay).join(', ')}`,
              '',
              `Absent: ${roster.absent.length}`,
              `Present: ${roster.present.length}`,
              `Total: ${roster.present.length + roster.absent.length}`,
            ].join('\n')
      return copyToClipboard(text)
    },
    [selectedSectionId, sections, adminSectionOverviewDetail]
  )

  // Copy for the CURRENTLY selected section + date (the active date chip).
  const copySelectedAttendance = useCallback(async () => {
    if (activeViewDate) return copyAttendanceForDate(activeViewDate)
    return false
  }, [activeViewDate, copyAttendanceForDate])

  const adminFooterStats = useMemo<SectionOverviewFooterStat[] | null>(() => {
    if (!summaryData || summaryData.sections.length === 0) return null
    const tp = summaryData.sections.reduce((a, s) => a + s.present, 0)
    const ta = summaryData.sections.reduce((a, s) => a + s.absent, 0)
    return [
      { label: 'Total Students', value: summaryData.total_students, color: 'text.primary' },
      { label: 'Present', value: tp, color: '#10b981' },
      { label: 'Absent', value: ta, color: '#ef4444' },
      { label: 'Overall %', value: `${displayOverallPct.toFixed(1)}%`, color: getPctColor(displayOverallPct) },
    ]
  }, [summaryData, displayOverallPct])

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
            <Box sx={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
              <Box sx={{ width: { xs: 720, sm: '100%' } }}>
                <ResponsiveContainer width="100%" height={200}>
                  <AreaChart data={chartData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={brandTeal} stopOpacity={0.2} />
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
              </Box>
            </Box>
          )}
        </CardContent>
      </Card>

      {/* ── Section-wise Attendance — Dashboard card layout ──────── */}
      <SectionOverview
        sections={sections ?? []}
        sectionsByYear={sectionsByYear}
        selectedSectionId={selectedSectionId}
        hoveredSectionId={hoveredSectionId}
        onSectionHover={setHoveredSectionId}
        onSectionClick={(id) => {
          setRosterTab('present')
          setSelectedSectionId((prev) => (prev === id ? null : id))
        }}
        onNavigateSectionClass={(id) => navigate(`/dashboard/academic/classes/${id}`)}
        detail={adminSectionOverviewDetail}
        hoverDetail={adminHoveredDetail}
        enableHoverDetail
        presetLabel={presetLabel}
        sectionDateChips={sectionDateChips}
        detailLoading={summaryLoading || rosterLoading}
        rosterTab={rosterTab}
        onRosterTabChange={setRosterTab}
        rollToStudentId={rollToStudentId}
        onViewClass={(id) => navigate(`/dashboard/academic/classes/${id}`)}
        loading={summaryLoading && !sections}
        detailError={sessionsError && sectionsError}
        noDateRange={!dateRange.length}
        onOpenStudent={(studentId) => navigate(`/dashboard/academic/students/${studentId}`)}
        showShortRolls
        onCopy={copySelectedAttendance}
        footerStats={adminFooterStats}
        headerExtra={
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
        }
        headerBelow={
          preset === 'custom' ? (
            <Box sx={{ px: 2, py: 1.5, display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1.5, borderBottom: '1px solid', borderColor: border, bgcolor: isDark ? '#18181b' : '#fafafa' }}>
              <Box sx={{ width: 26, height: 26, borderRadius: 1.5, bgcolor: alpha(brandTeal, 0.12), color: brandTeal, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Calendar size={14} />
              </Box>
              <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.72rem', color: 'text.secondary' }}>
                {customDates.length > 0
                  ? `${customDates.length} date${customDates.length > 1 ? 's' : ''} selected — pick a date chip next to a section to view its attendance`
                  : 'No dates selected yet'}
              </Typography>
              <Button
                size="small"
                startIcon={<Calendar size={13} />}
                onClick={() => setDatePickerOpen(true)}
                sx={{ textTransform: 'none', fontWeight: 600, fontSize: '0.72rem', color: brandTeal, ml: 'auto' }}
              >
                Choose Dates
              </Button>
            </Box>
          ) : undefined
        }
      />

      {/* ── "Choose Date" calendar dialog (multiple dates) ───── */}
      <Dialog
        open={datePickerOpen}
        onClose={() => setDatePickerOpen(false)}
        maxWidth="xs"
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
        <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Calendar size={15} color={brandTeal} />
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Select Dates
            </Typography>
          </Box>
          <IconButton size="small" onClick={() => setDatePickerOpen(false)}>
            <X size={16} />
          </IconButton>
        </Box>
        <Box
          sx={{
            p: 2,
            display: 'flex',
            justifyContent: 'center',
            '& .rdp': {
              '--rdp-accent-color': brandTeal,
              '--rdp-background-color': 'transparent',
              margin: 0,
            },
            '& .rdp-button': { border: 'none !important', outline: 'none !important' },
          }}
        >
          <DayPicker
            mode="multiple"
            selected={customSelectedDates}
            onSelect={(days) => {
              if (days) {
                const list = Array.from(days).map(toLocalDate).sort((a, b) => b.localeCompare(a))
                setCustomDates(list)
                setActiveDate(list.length ? list[0] : null)
              } else {
                setCustomDates([])
                setActiveDate(null)
              }
            }}
            disabled={{ after: new Date(todayStr() + 'T23:59:59') }}
            defaultMonth={customSelectedDates[0] ?? new Date()}
          />
        </Box>
        <Box sx={{ px: 2, pb: 0.5, display: 'flex', justifyContent: 'center' }}>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.7rem' }}>
            Select one or more dates — each shows that day's attendance only.
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, px: 2, py: 1.5, borderTop: '1px solid', borderColor: border }}>
          <Button
            size="small"
            onClick={() => {
              setCustomDates([])
              setActiveDate(null)
              setDatePickerOpen(false)
            }}
            sx={{ borderRadius: 2, fontWeight: 600, textTransform: 'none', color: brandTeal }}
          >
            Clear
          </Button>
          <Button
            size="small"
            variant="contained"
            onClick={() => setDatePickerOpen(false)}
            sx={{ borderRadius: 2, fontWeight: 600, textTransform: 'none', bgcolor: brandTeal, px: 2.5 }}
          >
            Done
          </Button>
        </Box>
      </Dialog>

      {/* ── Defaulters modal ─────────────────────────────────── */}
      <Dialog aria-labelledby="dialog-title-1"
        open={defaulterModalOpen}
        onClose={() => setDefaulterModalOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 2.5, overflow: 'hidden' } }}
      >
        <DialogTitle id="dialog-title-1" sx={{ px: 2.5, py: 2, borderBottom: '1px solid', borderColor: border, display: 'flex', alignItems: 'center', justifyContent: 'space-between', bgcolor: headerBg }}>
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
