import React, { useCallback, useMemo, useState } from 'react'
import {
  Alert, Box, Button, Card, Chip, Dialog, DialogActions, DialogContent, DialogTitle,
  Divider, FormControl, FormControlLabel, IconButton, MenuItem, Radio, RadioGroup,
  Snackbar, Stack, Step, StepLabel, Stepper, Switch, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TextField, Tooltip, Typography, alpha, useTheme,
} from '@mui/material'
import { DayPicker } from 'react-day-picker'
import { useNavigate } from 'react-router-dom'
import 'react-day-picker/dist/style.css'
import { Check, ChevronLeft, ChevronRight, Pencil, Trash2 } from 'lucide-react'
import { Reveal } from '@shared/components/Reveal'
import { ConfirmDestructiveDialog } from '@shared/components/ConfirmDestructiveDialog'
import {
  useCalendarSources, useCalendarTaskMarkers, useCalendarTasks, useCreateCalendarTask,
  useUpdateCalendarTask, useDeleteCalendarTask, useDayProfile,
  useHolidays, useCreateHoliday, useUpdateHoliday, useDeleteHoliday,
  type AgendaItem, type HolidayPayload, type HolidayRecord, type CalendarTask,
} from '@hooks/useApi'

const toLocalDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const today = () => toLocalDate(new Date())
const fromLocalDate = (s: string) => new Date(`${s}T00:00:00`)

const REASONS = ['institutional', 'festival', 'government', 'exam', 'event', 'weather', 'local', 'other']
const SCOPES = ['institution', 'campus', 'department', 'program', 'section']
const STEP_LABELS = ['Select day', 'Declaration type', 'Details & confirm']
type CategoryCode = 'holiday' | 'working' | 'exam' | 'academic_plan' | 'event'
const CATEGORY_OPTIONS: [CategoryCode, string][] = [
  ['holiday', 'Holiday — no classes'],
  ['working', 'Working day — override a weekly off'],
  ['exam', 'Examination — suppress teaching, use exam grid'],
  ['academic_plan', 'Academic plan — informational'],
  ['event', 'Event — no regular classes'],
]
const TASK_TYPES = ['task', 'event', 'reminder', 'follow_up']
const TASK_STATUSES = ['planned', 'in_progress', 'done', 'cancelled']
const CATEGORY_COLORS: Record<string, string> = {
  holiday: '#ef4444',
  working: '#0d9488',
  exam: '#6366f1',
  academic_plan: '#f59e0b',
  event: '#ec4899',
}

