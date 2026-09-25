import { useCallback, useMemo, useState } from 'react'
import {
  Box, Typography, Card, Grid, Skeleton, useTheme, alpha,
  Button, ButtonGroup, IconButton, Dialog,
} from '@mui/material'
import { Users, CheckCircle2, TrendingUp, BarChart3, Calendar, X } from 'lucide-react'
import { DayPicker } from 'react-day-picker'
import 'react-day-picker/dist/style.css'
import { motion, type Variants } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { useQueries } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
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
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.08 } },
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

      <Grid container spacing={2}>
        {[...Array(3)].map((_, i) => (
          <Grid key={i} size={{ xs: 12, sm: 4 }}>
            <Card sx={{ p: 2.5, borderRadius: 3, border: '1px solid', borderColor: border, boxShadow: 'none' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Skeleton variant="rounded" width={46} height={46} sx={{ borderRadius: 2 }} />
                <Box sx={{ flexGrow: 1 }}>
                  <Skeleton variant="text" width="55%" height={28} />
                  <Skeleton variant="text" width="80%" height={16} />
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

  const rawSessions: any[] = sessionHistory?.sessions || []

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

  // Batch-fetch attendance summaries (same pattern as the Faculty Sessions page)
  const sessionIds = useMemo(() => rawSessions.map((s) => getSessionId(s)).filter(Boolean), [rawSessions])

  const attendanceResults = useQueries({
    queries: sessionIds.map((id: string) => ({
      queryKey: ['faculty-attendance-summary', id],
      queryFn: async () => {
        const { data } = await apiClient.get(`/api/v1/faculty/attendance-summary/${id}`)
        return data as { present?: number; absent?: number; total_students?: number; records?: any[] } | null
      },
      enabled: !!id,
      staleTime: 60_000,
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
    async (date: string) => {
      if (!selectedSectionId || !sections) return false
      const rosters = buildSectionRosters({
        rawSessions,
        assignedSet,
        sessionAttendanceMap,
        rosterBySection,
        idToRoll,
        dateSet: new Set([date]),
      })
      const roster = rosters.get(selectedSectionId) ?? { present: [], absent: [] }
      const section = sections.find((s) => s.id === selectedSectionId)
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

  // Copy for the CURRENTLY selected section + date (the active date chip).
  const copySelectedAttendance = useCallback(async () => {
    if (activeViewDate) return copyAttendanceForDate(activeViewDate)
    return false
  }, [activeViewDate, copyAttendanceForDate])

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

  // Selected-section detail for the shared Sections Overview card.
  const selectedDetail = useMemo<SectionOverviewDetail | null>(() => {
    if (!selectedSectionId) return null
    const roster = sectionAttendance.get(selectedSectionId) ?? { present: [], absent: [] }
    const presentCount = roster.present.length
    const absentCount = roster.absent.length
    const accounted = presentCount + absentCount
    const enrolled = studentsBySection.get(selectedSectionId) ?? 0
    const sectionLabel = sections?.find((s) => s.id === selectedSectionId)?.name ?? selectedSectionId
    return {
      sectionLabel,
      presentCount,
      absentCount,
      studentsCount: enrolled > 0 ? enrolled : accounted,
      sessionsCount: 0,
      pct: accounted > 0 ? Math.round((presentCount / accounted) * 100) : 0,
      roster,
    }
  }, [selectedSectionId, sectionAttendance, sections, studentsBySection])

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

  const handleSectionHover = useCallback((sectionId: string | null) => {
    setHoveredSectionId(sectionId)
  }, [])

  const handleSectionClick = useCallback((sectionId: string) => {
    setRosterTab('present')
    setSelectedSectionId((prev) => (prev === sectionId ? null : sectionId))
  }, [setRosterTab, setSelectedSectionId])

  if (sessionsLoading) {
    return <FacultyAttendanceSkeleton isDark={isDark} />
  }

  const kpis = [
    {
      label: 'Sessions Conducted',
      value: sessionsConductedInRange,
      icon: CheckCircle2,
      accent: brandTeal,
    },
    {
      label: 'Attendance',
      value: `${overallPct.toFixed(1)}%`,
      icon: overallPct >= 75 ? TrendingUp : BarChart3,
      accent: overallPct >= 75 ? '#10B981' : '#F59E0B',
    },
    {
      label: 'Students Managed',
      value: uniqueStudents,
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
        {kpis.map(({ label, value, icon: Icon, accent }) => (
          <Grid key={label} size={{ xs: 12, sm: 4 }}>
            <Card
              sx={{
                p: 2.25,
                borderRadius: 2.5,
                boxShadow: 'none',
                border: '1px solid',
                borderColor: border,
                bgcolor: isDark ? alpha('#fff', 0.02) : '#fff',
                display: 'flex',
                flexDirection: 'column',
                gap: 1,
                transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                '&:hover': {
                  borderColor: alpha(accent, 0.35),
                  boxShadow: isDark ? '0 4px 20px rgba(0,0,0,0.4)' : `0 4px 18px ${alpha(accent, 0.1)}`,
                  transform: 'translateY(-2px)',
                },
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Box
                  sx={{
                    width: 48,
                    height: 48,
                    borderRadius: 2,
                    bgcolor: alpha(accent, isDark ? 0.14 : 0.1),
                    color: accent,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0
                  }}
                >
                  <Icon size={22} strokeWidth={2} />
                </Box>
                <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                  <Typography variant="h4" sx={{ fontWeight: 800, lineHeight: 1.1, letterSpacing: '-0.02em' }}>
                    {value}
                  </Typography>
                  <Typography variant="caption" sx={{ fontWeight: 600, mt: 0.25, display: 'block', fontSize: '0.72rem', color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    {label}
                  </Typography>
                </Box>
              </Box>
            </Card>
          </Grid>
        ))}
      </Grid>

      {/* ── Sections Overview (shared Admin Attendance implementation) ─── */}
      <Box component={motion.div} variants={item}>
        <SectionOverview
          sections={sections}
          sectionsByYear={sectionsByYear}
          selectedSectionId={selectedSectionId}
          hoveredSectionId={hoveredSectionId}
          onSectionHover={handleSectionHover}
          onSectionClick={handleSectionClick}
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
          showSessions={false}
          footerStats={footerStats}
          presentBySection={presentBySection}
          showShortRolls
          onCopy={copySelectedAttendance}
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