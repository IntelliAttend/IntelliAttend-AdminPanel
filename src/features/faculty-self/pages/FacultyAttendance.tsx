import React, { useCallback, useMemo, useState } from 'react'
import {
  Box, Typography, Card, Grid, Skeleton, useTheme, alpha,
  Button, ButtonGroup, IconButton, Dialog, Chip, CircularProgress,
  Stack,
} from '@mui/material'
import {
  Users, CheckCircle2, TrendingUp, BarChart3, Calendar, X, type LucideIcon,
} from 'lucide-react'
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip as RechartsTooltip,
  XAxis, YAxis, ReferenceLine,
} from 'recharts'
import { DayPicker } from 'react-day-picker'
import 'react-day-picker/dist/style.css'
import { motion, type Variants } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useQueries } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { useAuthStore } from '@store/authStore'
import { useFacultyAllSessionHistory, useFacultyCohorts, useFacultyTimetable, useFacultyStudents } from '../hooks/useFaculty'
import { getSessionId } from '@features/sessions/lib/sessionIdentity'
import { toISTDate, sessionISTDate } from '../../../shared/utils/date'
import { SectionOverview } from '@features/sessions/components/SectionOverview'
import {
  getPctColor,
  type SectionOverviewDetail,
  type SectionOverviewFooterStat,
} from '@features/sessions/components/sectionOverviewUtils'
import { formatSectionLabel, sectionStudyYear } from '@shared/utils/sectionLabel'

const containerVariants: Variants = {
  // No page-level opacity fade: it would fade the Attendance Trend chart in with
  // the rest of the page. Cards still stagger in individually via `item`.
  hidden: {},
  visible: { transition: { staggerChildren: 0.08 } },
}
const item: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.35, ease: 'easeOut' } }
}

// ─── Date helpers (mirrors Admin Attendance) ──────────────────────────────────
// Session dates are derived in the IST (Asia/Kolkata) calendar independent of
// the browser's timezone, and the presets compute their date strings from that
// same calendar — so "Today", "Yesterday" and the "Choose Date" calendar always
// agree with the session-date filter below.
const shiftISODate = (iso: string, days: number) => {
  const [y, m, d] = iso.split('-').map(Number)
  if (!y || !m || !d) return iso
  const shifted = new Date(Date.UTC(y, m - 1, d + days))
  const mo = String(shifted.getUTCMonth() + 1).padStart(2, '0')
  const day = String(shifted.getUTCDate()).padStart(2, '0')
  return `${shifted.getUTCFullYear()}-${mo}-${day}`
}

const todayStr = () => toISTDate(new Date())

const yesterdayStr = () => shiftISODate(todayStr(), -1)

const formatDisplayDate = (d: string) => {
  const dt = new Date(d + 'T00:00:00')
  return dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
}

