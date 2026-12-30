import React, { useEffect, useMemo, useRef, useCallback, useState } from 'react'
import {
  Box, Typography, Card, Stack, Chip, TextField, MenuItem,
  useTheme, alpha, IconButton, Tooltip, Dialog, Button
} from '@mui/material'
import {
  Users, AlertCircle, TrendingUp,
  Clock, CircleDot, Calendar, ArrowRight, X
} from 'lucide-react'
import { AreaChart, Area, ResponsiveContainer } from 'recharts'
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { DayPicker } from 'react-day-picker'
import 'react-day-picker/dist/style.css'
import { useDashboardStats, useDayView, useSections, useAttendanceTrends, useFaculty } from '../hooks/useApi'
import type { SessionRecord, SectionDayOverview } from '../hooks/useApi'
import { useSlotDefinitions } from '../features/classes/hooks/useSlotDefinitions'
import SetupGuide from '../features/structure/components/SetupGuide'
import { useAuthStore } from '../store/authStore'
import { StatsCard } from '../components/StatsCard'
import { CardSkeleton } from '@shared/components/CardSkeleton'
import ProgressDial from '@shared/components/ProgressDial'
import { useFeeCollectionBoard } from '../features/fees/hooks/useFees'
import { formatCurrency } from '@shared/utils/currency'
import { toISTDate, sessionISTDate, formatDateShortIN } from '../shared/utils/date'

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

function getAttendanceColor(pct: number) {
  if (pct >= 85) return '#10b981'
  if (pct >= 75) return '#f59e0b'
  return '#ef4444'
}

function shortSectionName(name: string) {
  const parts = name.split('_')
  const last = parts[parts.length - 1] || name
  const num = parts.find((p) => /^\d+$/.test(p)) || ''
  return num ? `${num}${last}` : last
}

