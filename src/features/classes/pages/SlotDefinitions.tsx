import {
  Autocomplete,
  Avatar,
  Box,
  Typography,
  Button,
  IconButton,
  Tooltip,
  Stack,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  CircularProgress,
  Alert,
  Snackbar,
  Grid,
  useTheme,
  alpha,
  Table,
  TableHead,
  TableBody,
  TableRow,
  TableCell,
  TableContainer,
  Paper,
} from '@mui/material'
import { motion, AnimatePresence } from 'framer-motion'
import apiClient from '@shared/lib/apiClient'
import { Plus, Edit, Trash2, RefreshCw, Save, Info, ChevronLeft, ChevronRight } from 'lucide-react'
import React, { useState, useEffect, useCallback, useMemo } from 'react'
import { useClasses, type ClassData } from '../hooks/useClasses'
import { useSubjects } from '../hooks/useSubjects'
import { useFaculty, type FacultyMember } from '../../faculty/hooks/useFaculty'
import { AdminService } from '../../../shared/lib/adminService'

interface SlotDef {
  id: number
  period_number: number
  period_name: string
  start: string
  end: string
  is_break: boolean
  slot_type: string
  sort_order: number
}

const DAYS_LIST = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const SECTIONS = ['A', 'B', 'C', 'D', 'E', 'F']
const DAYS_SHORT = {
  Monday: 'MON',
  Tuesday: 'TUE',
  Wednesday: 'WED',
  Thursday: 'THU',
  Friday: 'FRI',
  Saturday: 'SAT',
}

// A staged (not yet persisted) timetable edit for a specific Year + Section:
// 'swap' exchanges two occupied cells, 'move' relocates a source slot to an empty
// cell, 'lab' spans the lab's whole duration in periods (continuing past breaks).
type PlannedSlot = {
  kind: 'swap' | 'move' | 'lab'
  anchor: string
  keys: string[]
  day: string
  data: ClassData
  sourceCode: string
}

const keyOf = (day: string, start: string) => `${day}::${start}`

// Study-year digit -> ordinal label, derived from Section.name (e.g. CSE_AIML_3C -> 3rd Year)
const ORDINALS: Record<number, string> = { 1: '1st', 2: '2nd', 3: '3rd', 4: '4th', 5: '5th' }
const yearLabel = (batchYear: string, studyYear?: number) => {
  if (studyYear && ORDINALS[studyYear]) return `${ORDINALS[studyYear]} Year (${batchYear} Batch)`
  return `${batchYear} Batch`
}

const getSubjectShortName = (name: string, code: string, dbShortName?: string) => {
  // Prefer the canonical short name stored in DB (courses.short_name)
  if (dbShortName && dbShortName !== 'N/A') return dbShortName;
  if (!name || name === 'N/A') return code;

  const ignoreWords = ['and', 'its', 'of', 'to', 'in', 'for', 'with', 'the', 'a', 'an'];
  const words = name.split(/[\s_-]+/);
  const acronym = words
    .filter(word => word && !ignoreWords.includes(word.toLowerCase()))
    .map(word => {
      if (/^[IVXLCDM]+$/i.test(word) || /^\d+$/.test(word)) {
        return word;
      }
      return word[0].toUpperCase();
    })
    .join('');

  return acronym || code;
}

const MotionBox = motion(Box)