const toLocalDate = (d: Date) => {
  const y = d.getFullYear()
  const mo = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${mo}-${day}`
}

const formatCopyDate = (iso: string) => {
  const [y, m, d] = iso.split('-')
  return [d, m, y].join('/')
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

// Copy title for a section's attendance summary — "IV CSE AIML A" → "CSE_AIML_4A"
// (roman study year replaced by its numeric digit, spaces → underscores).
const ROMAN_TOKENS = new Set(['I', 'II', 'III', 'IV', 'V'])

// Custom trend-chart tooltip (recharts cloneElement target) — shows the day's
// present/absent/session counts alongside the attendance %.
const TrendTooltip = ({
  active,
  payload,
  label,
  isDark,
  border,
}: {
  active?: boolean
  payload?: Array<{ payload?: { pct: number; present: number; absent: number; sessions: number } }>
  label?: string
  isDark: boolean
  border: string
}) => {
  if (!active || !payload || payload.length === 0 || !payload[0]?.payload) return null
  const p = payload[0].payload
  return (
    <Box
      sx={{
        borderRadius: 2,
        border: '1px solid',
        borderColor: border,
        bgcolor: isDark ? '#1a1a1a' : '#ffffff',
        px: 1.5,
        py: 1,
        boxShadow: 3,
      }}
    >
      <Typography sx={{ fontWeight: 700, fontSize: '0.72rem', color: 'text.primary' }}>{label}</Typography>
      <Typography sx={{ fontWeight: 800, fontSize: '0.8rem', color: getPctColor(p.pct) }}>
        {p.pct.toFixed(1)}%
      </Typography>
      <Typography variant="caption" sx={{ display: 'block', fontSize: '0.66rem', color: 'text.secondary' }}>
        Present {p.present} · Absent {p.absent} · {p.sessions} session{p.sessions !== 1 ? 's' : ''}
      </Typography>
    </Box>
  )
}

// ─── Trend chart sub-component ────────────────────────────────────────────────
// Mirrors the Admin Attendance trend chart: same graph components and chart
// configuration (ResponsiveContainer → AreaChart → gradient fill → monotone
// Area). The Area keeps Recharts 3's DEFAULT animation — `isAnimationActive:
// 'auto'` (one smooth draw-in on first mount, no re-animation on later data
// updates). No `isAnimationActive`/`animationDuration` override is applied, so
// Faculty loads and reveals exactly like Admin.
//
// Isolated from parent re-renders via React.memo WITH a custom equality
// function. Default React.memo uses shallow equality — trendData is an array
// whose reference changes every time any upstream useMemo recomputes (e.g. when
// useQueries resolves another batch result), even when the chart data values are
// identical. Without the comparator an identical re-render would restart the
// Area's transition, replaying the draw-in glitch.
//
// The custom comparator compares trendData POINT-BY-POINT by value (max 8
// points = CHART_DAYS), so the first-mount draw-in plays exactly once and later
// identical renders never replay it.

type TrendPoint = { date: string; label: string; pct: number; present: number; absent: number; sessions: number }

interface TrendChartProps {
  trendData: TrendPoint[]
  isDark: boolean
  border: string
  brandTeal: string
  textSecondary: string
  textPrimary: string
}

function trendPropsEqual(prev: TrendChartProps, next: TrendChartProps): boolean {
  // Scalar props — standard value comparison
  if (
    prev.isDark !== next.isDark ||
    prev.border !== next.border ||
    prev.brandTeal !== next.brandTeal ||
    prev.textSecondary !== next.textSecondary ||
    prev.textPrimary !== next.textPrimary
  ) return false
  // Array — compare by content, not reference
  if (prev.trendData.length !== next.trendData.length) return false
  for (let i = 0; i < next.trendData.length; i++) {
    const p = prev.trendData[i], n = next.trendData[i]
    if (
      p.date !== n.date ||
      p.pct !== n.pct ||
      p.present !== n.present ||
      p.absent !== n.absent ||
      p.sessions !== n.sessions
    ) return false
  }
  return true // identical content — skip re-render and skip re-animation
}

const TrendChart = React.memo(function TrendChart({
  trendData,
  isDark,
  border,
  brandTeal,
  textSecondary,
  textPrimary,
}: TrendChartProps) {
  return (
    <ResponsiveContainer width="100%" height={200}>
      <AreaChart data={trendData} margin={{ top: 4, right: 8, left: -20, bottom: 0 }}>
        <defs>
          <linearGradient id="facultyTrendGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stopColor={brandTeal} stopOpacity={0.2} />
            <stop offset="95%" stopColor={brandTeal} stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke={border} vertical={false} />
        <XAxis
          dataKey="label"
          tick={{ fontSize: 11, fill: textSecondary }}
          tickLine={false} axisLine={false}
          interval={Math.max(0, Math.floor(trendData.length / 8) - 1)}
        />
        <YAxis
          domain={[0, 100]}
          tick={{ fontSize: 11, fill: textSecondary }}
          tickLine={false} axisLine={false}
          tickFormatter={(v: number) => `${v}%`}
        />
        <ReferenceLine y={75} stroke={alpha('#f59e0b', 0.6)} strokeDasharray="4 4" />
        <RechartsTooltip
          content={<TrendTooltip isDark={isDark} border={border} />}
          labelStyle={{ fontWeight: 700, color: textPrimary }}
        />
        <Area
          type="monotone" dataKey="pct"
          stroke={brandTeal} strokeWidth={2.5}
          fill="url(#facultyTrendGrad)" dot={false}
          activeDot={{ r: 4, fill: brandTeal }}
        />
      </AreaChart>
    </ResponsiveContainer>
  )
}, trendPropsEqual)

// Enriched KPI stat card: colored tile icon, big value, uppercase label and a
// status footer line. Values are always scoped to the active date filter.
const KpiCard: React.FC<{
  label: string
  value: string
  icon: LucideIcon
  accent: string
  footer?: string
  footerColor?: string
  isDark: boolean
  border: string
}> = ({ label, value, icon: Icon, accent, footer, footerColor, isDark, border }) => (
    <Card
      sx={{
        position: 'relative',
        overflow: 'hidden',
        p: 2.25,
        borderRadius: 2.5,
        boxShadow: 'none',
        border: '1px solid',
        borderColor: border,
        bgcolor: isDark ? alpha('#fff', 0.02) : '#fff',
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
        transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
        '&:hover': {
          borderColor: alpha(accent, 0.4),
          boxShadow: isDark ? `0 4px 20px rgba(0,0,0,0.4)` : `0 4px 18px ${alpha(accent, 0.12)}`,
          transform: 'translateY(-2px)',
        },
      }}
    >
      <Box aria-hidden sx={{ position: 'absolute', top: 0, left: 0, right: 0, height: 3, bgcolor: accent, opacity: isDark ? 0.7 : 0.9 }} />
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
        <Box
          sx={{
            width: 46,
            height: 46,
            borderRadius: 2,
            bgcolor: alpha(accent, isDark ? 0.16 : 0.1),
            color: accent,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Icon size={22} strokeWidth={2} />
        </Box>
        <Box sx={{ minWidth: 0, textAlign: 'right' }}>
          <Typography sx={{ fontWeight: 800, lineHeight: 1.05, letterSpacing: '-0.02em', fontSize: '1.95rem' }}>
            {value}
          </Typography>
          <Typography variant="caption" sx={{ fontWeight: 700, display: 'block', mt: 0.25, fontSize: '0.68rem', color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.6 }}>
            {label}
          </Typography>
        </Box>
      </Box>
      {footer ? (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
          <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: footerColor ?? accent, flexShrink: 0 }} />
          <Typography variant="caption" sx={{ fontWeight: 600, fontSize: '0.7rem', color: 'text.secondary', lineHeight: 1.3 }}>
            {footer}
          </Typography>
        </Box>
      ) : null}
    </Card>
  )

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

// Per-section present/absent rosters for ONE exact set of IST dates. This is the
// same algorithm the section card uses (latest owned session on the date, present
// matched by student_id then roll_number, absent = the section's roster remainder)
// so a copied summary can never diverge from the displayed view, and never
// combines or falls back to another date's attendance.
const buildSectionRosters = (opts: {
  rawSessions: any[]
  assignedSet: Set<string>
  sessionAttendanceMap: Map<string, { present: number; absent: number; total: number; records: any[] }>
  rosterBySection: Map<string, { idKey: string; rollKey: string; roll: string }[]>
  idToRoll: Map<string, string>
  dateSet: Set<string>
}) => {
  const { rawSessions, assignedSet, sessionAttendanceMap, rosterBySection, idToRoll, dateSet } = opts
  const latestBySection = new Map<string, { ts: number; presentKeys: Set<string> }>()

  for (const raw of rawSessions) {
    const s: any = raw
    const sid = String(s?.section_id ?? '').trim()
    if (!sid || !assignedSet.has(sid)) continue

    // Same session-date resolution Admin uses (started_at → ended_at →
    // slot_start_time, plus created_at) via the shared IST date helper.
    const sessionDate =
      sessionISTDate(s?.started_at) ||
      sessionISTDate(s?.ended_at) ||
      sessionISTDate(s?.slot_start_time) ||
      sessionISTDate(s?.created_at)
    if (!sessionDate || !dateSet.has(sessionDate)) continue

    const att = sessionAttendanceMap.get(getSessionId(s))
    if (!att) continue
    if ((att.records?.length ?? 0) === 0 && att.present + att.absent <= 0) continue

    const ts = Date.parse(s?.started_at || s?.created_at || s?.ended_at || s?.submitted_at || '') || 0
    const prev = latestBySection.get(sid)
    if (prev && prev.ts > ts) continue

    const presentKeys = new Set<string>()
    for (const rec of att.records || []) {
      if (String(rec?.status ?? '').toLowerCase() !== 'present') continue
      const id = String(rec?.student_id || '').trim()
      const roll = String(rec?.roll_number || rec?.roll || idToRoll.get(id) || id).trim()
      if (id) presentKeys.add(id.toLowerCase())
      if (roll) presentKeys.add(roll.toLowerCase())
    }
    latestBySection.set(sid, { ts, presentKeys })
  }

  const sorter = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
  const out = new Map<string, { present: string[]; absent: string[] }>()
  for (const [sid, students] of rosterBySection) {
    const latest = latestBySection.get(sid)
    if (!latest) {
      out.set(sid, { present: [], absent: [] })
      continue
    }
    const present: string[] = []
    const absent: string[] = []
    for (const st of students) {
      if (latest.presentKeys.has(st.idKey) || latest.presentKeys.has(st.rollKey)) {
        present.push(st.roll)
      } else {
        absent.push(st.roll)
      }
    }
    present.sort(sorter)
    absent.sort(sorter)
    out.set(sid, { present, absent })
  }
  return out
}

// ─── Preset types ─────────────────────────────────────────────────────────────

type Preset = 'today' | 'yesterday' | 'custom'
const PRESETS: { key: Preset; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'custom', label: 'Choose Date' },
]