// Naive YYYY-MM-DD of a Date — the same calendar-string convention the session
// data uses (see sessionISTDate), so a picked date matches sessions directly.
function toLocalDate(d: Date) {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

// ─── Human-readable section label ─────────────────────────────────────────────
// Reconstructs "II CSE AIML B"-style labels from the section's own data name/id:
//   * Roman numeral — the section's actual study year, taken from the digit
//     that prefixes the section letter in its own code ("2B" -> II), exactly as
//     the overview card does. Only when a code has no such digit (e.g.
//     "CSE_AIML_A_2026") is the graduating _YYYY math used as a fallback.
//   * Department words — from the full section name, or (when the name is only
//     a bare code like "2B") from the section id.
//   * Section letter — the trailing token, study-year digit stripped.
// Names can be "CSE_AIML_4A_2026", "CSE_AIML_4A", "CSE-AIML-4A" or bare "4A";
// ids like "CSE_AIML_4A_2026" / "CSE-AIML-A_2026" / "CSE_AIML_4A".
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V']
const CURRENT_YEAR = new Date().getFullYear()

function sectionLabelTokens(raw: string): string[] {
  return raw
    .replace(/[_-]?(\d{4})$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
}

function sectionRoman(sectionId: string, codeDigit: string): string {
  const digitStudyYear = Number(codeDigit)
  if (digitStudyYear >= 1 && digitStudyYear <= 4) return ROMAN[digitStudyYear]
  const yearMatch = (sectionId || '').match(/^(.+?)[_-]?(\d{4})$/)
  if (yearMatch) {
    const studyYear = CURRENT_YEAR - Number(yearMatch[2]) + 4
    if (studyYear >= 1 && studyYear <= 4) return ROMAN[studyYear]
  }
  return ''
}

function sectionDisplayName(sectionId: string, sectionName?: string): string {
  const name = sectionName && sectionName.trim() ? sectionName : sectionId
  const nameTokens = sectionLabelTokens(name)

  let dept: string
  let letter: string
  let codeDigit = ''

  if (nameTokens.length > 1) {
    const last = nameTokens[nameTokens.length - 1]
    codeDigit = (last.match(/^(\d+)/) || [])[1] || ''
    letter = last.replace(/^\d+/, '')
    dept = nameTokens.slice(0, -1).join(' ')
  } else {
    const bare = nameTokens[0] || ''
    letter = bare.replace(/^\d+/, '')
    codeDigit = (bare.match(/^(\d+)/) || [])[1] || ''
    const idTokens = sectionLabelTokens(sectionId || '')
    if (idTokens.length > 1) {
      if (!codeDigit) {
        const last = idTokens[idTokens.length - 1]
        codeDigit = (last.match(/^(\d+)/) || [])[1] || ''
      }
      dept = idTokens.slice(0, -1).join(' ')
    } else {
      dept = ''
    }
  }

  const roman = sectionRoman(sectionId || '', codeDigit)
  return [roman, dept, letter].filter(Boolean).join(' ')
}

const AttendanceTrendChart: React.FC<{ color: string; data: { avg_pct: number }[] }> = React.memo(({ color, data }) => (
  <ResponsiveContainer width={72} height={36}>
    <AreaChart data={data}>
      <defs>
        <linearGradient id={`grad-${color.replace('#', '')}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.3} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <Area type="monotone" dataKey="avg_pct" stroke={color} strokeWidth={2} fill={`url(#grad-${color.replace('#', '')})`} dot={false} isAnimationActive={false} />
    </AreaChart>
  </ResponsiveContainer>
))

const Dashboard: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const navigate = useNavigate()

  const { data: stats, isLoading: statsLoading, error: statsError, refetch: refetchStats, isFetching: statsFetching } = useDashboardStats()
  const { data: feeBoard } = useFeeCollectionBoard()
  const { data: sections } = useSections()
  const { data: attendanceTrends } = useAttendanceTrends(7)
  const { data: allFaculty } = useFaculty(200)
  const { slots: slotDefinitions } = useSlotDefinitions()
  const user = useAuthStore((s) => s.user)

  const facultyMap = useMemo(() => {
    if (!allFaculty) return new Map<string, string>()
    const map = new Map<string, string>()
    for (const f of allFaculty) {
      map.set(f.id, f.name)
    }
    return map
  }, [allFaculty])

  const sectionById = useMemo(() => {
    const map = new Map<string, string>()
    for (const s of sections ?? []) map.set(s.id, s.name)
    return map
  }, [sections])

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const headerBg = isDark ? '#1a1a1a' : '#f8fafc'
  const brandTeal = '#0d9488'

  const [hoveredSectionId, setHoveredSectionId] = useState<string | null>(null)
  const [lockedSectionIds, setLockedSectionIds] = useState<string[]>([])
  const [periodFilter, setPeriodFilter] = useState('all')
  // Optional calendar date override (YYYY-MM-DD). null = "All" / the current
  // default date (today IST), exactly as before. When set, both the Sections
  // Overview and the Sessions panel are scoped to that date's data.
  const [viewDate, setViewDate] = useState<string | null>(null)
  const [dateDialogOpen, setDateDialogOpen] = useState(false)
  const [dateDraft, setDateDraft] = useState<Date | undefined>(undefined)

  const effectiveDate = viewDate ?? toISTDate(new Date())
  const priorDate = useMemo(
    () => toISTDate(new Date(new Date(`${effectiveDate}T00:00:00`).getTime() - 86400000)),
    [effectiveDate]
  )
  const { data: dayView, isLoading: dayViewLoading } = useDayView(effectiveDate)
  const { data: priorDayView, isLoading: priorDayViewLoading } = useDayView(priorDate)

  const sectionsLoading = dayViewLoading
  const sessionsLoading = dayViewLoading || priorDayViewLoading

  // Server-computed, date-scoped sessions for the viewed date AND the day before
  // (keeps the Today/Yesterday pillars). This is the fix for the old behaviour
  // that fetched only the newest 200 sessions and bucketed them client-side —
  // any date (July/Aug backfill, Sep 22, etc.) now shows its COMPLETE data.
  const allSessions = useMemo<SessionRecord[]>(
    () => [...(priorDayView?.sessions ?? []), ...(dayView?.sessions ?? [])],
    [dayView, priorDayView]
  )

  // Authoritative server-computed per-section day overview (the shared engine).
  const daySectionsById = useMemo(() => {
    const map = new Map<string, SectionDayOverview>()
    for (const s of dayView?.sections ?? []) map.set(s.section_id, s)
    return map
  }, [dayView])

  const activeSectionIds = useMemo(
    () => (lockedSectionIds.length > 0 ? lockedSectionIds : hoveredSectionId ? [hoveredSectionId] : []),
    [lockedSectionIds, hoveredSectionId]
  )
  const sessionsListRef = useRef<HTMLDivElement>(null)
  const sessionRefs = useRef<Map<string, HTMLDivElement>>(new Map())

  const activeSessions = useMemo(
    () => allSessions?.filter((s) => {
      const st = (s.status || '').toLowerCase()
      return st === 'active' || st === 'in_progress'
    }) ?? [],
    [allSessions]
  )
  const completedSessions = useMemo(
    () => allSessions?.filter((s) => {
      const st = (s.status || '').toLowerCase()
      return st === 'completed' || st === 'ended' || st === 'closed'
    }) ?? [],
    [allSessions]
  )
  const otherSessions = useMemo(
    () => allSessions?.filter((s) => {
      const st = (s.status || '').toLowerCase()
      return st !== 'active' && st !== 'in_progress' && st !== 'completed' && st !== 'ended' && st !== 'closed'
    }) ?? [],
    [allSessions]
  )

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

  const activeBySection = useMemo(() => {
    const map = new Map<string, typeof activeSessions>()
    for (const s of activeSessions) {
      const sid = s.section_id || ''
      if (!map.has(sid)) map.set(sid, [])
      map.get(sid)!.push(s)
    }
    return map
  }, [activeSessions])

  // Period options from the real timetable slot schedule (non-break periods in sort order).
  // Sessions are matched to a period via their scheduled slot_start_time (a lab
  // session spanning several periods is attributed to each fully covered period).
  const periodOptions = useMemo(() => {
    const fallback = [
      { value: '1', label: 'Period 1', start: '09:30', end: '10:20' },
      { value: '2', label: 'Period 2', start: '10:20', end: '11:10' },
      { value: '3', label: 'Period 3', start: '11:20', end: '12:10' },
      { value: '4', label: 'Period 4', start: '12:50', end: '13:50' },
      { value: '5', label: 'Period 5', start: '13:50', end: '14:50' },
      { value: '6', label: 'Period 6', start: '14:50', end: '15:50' },
    ]
    if (slotDefinitions.length === 0) return fallback
    const defs = [...slotDefinitions].sort((a, b) => a.sort_order - b.sort_order)
    const options: { value: string; label: string; start: string; end: string }[] = []
    let periodCount = 0
    for (const def of defs) {
      if (def.is_break) continue
      periodCount += 1
      options.push({
        value: String(periodCount),
        label: `Period ${periodCount}`,
        start: (def.start || '').slice(0, 5),
        end: (def.end || '').slice(0, 5),
      })
    }
    return options.length > 0 ? options : fallback
  }, [slotDefinitions])

  // ─── Auto-advance period dropdown ───────────────────────────────────────────
  // Every 30 s, check the current IST clock against the timetable period
  // definitions. When a new period boundary is crossed the dropdown is updated
  // automatically. A manual selection by the user is preserved until the *next*
  // boundary is reached, at which point auto-tracking takes over again.
  const autoSetRef = useRef<string>('all')

  useEffect(() => {
    const checkPeriod = () => {
      const now = new Date()
      const currentTime = now.toLocaleTimeString('en-GB', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      })
      let activePeriod = 'all'
      for (const p of periodOptions) {
        if (p.start <= currentTime && currentTime < p.end) {
          activePeriod = p.value
          break
        }
      }
      if (activePeriod !== autoSetRef.current) {
        autoSetRef.current = activePeriod
        setPeriodFilter(activePeriod)
      }
    }
    checkPeriod()
    const id = setInterval(checkPeriod, 30_000)
    return () => clearInterval(id)
  }, [periodOptions])

  // Sessions actually conducted (or in progress) on the viewed date (IST
  // convention: naive datetimes are IST wall-clock, zoned ISO timestamps are
  // converted to their IST calendar date). The default date is today — picking
  // a calendar date simply re-scopes the same query data to that date.
  const dateConductedSessions = useMemo(() => {
    if (!allSessions) return null
    const isConducted = (status: string) => {
      const st = status.toLowerCase()
      return st === 'active' || st === 'in_progress' || st === 'completed' || st === 'ended' || st === 'closed'
    }
    return allSessions.filter((s) => {
      if (!isConducted(s.status || '')) return false
      return sessionISTDate(s.started_at || s.created_at) === effectiveDate
    })
  }, [allSessions, effectiveDate])

  const latestConductedBySectionAndPeriod = useMemo(() => {
    const map = new Map<string, Map<string, SessionRecord>>()
    const startToValue = new Map(periodOptions.map((p) => [p.start, p.value]))
    const tsOf = (s: SessionRecord) => new Date(s.started_at || s.created_at || 0).getTime() || 0
    for (const s of dateConductedSessions ?? []) {
      const sid = s.section_id || ''
      if (!sid) continue
      const sessionStart = (s.slot_start_time || '').slice(0, 5)
      const sessionEnd = (s.slot_end_time || '').slice(0, 5)
      // A normal session occupies exactly one period. A multi-hour lab session
      // is a single attendance reference that we attribute to every period it
      // fully covers, so clicking P1/P2/P3 (etc.) shows the same lab snapshot.
      const coveredValues: string[] = []
      if (sessionStart && sessionEnd) {
        for (const p of periodOptions) {
          if (p.start && p.end && sessionStart <= p.start && p.end <= sessionEnd) {
            coveredValues.push(p.value)
          }
        }
      }
      if (coveredValues.length === 0 && sessionStart) {
        const direct = startToValue.get(sessionStart)
        if (direct) coveredValues.push(direct)
      }
      if (coveredValues.length === 0) continue
      let byPeriod = map.get(sid)
      if (!byPeriod) {
        byPeriod = new Map()
        map.set(sid, byPeriod)
      }
      for (const periodValue of coveredValues) {
        const existing = byPeriod.get(periodValue)
        if (!existing || tsOf(s) >= tsOf(existing)) byPeriod.set(periodValue, s)
      }
    }
    return map
  }, [dateConductedSessions, periodOptions])

  const completedBySection = useMemo(() => {
    const map = new Map<string, typeof completedSessions>()
    for (const s of completedSessions) {
      const sid = s.section_id || ''
      if (!map.has(sid)) map.set(sid, [])
      map.get(sid)!.push(s)
    }
    return map
  }, [completedSessions])

  const displayedSessions = useMemo(() => {
    if (activeSectionIds.length > 0) {
      const a: typeof activeSessions = []
      const c: typeof completedSessions = []
      const o: typeof otherSessions = []
      for (const sid of activeSectionIds) {
        a.push(...(activeBySection.get(sid) || []))
        c.push(...(completedBySection.get(sid) || []))
        o.push(...otherSessions.filter((s) => s.section_id === sid))
      }
      return { active: a, completed: c, other: o }
    }
    return { active: activeSessions, completed: completedSessions, other: otherSessions }
  }, [activeSectionIds, activeBySection, completedBySection, activeSessions, completedSessions, otherSessions])

  // Sessions panel: bucket the currently displayed sessions by their actual
  // date (IST convention). Default view keeps "Today" and "Yesterday" exactly
  // as before; when a specific calendar date is picked, the panel is scoped to
  // that date (companion bucket still mirrors the day before it).
  const sessionsByDate = useMemo<Record<string, { live: SessionRecord[]; done: SessionRecord[] }>>(() => {
    const all: SessionRecord[] = [
      ...(displayedSessions.active ?? []),
      ...(displayedSessions.completed ?? []),
      ...(displayedSessions.other ?? []),
    ]
    const buckets: Record<string, { live: SessionRecord[]; done: SessionRecord[] }> = {
      [effectiveDate]: { live: [], done: [] },
      [priorDate]: { live: [], done: [] },
    }
    for (const s of all) {
      const date = sessionISTDate(s.started_at || s.created_at)
      const bucket = buckets[date]
      if (!bucket) continue
      const st = (s.status || '').toLowerCase()
      const isLive = st === 'active' || st === 'in_progress'
      if (isLive) { bucket.live.push(s) } else { bucket.done.push(s) }
    }
    return buckets
  }, [displayedSessions, effectiveDate, priorDate])

  const focusBucket = sessionsByDate[effectiveDate] ?? { live: [], done: [] as SessionRecord[] }
  const priorBucket = sessionsByDate[priorDate] ?? { live: [], done: [] as SessionRecord[] }
  const dateGroups = viewDate
    ? [{ key: viewDate, label: formatDateShortIN(viewDate) || viewDate, pillar: '#6366f1', live: focusBucket.live, done: focusBucket.done }]
    : [
        { key: 'today', label: 'Today', pillar: '#10b981', live: focusBucket.live, done: focusBucket.done },
        { key: 'yesterday', label: 'Yesterday', pillar: '#6366f1', live: priorBucket.live, done: priorBucket.done },
      ]
  const hasDateSessions = dateGroups.some((g) => g.live.length > 0 || g.done.length > 0)

  const handleSectionHover = useCallback((sectionId: string | null) => {
    setHoveredSectionId(sectionId)
    if (sectionId && lockedSectionIds.length === 0) {
      const el = sessionRefs.current.get(sectionId)
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }, [lockedSectionIds])

  const handleSectionClick = useCallback((sectionId: string) => {
    setLockedSectionIds((prev) =>
      prev.includes(sectionId) ? prev.filter((id) => id !== sectionId) : [...prev, sectionId]
    )
  }, [])

  const registerSessionRef = useCallback((sectionId: string) => (el: HTMLDivElement | null) => {
    if (el) sessionRefs.current.set(sectionId, el)
    else sessionRefs.current.delete(sectionId)
  }, [])

  const renderSessionGroup = (
    sectionId: string,
    sectionSessions: typeof activeSessions,
    isActive: boolean,
    isScheduled = false
  ) => {
    if (sectionSessions.length === 0) return null
    const isHighlighted = activeSectionIds.includes(sectionId)
    const sectionColor = getSectionColor(sectionId)
    const label = sectionDisplayName(sectionId, sectionById.get(sectionId))
    const accentColor = isHighlighted ? sectionColor : isActive ? '#10b981' : isScheduled ? '#f59e0b' : '#94a3b8'

    const formatScheduledTime = (slotTime: string | null | undefined) => {
      if (!slotTime) return ''
      const parts = slotTime.split(':')
      if (parts.length < 2) return slotTime
      let hours = parseInt(parts[0], 10)
      const minutes = parts[1]
      const ampm = hours >= 12 ? 'PM' : 'AM'
      hours = hours % 12 || 12
      return `${hours}:${minutes} ${ampm}`
    }

    return (
      <Box key={`${isActive ? 'active' : 'completed'}-${sectionId}`} ref={isActive ? registerSessionRef(sectionId) : undefined}>
        {isHighlighted && (
          <Box sx={{ height: 2, borderRadius: 1, bgcolor: sectionColor, mb: 1, opacity: 0.6 }} />
        )}
        <Box sx={{ mb: 0.5, px: 0.5, display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: sectionColor, flexShrink: 0, boxShadow: isHighlighted ? `0 0 6px ${alpha(sectionColor, 0.5)}` : 'none' }} />
          <Typography
            variant="caption"
            sx={{
              fontSize: '0.68rem',
              fontWeight: 700,
              color: isHighlighted ? sectionColor : 'text.secondary',
              textTransform: 'uppercase',
              letterSpacing: '0.04em',
              transition: 'color 0.15s',
            }}
          >
            {label}
          </Typography>
          <Chip
            label={sectionSessions.length}
            size="small"
            sx={{
              height: 16,
              fontSize: '0.6rem',
              fontWeight: 600,
              minWidth: 20,
              bgcolor: isHighlighted ? alpha(sectionColor, 0.15) : alpha('#71717a', 0.1),
              color: isHighlighted ? sectionColor : 'text.secondary',
              border: 'none',
            }}
          />
          <Box
            onClick={(e) => { e.stopPropagation(); navigate(`/dashboard/academic/classes/${sectionId}`) }}
            sx={{
              ml: 'auto',
              display: 'flex',
              alignItems: 'center',
              gap: 0.25,
              px: 0.75,
              py: 0.25,
              borderRadius: 1,
              cursor: 'pointer',
              color: sectionColor,
              fontSize: '0.62rem',
              fontWeight: 600,
              opacity: isHighlighted ? 1 : 0.5,
              transition: 'all 0.15s',
              '&:hover': { opacity: 1, bgcolor: alpha(sectionColor, 0.1) },
            }}
          >
            View class <ArrowRight size={9} />
          </Box>
        </Box>

        <Stack spacing={0.75}>
          {sectionSessions.map((session) => (
            <Box
              key={session.id}
              onClick={() => navigate(`/dashboard/academic/sessions/${session.id}`)}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                p: 1.25,
                px: 1.5,
                borderRadius: 2,
                bgcolor: isHighlighted ? alpha(sectionColor, 0.04) : (isDark ? '#18181b' : '#fafafa'),
                border: '1px solid',
                borderLeft: `3px solid ${accentColor}`,
                borderColor: isHighlighted ? alpha(sectionColor, 0.3) : border,
                cursor: 'pointer',
                transition: 'all 0.12s',
                '&:hover': {
                  borderColor: sectionColor,
                  borderLeftColor: accentColor,
                  bgcolor: isHighlighted ? alpha(sectionColor, 0.08) : (isDark ? '#202024' : '#f1f5f9'),
                  transform: 'translateX(2px)',
                }
              }}
            >
              <Box
                sx={{
                  width: 32,
                  height: 32,
                  borderRadius: 1.5,
                  bgcolor: isActive ? alpha(brandTeal, 0.12) : alpha('#71717a', 0.12),
                  color: isActive ? brandTeal : 'text.secondary',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 600,
                  fontSize: '0.78rem',
                  flexShrink: 0
                }}
              >
                {session.subject_name?.[0] || 'S'}
              </Box>

              <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                <Typography variant="body2" noWrap sx={{ fontWeight: 500, fontSize: '0.82rem', color: 'text.primary' }}>
                  {session.subject_name || 'Session'}
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  {session.course_code && <span>{session.course_code}</span>}
                  {session.faculty_id && facultyMap.get(session.faculty_id) && (
                    <span> · {facultyMap.get(session.faculty_id)}</span>
                  )}
                  {formatScheduledTime(session.slot_start_time) && (
                    <span style={{ color: isActive ? '#10b981' : 'text.secondary', fontWeight: 500 }}>
                      {' '}{formatScheduledTime(session.slot_start_time)}
                    </span>
                  )}
                </Typography>
              </Box>

              <Chip
                label={isActive ? `${session.present_count ?? 0} present` : `${session.present_count ?? 0}/${(session.present_count ?? 0) + (session.absent_count ?? 0)}`}
                size="small"
                sx={{
                  height: 20,
                  fontSize: '0.68rem',
                  fontWeight: 600,
                  bgcolor: isActive ? alpha('#10b981', 0.12) : alpha('#71717a', 0.08),
                  color: isActive ? '#10b981' : 'text.secondary',
                  border: 'none',
                  flexShrink: 0
                }}
              />
            </Box>
          ))}
        </Stack>
      </Box>
    )
  }

  const getGreeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) return 'Good morning'
    if (hour < 17) return 'Good afternoon'
    return 'Good evening'
  }

  const [currentTime, setCurrentTime] = useState(() =>
    new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
  )

  React.useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true }))
    }, 60000)
    return () => clearInterval(timer)
  }, [])

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  })

  // Sessions on the viewed date, from the server-computed day-view — keeps the
  // "X sessions today" badge, the "Conducted / Total" pill and the date-scoped
  // list in sync with the authoritative engine data.
  const todaySessionCount = dayView?.counts?.total ?? 0

  return (
    <Box
      component={motion.div}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}
    >
      <SetupGuide
        required={['campus', 'course', 'section', 'fee']}
        contextLine="Your institution setup is incomplete. Finish these steps in order — admissions, fees and classes all build on them. This box disappears as each step is done."
      />
      {/* ── Page Header ──────────────────────────────────────────────── */}
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 2 }}>
        <Box>
          <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>
            {getGreeting()}, {user?.displayName || user?.email?.split('@')[0] || 'Admin'}
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontSize: '0.84rem', display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <Calendar size={13} />
              {todayFormatted}
            </span>
            {todaySessionCount > 0 && (
              <Chip
                label={viewDate
                  ? `${todaySessionCount} session${todaySessionCount === 1 ? '' : 's'} on ${formatDateShortIN(viewDate)}`
                  : `${todaySessionCount} session${todaySessionCount === 1 ? '' : 's'} today`}
                size="small"
                sx={{
                  height: 18,
                  fontSize: '0.68rem',
                  fontWeight: 600,
                  bgcolor: alpha('#f59e0b', 0.12),
                  color: '#f59e0b',
                  border: 'none',
                }}
              />
            )}
          </Typography>
        </Box>

        <Box sx={{ textAlign: 'right', minWidth: 180 }}>
          <Typography
            variant="h3"
            sx={{
              fontWeight: 800,
              letterSpacing: '-0.03em',
              color: isDark ? '#5eead4' : '#0d9488',
              lineHeight: 1,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {currentTime}
          </Typography>
          <Typography variant="caption" sx={{ color: 'text.secondary', fontSize: '0.72rem', fontWeight: 500 }}>
            {new Date().toLocaleDateString('en-US', { weekday: 'long' })}
          </Typography>
        </Box>
      </Box>

      {statsError && (
        <Box
          sx={{
            p: 1.5, px: 2,
            borderRadius: '10px',
            fontSize: '0.82rem',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap',
            bgcolor: alpha('#f59e0b', 0.1),
            color: isDark ? '#fbbf24' : '#92400e',
            border: '1px solid',
            borderColor: alpha('#f59e0b', 0.3),
          }}
          role="alert"
        >
          <Typography variant="body2" sx={{ fontSize: '0.82rem' }}>
            {user
              ? 'Couldn’t load live statistics just now — the figures below may be stale. Please retry in a moment.'
              : 'Sign in to view live statistics.'}
          </Typography>
          {user && (
            <Button
              size="small" variant="outlined" color="warning"
              disabled={statsFetching}
              onClick={() => void refetchStats()}
              sx={{ textTransform: 'none', borderRadius: 2, flexShrink: 0 }}
            >
              {statsFetching ? 'Retrying…' : 'Retry'}
            </Button>
          )}
        </Box>
      )}

      {/* ── KPI Metrics ──────────────────────────────────────── */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: 'repeat(4, 1fr)' },
          gap: 2
        }}
      >
        <StatsCard
          title="Total Students"
          value={stats?.total_students ?? 0}
          icon={<Users size={20} />}
          color="#0d9488"
          loading={statsLoading}
          onClick={() => navigate('students')}
          chart={attendanceTrends ? <AttendanceTrendChart color="#0d9488" data={attendanceTrends} /> : undefined}
        />
        <StatsCard
          title="Total Faculty"
          value={stats?.total_faculty ?? 0}
          icon={<Users size={20} />}
          color="#6366f1"
          loading={statsLoading}
          onClick={() => navigate('faculty')}
        />
        <StatsCard
          title="Avg Attendance"
          value={stats ? `${stats.avg_attendance.toFixed(1)}%` : '0%'}
          icon={<TrendingUp size={20} />}
          color="#10b981"
          loading={statsLoading}
          chart={attendanceTrends ? <AttendanceTrendChart color="#10b981" data={attendanceTrends} /> : undefined}
        />
        <StatsCard
          title="Defaulters (<75%)"
          value={stats?.defaulters_count ?? 0}
          icon={<AlertCircle size={20} />}
          color="#ef4444"
          loading={statsLoading}
        />
      </Box>

      {/* ── Fee collection pulse — shares the cached Fees board query ── */}
      {(() => {
        const CAMPUS_COLORS = ['#0d9488', '#6366f1', '#f59e0b', '#ef4444', '#8b5cf6', '#0ea5e9', '#ec4899', '#84cc16']
        const campusTotals = ((feeBoard as any)?.campus_totals ?? []) as Array<{
          campus_id: string; campus_name: string; students: number; agreed: number; paid: number; due: number
        }>
        const multiBranch = campusTotals.length > 1
        const segments = multiBranch
          ? campusTotals.map((c, i) => ({ value: Number(c.paid ?? 0), color: CAMPUS_COLORS[i % CAMPUS_COLORS.length] }))
          : undefined
        return (
      <Card
        sx={{
          borderRadius: '14px', boxShadow: 'none', border: '1px solid', borderColor: border,
          bgcolor: isDark ? '#121212' : '#ffffff', p: 2.5,
        }}
      >
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2.5} alignItems={{ md: 'center' }} justifyContent="space-between">
          <Stack direction="row" spacing={2.5} alignItems="center">
            <ProgressDial
              size={64}
              value={Number(feeBoard?.totals?.paid ?? 0)}
              max={Number(feeBoard?.totals?.agreed ?? 0)}
              label={formatCurrency(Number(feeBoard?.totals?.paid ?? 0))}
              hint={Number(feeBoard?.totals?.due ?? 0) > 0 ? `Due ${formatCurrency(Number(feeBoard?.totals?.due ?? 0))}` : 'All fees settled'}
              segments={segments}
            />
            <Box>
              <Typography variant="caption" sx={{ color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.7, fontWeight: 700 }}>
                Fee collection
              </Typography>
              <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                {multiBranch ? `Overall collection · ${campusTotals.length} branches` : 'School-wide collection snapshot'}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                {feeBoard?.students?.length ?? 0} students · Agreed {formatCurrency(Number(feeBoard?.totals?.agreed ?? 0))}
              </Typography>
              {multiBranch && (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.25, mt: 0.75 }}>
                  {campusTotals.map((c, i) => {
                    const color = CAMPUS_COLORS[i % CAMPUS_COLORS.length]
                    const pct = Number(c.agreed) > 0 ? Math.round((Number(c.paid) / Number(c.agreed)) * 100) : 0
                    return (
                      <Box key={c.campus_id} sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: color, flexShrink: 0 }} />
                        <Typography variant="caption" sx={{ fontWeight: 700 }}>{c.campus_name}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          {formatCurrency(Number(c.paid))} · {pct}%
                        </Typography>
                      </Box>
                    )
                  })}
                </Box>
              )}
            </Box>
          </Stack>
          <Button
            size="small"
            variant="outlined"
            endIcon={<ArrowRight size={15} />}
            onClick={() => navigate('fees')}
            sx={{ borderRadius: 2, textTransform: 'none', fontWeight: 650, alignSelf: { xs: 'flex-start', md: 'center' } }}
          >
            Open fees
          </Button>
        </Stack>
      </Card>
        )
      })()}

      {/* ── Lower Section: Sections Grid + Sessions ──────────────── */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' },
          gap: 2.5
        }}
      >
        {/* ── Sections Overview ────────────────────────────────────── */}
        <Card
          sx={{
            borderRadius: '14px',
            boxShadow: 'none',
            border: '1px solid',
            borderColor: border,
            bgcolor: isDark ? '#121212' : '#ffffff',
            display: 'flex',
            flexDirection: 'column',
            height: { xs: 'auto', sm: 460 }
          }}
        >
          <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
            <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.92rem' }}>
              Sections Overview
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <TextField
                select
                size="small"
                value={periodFilter}
                onChange={(e) => setPeriodFilter(e.target.value)}
                sx={{
                  minWidth: 108,
                  '& .MuiOutlinedInput-root': { borderRadius: 1.5 },
                  '& .MuiOutlinedInput-input': { py: 0.5, fontSize: '0.75rem', fontWeight: 600 },
                }}
              >
                <MenuItem value="all">All</MenuItem>
                {periodOptions.map((p) => (
                  <MenuItem key={p.value} value={p.value}>{p.label}</MenuItem>
                ))}
              </TextField>
              {viewDate && (
                <Chip
                  label={formatDateShortIN(viewDate) || viewDate}
                  size="small"
                  onDelete={() => setViewDate(null)}
                  sx={{
                    height: 24,
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    bgcolor: alpha(brandTeal, 0.12),
                    color: brandTeal,
                    border: 'none',
                    '& .MuiChip-deleteIcon': { color: brandTeal, width: 14, height: 14 },
                  }}
                />
              )}
              <Tooltip title="Select date">
                <IconButton
                  size="small"
                  onClick={() => {
                    setDateDraft(viewDate ? new Date(`${viewDate}T00:00:00`) : new Date())
                    setDateDialogOpen(true)
                  }}
                  sx={{
                    width: 28,
                    height: 28,
                    borderRadius: 1.5,
                    color: viewDate ? brandTeal : 'text.secondary',
                    bgcolor: viewDate ? alpha(brandTeal, 0.1) : 'transparent',
                    transition: 'all 0.15s',
                    '&:hover': { bgcolor: alpha(brandTeal, 0.15), color: brandTeal },
                  }}
                >
                  <Calendar size={15} />
                </IconButton>
              </Tooltip>
            </Box>
          </Box>

          <Box sx={{ p: 2, flexGrow: 1, overflowY: 'auto' }}>
            {sectionsLoading ? (
              <CardSkeleton rows={5} />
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
                    <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(100px, 1fr))', gap: 1 }}>
                      {yearSections.map((section) => {
                        const isHovered = hoveredSectionId === section.id
                        const isLocked = lockedSectionIds.includes(section.id)
                        const isActive = isHovered || isLocked
                        const sectionColor = getSectionColor(section.id)

                        const isPeriodView = periodFilter !== 'all'
                        const periodSession = isPeriodView
                          ? latestConductedBySectionAndPeriod.get(section.id)?.get(periodFilter)
                          : undefined

                        let totalPresent = 0
                        let totalStudents = 0
                        let showAttendance = false
                        if (isPeriodView) {
                          if (periodSession) {
                            const present = periodSession.present_count ?? 0
                            const absent = periodSession.absent_count ?? 0
                            totalPresent = present
                            totalStudents = present + absent
                            showAttendance = totalStudents > 0
                          }
                        } else {
                          // Authoritative server-computed per-section day
                          // aggregate from the shared AttendanceViewEngine.
                          const overview = daySectionsById.get(section.id)
                          if (overview?.recorded && overview.total_students > 0) {
                            totalPresent = overview.present
                            totalStudents = overview.total_students
                            showAttendance = true
                          } else if (overview?.scheduled) {
                            // Class was scheduled (pre-created session) but not
                            // yet run — show 0/0 instead of NA.
                            totalPresent = 0
                            totalStudents = 0
                            showAttendance = true
                          }
                        }
                        const attendancePct = totalStudents > 0 ? Math.round((totalPresent / totalStudents) * 100) : 0
                        const atColor = getAttendanceColor(attendancePct)

                        return (
                          <Box
                            key={section.id}
                            onMouseEnter={() => handleSectionHover(section.id)}
                            onMouseLeave={() => handleSectionHover(null)}
                            onClick={() => handleSectionClick(section.id)}
                            sx={{
                              p: 1,
                              borderRadius: 2,
                              bgcolor: isActive ? alpha(sectionColor, 0.06) : (isDark ? '#18181b' : '#fafafa'),
                              border: '1px solid',
                              borderColor: isActive ? sectionColor : border,
                              cursor: 'pointer',
                              transition: 'all 0.15s ease',
                              position: 'relative',
                              '&:hover': { transform: 'translateY(-1px)', boxShadow: `0 4px 12px ${alpha(sectionColor, 0.2)}` },
                            }}
                          >
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                                <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: sectionColor, flexShrink: 0 }} />
                                <Typography sx={{ fontWeight: 700, fontSize: '0.82rem', color: isActive ? sectionColor : 'text.primary', transition: 'color 0.15s', lineHeight: 1.2 }}>
                                  {shortSectionName(section.name)}
                                </Typography>
                              </Box>
                              <Box
                                onClick={(e) => { e.stopPropagation(); navigate(`/dashboard/academic/classes/${section.id}`) }}
                                sx={{
                                  width: 20,
                                  height: 20,
                                  borderRadius: 1,
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  color: isActive ? sectionColor : 'text.secondary',
                                  transition: 'all 0.15s',
                                  '&:hover': { bgcolor: alpha(sectionColor, 0.15) },
                                }}
                              >
                                <ArrowRight size={12} />
                              </Box>
                            </Box>

                            {showAttendance ? (
                              <Box sx={{ mt: 0.5, display: 'flex', alignItems: 'center', justifyContent: 'space-between', ml: '13px' }}>
                                <Typography variant="caption" sx={{ fontSize: '0.62rem', color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                  <Users size={9} />
                                  {totalPresent}/{totalStudents}
                                </Typography>
                                <Typography variant="caption" sx={{ fontSize: '0.62rem', color: atColor, fontWeight: 700 }}>
                                  {attendancePct}%
                                </Typography>
                              </Box>
                            ) : (
                              <Box sx={{ mt: 0.5, ml: '13px' }}>
                                <Typography variant="caption" sx={{ fontSize: '0.62rem', color: 'text.secondary' }}>
                                  NA
                                </Typography>
                              </Box>
                            )}
                          </Box>
                        )
                      })}
                    </Box>
                  </Box>
                ))}
              </Stack>
            )}
          </Box>
        </Card>

        {/* ── Sessions (Active + Completed) ─────────────────────────── */}
        <Card
          sx={{
            borderRadius: '14px',
            boxShadow: 'none',
            border: '1px solid',
            borderColor: activeSectionIds.length > 0 ? brandTeal : border,
            bgcolor: isDark ? '#121212' : '#ffffff',
            display: 'flex',
            flexDirection: 'column',
            height: { xs: 'auto', sm: 460 },
            transition: 'border-color 0.2s ease',
          }}
        >
          <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: border, bgcolor: headerBg, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <CircleDot size={14} color="#10b981" />
              <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.92rem' }}>
                Sessions
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
              {(dayView?.counts?.total ?? 0) > 0 && (
                <Chip
                  label={`${dayView?.counts?.conducted ?? 0} Conducted / ${dayView?.counts?.total ?? 0} Total Sessions`}
                  size="small"
                  sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600, bgcolor: alpha('#10b981', 0.12), color: '#10b981', border: 'none' }}
                />
              )}
              {otherSessions.length > 0 && (
                <Chip
                  label={`${otherSessions.length} upcoming`}
                  size="small"
                  icon={<Clock style={{ width: 8, height: 8 }} />}
                  sx={{ height: 20, fontSize: '0.68rem', fontWeight: 600, bgcolor: alpha('#f59e0b', 0.12), color: '#f59e0b', border: 'none', '& .MuiChip-icon': { color: 'inherit' } }}
                />
              )}
            </Box>
          </Box>

          {activeSectionIds.length > 0 && (
            <Box sx={{ px: 2, py: 0.75, borderBottom: '1px solid', borderColor: border, bgcolor: alpha(brandTeal, 0.06), display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
              {lockedSectionIds.length > 0 && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  {lockedSectionIds.map((sid) => (
                    <Box key={sid} sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: getSectionColor(sid) }} />
                  ))}
                  <Typography variant="caption" sx={{ fontSize: '0.72rem', color: brandTeal, fontWeight: 600, ml: 0.5 }}>
                    {lockedSectionIds.length} section{lockedSectionIds.length > 1 ? 's' : ''} locked
                  </Typography>
                </Box>
              )}
              {lockedSectionIds.length === 0 && hoveredSectionId && (
                <Typography variant="caption" sx={{ fontSize: '0.72rem', color: 'text.secondary', fontWeight: 500 }}>
                  Previewing section — click to lock
                </Typography>
              )}
            </Box>
          )}

          <Box ref={sessionsListRef} sx={{ p: 2, flexGrow: 1, overflowY: 'auto' }}>
            {sessionsLoading ? (
              <Stack spacing={1.25}>
                {[1, 2, 3].map((i) => (
                  <Box key={i} sx={{ p: 1.5, borderRadius: 2, bgcolor: isDark ? '#18181b' : '#fafafa', border: '1px solid', borderColor: border }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                      <Box sx={{ width: 32, height: 32, borderRadius: 1.5, bgcolor: alpha('#71717a', 0.12) }} />
                      <Box sx={{ flex: 1 }}>
                        <Box sx={{ width: '60%', height: 12, borderRadius: 1, bgcolor: alpha('#71717a', 0.12), mb: 0.5 }} />
                        <Box sx={{ width: '40%', height: 10, borderRadius: 1, bgcolor: alpha('#71717a', 0.08) }} />
                      </Box>
                    </Box>
                  </Box>
                ))}
              </Stack>
            ) : !hasDateSessions ? (
              <Stack spacing={1.5} alignItems="center" sx={{ py: 6 }}>
                <Box sx={{ width: 48, height: 48, borderRadius: 2, bgcolor: alpha('#71717a', 0.08), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Clock size={24} color="#71717a" />
                </Box>
                <Typography variant="body2" color="text.secondary" sx={{ fontWeight: 500, fontSize: '0.84rem' }}>
                  {activeSectionIds.length > 0 ? 'No sessions for selected sections' : 'No sessions available'}
                </Typography>
                <Typography variant="caption" color="text.disabled" sx={{ fontSize: '0.74rem', textAlign: 'center', maxWidth: 240 }}>
                  {activeSectionIds.length > 0 ? 'Try selecting different sections to see their sessions.' : 'Sessions will appear here when faculty start or schedule lectures.'}
                </Typography>
              </Stack>
            ) : (
              <Stack spacing={2.5}>
                {dateGroups.map((dg) => {
                  if (dg.live.length === 0 && dg.done.length === 0) return null
                  const total = dg.live.length + dg.done.length
                  return (
                    <Box key={dg.key}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, mb: 1 }}>
                        <Chip
                          label={dg.label}
                          size="small"
                          sx={{
                            height: 20,
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            textTransform: 'capitalize',
                            bgcolor: alpha(dg.pillar, 0.12),
                            color: dg.pillar,
                            border: 'none',
                          }}
                        />
                        <Typography variant="caption" sx={{ fontSize: '0.68rem', color: 'text.secondary', fontWeight: 600 }}>
                          {total} session{total === 1 ? '' : 's'}
                        </Typography>
                        {dg.live.length > 0 && (
                          <Chip
                            label={`${dg.live.length} live`}
                            size="small"
                            icon={<CircleDot style={{ width: 8, height: 8 }} />}
                            sx={{ height: 18, fontSize: '0.62rem', fontWeight: 600, bgcolor: alpha('#10b981', 0.12), color: '#10b981', border: 'none', '& .MuiChip-icon': { color: 'inherit' } }}
                          />
                        )}
                      </Box>
                      <Stack spacing={1.5}>
                        {(() => {
                          const grouped = new Map<string, SessionRecord[]>()
                          for (const s of dg.live) {
                            const sid = s.section_id || 'unknown'
                            if (!grouped.has(sid)) grouped.set(sid, [])
                            grouped.get(sid)!.push(s)
                          }
                          return Array.from(grouped.entries()).map(([sid, sess]) =>
                            renderSessionGroup(sid, sess, false, true)
                          )
                        })()}
                        {(() => {
                          const grouped = new Map<string, SessionRecord[]>()
                          for (const s of dg.done) {
                            const sid = s.section_id || 'unknown'
                            if (!grouped.has(sid)) grouped.set(sid, [])
                            grouped.get(sid)!.push(s)
                          }
                          return Array.from(grouped.entries()).map(([sid, sess]) =>
                            renderSessionGroup(sid, sess, false)
                          )
                        })()}
                      </Stack>
                    </Box>
                  )
                })}
              </Stack>
            )}
          </Box>
        </Card>
      </Box>

      {/* ── Select calendar date dialog ─────────────────────────── */}
      <Dialog
        open={dateDialogOpen}
        onClose={() => setDateDialogOpen(false)}
        maxWidth="xs"
        PaperProps={{
          sx: {
            borderRadius: '14px',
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
              Select Date
            </Typography>
          </Box>
          <IconButton size="small" onClick={() => setDateDialogOpen(false)}>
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
          }}
        >
          <DayPicker
            mode="single"
            selected={dateDraft}
            onSelect={(day) => {
              if (day) {
                setViewDate(toLocalDate(day))
                setDateDraft(day)
                setDateDialogOpen(false)
              }
            }}
            disabled={{ after: new Date(`${toISTDate(new Date())}T23:59:59`) }}
            defaultMonth={dateDraft ?? (viewDate ? new Date(`${viewDate}T00:00:00`) : new Date())}
          />
        </Box>
        <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, px: 2, py: 1.5, borderTop: '1px solid', borderColor: border }}>
          <Button
            size="small"
            onClick={() => {
              setViewDate(null)
              setDateDialogOpen(false)
            }}
            sx={{ borderRadius: 2, fontWeight: 600, textTransform: 'none', color: brandTeal }}
          >
            Today
          </Button>
          <Button
            size="small"
            variant="contained"
            onClick={() => setDateDialogOpen(false)}
            sx={{ borderRadius: 2, fontWeight: 600, textTransform: 'none', bgcolor: brandTeal, px: 2.5 }}
          >
            Done
          </Button>
        </Box>
      </Dialog>
    </Box>
  )
}

export default Dashboard