const SlotDefinitions: React.FC = () => {
  const theme = useTheme()
  const [slots, setSlots] = useState<SlotDef[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<SlotDef | null>(null)
  const [form, setForm] = useState({
    period_number: 1,
    period_name: '',
    start: '09:00',
    end: '10:00',
    is_break: false,
    // Slots are reusable components: class / lab / break. Duration comes from
    // start–end, so a lab can be one hour here and three hours elsewhere.
    slot_type: 'regular' as 'regular' | 'lab' | 'break',
  })
  const [snackbar, setSnackbar] = useState<{
    message: string
    severity: 'success' | 'error'
  } | null>(null)
  const [hasChanges, setHasChanges] = useState(false)
  const [saving, setSaving] = useState(false)

  // Interactive Lab Selection State
  const [isLabSelectionMode, setIsLabSelectionMode] = useState(false)
  const [selectedLabCells, setSelectedLabCells] = useState<{day: string, period_number: number}[]>([])

  // --- Year / Section selection (reused from the Admin Timetable page) ---
  const { classes, loading: classesLoading, refetch: refetchClasses } = useClasses()
  const isPageLoading = loading || classesLoading

  const [selectedDept, setSelectedDept] = useState<string>('')
  const [selectedYear, setSelectedYear] = useState<string>('')
  const [selectedSec, setSelectedSec] = useState<string>('')

  // Data for the "Edit Timetable Slot" modal (mirrors the Admin Timetable page)
  const { subjects, loading: subjectsLoading } = useSubjects()
  const { faculty: facultyList = [], loading: facultyLoading } = useFaculty()

  // Draggable subject card + "Edit Timetable Slot" modal state
  const [draggedCourse, setDraggedCourse] = useState<{
    name: string
    code: string
    faculty: string
    shortName?: string
    isLab?: boolean
  } | null>(null)
  const [timetableOpen, setTimetableOpen] = useState(false)
  const [timetableEditing, setTimetableEditing] = useState<ClassData | null>(null)
  const [timetableForm, setTimetableForm] = useState<Partial<ClassData>>({
    slotDefId: '',
    startTime: '09:00',
    endTime: '10:00',
    dayOfWeek: 'Monday',
    section: 'A',
    department: '',
    subjectName: '',
    subjectCode: '',
    classTeacher: '',
    room: '',
  })

  // Slots created via the Default-view "Add New Timetable Slot" modal, rendered in the Default grid
  const [defaultSlots, setDefaultSlots] = useState<ClassData[]>([])

  // Unique departments from classes (value = section-id prefix, label = canonical name)
  const departments = useMemo(() => {
    const map = new Map<string, string>()
    classes.forEach((c) => {
      if (!c.department || c.department === 'N/A') return
      if (!map.has(c.department)) {
        map.set(c.department, c.departmentCode || c.departmentName || c.department)
      }
    })
    return Array.from(map.entries()).sort((a, b) => a[1].localeCompare(b[1]))
  }, [classes])

  // Default to the AIML department once department data is available
  useEffect(() => {
    if (selectedDept === '' && departments.length > 0) {
      const aiml = departments.find(([, label]) => {
        const l = label.toLowerCase()
        return l.includes('aiml') || l.includes('ai & ml') || l.includes('ai_ml') || l.includes('ai-ml') || l.includes('artificial intelligence')
      })
      if (aiml) setSelectedDept(aiml[0])
    }
  }, [selectedDept, departments])

  // Batch year -> study year lookup for dynamic labels (e.g. "2029" -> "2nd Year")
  const batchStudyYear = useMemo(() => {
    const map: Record<string, number | undefined> = {}
    classes.forEach((c) => {
      if (c.year) map[String(c.year)] = c.studyYear ?? map[String(c.year)]
    })
    return map
  }, [classes])

  // Unique years from classes
  const years = useMemo(() => {
    const yearSet = new Set<string>()
    classes.forEach((c) => {
      if (c.year) yearSet.add(String(c.year))
    })
    return Array.from(yearSet).sort()
  }, [classes])

  // Unique sections — only populated once the user has explicitly chosen a Year
  const sections = useMemo(() => {
    const secMap = new Map<string, string>()
    classes.forEach((c) => {
      if (c.section && c.section !== 'N/A') {
        const yearMatch = selectedYear !== '' ? c.year === Number(selectedYear) : false
        if (yearMatch && !secMap.has(c.section)) {
          secMap.set(c.section, `Section ${c.section}`)
        }
      }
    })
    return Array.from(secMap.keys()).sort()
  }, [classes, selectedYear])

  // Sections grouped by year — used for continuous arrow navigation across Year + Section combinations
  const sectionsByYear = useMemo(() => {
    const map: Record<string, string[]> = {}
    classes.forEach((c) => {
      if (!c.section || c.section === 'N/A' || !c.year) return
      const key = String(c.year)
      if (!map[key]) map[key] = []
      if (!map[key].includes(c.section)) map[key].push(c.section)
    })
    Object.values(map).forEach((arr) => arr.sort())
    return map
  }, [classes])

  // Flat ordered sequence of Year + Section pairs across all available years
  const navSequence = useMemo(() => {
    const seq: { year: string; section: string }[] = []
    // Order years by ascending academic/study year (2nd → 3rd → 4th), falling back
    // to the numeric batch-year order when the study-year label is unknown.
    const orderedYears = [...years].sort((a, b) => {
      const studyA = batchStudyYear[a] ?? Number(a)
      const studyB = batchStudyYear[b] ?? Number(b)
      if (studyA === studyB) return Number(a) - Number(b)
      return studyA - studyB
    })
    orderedYears.forEach((yr) => {
      (sectionsByYear[yr] || []).forEach((sec) => seq.push({ year: yr, section: sec }))
    })
    return seq
  }, [years, sectionsByYear, batchStudyYear])

  const handleNextSection = () => {
    const currentIndex = navSequence.findIndex(p => p.year === selectedYear && p.section === selectedSec)
    if (currentIndex !== -1 && currentIndex < navSequence.length - 1) {
      const next = navSequence[currentIndex + 1]
      setSelectedYear(next.year)
      setSelectedSec(next.section)
    }
  }

  const handlePrevSection = () => {
    const currentIndex = navSequence.findIndex(p => p.year === selectedYear && p.section === selectedSec)
    if (currentIndex > 0) {
      const prev = navSequence[currentIndex - 1]
      setSelectedYear(prev.year)
      setSelectedSec(prev.section)
    }
  }

  // Filtered classes — populated only when the user has explicitly chosen Year + Section.
  // Until then the grid remains the empty blueprint (periods/breaks, no subject/room data).
  const filteredClasses = useMemo(() => {
    if (!selectedDept || !selectedYear || !selectedSec) return []

    return classes.filter((c) => {
      const matchDept = c.department === selectedDept
      const matchYear = c.year === Number(selectedYear)
      const matchSec = c.section === selectedSec
      return matchDept && matchYear && matchSec
    })
  }, [classes, selectedDept, selectedYear, selectedSec])

  // In the Default view the grid renders slots created locally via the "Add New Timetable Slot"
  // modal; for a specific Year + Section it renders the fetched classes for that section.
  const gridClassData = useMemo(
    () => (!selectedYear || !selectedSec ? defaultSlots : filteredClasses),
    [selectedYear, selectedSec, defaultSlots, filteredClasses],
  )

  // Reuse of the Admin Timetable cell-matching rule (slotDefId or time-range coverage)
  const findCellSlot = useCallback(
    (day: string, col: SlotDef) =>
      gridClassData.find((c) => {
        if (c.dayOfWeek !== day) return false
        if (c.slotDefId && col.id != null && String(c.slotDefId) === String(col.id)) return true
        return c.startTime <= col.start && c.endTime >= col.end
      }),
    [gridClassData],
  )

  const findCellSlotByRange = useCallback(
    (day: string, start: string, end: string) =>
      filteredClasses.find((c) => c.dayOfWeek === day && c.startTime <= start && c.endTime >= end),
    [filteredClasses],
  )

  // Unique courses taught to the selected section — drives the draggable subject cards
  const courseMapping = useMemo(() => {
    const mapping = new Map<string, { name: string; code: string; faculty: string; shortName?: string; isLab?: boolean }>()
    filteredClasses.forEach((c) => {
      if (c.subjectCode && c.classTeacher && !mapping.has(c.subjectCode)) {
        mapping.set(c.subjectCode, {
          name: c.subjectName,
          code: c.subjectCode,
          faculty: c.classTeacher,
          shortName: c.shortName,
          isLab: c.slotType === 'lab',
        })
      }
    })
    return Array.from(mapping.values())
  }, [filteredClasses])

  // "Default" year view: every subject + instructor across all years/sections in the selected department
  const deptCourseMapping = useMemo(() => {
    const mapping = new Map<string, { name: string; code: string; faculty: string; shortName?: string; isLab?: boolean }>()
    classes.forEach((c) => {
      if (c.department === selectedDept && c.subjectCode && c.classTeacher && !mapping.has(c.subjectCode)) {
        mapping.set(c.subjectCode, {
          name: c.subjectName,
          code: c.subjectCode,
          faculty: c.classTeacher,
          shortName: c.shortName,
          isLab: c.slotType === 'lab',
        })
      }
    })
    return Array.from(mapping.values())
  }, [classes, selectedDept])

  // Panel source: all dept subjects when "Default", otherwise only the selected section's subjects
  const displayCourseMapping = useMemo(
    () => (selectedYear && selectedSec ? courseMapping : deptCourseMapping),
    [selectedYear, selectedSec, courseMapping, deptCourseMapping],
  )

  // Specific Year + Section = scheduled grid where dropping a subject swaps/moves it
  // immediately; Default = editable blueprint.
  const isSpecificSectionView = !!(selectedYear && selectedSec)

  // Staged timetable edits (no API call until the user hits "Save Changes")
  const [plan, setPlan] = useState<Record<string, PlannedSlot>>({})
  const [planSaving, setPlanSaving] = useState(false)
  const [dragOverCell, setDragOverCell] = useState<{ day: string; col: SlotDef } | null>(null)

  // Switching Year / Section invalidates any staged edits
  useEffect(() => {
    setPlan({})
    setDragOverCell(null)
  }, [selectedYear, selectedSec])

  const handleTimetableSlotClose = useCallback(() => {
    setTimetableOpen(false)
    setTimetableEditing(null)
  }, [])

  // Resolves a dropped course's faculty string (email or full name) to the faculty's email so the
  // form stores the email as the underlying value while the UI shows the full name.
  const resolveFacultyEmail = useCallback(
    (nameOrEmail: string): string => {
      if (!nameOrEmail) return ''
      const lower = nameOrEmail.toLowerCase()
      const match =
        facultyList.find((f) => f.email.toLowerCase() === lower) ||
        facultyList.find((f) => f.full_name?.toLowerCase() === lower) ||
        facultyList.find((f) => f.name?.toLowerCase() === lower)
      return match?.email || nameOrEmail
    },
    [facultyList],
  )

  // Drop target — opens the existing "Edit Timetable Slot" modal pre-filled with the dropped
  // subject plus the day/time slot the subject was dropped onto.
  const openSlotDialogForDrop = useCallback(
    (course: { name: string; code: string; faculty: string; shortName?: string }, day: string, col: SlotDef) => {
      const existing = findCellSlot(day, col)
      const base = existing
        ? { ...existing }
        : {
            department: selectedDept,
            section: selectedSec || SECTIONS[0],
            startTime: col.start,
            endTime: col.end,
            slotDefId: col.id != null ? String(col.id) : '',
            dayOfWeek: day,
            classTeacher: resolveFacultyEmail(course.faculty || ''),
            room: '',
          }
      setTimetableEditing(existing || null)
      setTimetableForm({ ...base, subjectName: course.name, subjectCode: course.code })
      setTimetableOpen(true)
    },
    [findCellSlot, selectedDept, selectedSec, resolveFacultyEmail],
  )

  // Specific Year + Section — STAGED editing. Dropping a subject never touches the backend;
  // it only updates the in-memory plan. The user reviews the highlighted changes and presses
  // "Save Changes" to publish everything (swap = two updates, move = delete + add, lab = the
  // full duration span) through the same AdminService endpoints the Admin Timetable uses.
  const stageAssignment = (
    course: { name: string; code: string; faculty: string; shortName?: string; isLab?: boolean },
    day: string,
    col: SlotDef,
    target: ClassData | undefined,
  ) => {
    if (!isSpecificSectionView) return

    const home = filteredClasses.find((c) => c.subjectCode === course.code)
    if (!home) {
      setSnackbar({ message: `No scheduled slot found for ${course.name}. Pick it from the grid first.`, severity: 'error' })
      return
    }

    // A lab's span is driven by its duration in periods, starting at the drop block's first
    // period and continuing through the timetable periods (including any period after a
    // break) until the duration is satisfied — e.g. a 3-period lab starting at P1 spans
    // P1+P2+P3 even when a break sits between P2 and P3.
    const labSpanCols = course.isLab ? getLabSpan(day, col, getLabDuration(home)) : []
    const isLabSpan = labSpanCols.length > 0
    const anchorCol = labSpanCols[0] || col
    const anchorKey = keyOf(day, anchorCol.start)
    const targetKeys = isLabSpan
      ? labSpanCols.filter((c) => !c.is_break).map((c) => keyOf(day, c.start))
      : [keyOf(day, col.start)]

    const plannedSlot: PlannedSlot = {
      kind: isLabSpan ? 'lab' : target ? 'swap' : 'move',
      anchor: anchorKey,
      keys: targetKeys,
      day,
      data: {
        ...home,
        dayOfWeek: day,
        startTime: anchorCol.start,
        endTime: labSpanCols[labSpanCols.length - 1]?.end || col.end,
        slotDefId: anchorCol.id != null ? String(anchorCol.id) : home.slotDefId || '',
      },
      sourceCode: home.subjectCode,
    }

    setPlan((prev) => {
      const next = { ...prev }
      // Remove any earlier staged edit that overlaps these cells, then cancel duplicate
      // placements of the same subject elsewhere so the last one wins.
      Object.entries(next).forEach(([k, p]) => {
        if (p.keys.some((ik) => targetKeys.includes(ik))) delete next[k]
      })
      Object.entries(next).forEach(([k, p]) => {
        if (p.sourceCode === course.code && k !== anchorKey) delete next[k]
      })
      next[anchorKey] = plannedSlot
      return next
    })

    setDragOverCell(null)
    setSnackbar({
      message: isLabSpan
        ? `Staged: ${course.name} (Lab) will span ${labSpanCols[0].period_name} – ${labSpanCols[labSpanCols.length - 1].period_name} on ${day}.`
        : `Staged: ${course.name} → ${day} P${col.period_number}. Save Changes to publish.`,
      severity: 'success',
    })
  }

  // Publishes every staged edit to the backend, then refreshes the grid from the server.
  const savePlan = async () => {
    const items = Object.values(plan)
    if (!items.length) return
    setPlanSaving(true)
    const isValidId = (id: string) => !!id && !id.startsWith('0.') && !id.startsWith('local-')
    const byKey = new Map<string, ClassData>()
    filteredClasses.forEach((c) => {
      if (c.dayOfWeek && c.startTime) byKey.set(keyOf(c.dayOfWeek, c.startTime), c)
    })

    // The payload is built to EXACTLY mirror the working Admin Timetable page
    // (Timetable.tsx handleSave): the same fields the backend accepts — no full ClassData
    // spread with id/year/override extras, and no invented delete/create flow.
    const buildSlotPayload = (p: PlannedSlot, room: string) => {
      const sectionId = `${p.data.department || selectedDept}-${p.data.section}`
      return {
        subjectName: p.data.subjectName,
        subjectCode: p.data.subjectCode,
        department: p.data.department || selectedDept,
        section: p.data.section,
        classTeacher: p.data.classTeacher,
        room: room && room !== 'N/A' ? room : '',
        startTime: p.data.startTime,
        endTime: p.data.endTime,
        dayOfWeek: p.data.dayOfWeek,
        slotDefId: p.data.slotDefId || null,
        slot_definition_id: p.data.slotDefId || null,
        faculty_emails: p.data.classTeacher ? [p.data.classTeacher] : [],
        classroom_id: room && room !== 'N/A' ? room : '',
        section_id: sectionId,
      }
    }

    // Every staged op reuses the SAME single update (PUT) contract the Admin Timetable page
    // uses to move a slot to another period (edit its start/end/day). Cards come from
    // filteredClasses, so the dragged subject always maps to an existing row — we relocate
    // that row instead of deleting it and creating a new one.
    const traceRequest = (method: string, url: string, payload: Record<string, unknown>) => {
      console.debug(`[savePlan] ${method} ${url}`, payload)
    }

    try {
      for (const p of items) {
        const home =
          p.kind === 'lab'
            ? filteredClasses.find((c) => c.subjectCode === p.sourceCode && c.slotType === 'lab')
            : filteredClasses.find((c) => c.subjectCode === p.sourceCode)
        if (!home || !isValidId(home.id)) continue

        const occupant = byKey.get(p.anchor)
        const anchorStart = p.data.startTime
        const anchorEnd = p.data.endTime
        const anchorDay = p.day

        // 1) Relocate the dragged subject's own row to the target period/span.
        const movedPayload = buildSlotPayload(
          { ...p, data: { ...home, dayOfWeek: anchorDay, startTime: anchorStart, endTime: anchorEnd, slotDefId: p.data.slotDefId } },
          home.room,
        )
        traceRequest('PUT', `/api/v2/admin/timetable-slots/${home.id}`, movedPayload)
        await AdminService.updateTimetableSlot(home.id, movedPayload)

        // 2) Swap / lab-takeover: the different subject sitting at the target moves to where
        //    the dragged row previously lived — a second update, exactly like a Timetable swap.
        if (p.kind === 'swap' || p.kind === 'lab') {
          if (occupant && isValidId(occupant.id) && occupant.id !== home.id && occupant.subjectCode !== p.sourceCode) {
            const partnerPayload = buildSlotPayload(
              {
                ...p,
                data: { ...occupant, dayOfWeek: home.dayOfWeek, startTime: home.startTime, endTime: home.endTime, slotDefId: String(home.slotDefId || '') },
              },
              occupant.room,
            )
            traceRequest('PUT', `/api/v2/admin/timetable-slots/${occupant.id}`, partnerPayload)
            await AdminService.updateTimetableSlot(occupant.id, partnerPayload)
          }
        }
      }

      // Persist succeeded — ALL staged changes (swaps, moves, new slots, lab spans) are now
      // real timetable rows. Clear the plan only now, after every mutation succeeded.
      setPlan({})
      setDragOverCell(null)
      setSnackbar({ message: `${items.length} timetable change${items.length > 1 ? 's' : ''} saved`, severity: 'success' })

      // Refresh the shared timetable cache. SlotDefinitions and the Admin Timetable page both
      // use useClasses() (query key ['admin','timetable-slots']), so this single refetch makes
      // the updated rows appear in both pages. Best-effort: if the refetch fails the save has
      // already succeeded, so we keep the success feedback.
      void refetchClasses().catch(() => undefined)
    } catch (err) {
      const anyError = err as { config?: { method?: string; url?: string }; response?: { status?: number; data?: unknown } }
      console.error(
        'Failed to update slot:',
        {
          method: anyError?.config?.method?.toUpperCase(),
          url: anyError?.config?.url,
          status: anyError?.response?.status,
          response: anyError?.response?.data,
        },
        err,
      )
      setSnackbar({ message: 'Failed to update slot', severity: 'error' })
    } finally {
      setPlanSaving(false)
    }
  }

  const handleDiscardPlan = () => {
    setPlan({})
    setDragOverCell(null)
    setSnackbar({ message: 'Staged changes discarded', severity: 'success' })
  }

  const handleTimetableSlotSave = async () => {
    try {
      const payload = {
        ...timetableForm,
        slot_definition_id: timetableForm.slotDefId || null,
        slotDefId: timetableForm.slotDefId || null,
        faculty_emails: timetableForm.classTeacher ? [timetableForm.classTeacher] : [],
        classroom_id: timetableForm.room,
        section_id: `${timetableForm.department}-${timetableForm.section}`,
      }
      if (timetableEditing) {
        const isLocalDefaultSlot = !selectedYear || !selectedSec
        if (isLocalDefaultSlot) {
          setDefaultSlots((prev) =>
            prev.map((s) =>
              s.id === timetableEditing.id
                ? {
                    ...s,
                    department: timetableForm.department || s.department,
                    section: timetableForm.section || s.section,
                    classTeacher: timetableForm.classTeacher || s.classTeacher,
                    room: timetableForm.room || s.room,
                    subjectName: timetableForm.subjectName || s.subjectName,
                    subjectCode: timetableForm.subjectCode || s.subjectCode,
                    startTime: timetableForm.startTime || s.startTime,
                    endTime: timetableForm.endTime || s.endTime,
                    dayOfWeek: timetableForm.dayOfWeek || s.dayOfWeek,
                    slotDefId: timetableForm.slotDefId || s.slotDefId,
                    slotType: timetableForm.slotType || s.slotType,
                  }
                : s,
            ),
          )
          handleTimetableSlotClose()
          setSnackbar({ message: 'Slot updated successfully', severity: 'success' })
          return
        }
        await AdminService.updateTimetableSlot(timetableEditing.id, payload)
        setSnackbar({ message: 'Slot updated successfully', severity: 'success' })
      } else {
        await AdminService.addTimetableSlot(payload)
        setSnackbar({ message: 'Slot created successfully', severity: 'success' })
        if (!selectedYear || !selectedSec) {
          setDefaultSlots((prev) => [
            ...prev,
            {
              id: `local-${Date.now()}`,
              department: timetableForm.department || selectedDept,
              section: timetableForm.section || SECTIONS[0],
              classTeacher: timetableForm.classTeacher || '',
              room: timetableForm.room || '',
              subjectName: timetableForm.subjectName || '',
              subjectCode: timetableForm.subjectCode || '',
              startTime: timetableForm.startTime || '',
              endTime: timetableForm.endTime || '',
              dayOfWeek: timetableForm.dayOfWeek || '',
              slotType: 'regular',
              slotDefId: timetableForm.slotDefId || '',
            },
          ])
        }
      }
      handleTimetableSlotClose()
      refetchClasses()
    } catch (err) {
      console.error('Failed to save slot:', err)
      setSnackbar({ message: 'Failed to save slot', severity: 'error' })
    }
  }

  const handleTimetableSlotSaveOverride = async () => {
    if (!timetableEditing) return
    try {
      const todayStr = new Date().toLocaleDateString('en-CA') // YYYY-MM-DD local timezone
      await AdminService.overrideTimetableSlot(
        timetableEditing.id,
        todayStr,
        timetableForm.classTeacher ?? '',
        timetableForm.room,
        timetableForm.subjectCode,
        timetableForm.subjectName,
      )
      setSnackbar({ message: 'Ad-hoc override saved successfully for today', severity: 'success' })
      handleTimetableSlotClose()
      refetchClasses()
    } catch (err) {
      console.error('Failed to save ad-hoc override:', err)
      setSnackbar({ message: 'Failed to save ad-hoc override', severity: 'error' })
    }
  }

  const fetchSlots = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const { data } = await apiClient.get('/api/v1/admin/slot-definitions')
      const existing = data?.slots || []
      existing.sort((a: SlotDef, b: SlotDef) => a.sort_order - b.sort_order)
      setSlots(existing)
      setHasChanges(false)
    } catch (err: unknown) {
      setSlots([])
      setHasChanges(false)
      console.warn('Backend slot fetch failed:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchSlots()
  }, [fetchSlots])

  const handleSaveBlueprint = async () => {
    setSaving(true)
    try {
      // Persist reusable components only. `lab:<day>` was a day-specific UI
      // overlay; the DB vocabulary is class / lab / break, and day placement
      // belongs to the timetable, not the slot definition.
      const slotsPayload = slots.map((slot, index) => {
        const kind = String(slot.slot_type || '')
        const slot_type = kind.startsWith('lab:') ? 'lab'
          : kind === 'lab' || kind === 'break' ? kind
          : slot.is_break ? 'break' : 'regular'
        return {
          period_number: slot.period_number,
          period_name: slot.period_name,
          start: slot.start,
          end: slot.end,
          is_break: slot_type === 'break',
          slot_type,
          sort_order: index + 1,
        }
      })
      await apiClient.put('/api/v1/admin/slot-definitions', { slots: slotsPayload })
      setHasChanges(false)
      setSnackbar({
        message: 'Timetable blueprint saved to backend successfully',
        severity: 'success',
      })
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : 'Unknown error'
      setSnackbar({ message: `Failed to save blueprint: ${errMsg}`, severity: 'error' })
    } finally {
      setSaving(false)
    }
  }

  const handleSave = () => {
    let updated: SlotDef[]
    if (editing) {
      updated = slots.map((s) =>
        s.period_number === editing.period_number
          ? {
              ...s, ...form, id: s.id,
              is_break: form.slot_type === 'break',
              slot_type: form.slot_type,
              sort_order: s.sort_order,
            }
          : s
      )
    } else {
      const newSlot: SlotDef = {
        id: Date.now(), // Temporary ID for local state
        period_number: form.period_number,
        period_name: form.period_name,
        start: form.start,
        end: form.end,
        is_break: form.slot_type === 'break',
        slot_type: form.slot_type,
        sort_order: slots.length + 1,
      }
      updated = [...slots, newSlot]
    }
    // Re-sort before saving
    updated.sort((a, b) => a.start.localeCompare(b.start))

    setSlots(updated)
    setHasChanges(true)
    setOpen(false)
    setEditing(null)
    setSnackbar({
      message: 'Block updated locally. Click "Save Blueprint" to submit changes.',
      severity: 'success',
    })
  }

  const handleDelete = (periodNumber: number) => {
    const updated = slots.filter((s) => s.period_number !== periodNumber)
    setSlots(updated)
    setHasChanges(true)
    setSnackbar({
      message: 'Block deleted locally. Click "Save Blueprint" to submit changes.',
      severity: 'success',
    })
  }

  const handleEditClick = (slot: SlotDef) => {
    setForm({
      period_number: slot.period_number,
      period_name: slot.period_name,
      start: slot.start,
      end: slot.end,
      is_break: slot.is_break,
      slot_type: (slot.slot_type === 'lab' || slot.slot_type === 'break'
        ? slot.slot_type
        : 'regular') as 'regular' | 'lab' | 'break',
    })
    setEditing(slot)
    setOpen(true)
  }

  const handleAddClick = (type: 'period' | 'break' | 'lab') => {
    setEditing(null)
    if (type === 'lab') {
      setIsLabSelectionMode(true)
      setSelectedLabCells([])
      return
    }

    const nextPeriodNumber = Math.max(...slots.map((s) => s.period_number), 0) + 1
    if (type === 'break') {
      setForm({
        period_number: nextPeriodNumber,
        period_name: 'Break',
        start: '11:10',
        end: '11:20',
        is_break: true,
        slot_type: 'break' as const,
      })
    } else {
      setForm({
        period_number: nextPeriodNumber,
        period_name: `Period ${slots.filter((s) => !s.is_break && s.slot_type !== 'lab').length + 1}`,
        start: '09:00',
        end: '10:00',
        is_break: false,
        slot_type: 'regular' as const,
      })
    }
    setOpen(true)
  }

  const toggleLabCellSelection = (day: string, periodNumber: number) => {
    if (!isLabSelectionMode) return
    setSelectedLabCells((prev) => {
      const exists = prev.some(c => c.day === day && c.period_number === periodNumber)
      if (exists) {
        return prev.filter(c => !(c.day === day && c.period_number === periodNumber))
      }
      return [...prev, { day, period_number: periodNumber }]
    })
  }

  const handleCreateLabFromSelection = () => {
    if (selectedLabCells.length < 1) return

    // The selected cells define the lab's DURATION (e.g. one hour or three).
    // A slot is an institution-wide reusable component — it is not tied to a
    // day. Which day a lab runs is decided on the timetable screen.
    const selectedPeriods = Array.from(new Set(selectedLabCells.map(c => c.period_number)))
    const selectedSlotDefs = slots
      .filter(s => selectedPeriods.includes(s.period_number))
      .sort((a, b) => a.start.localeCompare(b.start))
    if (selectedSlotDefs.length === 0) return

    const start = selectedSlotDefs[0].start
    const end = selectedSlotDefs[selectedSlotDefs.length - 1].end
    const nextPeriodNumber = Math.max(...slots.map((s) => s.period_number), 0) + 1
    const labSlot: SlotDef = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      period_number: nextPeriodNumber,
      period_name: `Lab (${start}–${end})`,
      start,
      end,
      is_break: false,
      slot_type: 'lab',
      sort_order: 0,
    }
    const updated = [...slots, labSlot]
      .sort((a, b) => a.start.localeCompare(b.start))
      .map((s, idx) => ({ ...s, sort_order: idx + 1 }))

    setSlots(updated)
    setHasChanges(true)
    setSnackbar({
      message: 'Lab component added with its duration. Click "Save Blueprint" to persist it, then place it on a day in the timetable.',
      severity: 'success',
    })
    setIsLabSelectionMode(false)
    setSelectedLabCells([])
  }

  // Blueprint columns: when real slot definitions exist, use them. Mirroring the Admin
  // Timetable page, fall back to the selected section's existing class timings (injecting
  // the standard BIO + LUNCH breaks) so the page never renders an empty/placeholder grid.
  const effectiveSlots = useMemo(() => {
    if (slots.length > 0) return slots

    const uniqueSlots = new Set<string>()
    filteredClasses.forEach((c) => {
      if (c.startTime && c.endTime && c.slotType !== 'lab') {
        uniqueSlots.add(`${c.startTime}-${c.endTime}`)
      }
    })

    const sorted = Array.from(uniqueSlots).sort((a, b) => {
      const startA = a.split('-')[0]
      const startB = b.split('-')[0]
      return startA.localeCompare(startB)
    })

    const cols: SlotDef[] = []
    sorted.forEach((slot) => {
      const [start, end] = slot.split('-')

      if (start >= '11:20' && !cols.some((c) => c.is_break && c.period_name === 'BIO BREAK')) {
        cols.push({ id: -1, period_number: cols.length + 1, period_name: 'BIO BREAK', start: '11:10', end: '11:20', is_break: true, slot_type: 'break', sort_order: cols.length + 1 })
      }
      if (start >= '12:50' && !cols.some((c) => c.is_break && c.period_name === 'LUNCH BREAK')) {
        cols.push({ id: -2, period_number: cols.length + 1, period_name: 'LUNCH BREAK', start: '12:10', end: '12:50', is_break: true, slot_type: 'break', sort_order: cols.length + 1 })
      }

      const periodNum = cols.filter((c) => !c.is_break).length + 1
      cols.push({
        id: -(cols.length + 10),
        period_number: periodNum,
        period_name: `Period ${periodNum}`,
        start,
        end,
        is_break: false,
        slot_type: 'regular',
        sort_order: cols.length + 1,
      })
    })

    return cols
  }, [slots, filteredClasses])

  const baseSlots = useMemo(() => effectiveSlots.filter(s => !s.slot_type?.startsWith('lab:')), [effectiveSlots])
  const dayLabs = useMemo(() => effectiveSlots.filter(s => s.slot_type?.startsWith('lab:')), [effectiveSlots])

  // Blocks of non-break periods per day — locates the drop column's block start so a lab
  // snaps to the beginning of its block (e.g. P1, never P2 of a P1-P3 block).
  const contiguousRuns = useMemo(() => {
    const map: Record<string, SlotDef[][]> = {}
    DAYS_LIST.forEach((day) => {
      const runs: SlotDef[][] = []
      let current: SlotDef[] = []
      baseSlots.forEach((c) => {
        if (c.is_break) {
          if (current.length) {
            runs.push(current)
            current = []
          }
          return
        }
        current.push(c)
      })
      if (current.length) runs.push(current)
      map[day] = runs
    })
    return map
  }, [baseSlots])

  // Lab duration in periods, reusing the Admin Timetable's span rule: count the non-break
  // timetable periods the lab's own slot covers (startTime..endTime).
  const getLabDuration = (home: ClassData) => {
    const periods = baseSlots.filter((c) => !c.is_break)
    return Math.max(1, periods.filter((c) => home.startTime <= c.start && home.endTime >= c.end).length)
  }

  // The periods a lab occupies when dragged onto the given column. Starts at the drop
  // block's first period and keeps counting timetable periods — including any period that
  // follows a break — until the lab's duration is satisfied. Never relies on hardcoded
  // period numbers or course names.
  const getLabSpan = (day: string, dropCol: SlotDef, duration: number) => {
    const dayCols = baseSlots
    const run = (contiguousRuns[day] || []).find((r) => r.some((c) => c.id === dropCol.id))
    const startCol = run?.[0] || dropCol
    const startIdx = dayCols.findIndex((c) => c.id === startCol.id)
    const span: SlotDef[] = []
    let counted = 0
    for (let i = startIdx; i < dayCols.length && counted < duration; i++) {
      const col = dayCols[i]
      span.push(col)
      if (!col.is_break) counted++
    }
    return span
  }

  // Effective override map: every cell belongs to at most one staged edit
  const planCellMap = useMemo(() => {
    const map: Record<string, PlannedSlot> = {}
    Object.values(plan).forEach((p) => {
      p.keys.forEach((k) => {
        map[k] = p
      })
    })
    return map
  }, [plan])

  const stagedCount = useMemo(
    () => Object.values(plan).reduce((total, p) => total + p.keys.length, 0),
    [plan],
  )

  return (
    <Box 
      component={motion.div}
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
      sx={{ pb: 6 }}
    >
      {/* Floating Lab Selection Banner */}
      <AnimatePresence>
        {isLabSelectionMode && (
          <MotionBox
            initial={{ opacity: 0, y: -50, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: -50, x: '-50%' }}
            sx={{
              position: 'fixed',
              top: { xs: 70, sm: 80 },
              left: '50%',
              zIndex: 1200,
              bgcolor: alpha(theme.palette.background.paper, 0.95),
              backdropFilter: 'blur(10px)',
              boxShadow: '0 8px 32px rgba(0,0,0,0.12)',
              borderRadius: 3,
              p: { xs: 1.5, sm: 2 },
              width: { xs: '92%', sm: 'auto' },
              maxWidth: 600,
              display: 'flex',
              flexDirection: { xs: 'column', sm: 'row' },
              alignItems: { xs: 'stretch', sm: 'center' },
              gap: 1.5,
              border: `2px solid ${theme.palette.secondary.main}`,
            }}
          >
            <Stack direction="row" spacing={1.5} alignItems="center">
              <Info size={24} color={theme.palette.secondary.main} />
              <Box>
                <Typography variant="body1" sx={{ fontWeight: 800, fontSize: { xs: '0.9rem', sm: '1rem' } }}>
                  Lab Selection Mode
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  Click on consecutive periods to combine them into a Lab.
                </Typography>
              </Box>
            </Stack>
            <Stack direction="row" spacing={1} sx={{ mt: { xs: 1, sm: 0 }, ml: { sm: 'auto' } }}>
              <Button variant="outlined" color="inherit" onClick={() => setIsLabSelectionMode(false)} sx={{ borderRadius: 2, flex: 1 }}>
                Cancel
              </Button>
              <Button 
                variant="contained" 
                color="secondary" 
                disabled={selectedLabCells.length < 1}
                onClick={handleCreateLabFromSelection}
                sx={{ borderRadius: 2, fontWeight: 700, flex: 1 }}
              >
                Create ({selectedLabCells.length})
              </Button>
            </Stack>
          </MotionBox>
        )}
      </AnimatePresence>

      {/* Header Section */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          alignItems: { xs: 'stretch', md: 'center' },
          justifyContent: 'space-between',
          mb: 3,
          gap: 2,
        }}
      >
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 800, mb: 1, letterSpacing: '-0.02em', fontSize: { xs: '1.5rem', sm: '2.125rem' } }}>
            Timetable Blueprint (Slots)
          </Typography>
        </Box>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, width: { xs: '100%', md: 'auto' }, justifyContent: { xs: 'stretch', md: 'flex-end' } }}>
          <Tooltip title="Refresh blueprint">
            <IconButton
              onClick={fetchSlots}
              sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 3, p: 1.25 }}
            >
              <RefreshCw size={20} />
            </IconButton>
          </Tooltip>
          <Button
            variant="outlined"
            startIcon={<Plus size={16} />}
            onClick={() => handleAddClick('break')}
            disabled={isLabSelectionMode}
            sx={{ 
              borderRadius: 3, px: 2.5, py: 1.25, fontWeight: 700, flex: { xs: '1 1 calc(50% - 6px)', sm: '0 0 auto' },
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
              '&:hover': { transform: 'translateY(-2px)', boxShadow: '0 4px 14px rgba(0,0,0,0.08)', bgcolor: 'background.paper' }
            }}
          >
            Add Break
          </Button>
          <Button
            variant={isLabSelectionMode ? 'contained' : 'outlined'}
            color="secondary"
            startIcon={<Plus size={16} />}
            onClick={() => handleAddClick('lab')}
            sx={{ 
              borderRadius: 3, px: 2.5, py: 1.25, fontWeight: 700, flex: { xs: '1 1 calc(50% - 6px)', sm: '0 0 auto' },
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
              '&:hover': { transform: 'translateY(-2px)', boxShadow: '0 4px 14px rgba(156, 39, 176, 0.15)', bgcolor: 'secondary.50' }
            }}
          >
            {isLabSelectionMode ? 'Selecting...' : 'Add Lab'}
          </Button>
          <Button
            variant="contained"
            startIcon={<Plus size={16} />}
            onClick={() => handleAddClick('period')}
            disabled={isLabSelectionMode}
            sx={{
              borderRadius: 3,
              px: 2.5,
              py: 1.25,
              fontWeight: 700,
              flex: { xs: '1 1 calc(50% - 6px)', sm: '0 0 auto' },
              boxShadow: '0 4px 14px rgba(20, 184, 166, 0.2)',
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
              '&:hover': { transform: 'translateY(-2px)', boxShadow: '0 6px 20px rgba(20, 184, 166, 0.3)' }
            }}
          >
            Add Period
          </Button>
          <Button
            variant="contained"
            color="success"
            disabled={saving || !hasChanges || isLabSelectionMode}
            startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <Save size={16} />}
            onClick={handleSaveBlueprint}
            sx={{
              borderRadius: 3,
              px: 2.5,
              py: 1.25,
              fontWeight: 800,
              flex: { xs: '1 1 100%', sm: '0 0 auto' },
              boxShadow: hasChanges ? '0 4px 14px rgba(46, 125, 50, 0.2)' : 'none',
              bgcolor: hasChanges ? 'success.main' : 'action.disabledBackground',
              color: hasChanges ? 'success.contrastText' : 'text.disabled',
              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
              '&:hover': hasChanges ? { transform: 'translateY(-2px)', boxShadow: '0 6px 20px rgba(46, 125, 50, 0.3)' } : {}
            }}
          >
            Save Blueprint
          </Button>
        </Box>
      </Box>

      {/* Year + Section selector — matches the Admin Timetable page */}
      {selectedDept !== '' && (
        <Box>
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, lg: 8.5, xl: 9 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 1.5, gap: 1.5 }}>
                <TextField
                  select
                  size="small"
                  label="Year"
                  value={selectedYear}
                  onChange={(e) => {
                    setSelectedYear(e.target.value)
                    if (e.target.value === '') setSelectedSec('')
                  }}
                  sx={{ minWidth: { xs: 140, sm: 180 }, '& .MuiOutlinedInput-root': { borderRadius: 2.5, bgcolor: 'background.paper', fontSize: '0.78rem' } }}
                >
                  <MenuItem value="" sx={{ fontSize: '0.85rem' }}>Default</MenuItem>
                  {years.map((year) => (
                    <MenuItem key={year} value={year} sx={{ fontSize: '0.85rem' }}>
                      {yearLabel(year, batchStudyYear[year])}
                    </MenuItem>
                  ))}
                </TextField>
                <Box sx={{ display: 'inline-flex', alignItems: 'center', bgcolor: 'background.paper', border: `1px solid ${theme.palette.divider}`, borderRadius: 10, p: 0.5, boxShadow: '0 2px 12px rgba(0,0,0,0.03)' }}>
                  <IconButton
                    onClick={handlePrevSection}
                    disabled={navSequence.findIndex(p => p.year === selectedYear && p.section === selectedSec) <= 0}
                    size="small"
                    sx={{ bgcolor: 'transparent', '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main' } }}
                  >
                    <ChevronLeft size={20} />
                  </IconButton>
                  <Box sx={{
                    display: 'flex', alignItems: 'center', gap: 1,
                    overflowX: 'auto', flexShrink: 1, minWidth: 0,
                    px: 1,
                    scrollbarWidth: 'none',
                    '&::-webkit-scrollbar': { display: 'none' },
                  }}>
                    {sections.map((sec) => {
                      const isActive = sec === selectedSec
                      return (
                        <Box
                          key={sec}
                          component="button"
                          onClick={() => setSelectedSec(sec)}
                          sx={{
                            flexShrink: 0,
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                            border: 'none', cursor: 'pointer',
                            borderRadius: 8, px: 2, py: 0.85,
                            fontFamily: 'inherit',
                            fontSize: '0.82rem', fontWeight: isActive ? 800 : 600,
                            letterSpacing: isActive ? '0.04em' : '0.02em',
                            whiteSpace: 'nowrap',
                            transition: 'all 0.15s ease',
                            bgcolor: isActive ? theme.palette.primary.main : 'transparent',
                            color: isActive ? '#fff' : 'text.secondary',
                            '&:hover': {
                              bgcolor: isActive
                                ? alpha(theme.palette.primary.main, 0.85)
                                : alpha(theme.palette.primary.main, 0.1),
                              color: isActive ? '#fff' : 'primary.main',
                            },
                          }}
                        >
                          Section {sec}
                        </Box>
                      )
                    })}
                  </Box>
                  <IconButton
                    onClick={handleNextSection}
                    disabled={navSequence.findIndex(p => p.year === selectedYear && p.section === selectedSec) >= navSequence.length - 1}
                    size="small"
                    sx={{ bgcolor: 'transparent', '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main' } }}
                  >
                    <ChevronRight size={20} />
                  </IconButton>
                </Box>
              </Box>
            </Grid>
          </Grid>
        </Box>
      )}

      {error && (
        <Alert severity="error" sx={{ mb: 4, borderRadius: 3 }}>
          Failed to load blueprint: {error.message}
        </Alert>
      )}

      {isPageLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      ) : (
        /* Empty Timetable Grid Blueprint */
        <Grid container spacing={3}>
          <Grid size={{ xs: 12, lg: 8.5, xl: 9 }}>
        <TableContainer
          key={`blueprint-${selectedYear}-${selectedSec}`}
          component={Paper}
          sx={{
            borderRadius: 4,
            overflowX: 'auto',
            width: '100%',
            WebkitOverflowScrolling: 'touch',
            border: `1px solid ${theme.palette.divider}`,
            boxShadow: isLabSelectionMode ? `0 0 0 2px ${theme.palette.secondary.main}, 0 12px 40px rgba(0,0,0,0.06)` : '0 12px 40px rgba(0,0,0,0.06)',
            transition: 'all 0.3s ease',
            '&:hover': { boxShadow: isLabSelectionMode ? `0 0 0 2px ${theme.palette.secondary.main}, 0 16px 50px rgba(0,0,0,0.08)` : '0 16px 50px rgba(0,0,0,0.08)' }
          }}
        >
          <Table sx={{ borderCollapse: 'collapse', minWidth: { xs: 650, sm: 800 } }}>
            <TableHead>
              <TableRow>
                <TableCell
                  align="center"
                  sx={{
                    fontWeight: 800,
                    bgcolor: alpha(theme.palette.divider, 0.05),
                    borderBottom: `2px solid ${theme.palette.divider}`,
                    borderRight: `1px solid ${theme.palette.divider}`,
                    color: 'text.secondary',
                    width: 100,
                  }}
                >
                  DAY / HR
                </TableCell>
                {baseSlots.map((col) => (
                  <TableCell
                    key={col.id}
                    align="center"
                    sx={{
                      fontWeight: 800,
                      bgcolor: alpha(theme.palette.divider, 0.05),
                      borderBottom: `2px solid ${theme.palette.divider}`,
                      borderRight: `1px solid ${theme.palette.divider}`,
                      py: 2.5,
                      position: 'relative',
                      '&:hover .header-actions': { opacity: 1 },
                    }}
                  >
                    <Box
                      sx={{
                        minHeight: 60,
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'center',
                      }}
                    >
                      <Typography
                        variant="caption"
                        sx={{
                          fontWeight: 800,
                          display: 'block',
                          color: col.is_break ? 'text.secondary' : (col.slot_type === 'lab' ? 'secondary.main' : 'primary.main'),
                          mb: 0.5,
                        }}
                      >
                        {col.is_break ? 'BREAK' : (col.slot_type === 'lab' ? 'LAB' : `PERIOD ${col.period_number}`)}
                      </Typography>

                      <Typography
                        variant="body2"
                        sx={{ fontWeight: 800, color: 'text.primary', mb: 0.5 }}
                      >
                        {col.period_name}
                      </Typography>

                      <Typography
                        variant="caption"
                        sx={{ fontWeight: 700, fontFamily: 'monospace', color: 'text.secondary' }}
                      >
                        {col.start} - {col.end}
                      </Typography>
                    </Box>

                    {/* Column Header Actions (Edit / Delete) */}
                    <Box
                      className="header-actions"
                      sx={{
                        position: 'absolute',
                        top: 6,
                        right: 6,
                        display: 'flex',
                        gap: 0.5,
                        opacity: { xs: 1, md: 0 },
                        transition: 'opacity 0.2s ease-in-out',
                      }}
                    >
                      <Tooltip title="Edit Hours">
                        <IconButton
                          size="small"
                          onClick={() => handleEditClick(col)}
                          sx={{
                            bgcolor: 'background.paper',
                            border: '1px solid',
                            borderColor: 'divider',
                            p: 0.5,
                            '&:hover': { color: 'primary.main', bgcolor: 'background.paper' },
                          }}
                        >
                          <Edit size={12} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Remove Period">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => handleDelete(col.period_number)}
                          sx={{
                            bgcolor: 'background.paper',
                            border: '1px solid',
                            borderColor: 'divider',
                            p: 0.5,
                            '&:hover': { bgcolor: alpha(theme.palette.error.main, 0.05) },
                          }}
                        >
                          <Trash2 size={12} />
                        </IconButton>
                      </Tooltip>
                    </Box>
                  </TableCell>
                ))}
                <TableCell
                  align="center"
                  sx={{
                    fontWeight: 800,
                    bgcolor: alpha(theme.palette.divider, 0.05),
                    borderBottom: `2px solid ${theme.palette.divider}`,
                    color: 'text.secondary',
                    width: 130,
                    py: 2,
                  }}
                >
                  <Typography
                    variant="caption"
                    sx={{ fontWeight: 800, color: 'text.secondary', display: 'block', mb: 1 }}
                  >
                    ACTIONS
                  </Typography>
                  <Stack spacing={1} sx={{ alignItems: 'center', px: 1 }}>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<Plus size={12} />}
                      onClick={() => handleAddClick('period')}
                      sx={{
                        borderRadius: 2,
                        fontSize: '0.75rem',
                        py: 0.5,
                        width: '100%',
                        fontWeight: 700,
                        justifyContent: 'flex-start'
                      }}
                    >
                      Period
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      color="inherit"
                      startIcon={<Plus size={12} />}
                      onClick={() => handleAddClick('break')}
                      sx={{
                        borderRadius: 2,
                        fontSize: '0.75rem',
                        py: 0.5,
                        width: '100%',
                        fontWeight: 700,
                        justifyContent: 'flex-start'
                      }}
                    >
                      Break
                    </Button>
                    <Button
                      size="small"
                      variant="outlined"
                      color="secondary"
                      startIcon={<Plus size={12} />}
                      onClick={() => handleAddClick('lab')}
                      sx={{
                        borderRadius: 2,
                        fontSize: '0.75rem',
                        py: 0.5,
                        width: '100%',
                        fontWeight: 700,
                        justifyContent: 'flex-start'
                      }}
                    >
                      Lab
                    </Button>
                  </Stack>
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {DAYS_LIST.map((day, dayIdx) => (
                <TableRow key={day}>
                  {/* Day column */}
                  <TableCell
                    align="center"
                    sx={{
                      fontWeight: 800,
                      bgcolor: alpha(theme.palette.divider, 0.03),
                      borderRight: `2px solid ${theme.palette.divider}`,
                      borderBottom: `1px solid ${theme.palette.divider}`,
                      fontSize: '0.85rem',
                      color: 'text.primary',
                    }}
                  >
                    {DAYS_SHORT[day as keyof typeof DAYS_SHORT] ||
                      day.substring(0, 3).toUpperCase()}
                  </TableCell>

                  {(() => {
                    const cells: React.ReactNode[] = []
                    let skipCount = 0

                    baseSlots.forEach((col, colIdx) => {
                      if (skipCount > 0) {
                        skipCount--
                        return
                      }

                      // Check if there is a dayLab starting here for this day
                      const overlappingLab = dayLabs.find(dl => dl.slot_type === `lab:${day}` && dl.start === col.start)

                      if (overlappingLab) {
                        // Calculate colspan based on how many baseSlots it covers
                        const covered = baseSlots.filter(bs => bs.start >= overlappingLab.start && bs.end <= overlappingLab.end)
                        skipCount = covered.length > 0 ? covered.length - 1 : 0

                        // Lab instance assigned to the selected Year + Section for this day
                        const labSlot = findCellSlotByRange(day, overlappingLab.start, overlappingLab.end)

                        cells.push(
                          <TableCell
                            key={`lab-${colIdx}`}
                            align="center"
                            colSpan={covered.length || 1}
                            sx={{
                              bgcolor: '#f7fee7',
                              border: '1px solid #84cc16',
                              borderRight: `1px solid ${theme.palette.divider}`,
                              borderBottom: `1px solid ${theme.palette.divider}`,
                              p: 1.5,
                              height: 72,
                            }}
                          >
                            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                              <Typography variant="subtitle2" sx={{ fontWeight: 800, color: '#84cc16', letterSpacing: '0.03em' }}>
                                LAB
                              </Typography>
                              {labSlot && (
                                <Typography variant="body2" sx={{ fontWeight: 800, color: '#3f6212', fontSize: '0.85rem', mt: 0.25 }}>
                                  {getSubjectShortName(labSlot.subjectName, labSlot.subjectCode, labSlot.shortName)}
                                </Typography>
                              )}
                              <Typography variant="caption" sx={{ color: '#65a30d', fontWeight: 700, mt: 0.5 }}>
                                {overlappingLab.start} - {overlappingLab.end}
                              </Typography>
                              {labSlot && labSlot.room && labSlot.room !== 'N/A' && (
                                <Typography variant="caption" sx={{ color: '#65a30d', fontWeight: 700 }}>
                                  R: {labSlot.room}
                                </Typography>
                              )}
                            </Box>
                          </TableCell>
                        )
                        return
                      }

                      if (col.is_break) {
                        if (dayIdx === 0) {
                          cells.push(
                            <TableCell
                              key={`break-${colIdx}`}
                              rowSpan={6}
                              align="center"
                              sx={{
                                fontWeight: 800,
                                bgcolor: alpha(theme.palette.divider, 0.04),
                                border: `1px solid ${theme.palette.divider}`,
                                borderTop: 'none',
                                borderBottom: 'none',
                                writingMode: 'vertical-rl',
                                textTransform: 'uppercase',
                                letterSpacing: '0.3em',
                                fontSize: '0.9rem',
                                color: 'text.secondary',
                                verticalAlign: 'middle',
                                py: 4,
                                userSelect: 'none',
                              }}
                            >
                              {col.period_name}
                            </TableCell>
                          )
                        }
                        return
                      }

                      const isSelected = selectedLabCells.some(c => c.day === day && c.period_number === col.period_number)
                      const cellKeyStr = keyOf(day, col.start)
                      const planCell = planCellMap[cellKeyStr] ?? null
                      const cellSlot = planCell ? planCell.data : findCellSlot(day, col)
                      const isDragOver = !!dragOverCell && dragOverCell.day === day && dragOverCell.col.id === col.id
                      const isLabPreview =
                        isSpecificSectionView &&
                        !!draggedCourse?.isLab &&
                        !!dragOverCell &&
                        dragOverCell.day === day &&
                        (() => {
                          const home = filteredClasses.find((c) => c.subjectCode === draggedCourse.code)
                          if (!home) return false
                          const span = getLabSpan(day, dragOverCell.col, getLabDuration(home))
                          return span.some((c) => c.id === col.id)
                        })()
                      const showEmptyTarget =
                        isSpecificSectionView && !!draggedCourse && !draggedCourse.isLab && !isLabSelectionMode && !cellSlot
                      const accentPickedSubject =
                        isSpecificSectionView && !!draggedCourse && !!cellSlot && cellSlot.subjectCode === draggedCourse.code

                      cells.push(
                        <TableCell
                          key={colIdx}
                          align="center"
                          onClick={() => {
                            if (isSpecificSectionView && draggedCourse) {
                              stageAssignment(draggedCourse, day, col, cellSlot)
                            } else {
                              toggleLabCellSelection(day, col.period_number)
                            }
                          }}
                          onDragEnter={(e) => {
                            if (isSpecificSectionView && draggedCourse) {
                              e.preventDefault()
                              setDragOverCell({ day, col })
                            }
                          }}
                          onDragOver={(e) => {
                            // Allow drops on any cell in both views (stage in specific view, modal in Default)
                            e.preventDefault()
                            if (isSpecificSectionView && draggedCourse) {
                              setDragOverCell({ day, col })
                            }
                          }}
                          onDragLeave={() => {
                            if (dragOverCell && dragOverCell.day === day && dragOverCell.col.id === col.id) {
                              setDragOverCell(null)
                            }
                          }}
                          onDrop={(e) => {
                            if (draggedCourse) {
                              e.preventDefault()
                              if (isSpecificSectionView) {
                                stageAssignment(draggedCourse, day, col, cellSlot)
                              } else {
                                openSlotDialogForDrop(draggedCourse, day, col)
                                setDraggedCourse(null)
                              }
                              setDragOverCell(null)
                            }
                          }}
                          sx={{
                            position: 'relative',
                            borderRight: `1px solid ${theme.palette.divider}`,
                            borderBottom: `1px solid ${theme.palette.divider}`,
                            p: 1.5,
                            height: 72,
                            cursor: isLabSelectionMode ? 'pointer' : 'default',
                            transition: 'all 0.2s ease',
                            bgcolor: isSelected
                              ? alpha(theme.palette.secondary.main, 0.1)
                              : isLabPreview
                                ? alpha(theme.palette.secondary.main, 0.18)
                                : showEmptyTarget && isDragOver
                                  ? alpha(theme.palette.success.main, 0.14)
                                  : planCell
                                    ? alpha(theme.palette.warning.main, 0.14)
                                    : accentPickedSubject
                                      ? alpha(theme.palette.primary.main, 0.1)
                                      : cellSlot
                                        ? alpha(theme.palette.primary.main, 0.01)
                                        : 'transparent',
                            boxShadow: isLabPreview
                              ? `inset 0 0 0 2px ${alpha(theme.palette.secondary.main, 0.65)}`
                              : planCell
                                ? `inset 0 -3px 0 ${theme.palette.warning.main}`
                                : isDragOver && showEmptyTarget
                                  ? `inset 0 0 0 2px ${alpha(theme.palette.success.main, 0.6)}`
                                  : undefined,
                            ...(isSelected && {
                              border: `2px solid ${theme.palette.secondary.main}`,
                              transform: 'scale(1.02)',
                              zIndex: 10,
                            }),
                            '&:hover': {
                              bgcolor: isLabSelectionMode
                                ? alpha(theme.palette.secondary.main, 0.05)
                                : isSpecificSectionView && draggedCourse && !planCell
                                  ? alpha(theme.palette.action.hover, 0.7)
                                  : alpha(theme.palette.action.hover, 0.6),
                            },
                          }}
                        >
                          {planCell && (
                            <Box
                              sx={{
                                position: 'absolute',
                                top: 3,
                                right: 3,
                                width: 9,
                                height: 9,
                                borderRadius: '50%',
                                bgcolor: 'warning.main',
                                boxShadow: `0 0 0 3px ${alpha(theme.palette.warning.main, 0.25)}`,
                              }}
                            />
                          )}
                          {cellSlot ? (
                            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                              <Typography
                                variant="subtitle2"
                                sx={{
                                  fontWeight: 800,
                                  fontSize: '0.9rem',
                                  color: cellSlot.slotType === 'lab' ? '#84cc16' : '#14B8A6',
                                  letterSpacing: '0.03em',
                                }}
                              >
                                {getSubjectShortName(cellSlot.subjectName, cellSlot.subjectCode, cellSlot.shortName)}
                              </Typography>
                              {cellSlot.slotType === 'lab' && (
                                <Typography variant="caption" sx={{ fontWeight: 700, color: '#84cc16', fontSize: '0.62rem', mt: 0.25 }}>
                                  LAB
                                </Typography>
                              )}
                              {cellSlot.room && cellSlot.room !== 'N/A' && (
                                <Typography variant="caption" sx={{ color: '#6B7280', fontWeight: 700, mt: 0.25 }}>
                                  R: {cellSlot.room}
                                </Typography>
                              )}
                              {isSpecificSectionView && !!draggedCourse && !planCell && cellSlot.subjectCode === draggedCourse.code && (
                                <Typography variant="caption" sx={{ fontWeight: 800, color: 'primary.main', fontSize: '0.6rem', mt: 0.25, letterSpacing: '0.08em' }}>
                                  PICKED · HERE
                                </Typography>
                              )}
                            </Box>
                          ) : (
                            <>
                              {showEmptyTarget && (
                                <Typography variant="caption" sx={{ fontWeight: 800, color: 'success.main', fontSize: '0.6rem', mb: 0.25, letterSpacing: '0.08em' }}>
                                  DROP HERE
                                </Typography>
                              )}
                              <Typography
                                variant="subtitle2"
                                sx={{
                                  fontWeight: 800,
                                  color: 'text.secondary',
                                  opacity: 0.5,
                                  letterSpacing: '0.03em',
                                }}
                              >
                                P{col.period_number}
                              </Typography>
                              <Typography variant="caption" sx={{ color: 'text.disabled', fontWeight: 600, opacity: 0.5 }}>
                                {showEmptyTarget ? 'Empty · Valid target' : 'Empty Slot'}
                              </Typography>
                            </>
                          )}
                        </TableCell>
                      )
                    })
                    return cells
                  })()}

                  {/* Actions column cell */}
                  <TableCell
                    align="center"
                    sx={{
                      borderBottom: `1px solid ${theme.palette.divider}`,
                      bgcolor: alpha(theme.palette.divider, 0.01),
                      width: 130,
                    }}
                  >
                    <Box sx={{ height: 44 }} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
          </Grid>

          {/* Teaching Faculty / Subjects Legend — draggable subject cards */}
          {displayCourseMapping.length > 0 && (
            <Grid size={{ xs: 12, lg: 3.5, xl: 3 }}>
              <Box
                sx={{
                  p: 2.5,
                  borderRadius: 4,
                  bgcolor: alpha(theme.palette.divider, 0.03),
                  border: `1px solid ${theme.palette.divider}`,
                  display: 'flex',
                  flexDirection: 'column',
                  position: { lg: 'sticky' },
                  top: { lg: 85 },
                  maxHeight: { xs: 450, lg: 'calc(100vh - 120px)' },
                  boxShadow: '0 4px 20px rgba(0,0,0,0.02)',
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                  <Typography variant="subtitle2" sx={{ fontWeight: 800, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                    Instructors / Subjects ({displayCourseMapping.length})
                  </Typography>
                  <Typography variant="caption" sx={{ fontWeight: 600, color: 'primary.main', display: { xs: 'block', lg: 'none' } }}>
                    Drag to assign
                  </Typography>
                </Box>

                <Box sx={{ mb: 2, p: 1.25, borderRadius: 2, bgcolor: alpha(theme.palette.info.main, 0.06), border: `1px dashed ${alpha(theme.palette.info.main, 0.35)}` }}>
                  <Typography variant="caption" sx={{ fontWeight: 700, color: 'info.main', display: 'block', lineHeight: 1.4 }}>
                    {isSpecificSectionView
                      ? 'Pick a subject, drop it on the slots you want, then press "Save Changes" — nothing is saved until then.'
                      : 'Pick a subject and drop it on a slot to open the Create Slot modal.'}
                  </Typography>
                  {isSpecificSectionView && (
                    <Stack direction="row" spacing={1.5} sx={{ mt: 0.75, alignItems: 'center', flexWrap: 'wrap' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <Box sx={{ width: 12, height: 12, borderRadius: 1, bgcolor: alpha(theme.palette.warning.main, 0.4), boxShadow: `inset 0 -2px 0 ${theme.palette.warning.main}` }} />
                        <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>Staged</Typography>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <Box sx={{ width: 12, height: 12, borderRadius: 1, bgcolor: alpha(theme.palette.primary.main, 0.25) }} />
                        <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>Picked subject's slots</Typography>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <Box sx={{ width: 12, height: 12, borderRadius: 1, bgcolor: alpha(theme.palette.secondary.main, 0.25), border: `1px dashed ${theme.palette.secondary.main}` }} />
                        <Typography variant="caption" sx={{ fontWeight: 600, color: 'text.secondary' }}>Lab block preview</Typography>
                      </Box>
                    </Stack>
                  )}
                </Box>

                <Stack
                  spacing={1.2}
                  sx={{
                    overflowY: 'auto',
                    flex: 1,
                    pr: 0.5,
                    '&::-webkit-scrollbar': { width: '4px' },
                    '&::-webkit-scrollbar-thumb': { background: alpha(theme.palette.text.primary, 0.1), borderRadius: '4px' },
                  }}
                >
                  {displayCourseMapping.map((course) => {
                    const isPickedUp = draggedCourse?.code === course.code
                    return (
                      <Box
                        key={course.code}
                        draggable
                        onClick={() => {
                          if (isPickedUp) {
                            setDraggedCourse(null)
                          } else {
                            setDraggedCourse(course)
                          }
                        }}
                        onDragStart={(e) => {
                          setDraggedCourse(course)
                          const emptyImage = new Image()
                          emptyImage.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'
                          e.dataTransfer.setDragImage(emptyImage, 0, 0)
                        }}
                        onDragEnd={() => {
                          setDraggedCourse(null)
                        }}
                        sx={{
                          cursor: 'grab',
                          display: 'flex',
                          alignItems: 'center',
                          gap: 1.5,
                          p: 1.25,
                          bgcolor: isPickedUp ? alpha(theme.palette.primary.main, 0.08) : 'background.paper',
                          borderRadius: 3,
                          border: '1.5px solid',
                          borderColor: isPickedUp ? 'primary.main' : 'divider',
                          boxShadow: isPickedUp ? `0 4px 14px ${alpha(theme.palette.primary.main, 0.25)}` : '0 2px 10px rgba(0,0,0,0.02)',
                          transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                          transform: isPickedUp ? 'scale(0.97)' : 'scale(1)',
                          '&:active': { cursor: 'grabbing' },
                          '&:hover': {
                            borderColor: 'primary.main',
                            boxShadow: '0 6px 16px rgba(0,0,0,0.06)',
                            transform: 'translateY(-2px)',
                          },
                        }}
                      >
                        <Box sx={{ p: 1, borderRadius: 2, bgcolor: alpha('#14B8A6', 0.1), color: '#0f766e', fontWeight: 800, fontSize: '0.75rem', minWidth: 44, textAlign: 'center', flexShrink: 0 }}>
                          {getSubjectShortName(course.name, course.code, course.shortName)}
                        </Box>
                        <Box sx={{ minWidth: 0, flex: 1 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                            <Typography variant="body2" noWrap sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                              {course.name}
                            </Typography>
                            {course.isLab && (
                              <Typography variant="caption" sx={{ fontWeight: 800, color: '#3f6212', bgcolor: alpha('#84cc16', 0.18), borderRadius: 1, px: 0.6, py: 0.1, lineHeight: 1.4, flexShrink: 0 }}>
                                LAB · spans block
                              </Typography>
                            )}
                          </Box>
                          <Typography variant="caption" noWrap sx={{ fontWeight: 600, color: 'text.secondary', display: 'block' }}>
                            Instructor: {course.faculty}
                          </Typography>
                        </Box>
                      </Box>
                    )
                  })}
                </Stack>
              </Box>
            </Grid>
          )}
        </Grid>
      )}

      {/* Sticky Save / Discard bar for staged Year + Section edits */}
      <AnimatePresence>
        {isSpecificSectionView && stagedCount > 0 && (
          <MotionBox
            initial={{ opacity: 0, y: 60, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 60, x: '-50%' }}
            sx={{
              position: 'fixed',
              bottom: 16,
              left: '50%',
              zIndex: 1350,
              bgcolor: alpha(theme.palette.background.paper, 0.96),
              backdropFilter: 'blur(10px)',
              boxShadow: '0 12px 40px rgba(0,0,0,0.22)',
              borderRadius: 3,
              px: 2,
              py: 1.25,
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              border: `2px solid ${theme.palette.warning.main}`,
              maxWidth: { xs: '94%', sm: 'auto' },
              flexWrap: 'wrap',
              justifyContent: 'center',
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: 'warning.main', boxShadow: `0 0 0 4px ${alpha(theme.palette.warning.main, 0.25)}` }} />
              <Typography variant="body2" sx={{ fontWeight: 800 }}>
                {stagedCount} staged change{stagedCount > 1 ? 's' : ''}
              </Typography>
            </Box>
            <Stack direction="row" spacing={1}>
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                onClick={handleDiscardPlan}
                disabled={planSaving}
                sx={{ borderRadius: 2, fontWeight: 700 }}
              >
                Discard
              </Button>
              <Button
                size="small"
                variant="contained"
                startIcon={planSaving ? <CircularProgress size={14} color="inherit" /> : <Save size={14} />}
                onClick={savePlan}
                disabled={planSaving}
                sx={{ borderRadius: 2, fontWeight: 800, px: 2.5 }}
              >
                {planSaving ? 'Saving…' : 'Save Changes'}
              </Button>
            </Stack>
          </MotionBox>
        )}
      </AnimatePresence>

      {/* Add / Edit Dialog */}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 4 } }}
      >
        <DialogTitle sx={{ fontWeight: 800, px: 3, pt: 3 }}>
          {editing ? 'Edit Blueprint Block' : 'Add New Blueprint Block'}
        </DialogTitle>
        <DialogContent dividers sx={{ px: 3, py: 2 }}>
          <Stack spacing={3} sx={{ mt: 1 }}>
            <TextField
              label="Period Number / ID"
              type="number"
              value={form.period_number}
              onChange={(e) => setForm({ ...form, period_number: parseInt(e.target.value) || 1 })}
              placeholder="e.g. 1, 2, 3"
              disabled={!!editing}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
            />
            <TextField
              label="Period Name / Label"
              value={form.period_name}
              onChange={(e) => setForm({ ...form, period_name: e.target.value })}
              placeholder="e.g. Period 1, Tea Break, LAB"
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
            />
            <TextField
              select
              fullWidth
              label="Slot type"
              value={form.slot_type}
              onChange={(e) => {
                const slot_type = e.target.value as 'regular' | 'lab' | 'break'
                setForm({ ...form, slot_type, is_break: slot_type === 'break' })
              }}
              helperText="Class, laboratory or break. Duration is the start–end window, so a lab can be one hour here and three hours in another institution."
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
            >
              <MenuItem value="regular">Class period</MenuItem>
              <MenuItem value="lab">Laboratory</MenuItem>
              <MenuItem value="break">Break</MenuItem>
            </TextField>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                label="Start Time"
                type="time"
                value={form.start}
                onChange={(e) => setForm({ ...form, start: e.target.value })}
                InputLabelProps={{ shrink: true }}
                fullWidth
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
              />
              <TextField
                label="End Time"
                type="time"
                value={form.end}
                onChange={(e) => setForm({ ...form, end: e.target.value })}
                InputLabelProps={{ shrink: true }}
                fullWidth
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
              />
            </Stack>
            <Typography variant="caption" color="text.secondary">
              Breaks span all day lanes in the weekly grid; labs keep their full duration.
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setOpen(false)} color="inherit" sx={{ borderRadius: 3 }}>
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            variant="contained"
            disabled={!form.period_name}
            sx={{ borderRadius: 3, px: 3 }}
          >
            Save Block
          </Button>
        </DialogActions>
      </Dialog>

      {/* Dialog for add / edit timetable slot — opened when a subject card is dropped on the grid */}
      <Dialog
        open={timetableOpen}
        onClose={handleTimetableSlotClose}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 4 } }}
      >
        <DialogTitle sx={{ fontWeight: 800, px: 3, pt: 3 }}>
          {timetableEditing ? 'Edit Timetable Slot' : 'Add New Timetable Slot'}
        </DialogTitle>
        <DialogContent dividers sx={{ px: 3, py: 2 }}>
          <Stack spacing={3} sx={{ mt: 1 }}>
            {slots.length > 0 && (
              <TextField
                select
                fullWidth
                disabled={!!timetableEditing}
                label="Time Slot (Blueprint) *"
                value={timetableForm.slotDefId || 'custom'}
                onChange={(e) => {
                  const val = e.target.value
                  if (val === 'custom') {
                    setTimetableForm({ ...timetableForm, slotDefId: '' })
                  } else {
                    const selected = slots.find((s) => s.id.toString() === val)
                    if (selected) {
                      setTimetableForm({
                        ...timetableForm,
                        slotDefId: selected.id.toString(),
                        startTime: selected.start,
                        endTime: selected.end,
                      })
                    }
                  }
                }}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
              >
                <MenuItem value="custom">Custom Time Slot</MenuItem>
                {slots
                  .filter((s) => !s.is_break)
                  .map((slot) => (
                    <MenuItem key={slot.id} value={slot.id}>
                      {slot.period_name} ({slot.start} - {slot.end})
                    </MenuItem>
                  ))}
              </TextField>
            )}

            <Autocomplete
              fullWidth
              freeSolo
              options={subjects}
              loading={subjectsLoading}
              getOptionLabel={(option) => {
                if (typeof option === 'string') return option
                return `${option.subject_name} (${option.subject_code})`
              }}
              value={
                subjects.find((s) => s.subject_code === timetableForm.subjectCode) || timetableForm.subjectName || ''
              }
              onChange={(_, newValue) => {
                if (typeof newValue === 'string') {
                  setTimetableForm({ ...timetableForm, subjectName: newValue, subjectCode: '' })
                } else if (newValue) {
                  setTimetableForm({
                    ...timetableForm,
                    subjectName: newValue.subject_name,
                    subjectCode: newValue.subject_code,
                    department: newValue.department || timetableForm.department,
                  })
                } else {
                  setTimetableForm({ ...timetableForm, subjectName: '', subjectCode: '' })
                }
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Subject *"
                  placeholder="Search or enter subject name"
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
                />
              )}
            />

            <Autocomplete
              fullWidth
              options={facultyList}
              loading={facultyLoading}
              getOptionLabel={(option) => {
                const label = option.full_name || option.name
                return label ? `${label} (${option.email})` : option.email
              }}
              value={
                (timetableForm.classTeacher &&
                  (facultyList.find((f: FacultyMember) => f.email === timetableForm.classTeacher) ||
                    facultyList.find((f: FacultyMember) => f.full_name === timetableForm.classTeacher) ||
                    facultyList.find((f: FacultyMember) => f.name === timetableForm.classTeacher))) ||
                null
              }
              onChange={(_, newValue) => {
                if (newValue) {
                  setTimetableForm({
                    ...timetableForm,
                    classTeacher: newValue.email,
                    department: newValue.department_id || timetableForm.department,
                  })
                } else {
                  setTimetableForm({ ...timetableForm, classTeacher: '' })
                }
              }}
              renderOption={(props, option) => {
                const { key, ...optionProps } = props as React.HTMLAttributes<HTMLLIElement> & { key?: React.Key }
                const initials = (option.full_name || option.name || option.email || 'F').charAt(0).toUpperCase()
                return (
                  <Box
                    component="li"
                    key={key || option.email}
                    {...optionProps}
                    sx={{ px: 2, py: 1.5, display: 'flex', alignItems: 'center', gap: 2 }}
                  >
                    <Avatar
                      sx={{
                        width: 36,
                        height: 36,
                        bgcolor: '#9cd83c',
                        color: '#fff',
                        fontWeight: 700,
                        fontSize: '1rem',
                      }}
                    >
                      {initials}
                    </Avatar>
                    <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                      <Typography
                        variant="body2"
                        sx={{ fontWeight: 700, color: 'text.primary', lineHeight: 1.2 }}
                      >
                        {option.full_name || option.name || option.email}
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{ color: 'text.secondary', fontWeight: 500, mt: 0.5 }}
                      >
                        {option.designation || (option.full_name || option.name ? option.email : 'Primary Instructor')}
                      </Typography>
                    </Box>
                  </Box>
                )
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Faculty *"
                  placeholder="Search faculty by name or email"
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
                />
              )}
            />

            {timetableForm.classTeacher &&
              (() => {
                const selectedFaculty =
                  facultyList.find((f: FacultyMember) => f.email === timetableForm.classTeacher) ||
                  facultyList.find((f: FacultyMember) => f.full_name === timetableForm.classTeacher)
                const initials = (selectedFaculty?.full_name || selectedFaculty?.name || timetableForm.classTeacher || 'F')
                  .charAt(0)
                  .toUpperCase()
                return (
                  <Box
                    sx={{
                      p: 2,
                      borderRadius: 3,
                      border: '1px solid',
                      borderColor: 'divider',
                      bgcolor: alpha(theme.palette.success.main, 0.02),
                      display: 'flex',
                      alignItems: 'center',
                      gap: 2,
                      mt: -1.5,
                    }}
                  >
                    <Avatar
                      sx={{
                        width: 44,
                        height: 44,
                        bgcolor: '#9cd83c',
                        color: '#fff',
                        fontWeight: 700,
                        fontSize: '1.2rem',
                      }}
                    >
                      {initials}
                    </Avatar>
                    <Box sx={{ display: 'flex', flexDirection: 'column' }}>
                      <Typography
                        variant="subtitle2"
                        sx={{ fontWeight: 800, color: 'text.primary', fontSize: '0.95rem' }}
                      >
                        {selectedFaculty?.full_name || selectedFaculty?.name || timetableForm.classTeacher}
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{ color: 'text.secondary', fontWeight: 600, mt: 0.5 }}
                      >
                        {selectedFaculty?.designation || (selectedFaculty?.full_name || selectedFaculty?.name ? selectedFaculty.email : 'Primary Instructor')}
                      </Typography>
                    </Box>
                  </Box>
                )
              })()}

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                select
                fullWidth
                disabled={!!timetableEditing}
                label="Day of Week"
                value={timetableForm.dayOfWeek}
                onChange={(e) => setTimetableForm({ ...timetableForm, dayOfWeek: e.target.value })}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
              >
                {DAYS.map((day) => (
                  <MenuItem key={day} value={day}>
                    {day}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                fullWidth
                label="Room Number *"
                placeholder="e.g., L-101"
                value={timetableForm.room}
                onChange={(e) => setTimetableForm({ ...timetableForm, room: e.target.value })}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
              />
            </Stack>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                fullWidth
                label="Start Time"
                type="time"
                disabled={!!timetableEditing || !!timetableForm.slotDefId}
                value={timetableForm.startTime}
                onChange={(e) => setTimetableForm({ ...timetableForm, startTime: e.target.value })}
                InputLabelProps={{ shrink: true }}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
              />
              <TextField
                fullWidth
                label="End Time"
                type="time"
                disabled={!!timetableEditing || !!timetableForm.slotDefId}
                value={timetableForm.endTime}
                onChange={(e) => setTimetableForm({ ...timetableForm, endTime: e.target.value })}
                InputLabelProps={{ shrink: true }}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
              />
            </Stack>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                select
                fullWidth
                label="Section"
                value={timetableForm.section}
                onChange={(e) => setTimetableForm({ ...timetableForm, section: e.target.value })}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
              >
                {SECTIONS.map((sec) => (
                  <MenuItem key={sec} value={sec}>
                    Section {sec}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                fullWidth
                select
                label="Department"
                value={timetableForm.department}
                onChange={(e) => setTimetableForm({ ...timetableForm, department: e.target.value })}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
              >
                {departments.map(([prefix, label]) => (
                  <MenuItem key={prefix} value={prefix}>{label}</MenuItem>
                ))}
              </TextField>
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 3, display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'stretch', sm: 'center' }, justifyContent: 'space-between', width: '100%', gap: 1.5 }}>
          <Button onClick={handleTimetableSlotClose} color="inherit" sx={{ borderRadius: 3, width: { xs: '100%', sm: 'auto' } }}>
            Cancel
          </Button>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            {timetableEditing && (
              <Button
                onClick={handleTimetableSlotSaveOverride}
                variant="outlined"
                color="secondary"
                fullWidth
                disabled={!timetableForm.subjectName || !timetableForm.room || !timetableForm.classTeacher}
                sx={{ borderRadius: 3, px: 2, width: { xs: '100%', sm: 'auto' }, borderColor: 'secondary.main', borderWidth: 1.5, '&:hover': { borderWidth: 1.5 } }}
              >
                Update for Today Only
              </Button>
            )}
            <Button
              onClick={handleTimetableSlotSave}
              variant="contained"
              fullWidth
              disabled={!timetableForm.subjectName || !timetableForm.room || !timetableForm.classTeacher}
              sx={{ borderRadius: 3, px: 3, width: { xs: '100%', sm: 'auto' } }}
            >
              {timetableEditing ? 'Update Permanently' : 'Create Slot'}
            </Button>
          </Stack>
        </DialogActions>
      </Dialog>

      {/* Shared Assign Faculty flow — specific Year + Section drag/drop */}

      {snackbar && (
        <Snackbar
          open
          autoHideDuration={4000}
          onClose={() => setSnackbar(null)}
          message={snackbar.message}
          anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        />
      )}
    </Box>
  )
}

export default SlotDefinitions