// Trend chart window (built from real, already-fetched conducted-session data —
// no fabricated points).
const CHART_DAYS = 8
const TREND_MIN_POINTS = 2

// Attendance-summary fetch window: only sessions within the last N days are
// included in the batch useQueries. The all-time history can be thousands of
// sessions; fetching one per session floods the network. 90 days covers every
// practical date-filter preset plus the trend chart.
const SUMMARY_WINDOW_DAYS = 90

// ─────────────────────────────────────────────────────────────────────────────
// The Sections Overview card is the SHARED Admin Attendance implementation
// (src/features/sessions/components/SectionOverview.tsx). Only the DATA below
// is scoped to the logged-in faculty's assigned sections; the section label
// formatting helpers stay here because they are faculty-specific.
// ─────────────────────────────────────────────────────────────────────────────

// ─── Human-readable section label (shared with the rest of the Faculty UI) ────

/* ── Zero Layout Shift Skeleton ── */
const FacultyAttendanceSkeleton = ({ isDark }: { isDark: boolean }) => {
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const headerBg = isDark ? alpha('#fff', 0.025) : '#f8fafc'

  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Box>
        <Skeleton variant="text" width={240} height={34} sx={{ borderRadius: 1 }} />
        <Skeleton variant="text" width={340} height={20} sx={{ mt: 0.5, borderRadius: 1 }} />
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Skeleton variant="rounded" width={36} height={36} sx={{ borderRadius: 2 }} />
          <Box>
            <Skeleton variant="text" width={130} height={18} />
            <Skeleton variant="text" width={200} height={12} />
          </Box>
        </Box>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Skeleton variant="rounded" width={130} height={36} sx={{ borderRadius: 1.5 }} />
          <Skeleton variant="rounded" width={200} height={36} sx={{ borderRadius: 1.5 }} />
        </Box>
      </Box>

      <Grid container spacing={2}>
        {[...Array(4)].map((_, i) => (
          <Grid key={i} size={{ xs: 12, sm: 6, lg: 3 }}>
            <Card sx={{ p: 2.25, borderRadius: 2.5, border: '1px solid', borderColor: border, boxShadow: 'none' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Skeleton variant="rounded" width={46} height={46} sx={{ borderRadius: 2 }} />
                <Box sx={{ flexGrow: 1 }}>
                  <Skeleton variant="text" width="70%" height={28} />
                  <Skeleton variant="text" width="90%" height={14} />
                </Box>
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>

      <Card sx={{ borderRadius: 3, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden' }}>
        <Box sx={{ p: 2, bgcolor: headerBg, borderBottom: '1px solid', borderColor: border }}>
          <Skeleton variant="text" width={180} height={24} />
        </Box>
        <Box sx={{ p: 2, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(110px, 1fr))', gap: 1 }}>
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} variant="rounded" height={54} sx={{ borderRadius: 2 }} />
          ))}
        </Box>
      </Card>

      <Card sx={{ borderRadius: 3, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden' }}>
        <Box sx={{ p: 2, bgcolor: headerBg, borderBottom: '1px solid', borderColor: border }}>
          <Skeleton variant="text" width={160} height={24} />
        </Box>
        <Box sx={{ px: 2, py: 4 }}>
          <Skeleton variant="rounded" height={200} sx={{ borderRadius: 2 }} />
        </Box>
      </Card>
    </Box>
  )
}

const FacultyAttendance = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const brandTeal = '#0d9488'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const navigate = useNavigate()

  // Same faculty-scoped key the shared useFacultyAttendanceSummary hook and the
  // other faculty pages use, so attendance-summary data already fetched else-
  // where is reused instead of re-requested (duplicate-request avoidance).
  const authUser = useAuthStore((s) => s.user)
  const facultyKey = authUser?.uid || authUser?.email || ''

  const { data: sessionHistory, isLoading: sessionsLoading } = useFacultyAllSessionHistory()
  const { data: cohorts = [] } = useFacultyCohorts()
  const { data: timetable = [] } = useFacultyTimetable()
  const { data: allStudents = [] } = useFacultyStudents()

  // Canonical student lookups — the SAME mapping Admin Attendance uses to turn
  // raw attendance records into real roll numbers (and to never render an
  // internal student id). Built from the faculty's own student roster.
  const { rollToStudentId, idToRoll, nameToRoll } = useMemo(() => {
    const rollToId = new Map<string, string>()
    const idToR = new Map<string, string>()
    const nameToR = new Map<string, string>()
    for (const st of allStudents as any[]) {
      const id = String(st.student_id || st.id || '').trim()
      const roll = String(st.roll_number || st.roll || st.roll_no || '').trim().toUpperCase()
      const name = String(st.name || st.full_name || st.student_name || '').trim().toLowerCase()
      if (!roll) continue
      if (id && !rollToId.has(roll)) rollToId.set(roll, id)
      if (id && !idToR.has(id)) idToR.set(id, roll)
      if (name && !nameToR.has(name)) nameToR.set(name, roll)
    }
    return { rollToStudentId: rollToId, idToRoll: idToR, nameToRoll: nameToR }
  }, [allStudents])

  // Sessions array is stabilized so every downstream useMemo (trend window,
  // summary batch, sections) holds a STABLE reference across renders — a fresh
  // `sessionHistory?.sessions || []` expression otherwise churns them (and the
  // graph's memo equality) on every parent re-render.
  const rawSessions = useMemo<any[]>(() => sessionHistory?.sessions || [], [sessionHistory])

  // ── Faculty-assigned sections only (from the faculty's own sync data) ─────
  const assigned = useMemo(() => {
    const byId = new Map<string, Set<string>>()
    const add = (sectionId: string | null | undefined, subject: string | null | undefined) => {
      if (!sectionId) return
      const sid = String(sectionId).trim()
      if (!byId.has(sid)) byId.set(sid, new Set())
      if (subject) byId.get(sid)!.add(subject)
    }
    for (const c of cohorts as any[]) add(c.section_id, c.subject_name)
    for (const t of timetable as any[]) add(t.section_id, t.subject_name)
    return Array.from(byId.entries())
  }, [cohorts, timetable])

  const assignedSet = useMemo(() => new Set(assigned.map(([id]) => String(id).trim())), [assigned])

  // Exact roster for each faculty-assigned section — the REAL enrolled students
  // (roll + canonical id) the section-level attendance is computed against. Built
  // from the faculty's own sync roster and keyed by the section's exact identifier
  // so a section can never resolve another section's students.
  const rosterBySection = useMemo(() => {
    const map = new Map<string, Array<{ idKey: string; rollKey: string; roll: string }>>()
    for (const st of allStudents as any[]) {
      const sid = String(st.section_id ?? '').trim()
      if (!sid || !assignedSet.has(sid)) continue
      const id = String(st.student_id || st.id || '').trim()
      const roll = String(
        st.roll_number || st.roll || st.roll_no ||
        idToRoll.get(id) ||
        nameToRoll.get(String(st.name || st.full_name || st.student_name || '').trim().toLowerCase()) ||
        ''
      ).trim()
      if (!roll) continue
      if (!map.has(sid)) map.set(sid, [])
      map.get(sid)!.push({ idKey: id.toLowerCase(), rollKey: roll.toLowerCase(), roll: roll.toUpperCase() })
    }
    return map
  }, [allStudents, assignedSet, idToRoll, nameToRoll])

  const studentsBySection = useMemo(() => {
    const map = new Map<string, number>()
    for (const [sid, list] of rosterBySection) map.set(sid, list.length)
    return map
  }, [rosterBySection])

  // ADMIN-shaped `sections` ({ id, name, academic_year, student_count }) for the
  // faculty's assigned sections only.
  const sections = useMemo(() => {
    return assigned.map(([id, subjects]) => {
      // Use the shared sectionStudyYear() helper (from sectionLabel.ts) so the
      // year logic is consistent with every other Faculty/Admin page.
      const studyYear = sectionStudyYear(id)
      const academicYear = studyYear ?? 1
      return {
        id: String(id),
        name: formatSectionLabel(id),
        academic_year: String(academicYear),
        subjects: Array.from(subjects),
        student_count: studentsBySection.get(String(id)) ?? 0,
      }
    })
  }, [assigned, studentsBySection])

  const sectionsByYear = useMemo(() => {
    if (!sections) return []
    const grouped = new Map<number, typeof sections>()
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

  // Batch-fetch attendance summaries — scoped to ASSIGNED sections only and
  // capped at the last 90 days so the query count stays small and deterministic.
  // The entire all-time history is hundreds or thousands of sessions; fetching
  // a separate API call per session floods the network and causes the stuck-
  // loading symptom. 90 days covers the 8-day trend chart and every date-filter
  // preset. Sessions outside that window have no effect on any displayed value.
  //
  // The cutoff is captured ONCE in a lazy useState initializer instead of
  // Date.now() inside the memo: react-hooks/purity rejects impure calls during
  // render (the initializer runs only on mount, so the window stays stable for
  // the lifetime of the page and re-renders can't shift it).
  const [summaryCutoff] = useState(
    () => Date.now() - SUMMARY_WINDOW_DAYS * 24 * 60 * 60 * 1000,
  )

  const sessionIds = useMemo(() => {
    return rawSessions
      .filter((s) => {
        // Must belong to an assigned section
        const sid = String(s?.section_id ?? '').trim()
        if (!assignedSet.has(sid)) return false
        // Must be within the 90-day window (any available timestamp field)
        const ts =
          Date.parse(s?.started_at || '') ||
          Date.parse(s?.ended_at || '') ||
          Date.parse(s?.slot_start_time || '') ||
          Date.parse(s?.created_at || '') ||
          0
        return ts >= summaryCutoff
      })
      .map((s) => getSessionId(s))
      .filter(Boolean)
  }, [rawSessions, assignedSet, summaryCutoff])

  const attendanceResults = useQueries({
    queries: sessionIds.map((id: string) => ({
      queryKey: ['faculty-attendance-summary', facultyKey, id],
      queryFn: async () => {
        const { data } = await apiClient.get(`/api/v1/faculty/attendance-summary/${id}`)
        return data as { present?: number; absent?: number; total_students?: number; records?: any[] } | null
      },
      enabled: !!id,
      staleTime: 5 * 60_000,  // 5 min — re-use across hover/preset changes
      gcTime: 5 * 60_000,     // keep in cache while the page is open
    })),
  })

  const sessionAttendanceMap = useMemo(() => {
    const map = new Map<string, { present: number; absent: number; total: number; records: any[] }>()
    attendanceResults.forEach((r, i) => {
      const id = sessionIds[i]
      if (!id || !r.data) return
      map.set(id, {
        present: r.data.present ?? 0,
        absent: r.data.absent ?? 0,
        total: r.data.total_students ?? 0,
        records: r.data.records || [],
      })
    })
    return map
  }, [attendanceResults, sessionIds])

  // Faculty sessions for the assigned sections, merged with real attendance
  // counts (the "present/absent" values the Admin Attendance reads off its data).
  const conductedSessions = useMemo(
    () =>
      rawSessions
        .filter((s) => assignedSet.has(String(s?.section_id ?? '').trim()))
        .map((s) => {
          const att = sessionAttendanceMap.get(getSessionId(s))
          return {
            ...s,
            present_count: att?.present ?? s?.present_count ?? 0,
            absent_count: att?.absent ?? s?.absent_count ?? 0,
          }
        }),
    [rawSessions, assignedSet, sessionAttendanceMap]
  )

  // Date filter (Today / Yesterday / Choose Date) — same presets as Admin
  // Attendance; the section cards are limited to the selected IST date(s) only.
  const [preset, setPreset] = useState<Preset>('today')
  // Custom "Choose Date" selection — the user may pick MULTIPLE IST dates
  // (YYYY-MM-DD), but attendance is always computed for ONE exact date at a
  // time (activeDate). Distinct dates therefore never combine, and a date with
  // no conducted session resolves to the existing no-attendance state (never
  // another day's session).
  const [customDates, setCustomDates] = useState<string[]>([])
  const [activeDate, setActiveDate] = useState<string | null>(null)
  const [datePickerOpen, setDatePickerOpen] = useState(false)

  const dateRange = useMemo<string[]>(() => {
    if (preset === 'today') return [todayStr()]
    if (preset === 'yesterday') return [yesterdayStr()]
    if (preset === 'custom') return activeDate ? [activeDate] : []
    return []
  }, [preset, activeDate])

  // Exact calendar dates the section cards must be limited to — a session not
  // recorded on one of these dates is never used (no historical fallback).
  const selectedDates = useMemo(() => new Set(dateRange), [dateRange])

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

  // ── KPI values (from the faculty's own assigned-session data) ──────────────
  const recordedSessions = useMemo(
    () => conductedSessions.filter((s) => (s.present_count ?? 0) + (s.absent_count ?? 0) > 0),
    [conductedSessions]
  )
  // Sessions actually conducted/recorded on the SELECTED date(s) only (same IST
  // date resolution Admin uses; a timetable slot alone never counts). A session
  // on any other date is never counted — no historical fallback.
  const sessionsConductedInRange = useMemo(() => {
    return recordedSessions.filter((s) => {
      const d =
        sessionISTDate(s.started_at) ||
        sessionISTDate(s.ended_at) ||
        sessionISTDate(s.slot_start_time) ||
        sessionISTDate(s.created_at)
      return !!d && selectedDates.has(d)
    }).length
  }, [recordedSessions, selectedDates])
  const uniqueStudents = useMemo(() => {
    const seen = new Set<string>()
    for (const s of allStudents as any[]) {
      const id = String(s.student_id || s.id || '')
      if (id) seen.add(id)
    }
    return seen.size
  }, [allStudents])

  // ── Section Overview state (Admin Attendance style) ────────────────────────
  const [hoveredSectionId, setHoveredSectionId] = useState<string | null>(null)
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null)
  const [rosterTab, setRosterTab] = useState<'present' | 'absent'>('present')

  // Copies ONE exact date's attendance summary for the selected section in the
  // requested plain-text format — never combines multiple dates and never falls
  // back to another day (same single-date roster the section card resolves).
  const copyAttendanceForDate = useCallback(
    async (date: string, sectionId?: string | null) => {
      const targetId = sectionId ?? selectedSectionId
      if (!targetId || !sections) return false
      const rosters = buildSectionRosters({
        rawSessions,
        assignedSet,
        sessionAttendanceMap,
        rosterBySection,
        idToRoll,
        dateSet: new Set([date]),
      })
      const roster = rosters.get(targetId) ?? { present: [], absent: [] }
      const section = sections.find((s) => s.id === targetId)
      const title = sectionTitleForCopy(section)
      const sectionName = section?.name || title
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
              `Absentees: ${roster.absent.map((r) => r.slice(-2)).join(', ')}`,
              '',
              `Present: ${roster.present.map((r) => r.slice(-2)).join(', ')}`,
              '',
              `Absent: ${roster.absent.length}`,
              `Present: ${roster.present.length}`,
              `Total: ${roster.present.length + roster.absent.length}`,
            ].join('\n')
      return copyToClipboard(text)
    },
    [rawSessions, assignedSet, sessionAttendanceMap, rosterBySection, idToRoll, selectedSectionId, sections]
  )

  // Clickable date chips shown beside the section name: "Today" (for the today
  // and custom presets) or "Yesterday", plus the chosen custom dates. Exactly one
  // is active at a time and drives the single-date attendance view.
  const activeViewDate =
    preset === 'today' ? todayStr() : preset === 'yesterday' ? yesterdayStr() : activeDate

  // Copy for the CURRENTLY displayed section (locked, else hovered) + the active
  // date chip — the panel shows whichever of the two is in control, so the copy
  // always matches what is on screen.
  const copySelectedAttendance = useCallback(async () => {
    const targetId = selectedSectionId ?? hoveredSectionId
    if (activeViewDate && targetId) return copyAttendanceForDate(activeViewDate, targetId)
    return false
  }, [activeViewDate, copyAttendanceForDate, selectedSectionId, hoveredSectionId])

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

  // Per-section attendance (roll pills + counts) for the SHARED Admin card.
  //
  // Exactly like Admin Attendance, each section is resolved from its OWN latest
  // recorded session — never a present-wins union across every session, which is
  // what let Faculty "Present" climb above the number of enrolled students.
  // Scoped to the SELECTED date(s) (Today / Yesterday / Choose Date — the same
  // IST calendar presets Admin uses; a section's session is included only when
  // its IST calendar date is in the selected set): a section with no conducted
  // session on the selected date must not fall back to another day — it resolves
  // to the Admin no-attendance fallback (empty roster, Present 0 / Absent 0,
  // Students = roster total). Within a selected-day session: Present = enrolled
  // students marked present (matched by the SAME identifiers Admin uses —
  // student_id then roll_number), and Absent = the remaining students on the
  // section roster. So Present + Absent always equals the section's Students and
  // one section can never surface another section's students.
  const sectionAttendance = useMemo(
    () =>
      buildSectionRosters({
        rawSessions,
        assignedSet,
        sessionAttendanceMap,
        rosterBySection,
        idToRoll,
        dateSet: selectedDates,
      }),
    [rawSessions, assignedSet, sessionAttendanceMap, rosterBySection, idToRoll, selectedDates]
  )

  // Selected date(s)' present count per section, for the section cards'
  // "Present/Total" caption. A section with no conducted session on the selected
  // date(s) has an empty roster → 0, never another day's attendance.
  const presentBySection = useMemo(() => {
    const map = new Map<string, number>()
    for (const [sid, roster] of sectionAttendance) map.set(sid, roster.present.length)
    return map
  }, [sectionAttendance])

  // Attendance summaries still streaming in — drives the shared card's loader.
  const attendanceLoading = attendanceResults.some((r) => r.isLoading)

  // ── Trend graph loading gate ───────────────────────────────────────────────
  // The trend chart only plots the last CHART_DAYS recorded calendar dates, so
  // it must wait ONLY for the attendance summaries that feed those dates — not
  // for the entire 90-day summary batch the Sections Overview needs. The
  // trend-window session ids are derived directly from the already-loaded
  // session history (the SAME IST date resolution trendData uses), so the graph
  // appears as soon as its own handful of summaries resolve instead of waiting
  // for every background batch query to finish.
  const trendSessionIds = useMemo(() => {
    const byDate = new Map<string, string[]>()
    for (const s of rawSessions) {
      const sid = String(s?.section_id ?? '').trim()
      if (!assignedSet.has(sid)) continue
      const id = getSessionId(s)
      if (!id) continue
      const d =
        sessionISTDate(s?.started_at) ||
        sessionISTDate(s?.ended_at) ||
        sessionISTDate(s?.slot_start_time) ||
        sessionISTDate(s?.created_at)
      if (!d) continue
      const list = byDate.get(d) ?? []
      list.push(id)
      byDate.set(d, list)
    }
    const ids: string[] = []
    for (const d of [...byDate.keys()].sort().slice(-CHART_DAYS)) {
      ids.push(...(byDate.get(d) ?? []))
    }
    return ids
  }, [rawSessions, assignedSet])

  const trendSessionIndex = useMemo(() => {
    const idx = new Map<string, number>()
    sessionIds.forEach((id, i) => idx.set(id, i))
    return idx
  }, [sessionIds])

  // One spinner while the trend-window summaries resolve; the chart then mounts
  // once from final data (Recharts' single first-mount draw-in) — later batches
  // landing for other dates never touch the plotted window.
  const trendLoading = useMemo(() => {
    for (const id of trendSessionIds) {
      const i = trendSessionIndex.get(id)
      if (i === undefined) continue
      if (attendanceResults[i]?.isLoading) return true
    }
    return false
  }, [trendSessionIds, trendSessionIndex, attendanceResults])

  // Attendance % per section for the SELECTED date(s), for the opt-in progress
  // line on the section cards. `null` = no recorded session on the date(s) (the
  // card shows an amber "No session" tag — never another day's stale value).
  const sectionPctBySection = useMemo(() => {
    const map = new Map<string, number | null>()
    for (const [sid, roster] of sectionAttendance) {
      const accounted = roster.present.length + roster.absent.length
      map.set(sid, accounted > 0 ? Math.round((roster.present.length / accounted) * 100) : null)
    }
    return map
  }, [sectionAttendance])

  // Recorded-session count per assigned section on the SELECTED date(s) — used
  // for the selected section's real "Sessions" stat (0 when no session, so the
  // lower area can never read another day's count).
  const sessionsBySectionOnDate = useMemo(() => {
    const map = new Map<string, number>()
    for (const s of recordedSessions) {
      const d =
        sessionISTDate(s.started_at) ||
        sessionISTDate(s.ended_at) ||
        sessionISTDate(s.slot_start_time) ||
        sessionISTDate(s.created_at)
      if (!d || !selectedDates.has(d)) continue
      const sid = String(s.section_id ?? '').trim()
      if (!sid) continue
      map.set(sid, (map.get(sid) ?? 0) + 1)
    }
    return map
  }, [recordedSessions, selectedDates])

  // Single source for a section's full attendance summary — feeds BOTH the locked
  // detail (click) and the temporary hover detail through the exact same
  // pipeline, so the hovered view can never differ from the clicked view.
  const buildDetailForSection = useCallback(
    (sectionId: string): SectionOverviewDetail => {
      const roster = sectionAttendance.get(sectionId) ?? { present: [], absent: [] }
      const presentCount = roster.present.length
      const absentCount = roster.absent.length
      const accounted = presentCount + absentCount
      const enrolled = studentsBySection.get(sectionId) ?? 0
      const sectionLabel = sections?.find((s) => s.id === sectionId)?.name ?? sectionId
      return {
        sectionLabel,
        presentCount,
        absentCount,
        studentsCount: enrolled > 0 ? enrolled : accounted,
        sessionsCount: sessionsBySectionOnDate.get(sectionId) ?? 0,
        pct: accounted > 0 ? Math.round((presentCount / accounted) * 100) : 0,
        roster,
      }
    },
    [sectionAttendance, sections, studentsBySection, sessionsBySectionOnDate]
  )

  // Clicked (locked) section detail — the expanded panel below the cards.
  const selectedDetail = useMemo<SectionOverviewDetail | null>(
    () => (selectedSectionId ? buildDetailForSection(selectedSectionId) : null),
    [selectedSectionId, buildDetailForSection]
  )

  // Currently hovered section detail — drives the SAME detail panel temporarily
  // while nothing is locked; never overrides a locked selection.
  const hoveredDetail = useMemo<SectionOverviewDetail | null>(
    () => (hoveredSectionId ? buildDetailForSection(hoveredSectionId) : null),
    [hoveredSectionId, buildDetailForSection]
  )

  const footerTotals = useMemo(() => {
    // Present/Absent are for the SELECTED date(s) only, aggregated across the
    // faculty-assigned sections that actually conducted/recorded a session on
    // those dates (sectionAttendance already applies the exact section-ID +
    // selected IST date(s) filter) — never another day's values.
    let present = 0
    let absent = 0
    for (const roster of sectionAttendance.values()) {
      present += roster.present.length
      absent += roster.absent.length
    }
    // Total Students is the COMBINED roster size of ALL faculty-assigned
    // sections (not just the ones with a session today).
    const enrolled = sections.reduce((a, s) => a + (s.student_count ?? 0), 0)
    return { present, absent, enrolled }
  }, [sectionAttendance, sections])

  // Selected date(s)' Overall % — Present over the COMBINED roster total (not
  // Present + Absent): e.g. 51 / 342 * 100 = 14.9%. Shared by the top
  // "Attendance" KPI and the Sections Overview bottom summary so they can
  // never diverge.
  const overallPct =
    footerTotals.enrolled > 0 ? (footerTotals.present / footerTotals.enrolled) * 100 : 0

  const footerStats = useMemo<SectionOverviewFooterStat[] | null>(() => {
    if (sections.length === 0) return null
    return [
      { label: 'Total Students', value: footerTotals.enrolled, color: 'text.primary' },
      { label: 'Present', value: footerTotals.present, color: '#10b981' },
      { label: 'Absent', value: footerTotals.absent, color: '#ef4444' },
      { label: 'Overall %', value: `${overallPct.toFixed(1)}%`, color: getPctColor(overallPct) },
    ]
  }, [sections, footerTotals, overallPct])

  // Attendance trend — aggregated from REAL conducted-session data (present +
  // absent merged per session across the faculty's assigned sections), one point
  // per IST calendar date, latest CHART_DAYS, ascending. `pct` = present over
  // accounted for that date.
  const trendData = useMemo(() => {
    const byDate = new Map<string, { present: number; absent: number; sessions: number }>()
    for (const s of recordedSessions) {
      const d =
        sessionISTDate(s.started_at) ||
        sessionISTDate(s.ended_at) ||
        sessionISTDate(s.slot_start_time) ||
        sessionISTDate(s.created_at)
      if (!d) continue
      const cur = byDate.get(d) ?? { present: 0, absent: 0, sessions: 0 }
      cur.present += s.present_count ?? 0
      cur.absent += s.absent_count ?? 0
      cur.sessions += 1
      byDate.set(d, cur)
    }
    return Array.from(byDate.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-CHART_DAYS)
      .map(([date, v]) => {
        const accounted = v.present + v.absent
        return {
          date,
          label: formatDisplayDate(date),
          pct: accounted > 0 ? (v.present / accounted) * 100 : 0,
          present: v.present,
          absent: v.absent,
          sessions: v.sessions,
        }
      })
  }, [recordedSessions])

  const handleSectionHover = useCallback((sectionId: string | null) => {
    setHoveredSectionId(sectionId)
  }, [])

  const handleSectionClick = useCallback((sectionId: string) => {
    setRosterTab('present')
    if (selectedSectionId === sectionId) {
      // Clicking the locked section again deselects it — also clear the hover
      // (the pointer is still over that card) so the panel truly returns to the
      // plain overview state instead of re-showing the hovered detail.
      setHoveredSectionId(null)
      setSelectedSectionId(null)
    } else {
      setSelectedSectionId(sectionId)
    }
  }, [selectedSectionId, setRosterTab, setHoveredSectionId, setSelectedSectionId])

  if (sessionsLoading) {
    return <FacultyAttendanceSkeleton isDark={isDark} />
  }

  const kpis = [
    {
      label: 'Sessions Conducted',
      value: String(sessionsConductedInRange),
      icon: CheckCircle2,
      accent: brandTeal,
    },
    {
      label: 'Attendance %',
      value: `${overallPct.toFixed(1)}%`,
      icon: overallPct >= 75 ? TrendingUp : BarChart3,
      accent: overallPct >= 75 ? '#0d9488' : '#f59e0b',
    },
    {
      label: 'Students Managed',
      value: String(uniqueStudents),
      icon: Users,
      accent: '#6366f1',
    },
  ]

  return (
    <Box
      component={motion.div}
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      {/* ── Page Header ──────────────────────────────────────────────── */}
      <Box component={motion.div} variants={item}>
        <Typography variant="h5" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>
          Attendance Overview
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontWeight: 400 }}>
          Track attendance compliance, session completion, and deep-dive analytics across assigned courses.
        </Typography>
      </Box>

      {/* ── KPI Stat Cards ───────────────────────────────────────────── */}
      <Grid container spacing={2} component={motion.div} variants={item}>
        {kpis.map((k) => (
          <Grid key={k.label} size={{ xs: 12, sm: 4 }}>
            <KpiCard label={k.label} value={k.value} icon={k.icon} accent={k.accent} isDark={isDark} border={border} />
          </Grid>
        ))}
      </Grid>

      {/* ── Attendance Trend ─────────────────────────────────────────── */}
      {/* NOT a motion.div: the graph must render statically with zero entrance
          slide/fade — no recharts animation, no Framer animation, no CSS. */}
      <Box>
        <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, overflow: 'hidden' }}>
          <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg, display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ width: 30, height: 30, borderRadius: 1.5, bgcolor: alpha('#6366f1', 0.12), color: '#6366f1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <BarChart3 size={16} />
              </Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.92rem' }}>
                Attendance Trend
              </Typography>
            </Box>
            <Chip size="small" label={`Last ${trendData.length} recorded day${trendData.length !== 1 ? 's' : ''}`} sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600, bgcolor: alpha('#6366f1', 0.12), color: '#6366f1', border: 'none' }} />
          </Box>
          {/* Loading/rendering mirrors the Admin trend chart: while the
              attendance summaries that feed the trend are still streaming, show
              a centered spinner instead of a half-populated chart; only once the
              data is final does the chart mount (and play Recharts' single
              first-mount draw-in). */}
          <Box sx={{ p: 2.5 }}>
            {/* Gate on the TREND window's own summaries only, not the full
                90-day batch — the graph asks its data to be final on the
                plotted dates, and mounts as soon as those resolve. */}
            {trendLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}>
                <CircularProgress size={28} />
              </Box>
            ) : trendData.length >= TREND_MIN_POINTS ? (
              <Box sx={{ overflowX: 'auto', WebkitOverflowScrolling: 'touch' }}>
                <Box sx={{ width: { xs: 720, sm: '100%' } }}>
                  <TrendChart
                    trendData={trendData}
                    isDark={isDark}
                    border={border}
                    brandTeal={brandTeal}
                    textSecondary={theme.palette.text.secondary as string}
                    textPrimary={theme.palette.text.primary as string}
                  />
                </Box>
              </Box>
            ) : (
              <Stack spacing={1.5} alignItems="center" sx={{ py: 6 }}>
                <Box sx={{ width: 48, height: 48, borderRadius: 2, bgcolor: alpha('#71717a', 0.08), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <BarChart3 size={24} color="#71717a" />
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500, fontSize: '0.84rem' }}>
                  Not enough attendance data yet.
                </Typography>
                <Typography variant="caption" color="text.disabled" sx={{ fontSize: '0.74rem' }}>
                  Run a few sessions to see your attendance trend here.
                </Typography>
              </Stack>
            )}
          </Box>
        </Card>
      </Box>

      {/* ── Sections Overview (shared Admin Attendance implementation) ─── */}
      {/* Date + Section filters live in the header far-right via headerExtra  */}
      <Box component={motion.div} variants={item}>
        <SectionOverview
          sections={sections}
          sectionsByYear={sectionsByYear}
          selectedSectionId={selectedSectionId}
          hoveredSectionId={hoveredSectionId}
          onSectionHover={handleSectionHover}
          onSectionClick={handleSectionClick}
          hoverDetail={hoveredDetail}
          enableHoverDetail
          onNavigateSectionClass={(secId) => {
            if (secId) {
              navigate(`/dashboard/faculty/students?section=${encodeURIComponent(secId)}`, { state: { section: secId } })
            } else {
              navigate('/dashboard/faculty/students')
            }
          }}
          detail={selectedDetail}
          presetLabel={presetLabel}
          sectionDateChips={sectionDateChips}
          noDateRange={!dateRange.length}
          detailLoading={attendanceLoading}
          rosterTab={rosterTab}
          onRosterTabChange={setRosterTab}
          rollToStudentId={rollToStudentId}
          onViewClass={(secId) => {
            const targetId = secId || selectedSectionId
            if (targetId) {
              navigate(`/dashboard/faculty/students?section=${encodeURIComponent(targetId)}`, { state: { section: targetId } })
            } else {
              navigate('/dashboard/faculty/students')
            }
          }}
          showSessions
          footerStats={footerStats}
          presentBySection={presentBySection}
          sectionPctBySection={sectionPctBySection}
          showShortRolls
          onCopy={copySelectedAttendance}
          headerExtra={
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', gap: 1.5 }}>
              {/* Date preset buttons */}
              <Box>
                <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.64rem', color: 'text.secondary', display: 'block', mb: 0.5, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                  Date
                </Typography>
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
              {/* Section dropdown removed — Section filter no longer shown */}
            </Box>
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
              </Box>
            ) : undefined
          }
        />
      </Box>

      {/* ── "Choose Date" calendar dialog (single date only) ───── */}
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

    </Box>
  )
}

export default FacultyAttendance