const AcademicCalendar: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'
  const brandTeal = '#0d9488'

  const currentYear = new Date().getFullYear()
  const [selectedDates, setSelectedDates] = useState<Set<string>>(new Set([today()]))
  const [month, setMonth] = useState(() => new Date())
  const [wizardOpen, setWizardOpen] = useState(false)
  const [step, setStep] = useState(0)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [categoryCode, setCategoryCode] = useState<CategoryCode>('holiday')
  const [isHalfDay, setIsHalfDay] = useState(false)
  const [form, setForm] = useState({
    name: '', reason_code: 'institutional', scope_type: 'institution', scope_id: '',
    follows_day: '', notes: '', half_day_part: 'second', half_day_boundary_time: '13:00',
    exam_name: '', series: '', session: '', syllabus: '', seating_window_start: '', seating_window_end: '',
    plan_type: 'registration', target: '', venue: '', audience: '', start_time: '', end_time: '',
  })
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [categoryFilter, setCategoryFilter] = useState<'all' | CategoryCode>('all')
  const [selectionMode, setSelectionMode] = useState(false)
  const [drawerDate, setDrawerDate] = useState<string | null>(null)
  const [showTaskForm, setShowTaskForm] = useState(false)
  const [editingTaskId, setEditingTaskId] = useState<number | null>(null)
  const [taskForm, setTaskForm] = useState({
    title: '', task_type: 'task', status: 'planned',
    start_time: '', end_time: '', notes: '',
  })
  const [taskError, setTaskError] = useState('')
  const [hiddenSources, setHiddenSources] = useState<Set<string>>(new Set())
  const [pendingDelete, setPendingDelete] = useState<{ kind: 'task' | 'holiday'; id: number; label: string } | null>(null)
  const navigate = useNavigate()

  const { data: sources = [] } = useCalendarSources()
  const { data: holidays = [], isLoading, refetch } = useHolidays(currentYear)
  const { data: holidaysPrev } = useHolidays(currentYear - 1)
  const { data: holidaysNext } = useHolidays(currentYear + 1)
  const createMutation = useCreateHoliday()
  const updateMutation = useUpdateHoliday()
  const deleteMutation = useDeleteHoliday()
  const { data: dayProfile, isLoading: dayLoading } = useDayProfile(drawerDate)
  const { data: dayTasks = [] } = useCalendarTasks(drawerDate)
  const createTaskMutation = useCreateCalendarTask()
  const updateTaskMutation = useUpdateCalendarTask()
  const deleteTaskMutation = useDeleteCalendarTask()
  const { data: taskMarkers = {} } = useCalendarTaskMarkers(month.getFullYear(), month.getMonth() + 1)

  const visibleSources = useMemo(
    () => new Set(sources.filter((s) => s.visible_by_default && !hiddenSources.has(s.code)).map((s) => s.code)),
    [sources, hiddenSources],
  )

  const declaredDates = useMemo(() => {
    const set = new Set<string>()
    for (const h of [...(holidaysPrev || []), ...holidays, ...(holidaysNext || [])]) {
      const start = fromLocalDate(h.date)
      const end = h.end_date ? fromLocalDate(h.end_date) : start
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) set.add(toLocalDate(d))
    }
    return set
  }, [holidays, holidaysPrev, holidaysNext])

  const rangeDates = useMemo(() => {
    const set = new Set<string>()
    const first = new Date(month.getFullYear(), month.getMonth(), 1)
    const last = new Date(month.getFullYear(), month.getMonth() + 1, 0)
    for (const h of [...(holidaysPrev || []), ...holidays, ...(holidaysNext || [])]) {
      const code = h.category_code || h.kind || 'holiday'
      if (sources.length && !visibleSources.has(code)) continue
      if (!h.end_date || h.end_date === h.date) continue
      const start = fromLocalDate(h.date)
      const end = fromLocalDate(h.end_date)
      if (start > last || end < first) continue
      for (let d = new Date(Math.max(start.getTime(), first.getTime())); d <= end && d <= last; d.setDate(d.getDate() + 1)) {
        set.add(toLocalDate(d))
      }
    }
    return set
  }, [holidays, holidaysPrev, holidaysNext, month, sources, visibleSources])

  const declarationColorByDate = useMemo(() => {
    const map: Record<string, string> = {}
    for (const h of [...(holidaysPrev || []), ...holidays, ...(holidaysNext || [])]) {
      const code = h.category_code || h.kind || 'holiday'
      if (sources.length && !visibleSources.has(code)) continue
      const start = fromLocalDate(h.date)
      const end = h.end_date ? fromLocalDate(h.end_date) : start
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
        map[toLocalDate(d)] = CATEGORY_COLORS[code] || '#64748b'
      }
    }
    return map
  }, [holidays, holidaysPrev, holidaysNext, sources, visibleSources])

  const sourceColor = (code: string) =>
    sources.find((source) => source.code === code)?.color || CATEGORY_COLORS[code] || '#64748b'

  const categoryModifiers = useMemo(() => {
    const modifiers: Record<string, (day: Date) => boolean> = {}
    for (const [code] of CATEGORY_OPTIONS) {
      modifiers[code] = (day) => declarationColorByDate[toLocalDate(day)] === CATEGORY_COLORS[code]
    }
    return modifiers
  }, [declarationColorByDate])

  const isDisabledDate = useCallback((date: Date) => declaredDates.has(toLocalDate(date)), [declaredDates])

  const selectedDatesArray = useMemo(
    () => Array.from(selectedDates).sort().map(fromLocalDate),
    [selectedDates],
  )

  const groupedRanges = useMemo(() => {
    const sorted = Array.from(selectedDates).sort()
    if (!sorted.length) return []
    const ranges: { start: string; end: string }[] = []
    let current = { start: sorted[0], end: sorted[0] }
    for (let i = 1; i < sorted.length; i++) {
      const diff = (fromLocalDate(sorted[i]).getTime() - fromLocalDate(sorted[i - 1]).getTime()) / 86400000
      if (diff === 1) current.end = sorted[i]
      else { ranges.push(current); current = { start: sorted[i], end: sorted[i] } }
    }
    ranges.push(current)
    return ranges
  }, [selectedDates])

  const formatSelection = () => {
    if (!selectedDates.size) return 'Select dates...'
    if (selectedDates.size === 1) return selectedDatesArray[0].toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })
    return `${selectedDates.size} days selected · ${groupedRanges.map((r) => r.start === r.end ? r.start : `${r.start} → ${r.end}`).join(', ')}`
  }

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {}
    for (const h of holidays) {
      const code = h.category_code || h.kind || 'holiday'
      counts[code] = (counts[code] || 0) + 1
    }
    return counts
  }, [holidays])

  const filteredHolidays = useMemo(
    () => (categoryFilter === 'all' ? holidays : holidays.filter((h) => (h.category_code || h.kind) === categoryFilter)),
    [holidays, categoryFilter],
  )

  const openWizard = (h?: HolidayRecord) => {
    setError('')
    setStep(0)
    setEditingId(h?.id ?? null)
    if (h) {
      const dates = new Set<string>()
      const start = fromLocalDate(h.date)
      const end = h.end_date ? fromLocalDate(h.end_date) : start
      for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) dates.add(toLocalDate(d))
      setSelectedDates(dates)
      setCategoryCode(h.category_code || (h.kind as CategoryCode) || 'holiday')
      setIsHalfDay(Boolean(h.is_half_day))
      const p = h.payload || {}
      setForm({
        name: h.name,
        reason_code: h.reason_code || 'institutional',
        scope_type: h.scope_type || 'institution',
        scope_id: h.scope_id || '',
        follows_day: h.follows_day ? String(h.follows_day) : '',
        notes: h.notes || '',
        half_day_part: h.half_day_part || 'second',
        half_day_boundary_time: h.half_day_boundary_time || '13:00',
        exam_name: String(p.exam_name || ''),
        series: String(p.series || ''),
        session: String(p.session || ''),
        syllabus: String(p.syllabus || ''),
        seating_window_start: String(p.seating_window_start || ''),
        seating_window_end: String(p.seating_window_end || ''),
        plan_type: String(p.plan_type || 'registration'),
        target: String(p.target || ''),
        venue: String(p.venue || ''),
        audience: String(p.audience || ''),
        start_time: String(p.start_time || ''),
        end_time: String(p.end_time || ''),
      })
    } else {
      setCategoryCode('holiday')
      setIsHalfDay(false)
      setForm({
        name: '', reason_code: 'institutional', scope_type: 'institution', scope_id: '',
        follows_day: '', notes: '', half_day_part: 'second', half_day_boundary_time: '13:00',
        exam_name: '', series: '', session: '', syllabus: '', seating_window_start: '', seating_window_end: '',
        plan_type: 'registration', target: '', venue: '', audience: '', start_time: '', end_time: '',
      })
    }
    setWizardOpen(true)
  }

  const quickDeclare = (category: CategoryCode) => {
    if (!drawerDate) return
    openWizard()
    setSelectedDates(new Set([drawerDate]))
    setCategoryCode(category)
    setDrawerDate(null)
    setStep(1)
  }

  const editAgendaItem = (item: AgendaItem) => {
    if (item.origin === 'exam_session') {
      setDrawerDate(null)
      navigate('/dashboard/academic/exam-sessions')
      return
    }
    if (item.origin === 'day_task') {
      const task = dayTasks.find((t) => t.id === item.id)
      if (task) openTaskForm(task)
      return
    }
    const declaration = [...holidays, ...(holidaysPrev || []), ...(holidaysNext || [])].find(
      (h) => h.id === item.id,
    )
    if (declaration) openWizard(declaration)
  }

  const setField = (field: string, value: string) =>
    setForm((prev) => ({ ...prev, [field]: value }))

  const setTaskField = (field: string, value: string) =>
    setTaskForm((prev) => ({ ...prev, [field]: value }))

  const openTaskForm = (task?: CalendarTask) => {
    setTaskError('')
    setEditingTaskId(task?.id ?? null)
    setTaskForm(task ? {
      title: task.title,
      task_type: task.task_type,
      status: task.status,
      start_time: task.start_time || '',
      end_time: task.end_time || '',
      notes: task.notes || '',
    } : { title: '', task_type: 'task', status: 'planned', start_time: '', end_time: '', notes: '' })
    setShowTaskForm(true)
  }

  const saveTask = async () => {
    setTaskError('')
    if (!drawerDate) return
    if (!taskForm.title.trim()) { setTaskError('Give the task a title'); return }
    if (taskForm.end_time && !taskForm.start_time) { setTaskError('Start time is required'); return }
    const payload = {
      target_date: drawerDate,
      title: taskForm.title.trim(),
      task_type: taskForm.task_type,
      status: taskForm.status,
      start_time: taskForm.start_time || null,
      end_time: taskForm.end_time || null,
      notes: taskForm.notes || null,
    }
    try {
      if (editingTaskId) {
        await updateTaskMutation.mutateAsync({ id: editingTaskId, payload })
      } else {
        await createTaskMutation.mutateAsync(payload)
      }
      setShowTaskForm(false)
      setToast('Day task saved')
    } catch (err: any) {
      setTaskError(err?.response?.data?.detail || 'Failed to save day task')
    }
  }

  const next = () => {
    setError('')
    if (step === 0 && !selectedDates.size) { setError('Choose at least one date'); return }
    if (step === 1 && !form.name.trim()) { setError('Give this declaration a name'); return }
    setStep((s) => Math.min(s + 1, 2))
  }

  const save = async () => {
    setError('')
    if (!selectedDates.size) { setError('Choose at least one date'); return }
    const payload: Record<string, unknown> =
      categoryCode === 'exam'
        ? {
            exam_name: form.exam_name.trim(),
            series: form.series || null,
            session: form.session || null,
            syllabus: form.syllabus || null,
            seating_window_start: form.seating_window_start || null,
            seating_window_end: form.seating_window_end || null,
          }
        : categoryCode === 'academic_plan'
          ? { plan_type: form.plan_type, target: form.target || null }
          : categoryCode === 'event'
            ? {
                venue: form.venue || null,
                audience: form.audience || null,
                start_time: form.start_time || null,
                end_time: form.end_time || null,
              }
            : {}

    const common: Omit<HolidayPayload, 'date'> = {
      name: form.name.trim(),
      category_code: categoryCode,
      kind: categoryCode,
      payload,
      reason_code: form.reason_code || null,
      notes: form.notes || null,
      follows_day: categoryCode === 'exam' ? null : (form.follows_day ? Number(form.follows_day) : null),
      scope_type: form.scope_type,
      scope_id: form.scope_type === 'institution' ? null : form.scope_id || null,
      is_half_day: categoryCode === 'holiday' && isHalfDay,
      half_day_part: categoryCode === 'holiday' && isHalfDay ? form.half_day_part : null,
      half_day_boundary_time: categoryCode === 'holiday' && isHalfDay ? form.half_day_boundary_time : null,
    }
    if (categoryCode === 'exam' && !form.exam_name.trim()) {
      setError('Exam name is required')
      return
    }
    try {
      if (editingId) {
        const range = groupedRanges[0]
        await updateMutation.mutateAsync({
          id: editingId,
          payload: { ...common, date: range.start, end_date: range.end === range.start ? null : range.end } as HolidayPayload,
        })
        setToast('Declaration updated')
      } else {
        for (const range of groupedRanges) {
          await createMutation.mutateAsync({
            ...common,
            date: range.start,
            end_date: range.end === range.start ? null : range.end,
          } as HolidayPayload)
        }
        setToast(`${groupedRanges.length} declaration${groupedRanges.length > 1 ? 's' : ''} created`)
      }
      setWizardOpen(false)
      refetch()
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to save declaration')
    }
  }

  return (
    <Box sx={{ pb: 6, display: 'flex', flexDirection: 'column', gap: 3 }}>
      <Reveal as="div" delay={0.05} y={9}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 2 }}>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700, letterSpacing: '-0.02em' }}>Academic Calendar</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, fontSize: '0.84rem' }}>
              Click a day to inspect it. Press Select to choose multiple days, then declare holidays, exams, plans or events.
            </Typography>
          </Box>
          <Chip label="Full access" size="small" sx={{ mr: 1, fontSize: '0.68rem', bgcolor: alpha(brandTeal, 0.12), color: brandTeal }} />
          <Button
            variant={selectionMode ? 'outlined' : 'contained'}
            onClick={() => setSelectionMode((v) => !v)}
            sx={{ textTransform: 'none', borderRadius: 2, bgcolor: selectionMode ? 'transparent' : brandTeal, '&:hover': { bgcolor: selectionMode ? alpha(brandTeal, 0.08) : '#0f766e' } }}
          >
            {selectionMode ? `Done (${selectedDates.size})` : 'Select'}
          </Button>
        </Box>
      </Reveal>

      <Reveal as="div" delay={0.09} y={9}>
        <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff', overflow: 'hidden' }}>
          <Box sx={{ px: 3, py: 1.5, borderBottom: `1px solid ${border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.25 }}>
              <IconButton size="small" aria-label="Previous month" onClick={() => setMonth((m) => new Date(m.getFullYear(), m.getMonth() - 1, 1))} sx={{ color: 'text.secondary' }}>
                <ChevronLeft size={18} />
              </IconButton>
              <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>Calendar — select dates</Typography>
              <IconButton size="small" aria-label="Next month" onClick={() => setMonth((m) => new Date(m.getFullYear(), m.getMonth() + 1, 1))} sx={{ color: 'text.secondary' }}>
                <ChevronRight size={18} />
              </IconButton>
              <Chip label={month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })} size="small" variant="outlined" sx={{ ml: 1, fontSize: '0.7rem' }} />
              <Button size="small" onClick={() => { setMonth(new Date()); setDrawerDate(today()) }} sx={{ ml: 1, minWidth: 0, fontSize: '0.7rem', textTransform: 'none', color: brandTeal }}>
                Today
              </Button>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              {selectionMode ? (
                <>
                  <Chip label={`${selectedDates.size} selected`} size="small" sx={{ fontSize: '0.7rem', bgcolor: alpha(brandTeal, 0.12), color: brandTeal }} />
                  <Button size="small" variant="contained" startIcon={<Check size={14} />} onClick={() => openWizard()} disabled={!selectedDates.size} sx={{ fontSize: '0.72rem', textTransform: 'none', borderRadius: 1.5, bgcolor: brandTeal }}>
                    Declare Holidays
                  </Button>
                </>
              ) : (
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                  Click a day to view its properties
                </Typography>
              )}
            </Box>
          </Box>

          {sources.length > 0 && (
            <Box sx={{ px: 3, py: 1.25, display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', borderBottom: `1px solid ${border}` }}>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem', mr: 0.5 }}>CALENDARS</Typography>
              {sources.map((source) => {
                const visible = !hiddenSources.has(source.code)
                return (
                  <Chip
                    key={source.id}
                    size="small"
                    variant={visible ? 'filled' : 'outlined'}
                    label={source.label}
                    onClick={() => setHiddenSources((prev) => {
                      const next = new Set(prev)
                      if (next.has(source.code)) next.delete(source.code)
                      else next.add(source.code)
                      return next
                    })}
                    sx={{ fontSize: '0.66rem', height: 24, bgcolor: visible ? alpha(source.color, 0.14) : 'transparent', color: visible ? source.color : 'text.disabled', borderColor: source.color }}
                  />
                )
              })}
            </Box>
          )}

          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', md: 'row' }, alignItems: 'stretch' }}>
            {/* Calendar slides left when a day is opened */}
            <Box
              sx={{
                p: 2.5,
                flex: '1 1 auto',
                minWidth: 0,
                maxWidth: { md: drawerDate ? '56%' : '100%' },
                transition: 'max-width 0.28s ease',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                '& .rdp': { '--rdp-accent-color': '#10b981 !important', '--rdp-background-color': 'transparent !important', '--rdp-selected-color': '#ffffff !important', '--rdp-range_middle-background-color': isDark ? 'rgba(16,185,129,0.2)' : '#d1fae5', color: 'text.primary', margin: 0 },
                '& .rdp-month_caption': { display: 'none' },
                '& .rdp-day': { position: 'relative' },
                '& .rdp-day_inRange': { backgroundColor: isDark ? 'rgba(99,102,241,0.16)' : '#eef2ff', borderRadius: 8 },
                '& .rdp-day_today': { fontWeight: 800, boxShadow: 'inset 0 0 0 2px #10b981', borderRadius: '50%' },
                '& .rdp-day_declared::after': {
                  content: '""', position: 'absolute', bottom: 3, left: 'calc(50% - 4px)',
                  width: 5, height: 5, borderRadius: '50%', backgroundColor: 'currentColor',
                },
                '& .rdp-day_hasTasks::after': {
                  content: '""', position: 'absolute', bottom: 3, left: 'calc(50% + 4px)',
                  width: 5, height: 5, borderRadius: '50%', backgroundColor: '#0d9488',
                },
              }}
            >
              <DayPicker
                mode="multiple"
                month={month}
                onMonthChange={setMonth}
                hideNavigation
                today={new Date()}
                selected={selectedDatesArray}
                disabled={isDisabledDate}
                modifiers={{
                  sundayOff: (date: Date) => date.getDay() === 0,
                  declared: (date: Date) => Boolean(declarationColorByDate[toLocalDate(date)]),
                  hasTasks: (date: Date) => Boolean(taskMarkers[toLocalDate(date)] && visibleSources.has('day_tasks')),
                  inRange: (date: Date) => rangeDates.has(toLocalDate(date)),
                  ...categoryModifiers,
                }}
                modifiersStyles={{
                  sundayOff: {
                    color: '#ef4444',
                    fontWeight: 700,
                    backgroundColor: alpha('#ef4444', 0.06),
                    borderRadius: '50%',
                  },
                  ...Object.fromEntries(
                    CATEGORY_OPTIONS.map(([code]) => [code, { color: CATEGORY_COLORS[code] }]),
                  ),
                  hasTasks: { color: '#0d9488' },
                }}
                onDayClick={(day) => {
                  if (!selectionMode) {
                    setDrawerDate(toLocalDate(day))
                    return false
                  }
                }}
                onSelect={(days) => {
                  if (selectionMode) setSelectedDates(new Set((days || []).map(toLocalDate)))
                }}
              />
              <Typography variant="caption" color="text.secondary" sx={{ mt: 1.5, fontSize: '0.76rem', textAlign: 'center' }}>
                {formatSelection()}
              </Typography>
              <Box sx={{ mt: 2, pt: 1.5, borderTop: `1px solid ${border}`, width: '100%' }}>
                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem', fontWeight: 600 }}>
                  HOW TO READ THIS CALENDAR
                </Typography>
                <Box sx={{ display: 'flex', gap: 1.5, flexWrap: 'wrap', justifyContent: 'center', mt: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
                    <Box sx={{ width: 18, height: 18, borderRadius: '50%', bgcolor: alpha('#ef4444', 0.08), color: '#ef4444', display: 'grid', placeItems: 'center', fontSize: '0.7rem', fontWeight: 700 }}>1</Box>
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.66rem' }}>Red date — holiday / weekly off</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
                    <Box sx={{ width: 18, height: 18, borderRadius: '50%', border: '2px solid #10b981' }} />
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.66rem' }}>Green ring — today</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
                    <Box sx={{ width: 18, height: 18, borderRadius: '50%', bgcolor: '#10b981' }} />
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.66rem' }}>Filled green — selected</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
                    <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#ef4444' }} />
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.66rem' }}>Dot under date — declaration</Typography>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.6 }}>
                    <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#0d9488' }} />
                    <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.66rem' }}>Dot under date — task / event</Typography>
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', gap: 1.25, flexWrap: 'wrap', justifyContent: 'center', mt: 1 }}>
                  {CATEGORY_OPTIONS.map(([code, label]) => (
                    <Box key={code} sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: CATEGORY_COLORS[code] }} />
                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.66rem' }}>{label.split(' —')[0]}</Typography>
                    </Box>
                  ))}
                </Box>
              </Box>
            </Box>

            {/* In-card day properties panel */}
            <Box
              sx={{
                width: drawerDate ? { xs: '100%', md: '44%' } : 0,
                opacity: drawerDate ? 1 : 0,
                overflow: 'hidden',
                transition: 'width 0.28s ease, opacity 0.2s ease',
                borderLeft: drawerDate ? `1px solid ${border}` : 'none',
                bgcolor: isDark ? alpha('#fff', 0.02) : alpha(brandTeal, 0.02),
              }}
            >
              {drawerDate && (
                <Box sx={{ p: 2.5 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 2 }}>
                    <Box>
                      <Typography variant="subtitle2" sx={{ fontWeight: 700, fontSize: '0.92rem' }}>
                        {fromLocalDate(drawerDate).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}
                      </Typography>
                      <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.7rem' }}>Day properties & actions</Typography>
                    </Box>
                    <Button size="small" onClick={() => setDrawerDate(null)} sx={{ minWidth: 0, fontSize: '0.72rem' }}>Close</Button>
                  </Box>

                  {dayLoading ? (
                    <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.78rem', py: 2 }}>Loading day…</Typography>
                  ) : dayProfile ? (
                    <>
                      <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1 }}>
                        <Button size="small" onClick={() => openTaskForm()} sx={{ minWidth: 0, fontSize: '0.68rem', textTransform: 'none', color: brandTeal }}>
                          + Add task
                        </Button>
                      </Box>

                      {(dayProfile.agenda || []).length === 0 ? (
                        <Typography variant="body2" color="text.secondary" sx={{ fontSize: '0.76rem', my: 1 }}>
                          Nothing on this day yet.
                        </Typography>
                      ) : (
                        <Stack spacing={0.75} sx={{ my: 1 }}>
                          {(dayProfile.agenda || []).map((item) => (
                            <Box key={`${item.origin}-${item.id}`} sx={{ p: 1, borderRadius: 1.5, border: `1px solid ${border}`, display: 'flex', alignItems: 'center', gap: 1 }}>
                              <Box sx={{ width: 4, alignSelf: 'stretch', borderRadius: 2, bgcolor: item.color }} />
                              <Box sx={{ flex: 1, minWidth: 0 }}>
                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
                                  <Typography variant="body2" sx={{ fontSize: '0.78rem', fontWeight: 600 }}>{item.title}</Typography>
                                  <Chip size="small" label={item.source_label} sx={{ fontSize: '0.6rem', height: 18, bgcolor: alpha(item.color, 0.12), color: item.color }} />
                                </Box>
                                <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.66rem' }}>
                                  {item.start_time ? `${item.start_time}${item.end_time ? `–${item.end_time}` : ''}` : 'All day'}
                                  {item.status ? ` · ${item.status.replace('_', ' ')}` : ''}
                                  {item.origin === 'day_task' && item.payload?.task_type ? ` · ${String(item.payload.task_type).replace('_', ' ')}` : ''}
                                  {item.origin === 'exam_session' && (
                                    ` · ${[item.payload?.series, item.payload?.session_label, item.payload?.syllabus, item.payload?.room_id].filter(Boolean).join(' · ')}`
                                  )}
                                </Typography>
                              </Box>
                              <Tooltip title="Edit"><IconButton size="small" onClick={() => editAgendaItem(item)} sx={{ color: brandTeal }}><Pencil size={12} /></IconButton></Tooltip>
                              {item.origin === 'day_task' && (
                                <Tooltip title="Delete"><IconButton size="small" onClick={() => setPendingDelete({ kind: 'task', id: item.id, label: item.title || 'task' })} sx={{ color: '#ef4444' }}><Trash2 size={12} /></IconButton></Tooltip>
                              )}
                            </Box>
                          ))}
                        </Stack>
                      )}

                      {showTaskForm && (
                        <Box sx={{ p: 1.5, mb: 1.5, borderRadius: 2, border: `1px solid ${border}`, bgcolor: isDark ? alpha('#fff', 0.02) : '#f8fafc' }}>
                          <Stack spacing={1.25}>
                            <TextField label="Title" value={taskForm.title} onChange={(e) => setTaskField('title', e.target.value)} fullWidth size="small" />
                            <Box sx={{ display: 'flex', gap: 1 }}>
                              <TextField select label="Type" value={taskForm.task_type} onChange={(e) => setTaskField('task_type', e.target.value)} fullWidth size="small">
                                {TASK_TYPES.map((t) => <MenuItem key={t} value={t}>{t.replace('_', ' ')}</MenuItem>)}
                              </TextField>
                              <TextField select label="Status" value={taskForm.status} onChange={(e) => setTaskField('status', e.target.value)} fullWidth size="small">
                                {TASK_STATUSES.map((s) => <MenuItem key={s} value={s}>{s.replace('_', ' ')}</MenuItem>)}
                              </TextField>
                            </Box>
                            <Box sx={{ display: 'flex', gap: 1 }}>
                              <TextField label="Start" type="time" value={taskForm.start_time} onChange={(e) => setTaskField('start_time', e.target.value)} fullWidth size="small" InputLabelProps={{ shrink: true }} />
                              <TextField label="End" type="time" value={taskForm.end_time} onChange={(e) => setTaskField('end_time', e.target.value)} fullWidth size="small" InputLabelProps={{ shrink: true }} />
                            </Box>
                            <TextField label="Notes" value={taskForm.notes} onChange={(e) => setTaskField('notes', e.target.value)} fullWidth size="small" multiline minRows={2} />
                            {taskError && <Alert severity="error" sx={{ fontSize: '0.7rem' }}>{taskError}</Alert>}
                            <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
                              <Button size="small" onClick={() => setShowTaskForm(false)} sx={{ fontSize: '0.7rem' }}>Cancel</Button>
                              <Button size="small" variant="contained" onClick={saveTask} disabled={createTaskMutation.isPending || updateTaskMutation.isPending} sx={{ fontSize: '0.7rem', bgcolor: brandTeal }}>
                                {editingTaskId ? 'Save' : 'Add task'}
                              </Button>
                            </Box>
                          </Stack>
                        </Box>
                      )}

                      <Divider sx={{ borderColor: border, my: 1.5 }} />
                      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 1 }}>
                        {CATEGORY_OPTIONS.map(([code, label]) => (
                          <Button key={code} size="small" variant="outlined" onClick={() => quickDeclare(code)}
                            sx={{ fontSize: '0.68rem', textTransform: 'none', borderRadius: 1.5, borderColor: CATEGORY_COLORS[code], color: CATEGORY_COLORS[code] }}>
                            {label.split(' —')[0]}
                          </Button>
                        ))}
                      </Box>
                    </>
                  ) : null}
                </Box>
              )}
            </Box>
          </Box>
        </Card>
      </Reveal>

      <Reveal as="div" delay={0.12} y={9}>
        <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: isDark ? '#121212' : '#ffffff' }}>
          <Box sx={{ p: 2, borderBottom: `1px solid ${border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1.5 }}>
            <Box>
              <Typography variant="subtitle1" sx={{ fontWeight: 600, fontSize: '0.92rem' }}>Declarations for {currentYear}</Typography>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                {holidays.length} total · {categoryCounts.exam || 0} exams · {categoryCounts.holiday || 0} holidays
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
              {(['all', ...CATEGORY_OPTIONS.map(([c]) => c)] as ('all' | CategoryCode)[]).map((code) => (
                <Chip
                  key={code}
                  size="small"
                  label={code === 'all' ? `All (${holidays.length})` : `${code} (${categoryCounts[code] || 0})`}
                  variant={categoryFilter === code ? 'filled' : 'outlined'}
                  onClick={() => setCategoryFilter(code)}
                  sx={{ fontSize: '0.68rem', height: 26, bgcolor: categoryFilter === code ? (code === 'all' ? brandTeal : CATEGORY_COLORS[code]) : 'transparent', color: categoryFilter === code ? '#fff' : 'text.secondary' }}
                />
              ))}
            </Box>
          </Box>

          {isLoading ? (
            <Box sx={{ p: 5, textAlign: 'center', color: 'text.secondary', fontSize: '0.8rem' }}>Loading declarations…</Box>
          ) : filteredHolidays.length === 0 ? (
            <Box sx={{ p: 5, textAlign: 'center', color: 'text.secondary' }}>
              <Check size={28} style={{ opacity: 0.35, marginBottom: 8 }} />
              <Typography variant="body2" sx={{ fontSize: '0.82rem' }}>
                {holidays.length === 0 ? 'No declarations yet. Select dates above and press Declare Holidays.' : 'No declarations of this type for the selected year.'}
              </Typography>
            </Box>
          ) : (
            <TableContainer>
              <Table size="small" sx={{ minWidth: 760 }}>
                <TableHead>
                  <TableRow>
                    <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary', borderColor: border }}>DATE</TableCell>
                    <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary', borderColor: border }}>CATEGORY</TableCell>
                    <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary', borderColor: border }}>DECLARATION</TableCell>
                    <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary', borderColor: border }}>REASON / SCOPE</TableCell>
                    <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary', borderColor: border }}>AUTHORITY</TableCell>
                    <TableCell sx={{ borderColor: border, width: 88 }} />
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredHolidays.map((h) => {
                    const code = h.category_code || h.kind || 'holiday'
                    return (
                      <TableRow key={h.id} hover>
                        <TableCell sx={{ fontSize: '0.78rem', borderColor: border, whiteSpace: 'nowrap' }}>
                          {h.date}{h.end_date && h.end_date !== h.date ? ` → ${h.end_date}` : ''}
                        </TableCell>
                        <TableCell sx={{ borderColor: border }}>
                          <Chip size="small" label={code.replace('_', ' ')} sx={{ fontSize: '0.64rem', height: 20, bgcolor: alpha(CATEGORY_COLORS[code] || '#64748b', 0.12), color: CATEGORY_COLORS[code] || '#64748b' }} />
                        </TableCell>
                        <TableCell sx={{ borderColor: border, maxWidth: 300 }}>
                          <Typography variant="body2" sx={{ fontSize: '0.8rem', fontWeight: 600 }}>{h.name}</Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.68rem' }}>
                            {h.is_half_day ? `half day · ${h.half_day_part} off` : ''}
                            {h.follows_day ? `${h.is_half_day ? ' · ' : ''}follows ISO ${h.follows_day}` : ''}
                            {code === 'exam' && h.payload?.exam_name ? `${h.is_half_day || h.follows_day ? ' · ' : ''}${String(h.payload.exam_name)}` : ''}
                            {code === 'academic_plan' && h.payload?.plan_type ? `${h.is_half_day || h.follows_day ? ' · ' : ''}${String(h.payload.plan_type)}` : ''}
                          </Typography>
                        </TableCell>
                        <TableCell sx={{ fontSize: '0.74rem', borderColor: border }}>
                          {h.reason_code || '—'}{h.scope_type && h.scope_type !== 'institution' ? ` · ${h.scope_type}:${h.scope_id || ''}` : ''}
                        </TableCell>
                        <TableCell sx={{ fontSize: '0.72rem', color: 'text.secondary', borderColor: border }}>
                          {h.declared_by || '—'}<br />v{h.version_no || 1}
                        </TableCell>
                        <TableCell sx={{ borderColor: border }}>
                          <Tooltip title="Edit"><IconButton size="small" onClick={() => openWizard(h)} sx={{ color: brandTeal }}><Pencil size={13} /></IconButton></Tooltip>
                          <Tooltip title="Delete"><IconButton size="small" onClick={() => setPendingDelete({ kind: 'holiday', id: h.id, label: h.name || 'holiday' })} sx={{ color: '#ef4444' }}><Trash2 size={13} /></IconButton></Tooltip>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </Card>
      </Reveal>

      <Dialog open={wizardOpen} onClose={() => setWizardOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle sx={{ fontSize: '0.95rem', fontWeight: 600 }}>{editingId ? 'Edit declaration' : 'Declare Holidays'}</DialogTitle>
        <DialogContent>
          <Stepper activeStep={step} sx={{ mb: 3, mt: 1 }}>
            {STEP_LABELS.map((l) => <Step key={l}><StepLabel sx={{ '& .MuiStepLabel-label': { fontSize: '0.72rem' } }}>{l}</StepLabel></Step>)}
          </Stepper>

          {step === 0 && (
            <Stack spacing={2}>
              <Typography variant="body2" sx={{ fontSize: '0.8rem', fontWeight: 600 }}>1. Selected days</Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
                {selectedDatesArray.map((d) => <Chip key={toLocalDate(d)} size="small" label={d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} />)}
              </Box>
              <Typography variant="caption" color="text.secondary" sx={{ fontSize: '0.72rem' }}>
                Consecutive dates are combined into one range declaration.
              </Typography>
            </Stack>
          )}

          {step === 1 && (
            <Stack spacing={2}>
              <Typography variant="body2" sx={{ fontSize: '0.8rem', fontWeight: 600 }}>2. Declaration type</Typography>
              <FormControl>
                <RadioGroup value={categoryCode} onChange={(e) => { setCategoryCode(e.target.value as CategoryCode); setIsHalfDay(false) }}>
                  {CATEGORY_OPTIONS.map(([value, label]) => (
                    <FormControlLabel key={value} value={value} control={<Radio size="small" sx={{ '&.Mui-checked': { color: brandTeal } }} />}
                      label={<Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                        <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: sourceColor(value) }} />
                        <Typography sx={{ fontSize: '0.8rem' }}>{label}</Typography>
                      </Box>} />
                  ))}
                </RadioGroup>
              </FormControl>
              {categoryCode === 'holiday' && (
                <Box sx={{ p: 1.5, border: `1px solid ${border}`, borderRadius: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Switch checked={isHalfDay} onChange={(e) => setIsHalfDay(e.target.checked)} />
                    <Typography variant="body2" sx={{ fontSize: '0.78rem' }}>Half day — classes on one side only</Typography>
                  </Box>
                  {isHalfDay && (
                    <Box sx={{ display: 'flex', gap: 1.5, mt: 1.5 }}>
                      <TextField select label="Which half is OFF" value={form.half_day_part} onChange={(e) => setField('half_day_part', e.target.value)} fullWidth size="small">
                        <MenuItem value="first">First half (morning off)</MenuItem>
                        <MenuItem value="second">Second half (afternoon off)</MenuItem>
                      </TextField>
                      <TextField label="Boundary time" type="time" value={form.half_day_boundary_time} onChange={(e) => setField('half_day_boundary_time', e.target.value)} fullWidth size="small" InputLabelProps={{ shrink: true }} />
                    </Box>
                  )}
                </Box>
              )}
              <TextField label="Name" value={form.name} onChange={(e) => setField('name', e.target.value)} fullWidth size="small" placeholder="e.g. Diwali / Mid-semester exam" />
            </Stack>
          )}

          {step === 2 && (
            <Stack spacing={2}>
              <Typography variant="body2" sx={{ fontSize: '0.8rem', fontWeight: 600 }}>3. Details & confirm</Typography>
              <Box sx={{ p: 1.5, borderRadius: 2, bgcolor: alpha(brandTeal, 0.06), fontSize: '0.74rem' }}>
                <strong>{groupedRanges.map((r) => r.start === r.end ? r.start : `${r.start} → ${r.end}`).join(', ')}</strong> · <strong>{categoryCode === 'holiday' && isHalfDay ? `half day (${form.half_day_part} off)` : categoryCode}</strong> · {form.name}
              </Box>

              {categoryCode === 'exam' && (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <TextField label="Exam name" value={form.exam_name} onChange={(e) => setField('exam_name', e.target.value)} fullWidth size="small" required />
                  <Box sx={{ display: 'flex', gap: 1.5 }}>
                    <TextField label="Series" value={form.series} onChange={(e) => setField('series', e.target.value)} fullWidth size="small" placeholder="e.g. I-Sem" />
                    <TextField label="Session" value={form.session} onChange={(e) => setField('session', e.target.value)} fullWidth size="small" placeholder="e.g. FN / AN" />
                  </Box>
                  <TextField label="Syllabus" value={form.syllabus} onChange={(e) => setField('syllabus', e.target.value)} fullWidth size="small" />
                  <Box sx={{ display: 'flex', gap: 1.5 }}>
                    <TextField label="Seating window start" type="time" value={form.seating_window_start} onChange={(e) => setField('seating_window_start', e.target.value)} fullWidth size="small" InputLabelProps={{ shrink: true }} />
                    <TextField label="Seating window end" type="time" value={form.seating_window_end} onChange={(e) => setField('seating_window_end', e.target.value)} fullWidth size="small" InputLabelProps={{ shrink: true }} />
                  </Box>
                </Box>
              )}
              {categoryCode === 'academic_plan' && (
                <Box sx={{ display: 'flex', gap: 1.5 }}>
                  <TextField select label="Plan type" value={form.plan_type} onChange={(e) => setField('plan_type', e.target.value)} fullWidth size="small">
                    {['registration', 'mid_sem', 'result', 'submission', 'other'].map((p) => <MenuItem key={p} value={p}>{p}</MenuItem>)}
                  </TextField>
                  <TextField label="Target (program / batch)" value={form.target} onChange={(e) => setField('target', e.target.value)} fullWidth size="small" />
                </Box>
              )}
              {categoryCode === 'event' && (
                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                  <Box sx={{ display: 'flex', gap: 1.5 }}>
                    <TextField label="Venue" value={form.venue} onChange={(e) => setField('venue', e.target.value)} fullWidth size="small" />
                    <TextField label="Audience" value={form.audience} onChange={(e) => setField('audience', e.target.value)} fullWidth size="small" />
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1.5 }}>
                    <TextField label="Start time" type="time" value={form.start_time} onChange={(e) => setField('start_time', e.target.value)} fullWidth size="small" InputLabelProps={{ shrink: true }} />
                    <TextField label="End time" type="time" value={form.end_time} onChange={(e) => setField('end_time', e.target.value)} fullWidth size="small" InputLabelProps={{ shrink: true }} />
                  </Box>
                </Box>
              )}

              <Box sx={{ display: 'flex', gap: 1.5 }}>
                <TextField select label="Reason" value={form.reason_code} onChange={(e) => setField('reason_code', e.target.value)} fullWidth size="small">
                  {REASONS.map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}
                </TextField>
                <TextField select label="Applies to" value={form.scope_type} onChange={(e) => setField('scope_type', e.target.value)} fullWidth size="small">
                  {SCOPES.map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
                </TextField>
              </Box>
              <TextField label="Scope id (required unless institution)" value={form.scope_id} onChange={(e) => setField('scope_id', e.target.value)} fullWidth size="small" disabled={form.scope_type === 'institution'} />
              {categoryCode !== 'exam' && (
                <TextField label="Follows ISO day (1=Mon..7=Sun, optional)" type="number" value={form.follows_day} onChange={(e) => setField('follows_day', e.target.value)} fullWidth size="small" inputProps={{ min: 1, max: 7 }} />
              )}
              <TextField label="Notes" value={form.notes} onChange={(e) => setField('notes', e.target.value)} fullWidth size="small" multiline minRows={2} />
            </Stack>
          )}
          {error && <Alert severity="error" sx={{ mt: 2, fontSize: '0.78rem' }}>{error}</Alert>}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setWizardOpen(false)} sx={{ fontSize: '0.78rem' }}>Cancel</Button>
          {step > 0 && <Button onClick={() => { setError(''); setStep((s) => s - 1) }} sx={{ fontSize: '0.78rem' }}>Back</Button>}
          {step < 2 ? (
            <Button variant="contained" onClick={next} sx={{ fontSize: '0.78rem', bgcolor: brandTeal }}>Next</Button>
          ) : (
            <Button variant="contained" onClick={save} startIcon={<Check size={14} />} disabled={createMutation.isPending || updateMutation.isPending} sx={{ fontSize: '0.78rem', bgcolor: brandTeal }}>
              {editingId ? 'Save changes' : 'Confirm declaration'}
            </Button>
          )}
        </DialogActions>
      </Dialog>


      {/* UI-007: confirm deletions of calendar records */}
      <ConfirmDestructiveDialog
        open={pendingDelete !== null}
        title={pendingDelete?.kind === 'task' ? 'Delete day task' : 'Delete declaration'}
        targetName={pendingDelete?.label || ''}
        consequence="This calendar entry will be permanently removed. Published timetable data is not affected."
        confirmLabel="Delete"
        loading={deleteTaskMutation.isPending || deleteMutation.isPending}
        onCancel={() => setPendingDelete(null)}
        onConfirm={async () => {
          if (!pendingDelete) return
          if (pendingDelete.kind === 'task') await deleteTaskMutation.mutateAsync(pendingDelete.id)
          else await deleteMutation.mutateAsync(pendingDelete.id)
          setPendingDelete(null)
        }}
      />

      <Snackbar open={Boolean(toast)} autoHideDuration={3000} onClose={() => setToast('')} message={toast} />
    </Box>
  )
}

export default AcademicCalendar
