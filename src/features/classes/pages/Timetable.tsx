import {
  Box,
  Typography,
  Card,
  CircularProgress,
  Button,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  MenuItem,
  Stack,
  Tooltip,
  Autocomplete,
  Snackbar,
  Grid,
  Avatar,
  Chip,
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
import { DataGrid } from '@mui/x-data-grid'
import { type GridColDef, type GridRenderCellParams } from '@mui/x-data-grid'
import apiClient from '@shared/lib/apiClient'
import {
  Plus,
  Edit,
  Trash2,
  Calendar,
  Clock,
  MapPin,
  User,
  BookOpen,
  Info,
  ChevronLeft,
  ChevronRight,
  Download,
} from 'lucide-react'
import React, { useState, useEffect, useRef } from 'react'
import { motion, AnimatePresence } from 'framer-motion'

import { AdminService } from '../../../shared/lib/adminService'
import { useFaculty, type FacultyMember } from '../../faculty/hooks/useFaculty'
import { useClasses, type ClassData } from '../hooks/useClasses'
import AssignFacultyDialog from '../components/AssignFacultyDialog'
import { useSubjects } from '../hooks/useSubjects'
import { getSubjectShortName } from '../../../shared/utils/subjectShortName'
import { useSections } from '@hooks/useApi'
import {
  generateTimetablePdf,
  type TimetablePdfDay,
  type TimetablePdfEntry,
} from '../utils/generateTimetablePdf'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const DAYS_LIST = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const DAYS_SHORT = {
  Monday: 'MON',
  Tuesday: 'TUE',
  Wednesday: 'WED',
  Thursday: 'THU',
  Friday: 'FRI',
  Saturday: 'SAT',
}

const SECTIONS = ['A', 'B', 'C', 'D', 'E', 'F']

// Persisted selection keys — restore Year/Section across page refreshes
const TT_YEAR_KEY = 'ia_admin_timetable_year'
const TT_SECTION_KEY = 'ia_admin_timetable_section'

// Study-year digit -> ordinal label, derived from Section.name (e.g. CSE_AIML_3C -> 3rd Year)
const ORDINALS: Record<number, string> = { 1: '1st', 2: '2nd', 3: '3rd', 4: '4th', 5: '5th' }
const yearLabel = (batchYear: string, studyYear?: number) => {
  if (studyYear && ORDINALS[studyYear]) return `${ORDINALS[studyYear]} Year (${batchYear} Batch)`
  return `${batchYear} Batch`
}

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

const Timetable: React.FC = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { classes, loading, refetch } = useClasses()
  const { subjects, loading: subjectsLoading } = useSubjects()
  const { faculty: facultyList = [], loading: facultyLoading } = useFaculty()
  const { data: sectionRecords = [] } = useSections()
  const [open, setOpen] = useState(false)
  const [detailOpen, setDetailOpen] = useState(false)
  const [selectedSlot, setSelectedSlot] = useState<ClassData | null>(null)
  const [snackbar, setSnackbar] = useState<{
    message: string
    severity: 'success' | 'error'
  } | null>(null)
  const [editingSlot, setEditingSlot] = useState<ClassData | null>(null)
  const [draggedFaculty, setDraggedFaculty] = useState<any>(null)
  const [selectedFacultyForAssign, setSelectedFacultyForAssign] = useState<any | null>(null)
  const [draggedOverSlotId, setDraggedOverSlotId] = useState<string | null>(null)
  const dragOverlayRef = useRef<HTMLDivElement | null>(null)
  const sectionScrollRef = useRef<HTMLDivElement | null>(null)
  const [selectedFacultyDetails, setSelectedFacultyDetails] = useState<any>(null)
  const [slideDirection, setSlideDirection] = useState<'left' | 'right'>('left')
  const [pdfDownloading, setPdfDownloading] = useState(false)
  // Instructors panel is hidden by default so the timetable gets the full
  // content width. When open it becomes a real second column on desktop and a
  // stacked card below the timetable on smaller screens.
  const [instructorsOpen, setInstructorsOpen] = useState(false)
  const timetableAreaRef = useRef<HTMLDivElement | null>(null)
  const [timetableHeight, setTimetableHeight] = useState<number | null>(null)

  const handleNextSection = () => {
    const currentIndex = navSequence.findIndex(p => p.year === selectedYear && p.section === selectedSec)
    if (currentIndex !== -1 && currentIndex < navSequence.length - 1) {
      const next = navSequence[currentIndex + 1]
      setSlideDirection('left')
      setSelectedYear(next.year)
      setSelectedSec(next.section)
    }
  }

  const handlePrevSection = () => {
    const currentIndex = navSequence.findIndex(p => p.year === selectedYear && p.section === selectedSec)
    if (currentIndex > 0) {
      const prev = navSequence[currentIndex - 1]
      setSlideDirection('right')
      setSelectedYear(prev.year)
      setSelectedSec(prev.section)
    }
  }

  useEffect(() => {
    if (!draggedFaculty) return;
    let frameId: number;
    const handleDragOver = (e: DragEvent) => {
      if (dragOverlayRef.current) {
        cancelAnimationFrame(frameId);
        frameId = requestAnimationFrame(() => {
          if (dragOverlayRef.current) {
            dragOverlayRef.current.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%)`;
          }
        });
      }

      // Auto-scroll main layout container when dragging near top or bottom edges of viewport
      const edgeThreshold = 140;
      const baseSpeed = 18;
      const mainElem = document.querySelector('main') || document.documentElement || document.body;

      if (e.clientY > 0 && e.clientY < edgeThreshold) {
        const intensity = Math.min(1, (edgeThreshold - e.clientY) / edgeThreshold);
        mainElem.scrollBy(0, -Math.round(baseSpeed * intensity + 6));
        window.scrollBy(0, -Math.round(baseSpeed * intensity + 6));
      } else if (e.clientY > window.innerHeight - edgeThreshold && e.clientY < window.innerHeight) {
        const intensity = Math.min(1, (e.clientY - (window.innerHeight - edgeThreshold)) / edgeThreshold);
        mainElem.scrollBy(0, Math.round(baseSpeed * intensity + 6));
        window.scrollBy(0, Math.round(baseSpeed * intensity + 6));
      }
    };

    window.addEventListener('dragover', handleDragOver, { passive: true });
    return () => {
      window.removeEventListener('dragover', handleDragOver);
      cancelAnimationFrame(frameId);
    };
  }, [draggedFaculty]);
  const [dropSlot, setDropSlot] = useState<{slot: ClassData | null, day: string, col: any} | null>(null)
  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false)

  // Slot Definitions / Blueprint State
  const [slotDefinitions, setSlotDefinitions] = useState<SlotDef[]>([])
  const [slotDefsLoading, setSlotDefsLoading] = useState(true)

  // Views & Filters
  const currentTab: 'weekly' | 'list' = 'weekly'
  const [selectedDept, setSelectedDept] = useState<string>('')
  const [selectedYear, setSelectedYear] = useState<string>(() => localStorage.getItem(TT_YEAR_KEY) || '')
  const [selectedSec, setSelectedSec] = useState<string>(() => localStorage.getItem(TT_SECTION_KEY) || '')

  const [formData, setFormData] = useState<Partial<ClassData>>({
    subjectName: '',
    subjectCode: '',
    department: '',
    section: 'A',
    classTeacher: '',
    room: '',
    startTime: '09:00',
    endTime: '10:00',
    dayOfWeek: 'Monday',
    slotDefId: '',
  })

  // Fetch slot definitions
  const fetchSlotDefinitions = React.useCallback(async () => {
    try {
      const { data } = await apiClient.get('/api/v1/admin/slot-definitions')
      setSlotDefinitions(data?.slots || [])
    } catch (err) {
      console.error('Error fetching slot definitions:', err)
    } finally {
      setSlotDefsLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchSlotDefinitions()
  }, [fetchSlotDefinitions])

  // Unique departments from classes
  // value = section-id prefix (kept for filtering + slot creation, e.g. "CSE-AIML")
  // label = canonical DB name (department code from section→program→department chain)
  const departments = React.useMemo(() => {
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
  const batchStudyYear = React.useMemo(() => {
    const map: Record<string, number | undefined> = {}
    classes.forEach((c) => {
      if (c.year) map[String(c.year)] = c.studyYear ?? map[String(c.year)]
    })
    return map
  }, [classes])

  // Unique years from classes
  const years = React.useMemo(() => {
    const yearSet = new Set<string>()
    classes.forEach((c) => {
      if (c.year) yearSet.add(String(c.year))
    })
    return Array.from(yearSet).sort()
  }, [classes])

  // Unique sections from classes — filtered by selected year
  const sections = React.useMemo(() => {
    const secMap = new Map<string, string>() // section letter -> display label
    classes.forEach((c) => {
      if (c.section && c.section !== 'N/A') {
        const yearMatch = selectedYear !== '' ? c.year === Number(selectedYear) : true
        if (yearMatch && !secMap.has(c.section)) {
          secMap.set(c.section, `Section ${c.section}`)
        }
      }
    })
    return Array.from(secMap.keys()).sort()
  }, [classes, selectedYear])

  // Sections grouped by year — used for continuous arrow navigation across Year + Section combinations
  const sectionsByYear = React.useMemo(() => {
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
  const navSequence = React.useMemo(() => {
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

  // Auto-select the first available section for the selected Department + Year
  useEffect(() => {
    if (selectedDept && selectedYear && selectedSec === '' && sections.length > 0) {
      setSelectedSec(sections[0])
    }
  }, [selectedDept, selectedYear, selectedSec, sections])

  // Persist the selected Year so a page refresh restores the same timetable
  useEffect(() => {
    localStorage.setItem(TT_YEAR_KEY, selectedYear)
  }, [selectedYear])

  // Persist the selected Section so a page refresh restores the same timetable
  useEffect(() => {
    localStorage.setItem(TT_SECTION_KEY, selectedSec)
  }, [selectedSec])

  // Restore/validate the persisted selection once data is available
  useEffect(() => {
    if (!selectedDept || years.length === 0) return
    if (!years.includes(selectedYear)) {
      setSelectedYear(years[0])
      setSelectedSec('')
      return
    }
    if (selectedYear && sections.length > 0 && selectedSec !== '' && !sections.includes(selectedSec)) {
      setSelectedSec(sections[0])
    }
  }, [selectedDept, years, selectedYear, selectedSec, sections])

  // Keep the active Section pill centered in the scrollable nav on mobile.
  // No-op on desktop where all sections already fit (no horizontal overflow).
  useEffect(() => {
    const container = sectionScrollRef.current
    if (!container) return
    if (container.scrollWidth <= container.clientWidth) return
    const active = container.querySelector<HTMLElement>('[data-section-active="true"]')
    if (!active) return
    const containerRect = container.getBoundingClientRect()
    const activeRect = active.getBoundingClientRect()
    const target =
      container.scrollLeft +
      (activeRect.left - containerRect.left) -
      (container.clientWidth - activeRect.width) / 2
    container.scrollTo({
      left: Math.max(0, Math.min(target, container.scrollWidth - container.clientWidth)),
      behavior: 'smooth',
    })
  }, [selectedSec, selectedYear])

  // Filtered classes
  const filteredClasses = React.useMemo(() => {
    if (!selectedDept || !selectedYear || !selectedSec) return [];
    
    return classes.filter((c) => {
      const matchDept = c.department === selectedDept
      const matchYear = c.year === Number(selectedYear)
      const matchSec = c.section === selectedSec
      return matchDept && matchYear && matchSec
    })
  }, [classes, selectedDept, selectedYear, selectedSec])

  // Construct table columns (from Slot Definitions blueprint, with fallback to class timings)
  const gridColumns = React.useMemo(() => {
    if (slotDefinitions.length > 0) {
      return slotDefinitions
        .filter((s) => !s.slot_type?.startsWith('lab:'))
        .sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0))
        .map((s) => ({
          type: s.is_break ? ('break' as const) : ('slot' as const),
          label: s.period_name,
          timeRange: `${s.start} - ${s.end}`,
          slotDefId: s.id,
          startTime: s.start,
          endTime: s.end,
        }))
    }

    // Fallback: extract unique slots from classes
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

    const cols: {
      type: 'slot' | 'break'
      label: string
      timeRange: string
      slotDefId?: string
      startTime: string
      endTime: string
    }[] = []
    sorted.forEach((slot) => {
      const [start, end] = slot.split('-')

      // Inject standard breaks if they match start times
      if (start >= '11:20' && !cols.some((c) => c.label === 'BIO BREAK')) {
        cols.push({
          type: 'break',
          label: 'BIO BREAK',
          timeRange: '11:10 - 11:20',
          startTime: '11:10',
          endTime: '11:20',
        })
      }
      if (start >= '12:50' && !cols.some((c) => c.label === 'LUNCH BREAK')) {
        cols.push({
          type: 'break',
          label: 'LUNCH BREAK',
          timeRange: '12:10 - 12:50',
          startTime: '12:10',
          endTime: '12:50',
        })
      }

      cols.push({
        type: 'slot',
        label: `PERIOD ${cols.filter((c) => c.type === 'slot').length + 1}`,
        timeRange: slot,
        startTime: start,
        endTime: end,
      })
    })

    return cols
  }, [slotDefinitions, filteredClasses])

  // Pre-compute render plan per day: identifies lab groups for colspan merge
  // Output always has exactly gridColumns.length entries (one per column)
  const renderPlan = React.useMemo(() => {
    type PlanEntry = {
      type: 'break' | 'single' | 'lab-start' | 'lab-skip'
      colIdx: number
      slot?: ClassData
      col?: typeof gridColumns[0]
      span?: number
    }
    const plan: Record<string, PlanEntry[]> = {}

    for (const day of DAYS_LIST) {
      const dayPlan: PlanEntry[] = []
      const labCovered = new Set<number>() // columns already absorbed by a lab group

      for (let colIdx = 0; colIdx < gridColumns.length; colIdx++) {
        const col = gridColumns[colIdx]

        // Already absorbed by a lab group — insert a skip entry so column count stays correct
        if (labCovered.has(colIdx)) {
          dayPlan.push({ type: 'lab-skip', colIdx })
          continue
        }

        if (col.type === 'break') {
          dayPlan.push({ type: 'break', colIdx, col })
          continue
        }

        // Find classes matching this day+column (across all filtered sections)
        // Match if: slotDefId matches, OR class time range covers this period
        const coversColumn = (c: ClassData, tc: { slotDefId?: string | number; startTime: string; endTime: string }) => {
          if (c.dayOfWeek !== day) return false
          if (c.slotDefId && tc.slotDefId && c.slotDefId === tc.slotDefId) return true
          return c.startTime <= tc.startTime && c.endTime >= tc.endTime
        }
        const matching = filteredClasses.filter((c) => coversColumn(c, col))

        if (matching.length === 0) {
          dayPlan.push({ type: 'single', colIdx, col })
          continue
        }

        // Lab visual span — computed from the class's own start/end times against
        // the period grid (not the start period or subject name). Absorb every
        // contiguous, non-break period column owned by this same lab class, so a
        // lab renders green whether it starts at Period 1, 2, 3, 4, etc. Single
        // period labs keep span 1 and still get the green lab styling below.
        let labSpan = 1
        if (matching[0].slotType === 'lab') {
          for (let next = colIdx + 1; next < gridColumns.length; next++) {
            const nextCol = gridColumns[next]
            if (nextCol.type === 'break') break
            const owner = filteredClasses.find((c) => coversColumn(c, nextCol))
            if (owner !== matching[0]) break
            labSpan++
          }
        }

        if (labSpan > 1) {
          dayPlan.push({ type: 'lab-start', colIdx, slot: matching[0], col, span: labSpan })
          // Mark absorbed columns so they produce lab-skip entries
          for (let s = 1; s < labSpan; s++) {
            labCovered.add(colIdx + s)
          }
        } else {
          dayPlan.push({ type: 'single', colIdx, slot: matching[0], col })
        }
      }

      plan[day] = dayPlan
    }

    return plan
  }, [gridColumns, filteredClasses])

  // Extract unique teaching faculties and courses for the selected section
  const courseMapping = React.useMemo(() => {
    const mapping = new Map<string, { code: string; name: string; faculty: string; shortName?: string }>()
    filteredClasses.forEach((c) => {
      if (c.subjectCode && c.classTeacher) {
        if (!mapping.has(c.subjectCode)) {
          mapping.set(c.subjectCode, {
            code: c.subjectCode,
            name: c.subjectName,
            faculty: c.classTeacher,
            shortName: c.shortName,
          })
        }
      }
    })
    return Array.from(mapping.values())
  }, [filteredClasses])

  // ── Timetable height ────────────────────────────────────────────────────────
  // The dashboard renders every page inside a fixed-height scroll container
  // whose content above the grid (filters, toolbar, breadcrumbs) is filled in
  // asynchronously: React Query data, slot definitions, lazily loaded fonts,
  // icons and images. The route transition also *paints* the page with a
  // translateY offset for 300 ms.
  //
  // A single measurement taken right after mount therefore captures a
  // half-settled layout — and, because getBoundingClientRect includes the
  // transition transform and the container's scroll offset, one that is
  // slightly off — then never runs again (the container never resizes), so the
  // grid stayed mis-sized until a full reload re-ran the effect.
  //
  // So instead of measuring once:
  //   • use the grid's *flow* offset (offsetTop chain), which ignores the
  //     transition transform and the scroll position entirely;
  //   • use ResizeObserver on the container, the grid and every ancestor in
  //     between, so any late growth above the grid (data, fonts, images)
  //     triggers a re-measure;
  //   • re-measure once fonts are ready and when the page/window resizes or
  //     finishes loading;
  //   • converge over a couple of animation frames instead of using a timer.
  React.useLayoutEffect(() => {
    const area = timetableAreaRef.current
    if (!area) return
    const main = (area.closest('main') ?? document.querySelector('main')) as HTMLElement | null
    if (!main) return

    /** Distance from the container's top edge to `el`, in layout (flow) space. */
    const flowTop = (el: HTMLElement, container: HTMLElement): number | null => {
      let y = 0
      let node: HTMLElement | null = el
      while (node && node !== container) {
        y += node.offsetTop
        const parent = node.offsetParent as HTMLElement | null
        if (!parent || parent === node) {
          node = null
          break
        }
        node = parent
      }
      if (node === container) return y
      // Defensive fallback: geometry relative to the container's scroll content.
      const rect = el.getBoundingClientRect()
      if (!rect.height) return null
      return rect.top - container.getBoundingClientRect().top + container.scrollTop
    }

    const compute = (): number | null => {
      const top = flowTop(area, main)
      if (top === null) return null
      const bottomPad = parseFloat(window.getComputedStyle(main).paddingBottom) || 0
      const available = main.clientHeight - top - bottomPad
      if (!Number.isFinite(available)) return null
      return Math.round(Math.max(600, Math.min(available, 940)))
    }

    const measure = () => {
      const next = compute()
      if (next === null) return
      // 1 px dead-band: keeps ResizeObserver feedback from oscillating.
      setTimetableHeight((prev) => (prev !== null && Math.abs(prev - next) <= 1 ? prev : next))
    }

    let remaining = 0
    let frame = 0
    const settle = () => {
      measure()
      remaining -= 1
      frame = remaining > 0 ? requestAnimationFrame(settle) : 0
    }
    // Measure synchronously first (so the grid never paints at a stale size,
    // even in a background tab where animation frames are throttled), then
    // converge over the next frames while the layout settles.
    const schedule = () => {
      measure()
      if (frame) cancelAnimationFrame(frame)
      remaining = 2
      frame = requestAnimationFrame(settle)
    }

    schedule()

    // Watch the container and every ancestor between the grid and the
    // container: when the header/filters grow after their data (or fonts, or
    // images) arrive, one of these boxes changes height and we re-measure.
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null
    if (observer) {
      let node: HTMLElement | null = area
      while (node && node !== main) {
        observer.observe(node)
        node = node.parentElement
      }
      observer.observe(main)
    }

    window.addEventListener('resize', schedule)
    window.addEventListener('orientationchange', schedule)
    window.addEventListener('load', schedule)

    let disposed = false
    const fonts = (document as Document & { fonts?: { ready?: Promise<unknown> } }).fonts
    fonts?.ready?.then(() => {
      if (!disposed) schedule()
    })

    return () => {
      disposed = true
      if (frame) cancelAnimationFrame(frame)
      observer?.disconnect()
      window.removeEventListener('resize', schedule)
      window.removeEventListener('orientationchange', schedule)
      window.removeEventListener('load', schedule)
    }
  }, [
    selectedSec,
    selectedYear,
    selectedDept,
    instructorsOpen,
    gridColumns.length,
    courseMapping.length,
    loading,
    slotDefsLoading,
  ])

  // ─── PDF DOWNLOAD ───────────────────────────────────────────────────────────
  // Academic year implied by the selected batch + study year (e.g. 2026 batch,
  // 3rd year -> 2028-29). Semester comes from the sections feed when available.
  const academicYearLabel = React.useMemo(() => {
    if (!selectedYear) return ''
    const batch = Number(selectedYear)
    const study = batchStudyYear[selectedYear]
    if (!Number.isFinite(batch)) return selectedYear
    const startYear = batch + ((study && study > 0 ? study : 1) - 1)
    return `${startYear}-${String(startYear + 1).slice(-2)}`
  }, [selectedYear, batchStudyYear])

  const sectionMeta = React.useMemo(() => {
    if (!selectedDept || !selectedYear || !selectedSec) return undefined
    const exact = `${selectedDept}-${selectedSec}_${selectedYear}`.toUpperCase()
    return (
      sectionRecords.find((s) => (s.name || '').toUpperCase() === exact) ||
      sectionRecords.find((s) => {
        const n = (s.name || '').toUpperCase()
        return n.endsWith(`_${selectedYear}`) && n.includes(`-${selectedSec}_`)
      })
    )
  }, [sectionRecords, selectedDept, selectedYear, selectedSec])

  // Faculty slots store an email; show the real name when it is known.
  const resolveFacultyName = React.useCallback(
    (value?: string) => {
      if (!value || value === 'N/A') return ''
      const raw = value.trim()
      if (!raw.includes('@')) return raw
      const match = facultyList.find((f) => (f.email || '').toLowerCase() === raw.toLowerCase())
      if (match) return (match.full_name || match.name || '').trim() || raw
      const local = raw.split('@')[0]
      return local
        .replace(/[._-]+/g, ' ')
        .toLowerCase()
        .replace(/\b[a-z]/g, (c) => c.toUpperCase())
    },
    [facultyList],
  )

  const handleDownloadTimetable = async () => {
    if (!selectedDept || !selectedYear || !selectedSec || gridColumns.length === 0) {
      setSnackbar({ message: 'Select a year and section with a timetable first', severity: 'error' })
      return
    }

    setPdfDownloading(true)
    try {
      // Mirror the on-screen render plan (period spans, labs and merged breaks)
      // so the PDF can never disagree with the timetable the user is looking at.
      const days: TimetablePdfDay[] = DAYS_LIST.map((day) => ({
        day,
        entries: (renderPlan[day] || []).map((entry): TimetablePdfEntry => {
          const slot = entry.slot
          if (!slot) {
            return { type: entry.type, columnIndex: entry.colIdx, span: entry.span }
          }
          const subjectName = slot.overrideSubjectName || slot.subjectName
          const subjectCode = slot.overrideSubjectCode || slot.subjectCode
          const room = (slot.overrideRoom || slot.room || '').trim()
          // Cells show the subject label plus the room only — no faculty codes.
          const meta = room && room !== 'N/A' ? `Room: ${room}` : ''

          return {
            type: entry.type,
            columnIndex: entry.colIdx,
            span: entry.span,
            subjectShort: getSubjectShortName(subjectName, subjectCode, slot.shortName),
            meta: meta || undefined,
            isLab: slot.slotType === 'lab',
          }
        }),
      }))

      const departmentsByValue = new Map(departments)
      const departmentLabel = departmentsByValue.get(selectedDept) || selectedDept

      await generateTimetablePdf({
        departmentLabel,
        section: selectedSec,
        batchYear: selectedYear,
        studyYear: batchStudyYear[selectedYear],
        academicYear: academicYearLabel,
        semester: sectionMeta?.semester || undefined,
        columns: gridColumns.map((c) => ({
          type: c.type,
          label: c.label,
          timeRange: c.timeRange,
        })),
        days,
        subjects: courseMapping.map((course) => ({
          name: course.name,
          faculty: resolveFacultyName(course.faculty),
        })),
      })

      setSnackbar({ message: 'Timetable PDF downloaded', severity: 'success' })
    } catch (err) {
      console.error('Timetable PDF generation failed:', err)
      setSnackbar({ message: 'Failed to generate timetable PDF', severity: 'error' })
    } finally {
      setPdfDownloading(false)
    }
  }

  const handleOpen = (slot?: ClassData) => {
    if (slot) {
      setEditingSlot(slot)
      setFormData(slot)
    } else {
      setEditingSlot(null)
      setFormData({
        subjectName: '',
        subjectCode: '',
        department: selectedDept && selectedDept !== 'All' ? selectedDept : departments[0]?.[0] || '',
        section: selectedSec && selectedSec !== 'All' ? selectedSec : 'A',
        classTeacher: '',
        room: '',
        startTime: '09:00',
        endTime: '10:00',
        dayOfWeek: 'Monday',
        slotDefId: '',
      })
    }
    setOpen(true)
  }

  const handleClose = () => {
    setOpen(false)
    setEditingSlot(null)
  }

  const handleOpenWithPreFill = (
    day: string,
    col: { slotDefId?: string | number; startTime: string; endTime: string },
  ) => {
    setEditingSlot(null)
    setFormData({
      subjectName: '',
      subjectCode: '',
      department: selectedDept && selectedDept !== 'All' ? selectedDept : departments[0]?.[0] || '',
      section: selectedSec && selectedSec !== 'All' ? selectedSec : 'A',
      classTeacher: '',
      room: '',
      startTime: col.startTime,
      endTime: col.endTime,
      dayOfWeek: day,
      slotDefId: col.slotDefId?.toString() || '',
    })
    setOpen(true)
  }

  const handleDetailOpen = (slot: ClassData) => {
    setSelectedSlot(slot)
    setDetailOpen(true)
  }

  const handleDetailClose = () => {
    setDetailOpen(false)
    setSelectedSlot(null)
  }

  const handleSave = async () => {
    try {
      const payload = {
        ...formData,
        slot_definition_id: formData.slotDefId || null,
        slotDefId: formData.slotDefId || null,
        faculty_emails: formData.classTeacher ? [formData.classTeacher] : [],
        classroom_id: formData.room,
        section_id: `${formData.department}-${formData.section}`,
      }
      if (editingSlot) {
        await AdminService.updateTimetableSlot(editingSlot.id, payload)
        setSnackbar({ message: 'Slot updated successfully', severity: 'success' })
      } else {
        await AdminService.addTimetableSlot(payload)
        setSnackbar({ message: 'Slot created successfully', severity: 'success' })
      }
      handleClose()
      refetch()
    } catch (err) {
      console.error('Failed to save slot:', err)
      setSnackbar({ message: 'Failed to save slot', severity: 'error' })
    }
  }

  const handleSaveOverride = async () => {
    if (!editingSlot) return
    try {
      const todayStr = new Date().toLocaleDateString('en-CA') // YYYY-MM-DD local timezone
      await AdminService.overrideTimetableSlot(
        editingSlot.id,
        todayStr,
        formData.classTeacher ?? '',
        formData.room,
        formData.subjectCode,
        formData.subjectName
      )
      setSnackbar({ message: 'Ad-hoc override saved successfully for today', severity: 'success' })
      handleClose()
      refetch()
    } catch (err) {
      console.error('Failed to save ad-hoc override:', err)
      setSnackbar({ message: 'Failed to save ad-hoc override', severity: 'error' })
    }
  }

  const handleDelete = async (id: string) => {
    if (
      window.confirm(
        'Are you sure you want to delete this slot? This will trigger a manifest rebuild for all affected faculty.',
      )
    ) {
      try {
        await AdminService.deleteTimetableSlot(id)
        setSnackbar({ message: 'Slot deleted successfully', severity: 'success' })
        refetch()
      } catch (err) {
        console.error('Failed to delete slot:', err)
        setSnackbar({ message: 'Failed to delete slot', severity: 'error' })
      }
    }
  }

  const columns: GridColDef[] = [
    {
      field: 'dayOfWeek',
      headerName: 'Day',
      width: 120,
      renderCell: (params: GridRenderCellParams) => (
        <Stack direction="row" spacing={1} alignItems="center">
          <Calendar size={14} />
          <Typography variant="body2">{params.value}</Typography>
        </Stack>
      ),
    },
    {
      field: 'startTime',
      headerName: 'Time',
      width: 150,
      renderCell: (params: GridRenderCellParams) => (
        <Stack direction="row" spacing={1} alignItems="center">
          <Clock size={14} />
          <Typography variant="body2">
            {params.row.startTime} - {params.row.endTime}
          </Typography>
        </Stack>
      ),
    },
    {
      field: 'subjectName',
      headerName: 'Subject',
      width: 220,
      renderCell: (params: GridRenderCellParams) => {
        const isLab = params.row?.slotType === 'lab'
        return (
          <Box sx={{ py: 1 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {params.value}
              </Typography>
              {isLab && (
                <Chip
                  size="small"
                  label="Lab"
                  color="secondary"
                  variant="outlined"
                  sx={{ height: 16, fontSize: '0.6rem', fontWeight: 700, px: 0.5 }}
                />
              )}
            </Stack>
            <Typography variant="caption" color="text.secondary">
              {params.row.subjectCode}
            </Typography>
          </Box>
        )
      },
    },
    {
      field: 'room',
      headerName: 'Room',
      width: 100,
      renderCell: (params: GridRenderCellParams) => (
        <Stack direction="row" spacing={1} alignItems="center">
          <MapPin size={14} />
          <Typography variant="body2">{params.value}</Typography>
        </Stack>
      ),
    },
    {
      field: 'classTeacher',
      headerName: 'Faculty',
      width: 220,
      renderCell: (params: GridRenderCellParams) => (
        <Stack direction="row" spacing={1} alignItems="center">
          <User size={14} />
          <Typography variant="body2">{params.value}</Typography>
        </Stack>
      ),
    },
    {
      field: 'department',
      headerName: 'Dept/Sec',
      width: 120,
      renderCell: (params: GridRenderCellParams) => (
        <Typography variant="body2">
          {params.row.departmentCode || params.row.department} / {params.row.section}
        </Typography>
      ),
    },
    {
      field: 'actions',
      headerName: 'Actions',
      width: 100,
      sortable: false,
      renderCell: (params: GridRenderCellParams) => (
        <Stack direction="row" spacing={1}>
          <Tooltip title="Edit">
            <IconButton aria-label="Edit" size="small" onClick={() => handleOpen(params.row as ClassData)}>
              <Edit size={18} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete">
            <IconButton aria-label="Delete" size="small" color="error" onClick={() => handleDelete(params.row.id)}>
              <Trash2 size={18} />
            </IconButton>
          </Tooltip>
        </Stack>
      ),
    },
  ]

  const hasSpecificFilter = selectedDept !== '' && selectedYear !== '' && selectedSec !== ''

  if (loading || slotDefsLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '80vh' }}>
        <CircularProgress />
      </Box>
    )
  }

  return (
    <Box sx={{ pb: 0 }}>

      {/* Main Content Area */}
      {currentTab === 'weekly' ? (
        <>
          {selectedDept !== '' && (
            <Box>
              <Grid container spacing={3}>
                <Grid size={{ xs: 12 }}>
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: { xs: 'center', md: 'flex-start' }, mb: 2.5, gap: 0.75, rowGap: 1.25 }}>
              <TextField
                select
                size="small"
                label="Year"
                value={selectedYear}
                onChange={(e) => {
                  setSelectedYear(e.target.value)
                  setSelectedSec('')
                }}
                sx={{ minWidth: { xs: 140, sm: 180 }, flexGrow: { xs: 1, sm: 0 }, '& .MuiOutlinedInput-root': { borderRadius: 2.5, bgcolor: 'background.paper', fontSize: '0.78rem' } }}
              >
                <MenuItem value="" disabled>Select Year</MenuItem>
                {years.map((year) => (
                  <MenuItem key={year} value={year} sx={{ fontSize: '0.85rem' }}>
                    {yearLabel(year, batchStudyYear[year])}
                  </MenuItem>
                ))}
              </TextField>
              <Box sx={{ display: 'inline-flex', alignItems: 'center', bgcolor: 'background.paper', border: `1px solid ${theme.palette.divider}`, borderRadius: 10, p: 0.5, boxShadow: '0 2px 12px rgba(0,0,0,0.03)', flex: { xs: '1 1 100%', sm: '0 1 auto' }, minWidth: 0, maxWidth: '100%' }}>
                    <IconButton 
                      onClick={handlePrevSection} 
                      disabled={navSequence.findIndex(p => p.year === selectedYear && p.section === selectedSec) <= 0}
                      size="small"
                      sx={{ flexShrink: 0, p: 0.6, bgcolor: 'transparent', '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main' } }}
                    >
                      <ChevronLeft size={18} />
                    </IconButton>
                    <Box ref={sectionScrollRef} sx={{
                      display: 'flex', alignItems: 'center', gap: 0.5, flexWrap: 'nowrap',
                      overflowX: 'auto', flexShrink: 1, minWidth: 0,
                      px: 0.5,
                      scrollbarWidth: 'none',
                      WebkitOverflowScrolling: 'touch',
                      '&::-webkit-scrollbar': { display: 'none' },
                    }}>
                      {sections.map((sec) => {
                        const isActive = sec === selectedSec
                        return (
                          <Box
                            key={sec}
                            component="button"
                            data-section-active={isActive ? 'true' : undefined}
                            onClick={() => setSelectedSec(sec)}
                            sx={{
                              flexShrink: 0,
                              display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                              border: 'none', cursor: 'pointer',
                              borderRadius: 8, px: 1, py: 0.8,
                              fontFamily: 'inherit',
                              fontSize: '0.78rem', fontWeight: isActive ? 800 : 600,
                              letterSpacing: isActive ? '0.03em' : '0.01em',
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
                      sx={{ flexShrink: 0, p: 0.6, bgcolor: 'transparent', '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main' } }}
                    >
                      <ChevronRight size={18} />
                    </IconButton>
                  </Box>
                  <Box sx={{ flex: 1, display: { xs: 'none', md: 'block' } }} />
                  <Button
                    variant="contained"
                    size="small"
                    disableElevation
                    onClick={handleDownloadTimetable}
                    disabled={pdfDownloading || gridColumns.length === 0 || !selectedSec}
                    startIcon={
                      pdfDownloading ? (
                        <CircularProgress size={14} sx={{ color: 'inherit' }} />
                      ) : (
                        <Download size={16} />
                      )
                    }
                    sx={{
                      height: 40,
                      px: 2,
                      flexShrink: 0,
                      borderRadius: 2.5,
                      textTransform: 'none',
                      fontWeight: 700,
                      fontSize: '0.8rem',
                      letterSpacing: '0.01em',
                      whiteSpace: 'nowrap',
                      boxShadow: '0 2px 12px rgba(0,0,0,0.06)',
                    }}
                  >
                    {pdfDownloading ? 'Generating…' : 'Download Timetable'}
                  </Button>
                  {courseMapping.length > 0 && (
                    <>
                      <Box
                        sx={{
                          display: { xs: 'none', sm: 'block' },
                          width: '1px',
                          height: 24,
                          bgcolor: 'divider',
                          flexShrink: 0,
                        }}
                      />
                      <Tooltip title={instructorsOpen ? 'Hide Instructors' : 'Show Instructors'} arrow>
                        <IconButton
                          aria-label={instructorsOpen ? 'Hide Instructors' : 'Show Instructors'}
                          aria-expanded={instructorsOpen}
                          onClick={() => setInstructorsOpen((open) => !open)}
                          sx={{
                            width: 40,
                            height: 40,
                            flexShrink: 0,
                            borderRadius: 2.5,
                            bgcolor: 'background.paper',
                            border: `1px solid ${theme.palette.divider}`,
                            boxShadow: '0 2px 12px rgba(0,0,0,0.06)',
                            color: 'primary.main',
                            transition: 'all 0.18s ease',
                            '&:hover': {
                              bgcolor: theme.palette.primary.main,
                              borderColor: theme.palette.primary.main,
                              color: '#fff',
                              boxShadow: `0 6px 18px ${alpha(theme.palette.primary.main, 0.35)}`,
                            },
                          }}
                        >
                          {instructorsOpen ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
                        </IconButton>
                      </Tooltip>
                    </>
                  )}
                </Box>
                </Grid>
              </Grid>
            </Box>
          )}
          {hasSpecificFilter ? (
            filteredClasses.length > 0 || gridColumns.length > 0 ? (
              <Box>
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: { xs: 'column', lg: 'row' },
                    alignItems: 'stretch',
                    minWidth: 0,
                  }}
                >
                  <Box
                    ref={timetableAreaRef}
                    sx={{ flex: '1 1 0%', minWidth: 0, display: 'flex', flexDirection: 'column' }}
                  >
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={selectedSec}
                initial={{ opacity: 0, x: slideDirection === 'left' ? 30 : -30 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: slideDirection === 'left' ? -30 : 30, transition: { duration: 0.15 } }}
                transition={{ type: 'tween', duration: 0.2, ease: 'easeOut' }}
              >
                <TableContainer
                  component={Paper}
                  sx={{
                    borderRadius: 4,
                    overflowX: 'auto',
                    border: `1px solid ${theme.palette.divider}`,
                    boxShadow: '0 4px 24px rgba(0,0,0,0.03)',
                    WebkitOverflowScrolling: 'touch',
                  }}
                >
              <Table sx={{ borderCollapse: 'collapse', minWidth: 620, height: timetableHeight ?? 'auto' }}>
                <TableHead>
                  <TableRow>
                    <TableCell
                      align="center"
                      sx={{
                        fontWeight: 800,
                        px: 1,
                        py: 1,
                        bgcolor: alpha(theme.palette.divider, 0.05),
                        borderBottom: `2px solid ${theme.palette.divider}`,
                        borderRight: `1px solid ${theme.palette.divider}`,
                        color: 'text.secondary',
                      }}
                    >
                      DAY / HR
                    </TableCell>
                    {gridColumns.map((col, idx) => (
                      <TableCell
                        key={idx}
                        align="center"
                        sx={{
                          fontWeight: 800,
                          px: 1,
                          py: 1,
                          bgcolor: alpha(theme.palette.divider, 0.05),
                          borderBottom: `2px solid ${theme.palette.divider}`,
                          borderRight: `1px solid ${theme.palette.divider}`,
                          whiteSpace: 'pre-line',
                        }}
                      >
                        {col.type === 'slot' ? (
                          <Box sx={{ py: 0.5 }}>
                            <Typography
                              variant="caption"
                              sx={{
                                fontWeight: 800,
                                display: 'block',
                                color: '#14B8A6',
                                mb: 0.5,
                              }}
                            >
                              {col.label}
                            </Typography>
                            <Typography
                              variant="body2"
                              sx={{ fontWeight: 800, fontSize: '0.75rem', color: 'text.secondary' }}
                            >
                              {col.timeRange}
                            </Typography>
                          </Box>
                        ) : (
                          <Box sx={{ py: 0.5 }}>
                            <Typography
                              variant="caption"
                              sx={{
                                fontWeight: 800,
                                display: 'block',
                                color: 'text.secondary',
                                mb: 0.5,
                              }}
                            >
                              BREAK
                            </Typography>
                            <Typography
                              variant="body2"
                              sx={{
                                fontWeight: 800,
                                fontSize: '0.75rem',
                                color: 'text.secondary',
                              }}
                            >
                              {col.timeRange}
                            </Typography>
                          </Box>
                        )}
                      </TableCell>
                    ))}
                  </TableRow>
                </TableHead>
                <TableBody>
                  {DAYS_LIST.map((day, dayIdx) => (
                    <TableRow key={day}>
                      {/* Day Label column */}
                      <TableCell
                        align="center"
                        sx={{
                          fontWeight: 800,
                          bgcolor: alpha(theme.palette.divider, 0.03),
                          borderRight: `2px solid ${theme.palette.divider}`,
                          borderBottom: `1px solid ${theme.palette.divider}`,
                          width: 78,
                          px: 1,
                          fontSize: '0.85rem',
                          color: 'text.primary',
                        }}
                      >
                        {DAYS_SHORT[day as keyof typeof DAYS_SHORT] ||
                          day.substring(0, 3).toUpperCase()}
                      </TableCell>

                      {(renderPlan[day] || []).map((entry) => {
                        if (entry.type === 'break') {
                          if (dayIdx === 0) {
                            return (
                              <TableCell
                                key={`break-${entry.colIdx}`}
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
                                  py: 2,
                                  userSelect: 'none',
                                }}
                              >
                                {entry.col?.label?.toUpperCase() || 'BREAK'}
                              </TableCell>
                            )
                          }
                          return null
                        }

                        if (entry.type === 'lab-skip') {
                          return null
                        }

                        const slot = entry.slot || null
                        const col = entry.col || gridColumns[entry.colIdx]
                        const isLab = !!slot && slot.slotType === 'lab'
                        const isLabGroup = entry.type === 'lab-start' && (entry.span || 1) > 1

                        return (
                          <TableCell
                            key={`cell-${entry.colIdx}`}
                            align="center"
                            colSpan={isLabGroup ? entry.span : 1}
                            onClick={() => {
                              if (selectedFacultyForAssign) {
                                setDropSlot({ slot, day, col });
                                setIsAssignDialogOpen(true);
                                setSelectedFacultyForAssign(null);
                                setDraggedFaculty(null);
                              } else if (slot) {
                                handleDetailOpen(slot)
                              } else {
                                handleOpenWithPreFill(day, col)
                              }
                            }}
                            onDragEnter={() => {
                              if (slot) {
                                setDraggedOverSlotId(`cell-${entry.colIdx}-${day}`)
                              }
                            }}
                            onDragOver={(e) => {
                              if (slot) {
                                e.preventDefault()
                              }
                            }}
                            onDragLeave={(e) => {
                              if (slot) {
                                // Only clear if leaving the actual cell, not entering a child
                                const related = e.relatedTarget as Node
                                if (!e.currentTarget.contains(related)) {
                                  setDraggedOverSlotId(null)
                                }
                              }
                            }}
                            onDrop={(e) => {
                              if (slot) {
                                e.preventDefault();
                                setDraggedOverSlotId(null)
                                if (draggedFaculty) {
                                  setDropSlot({ slot, day, col });
                                  setIsAssignDialogOpen(true);
                                }
                              }
                            }}
                            sx={{
                              cursor: 'pointer',
                              borderRight: `1px solid ${theme.palette.divider}`,
                              borderBottom: `1px solid ${theme.palette.divider}`,
                              p: 1.5,
                              height: 75,
                              transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                              bgcolor: slot
                                ? alpha(theme.palette.primary.main, 0.01)
                                : 'transparent',
                              ...(isLab && {
                                bgcolor: isDark ? alpha('#84cc16', 0.12) : '#f7fee7',
                                border: `1px solid ${isDark ? alpha('#84cc16', 0.35) : '#84cc16'}`,
                                borderRadius: 0,
                              }),
                              ...(draggedOverSlotId === `cell-${entry.colIdx}-${day}` && {
                                bgcolor: alpha(theme.palette.primary.main, 0.1),
                                border: `2px dashed ${theme.palette.primary.main}`,
                                transform: 'scale(1.02)',
                                boxShadow: `0 8px 24px ${alpha(theme.palette.primary.main, 0.15)}`,
                                zIndex: 10,
                                position: 'relative',
                              }),
                              '&:hover': {
                                bgcolor: slot
                                  ? alpha(theme.palette.primary.main, 0.06)
                                  : alpha(theme.palette.action.hover, 0.6),
                                '& .cell-subject': { transform: 'scale(1.05)' },
                              },
                            }}
                          >
                            {slot ? (() => {
                              const isLab = slot.slotType === 'lab'
                              const effectiveFaculty = slot.overrideFacultyName || slot.classTeacher
                              const effectiveSubjectName = slot.overrideSubjectName || slot.subjectName
                              const effectiveSubjectCode = slot.overrideSubjectCode || slot.subjectCode
                              const facultyShort = effectiveFaculty
                                ? effectiveFaculty.replace(/@.*$/, '').replace(/[._]/g, ' ').replace(/\b\w/g, c => c.toUpperCase()).split(' ').map(w => w[0]).join('').substring(0, 3).toUpperCase()
                                : ''
                              return (
                                <Box>
                                  <Typography
                                    className="cell-subject"
                                    variant="subtitle2"
                                    sx={{
                                      fontWeight: 800,
                                      color: isLab ? '#84cc16' : '#14B8A6',
                                      fontSize: isLabGroup ? '1.1rem' : '1rem',
                                      letterSpacing: '0.03em',
                                      transition: 'transform 0.2s ease-in-out',
                                    }}
                                  >
                                    {getSubjectShortName(effectiveSubjectName, effectiveSubjectCode, slot.shortName)}
                                  </Typography>
                                  <Box
                                      sx={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        bgcolor: isLab ? '#ecfccb' : '#F3F4F6',
                                      color: isLab ? '#65a30d' : '#6B7280',
                                      borderRadius: '12px',
                                      px: 1,
                                      py: 0.25,
                                      mt: 0.75,
                                    }}
                                  >
                                    <Typography
                                      variant="caption"
                                      sx={{
                                        fontWeight: 800,
                                        fontSize: '0.6rem',
                                        textTransform: 'uppercase',
                                        letterSpacing: 0.2,
                                      }}
                                    >
                                      {facultyShort}{slot.room && slot.room !== 'N/A' ? ` • R: ${slot.room}` : ''}
                                    </Typography>
                                  </Box>
                                </Box>
                              )
                            })() : (
                              <Typography
                                variant="caption"
                                sx={{ color: 'text.disabled', fontWeight: 600, opacity: 0.5 }}
                              >
                                + ADD
                              </Typography>
                            )}
                          </TableCell>
                        )
                      })}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
              </motion.div>
            </AnimatePresence>
                  </Box>

                  {/* Instructors — a real second column on desktop, stacked below
                      the timetable on smaller screens. Never overlaps the grid. */}
            {courseMapping.length > 0 && (
              <Box
                component="aside"
                aria-hidden={!instructorsOpen}
                sx={{
                  flexShrink: 0,
                  minWidth: 0,
                  width: { xs: '100%', lg: instructorsOpen ? '27%' : 0 },
                  maxWidth: { xs: '100%', lg: instructorsOpen ? 400 : 0 },
                  maxHeight: { xs: instructorsOpen ? 420 : 0, lg: 'none' },
                  ml: { xs: 0, lg: instructorsOpen ? 2.5 : 0 },
                  mt: { xs: instructorsOpen ? 2 : 0, lg: 0 },
                  opacity: instructorsOpen ? 1 : 0,
                  overflow: 'hidden',
                  alignSelf: 'stretch',
                  display: 'flex',
                  pointerEvents: instructorsOpen ? 'auto' : 'none',
                  transition:
                    'width 0.26s ease, max-width 0.26s ease, max-height 0.26s ease, margin 0.26s ease, opacity 0.2s ease',
                }}
              >
                <Box
                  sx={{
                    flex: 1,
                    minWidth: 0,
                    minHeight: 0,
                    height: { xs: 'auto', lg: '100%' },
                    maxHeight: { xs: 420, lg: 'none' },
                    p: 2.5,
                    borderRadius: 4,
                    bgcolor: 'background.paper',
                    border: `1px solid ${theme.palette.divider}`,
                    boxShadow: '0 4px 20px rgba(0,0,0,0.02)',
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                      Instructors ({courseMapping.length})
                    </Typography>
                    <Typography variant="caption" sx={{ fontWeight: 600, color: 'primary.main', display: { xs: 'block', lg: 'none' } }}>
                      Tap to assign
                    </Typography>
                  </Box>

                  <Stack 
                    spacing={1.2} 
                    sx={{ 
                      overflowY: 'auto', 
                      flex: 1,
                      minHeight: 0,
                      pr: 0.5,
                      pb: 0.5,
                      '&::-webkit-scrollbar': { width: '4px' },
                      '&::-webkit-scrollbar-thumb': { background: alpha(theme.palette.text.primary, 0.1), borderRadius: '4px' },
                    }}
                  >
                    {courseMapping.map((course) => {
                      const isSelectedForAssign = selectedFacultyForAssign?.code === course.code;
                      return (
                        <Box
                          key={course.code}
                          draggable
                          // QE-014: keyboard path — focus + Enter/Space selects
                          // the course (same as click); drop targets accept clicks.
                          tabIndex={0}
                          role="button"
                          aria-pressed={isSelectedForAssign}
                          aria-label={`Select ${course.code} to assign`}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              e.currentTarget.click();
                            }
                          }}
                          onClick={() => {
                            if (isSelectedForAssign) {
                              setSelectedFacultyForAssign(null);
                              setDraggedFaculty(null);
                            } else {
                              setSelectedFacultyForAssign(course);
                              setDraggedFaculty(course);
                              const mainElem = document.querySelector('main');
                              if (mainElem) {
                                mainElem.scrollTo({ top: 120, behavior: 'smooth' });
                              } else {
                                window.scrollTo({ top: 120, behavior: 'smooth' });
                              }
                            }
                          }}
                          onDragStart={(e) => {
                            setDraggedFaculty(course);
                            setSelectedFacultyForAssign(course);
                            const emptyImage = new Image();
                            emptyImage.src = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
                            e.dataTransfer.setDragImage(emptyImage, 0, 0);
                          }}
                          onDragEnd={() => {
                            setDraggedFaculty(null);
                          }}
                          onTouchStart={(e) => {
                            const touch = e.touches[0];
                            setDraggedFaculty(course);
                            setSelectedFacultyForAssign(course);
                            if (dragOverlayRef.current) {
                              dragOverlayRef.current.style.transform = `translate3d(${touch.clientX}px, ${touch.clientY}px, 0) translate(-50%, -50%)`;
                            }
                          }}
                          onTouchMove={(e) => {
                            const touch = e.touches[0];
                            if (dragOverlayRef.current) {
                              dragOverlayRef.current.style.transform = `translate3d(${touch.clientX}px, ${touch.clientY}px, 0) translate(-50%, -50%)`;
                            }
                            const edgeThreshold = 140;
                            const mainElem = document.querySelector('main') || document.documentElement || document.body;
                            if (touch.clientY > 0 && touch.clientY < edgeThreshold) {
                              mainElem.scrollBy(0, -22);
                              window.scrollBy(0, -22);
                            } else if (touch.clientY > window.innerHeight - edgeThreshold) {
                              mainElem.scrollBy(0, 22);
                              window.scrollBy(0, 22);
                            }
                          }}
                          onTouchEnd={(e) => {
                            const touch = e.changedTouches[0];
                            const targetElem = document.elementFromPoint(touch.clientX, touch.clientY);
                            const cellElem = targetElem?.closest('td');
                            if (cellElem) {
                              (cellElem as HTMLElement).click();
                            }
                            setTimeout(() => setDraggedFaculty(null), 300);
                          }}
                          sx={{ 
                            cursor: 'grab', 
                            display: 'flex', 
                            alignItems: 'center', 
                            gap: 1.5, 
                            p: 1.25, 
                            bgcolor: isSelectedForAssign ? alpha(theme.palette.primary.main, 0.08) : 'background.paper', 
                            borderRadius: 3, 
                            border: '1.5px solid',
                            borderColor: isSelectedForAssign ? 'primary.main' : 'divider', 
                            boxShadow: isSelectedForAssign ? `0 4px 14px ${alpha(theme.palette.primary.main, 0.25)}` : '0 2px 10px rgba(0,0,0,0.02)',
                            transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                            transform: draggedFaculty?.code === course.code ? 'scale(0.97)' : 'scale(1)',
                            '&:active': {
                              cursor: 'grabbing',
                            },
                            '&:hover': {
                              borderColor: 'primary.main',
                              boxShadow: '0 6px 16px rgba(0,0,0,0.06)',
                              transform: 'translateY(-2px)'
                            }
                          }}
                        >
                          <Box sx={{ p: 1, borderRadius: 2, bgcolor: alpha('#14B8A6', 0.1), color: '#0f766e', fontWeight: 800, fontSize: '0.75rem', minWidth: 44, textAlign: 'center', flexShrink: 0 }}>
                            {getSubjectShortName(course.name, course.code, course.shortName)}
                          </Box>
                          <Box sx={{ minWidth: 0, flex: 1 }}>
                            <Typography variant="body2" noWrap sx={{ fontWeight: 700, lineHeight: 1.2, mb: 0.3 }}>
                              {course.name}
                            </Typography>
                            <Typography variant="caption" noWrap sx={{ fontWeight: 600, color: 'text.secondary', display: 'block' }}>
                              Instructor: {course.faculty}
                            </Typography>
                          </Box>
                        </Box>
                      );
                    })}
                  </Stack>
                </Box>
              </Box>
            )}
                </Box>
              </Box>
          ) : (
            <Box
              sx={{
                border: '2px dashed',
                borderColor: 'divider',
                borderRadius: 4,
                p: 8,
                textAlign: 'center',
                bgcolor: alpha(theme.palette.text.disabled, 0.01),
              }}
            >
              <Calendar
                size={48}
                style={{ color: theme.palette.text.disabled, marginBottom: 16 }}
              />
              <Typography variant="h6" color="text.secondary" sx={{ fontWeight: 700, mb: 1 }}>
                No slots scheduled for this section
              </Typography>
              <Typography variant="body2" color="text.disabled" sx={{ mb: 3 }}>
                There are currently no timetable entries matching {selectedDept} Section{' '}
                {selectedSec}.
              </Typography>
              <Button
                variant="outlined"
                startIcon={<Plus size={16} />}
                onClick={() => handleOpen()}
                sx={{ borderRadius: 3 }}
              >
                Schedule First Slot
              </Button>
            </Box>
          )
        ) : (
          /* Filter missing state */
          <Box
            sx={{
              border: '2px dashed',
              borderColor: 'divider',
              borderRadius: 4,
              p: 8,
              textAlign: 'center',
              bgcolor: alpha(theme.palette.text.disabled, 0.01),
            }}
          >
            <Info size={48} style={{ color: theme.palette.text.disabled, marginBottom: 16 }} />
            <Typography variant="h6" color="text.secondary" sx={{ fontWeight: 700, mb: 1 }}>
              Select Department, Year & Section
            </Typography>
            <Typography variant="body2" color="text.disabled">
              Please choose a specific Department, Year, and Section from the dropdowns above to view the
              dynamic Weekly Matrix.
            </Typography>
          </Box>
        )}
        </>
      ) : (
        /* List View (Standard DataGrid) */
        <Card
          sx={{
            height: 700,
            width: '100%',
            borderRadius: 4,
            overflow: 'hidden',
            boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
          }}
        >
          <DataGrid
            rows={filteredClasses}
            columns={columns}
            getRowId={(row) => row.id}
            sx={{
              border: 'none',
              '& .MuiDataGrid-cell:focus': { outline: 'none' },
              '& .MuiDataGrid-columnHeaders': {
                bgcolor: alpha(theme.palette.divider, 0.05),
                borderBottom: `1px solid ${theme.palette.divider}`,
              },
            }}
            pageSizeOptions={[10, 25, 50]}
            initialState={{
              pagination: { paginationModel: { pageSize: 10 } },
              sorting: {
                sortModel: [{ field: 'dayOfWeek', sort: 'asc' }],
              },
            }}
          />
        </Card>
      )}

      {/* Class Details Modal */}
      <Dialog aria-labelledby="dialog-title-1"
        open={detailOpen}
        onClose={handleDetailClose}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 4, p: 1 } }}
      >
        {selectedSlot && (
          <>
            <DialogTitle id="dialog-title-1" sx={{ pb: 1, display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <Box
                sx={{
                  p: 1,
                  borderRadius: 2.5,
                  bgcolor: alpha(theme.palette.primary.main, 0.1),
                  color: 'primary.main',
                  display: 'flex',
                }}
              >
                <BookOpen size={20} />
              </Box>
              <Box>
                <Typography variant="h6" sx={{ fontWeight: 800 }}>
                  Slot details
                </Typography>
                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                  {selectedSlot.departmentCode || selectedSlot.department} — Section {selectedSlot.section}
                </Typography>
              </Box>
            </DialogTitle>

            <DialogContent sx={{ py: 2 }}>
              <Stack spacing={2.5}>
                <Box>
                  <Typography
                    variant="caption"
                    color="text.disabled"
                    sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}
                  >
                    SUBJECT
                  </Typography>
                  <Typography variant="body1" sx={{ fontWeight: 800, color: selectedSlot.overrideSubjectName ? 'warning.main' : 'inherit' }}>
                    {selectedSlot.overrideSubjectName || selectedSlot.subjectName}
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 700, mb: 1, color: selectedSlot.overrideSubjectCode ? 'warning.main' : 'primary.main' }}>
                    {selectedSlot.overrideSubjectCode || selectedSlot.subjectCode}
                  </Typography>
                  {selectedSlot.overrideSubjectName && (
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>
                      Original: {selectedSlot.subjectName} ({selectedSlot.subjectCode})
                    </Typography>
                  )}
                  {selectedSlot.slotType === 'lab' ? (
                    <Chip
                      size="small"
                      label="Practical / Lab Class"
                      color="secondary"
                      variant="outlined"
                      sx={{ fontWeight: 700, fontSize: '0.7rem', height: 20 }}
                    />
                  ) : (
                    <Chip
                      size="small"
                      label="Theory / Lecture Class"
                      color="primary"
                      variant="outlined"
                      sx={{ fontWeight: 700, fontSize: '0.7rem', height: 20 }}
                    />
                  )}
                </Box>

                <Grid container spacing={2}>
                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Typography
                      variant="caption"
                      color="text.disabled"
                      sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}
                    >
                      SCHEDULE
                    </Typography>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <Clock size={16} color={theme.palette.text.secondary} />
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>
                        {selectedSlot.startTime} - {selectedSlot.endTime}
                      </Typography>
                    </Stack>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ fontWeight: 600, display: 'block', mt: 0.5 }}
                    >
                      {selectedSlot.dayOfWeek}
                    </Typography>
                  </Grid>

                  <Grid size={{ xs: 12, sm: 6 }}>
                    <Typography
                      variant="caption"
                      color="text.disabled"
                      sx={{ fontWeight: 700, display: 'block', mb: 0.5 }}
                    >
                      ROOM
                    </Typography>
                    <Stack direction="row" spacing={1} alignItems="center">
                      <MapPin size={16} color={theme.palette.text.secondary} />
                      <Typography variant="body2" sx={{ fontWeight: 700, color: selectedSlot.overrideRoom ? 'warning.main' : 'inherit' }}>
                        {selectedSlot.overrideRoom || selectedSlot.room || 'N/A'}
                      </Typography>
                    </Stack>
                  </Grid>
                </Grid>

                <Box>
                  <Typography
                    variant="caption"
                    color="text.disabled"
                    sx={{ fontWeight: 700, display: 'block', mb: 1 }}
                  >
                    ASSIGNED FACULTY
                  </Typography>
                  {selectedSlot.overrideFacultyId || selectedSlot.overrideFacultyName ? (
                    <Stack spacing={1}>
                      <Stack direction="row" spacing={1.5} alignItems="center">
                        <Avatar
                          sx={{
                            width: 36,
                            height: 36,
                            fontSize: '0.95rem',
                            fontWeight: 700,
                            bgcolor: theme.palette.warning.main,
                            color: theme.palette.warning.contrastText,
                          }}
                        >
                          {(selectedSlot.overrideFacultyName || selectedSlot.overrideFacultyId)?.charAt(0)?.toUpperCase() || ''}
                        </Avatar>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2" noWrap sx={{ fontWeight: 700, color: 'warning.main' }}>
                            {selectedSlot.overrideFacultyName || selectedSlot.overrideFacultyId}
                          </Typography>
                          <Typography
                            variant="caption"
                            color="warning.main"
                            sx={{ display: 'block', fontSize: '0.75rem', fontWeight: 600 }}
                          >
                            Substitute Today
                          </Typography>
                        </Box>
                      </Stack>
                      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                        Original: {selectedSlot.classTeacher}
                      </Typography>
                    </Stack>
                  ) : (
                    <Stack direction="row" spacing={1.5} alignItems="center">
                      <Avatar
                        sx={{
                          width: 36,
                          height: 36,
                          fontSize: '0.95rem',
                          fontWeight: 700,
                          bgcolor: theme.palette.secondary?.main || theme.palette.primary.main,
                          color: theme.palette.primary.contrastText,
                        }}
                      >
                        {selectedSlot.classTeacher.charAt(0).toUpperCase()}
                      </Avatar>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography variant="body2" noWrap sx={{ fontWeight: 700 }}>
                          {selectedSlot.classTeacher}
                        </Typography>
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ display: 'block', fontSize: '0.75rem' }}
                        >
                          Primary Instructor
                        </Typography>
                      </Box>
                    </Stack>
                  )}
                </Box>
              </Stack>
            </DialogContent>

            <DialogActions sx={{ p: 2, display: 'flex', justifyContent: 'space-between' }}>
              <Stack direction="row" spacing={1}>
                <IconButton
                  onClick={() => {
                    handleDetailClose()
                    handleOpen(selectedSlot)
                  }}
                  sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2 }}
                >
                  <Edit size={16} />
                </IconButton>
                <IconButton
                  color="error"
                  onClick={() => {
                    handleDetailClose()
                    handleDelete(selectedSlot.id)
                  }}
                  sx={{
                    border: '1px solid',
                    borderColor: alpha(theme.palette.error.main, 0.2),
                    borderRadius: 2,
                  }}
                >
                  <Trash2 size={16} />
                </IconButton>
              </Stack>
              <Button
                onClick={handleDetailClose}
                variant="contained"
                sx={{ borderRadius: 2.5, px: 3 }}
              >
                Close
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      {/* dialog for add / edit */}
      <Dialog aria-labelledby="dialog-title-2"
        open={open}
        onClose={handleClose}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 4 } }}
      >
        <DialogTitle id="dialog-title-2" sx={{ fontWeight: 800, px: 3, pt: 3 }}>
          {editingSlot ? 'Edit Timetable Slot' : 'Add New Timetable Slot'}
        </DialogTitle>
        <DialogContent dividers sx={{ px: 3, py: 2 }}>
          <Stack spacing={3} sx={{ mt: 1 }}>
            {slotDefinitions.length > 0 && (
              <TextField
                select
                fullWidth
                disabled={!!editingSlot}
                label="Time Slot (Blueprint) *"
                value={formData.slotDefId || 'custom'}
                onChange={(e) => {
                  const val = e.target.value
                  if (val === 'custom') {
                    setFormData({ ...formData, slotDefId: '' })
                  } else {
                    const selected = slotDefinitions.find((s) => s.id.toString() === val)
                    if (selected) {
                      setFormData({
                        ...formData,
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
                {slotDefinitions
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
                subjects.find((s) => s.subject_code === formData.subjectCode) || formData.subjectName || ''
              }
              onChange={(_, newValue) => {
                if (typeof newValue === 'string') {
                  setFormData({ ...formData, subjectName: newValue, subjectCode: '' })
                } else if (newValue) {
                  setFormData({
                    ...formData,
                    subjectName: newValue.subject_name,
                    subjectCode: newValue.subject_code,
                    department: newValue.department || formData.department,
                  })
                } else {
                  setFormData({ ...formData, subjectName: '', subjectCode: '' })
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
              value={facultyList.find((f: FacultyMember) => f.email === formData.classTeacher) || null}
              onChange={(_, newValue) => {
                if (newValue) {
                  setFormData({
                    ...formData,
                    classTeacher: newValue.email,
                    department: newValue.department_id || formData.department,
                  })
                } else {
                  setFormData({ ...formData, classTeacher: '' })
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
                        bgcolor: '#9cd83c', // lime green color matching user's screenshot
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

            {formData.classTeacher &&
              (() => {
                const selectedFaculty = facultyList.find((f: FacultyMember) => f.email === formData.classTeacher)
                const initials = (selectedFaculty?.full_name || selectedFaculty?.name || formData.classTeacher || 'F')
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
                        bgcolor: '#9cd83c', // lime green color matching user's screenshot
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
                        {selectedFaculty?.full_name || selectedFaculty?.name || formData.classTeacher}
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{ color: 'text.secondary', fontWeight: 600, mt: 0.5 }}
                      >
                        {selectedFaculty?.designation || 'Primary Instructor'}
                      </Typography>
                    </Box>
                  </Box>
                )
              })()}

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                select
                fullWidth
                disabled={!!editingSlot}
                label="Day of Week"
                value={formData.dayOfWeek}
                onChange={(e) => setFormData({ ...formData, dayOfWeek: e.target.value })}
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
                value={formData.room}
                onChange={(e) => setFormData({ ...formData, room: e.target.value })}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
              />
            </Stack>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                fullWidth
                label="Start Time"
                type="time"
                disabled={!!editingSlot || !!formData.slotDefId}
                value={formData.startTime}
                onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                InputLabelProps={{ shrink: true }}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
              />
              <TextField
                fullWidth
                label="End Time"
                type="time"
                disabled={!!editingSlot || !!formData.slotDefId}
                value={formData.endTime}
                onChange={(e) => setFormData({ ...formData, endTime: e.target.value })}
                InputLabelProps={{ shrink: true }}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
              />
            </Stack>

            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                select
                fullWidth
                label="Section"
                value={formData.section}
                onChange={(e) => setFormData({ ...formData, section: e.target.value })}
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
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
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
          <Button onClick={handleClose} color="inherit" sx={{ borderRadius: 3, width: { xs: '100%', sm: 'auto' } }}>
            Cancel
          </Button>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
            {editingSlot && (
              <Button
                onClick={handleSaveOverride}
                variant="outlined"
                color="secondary"
                fullWidth
                disabled={!formData.subjectName || !formData.room || !formData.classTeacher}
                sx={{ borderRadius: 3, px: 2, width: { xs: '100%', sm: 'auto' }, borderColor: 'secondary.main', borderWidth: 1.5, '&:hover': { borderWidth: 1.5 } }}
              >
                Update for Today Only
              </Button>
            )}
            <Button
              onClick={handleSave}
              variant="contained"
              fullWidth
              disabled={!formData.subjectName || !formData.room || !formData.classTeacher}
              sx={{ borderRadius: 3, px: 3, width: { xs: '100%', sm: 'auto' } }}
            >
              {editingSlot ? 'Update Permanently' : 'Create Slot'}
            </Button>
          </Stack>
        </DialogActions>
      </Dialog>

      <AssignFacultyDialog
        open={isAssignDialogOpen}
        onClose={() => setIsAssignDialogOpen(false)}
        dropSlot={dropSlot}
        faculty={draggedFaculty}
        onNotify={(message, severity) => setSnackbar({ message, severity })}
      />

      <Dialog aria-labelledby="dialog-title-3" open={Boolean(selectedFacultyDetails)} onClose={() => setSelectedFacultyDetails(null)} fullWidth maxWidth="xs">
        <DialogTitle id="dialog-title-3" sx={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <User size={24} />
          Faculty Details
        </DialogTitle>
        <DialogContent dividers sx={{ minWidth: { xs: 260, sm: 320 } }}>
          {selectedFacultyDetails && (() => {
            const matchedFaculty = facultyList.find(f => f.email === selectedFacultyDetails.faculty || f.full_name === selectedFacultyDetails.faculty);
            return (
              <Stack spacing={2.5} sx={{ py: 1 }}>
                <Box>
                  <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>Instructor Name / Email</Typography>
                  <Typography variant="body1" fontWeight={600} sx={{ mt: 0.5 }}>{selectedFacultyDetails.faculty}</Typography>
                </Box>
                <Box>
                  <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>Assigned Course</Typography>
                  <Typography variant="body1" fontWeight={600} sx={{ mt: 0.5, display: 'flex', alignItems: 'center', gap: 1 }}>
                    {selectedFacultyDetails.name}
                    <Chip size="small" label={selectedFacultyDetails.code} sx={{ fontWeight: 700, borderRadius: 2 }} color="primary" variant="outlined" />
                  </Typography>
                </Box>
                {matchedFaculty && (
                  <>
                    {matchedFaculty.full_name && (
                      <Box>
                        <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>Full Name</Typography>
                        <Typography variant="body1" fontWeight={600} sx={{ mt: 0.5 }}>{matchedFaculty.full_name}</Typography>
                      </Box>
                    )}
                    {matchedFaculty.department_id && (
                      <Box>
                        <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>Department</Typography>
                        <Typography variant="body1" fontWeight={600} sx={{ mt: 0.5 }}>{matchedFaculty.department_id}</Typography>
                      </Box>
                    )}
                    {matchedFaculty.designation && (
                      <Box>
                        <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>Designation</Typography>
                        <Typography variant="body1" fontWeight={600} sx={{ mt: 0.5 }}>{matchedFaculty.designation}</Typography>
                      </Box>
                    )}
                  </>
                )}
              </Stack>
            );
          })()}
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setSelectedFacultyDetails(null)} variant="outlined">
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {draggedFaculty && (
        <Box
          ref={dragOverlayRef}
          sx={{
            position: 'fixed',
            top: 0,
            left: 0,
            pointerEvents: 'none',
            zIndex: 9999,
            willChange: 'transform',
            backfaceVisibility: 'hidden',
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            p: 1.5,
            bgcolor: 'background.paper',
            borderRadius: 3,
            border: `1px solid ${theme.palette.divider}`,
            boxShadow: '0 8px 30px rgba(0,0,0,0.12)',
            minWidth: 200,
          }}
        >
          <Box sx={{ p: 1, borderRadius: 2, bgcolor: alpha('#14B8A6', 0.1), color: '#0f766e', fontWeight: 800, fontSize: '0.75rem', minWidth: 44, textAlign: 'center' }}>
            {draggedFaculty.code}
          </Box>
          <Box>
            <Typography variant="body2" sx={{ fontWeight: 700, lineHeight: 1.2, mb: 0.5 }}>
              {draggedFaculty.name}
            </Typography>
            <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
              Instructor: {draggedFaculty.faculty}
            </Typography>
          </Box>
        </Box>
      )}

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

export default Timetable
