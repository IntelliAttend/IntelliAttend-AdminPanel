import {
  Box,
  Typography,
  Card,
  CircularProgress,
  Alert,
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
  Tabs,
  Tab,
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
  RefreshCw,
  LayoutGrid,
  List,
  BookOpen,
  Info,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
} from 'lucide-react'
import React, { useState, useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { motion, AnimatePresence } from 'framer-motion'

import { AdminService } from '../../../shared/lib/adminService'
import { useFaculty, type FacultyMember } from '../../faculty/hooks/useFaculty'
import { useClasses, type ClassData } from '../hooks/useClasses'
import { useSubjects } from '../hooks/useSubjects'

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

const YEAR_LABELS: Record<string, string> = {
  '2029': '2nd Year',
  '2028': '3rd Year',
  '2026': '4th Year',
}

const BATCH_YEAR_DISPLAY: Record<string, string> = {
  '2026': '4th Year (2026 Batch)',
  '2028': '3rd Year (2028 Batch)',
  '2029': '2nd Year (2029 Batch)',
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

const getSubjectShortName = (name: string, code: string) => {
  if (!name || name === 'N/A') return code;
  
  const customMap: Record<string, string> = {
    'Knowledge Representation and Reasoning': 'KRR',
    'Full Stack Development': 'FSD',
    'Big Data Analytics': 'BDA',
    'Scripting Languages': 'SL',
    'Software Engineering': 'SE',
    'Professional Skill Development-II': 'PSD-II',
    'Professional Skill Development': 'PSD',
    'Application Development-II': 'AD-II',
    'Application Development': 'AD',
    'IoT and Its Applications': 'IoT',
    'Big Data Analytics Lab': 'BDA Lab',
    'Full Stack Development Lab': 'FSD Lab',
    'Deep Learning': 'DL',
    'Natural Language Processing': 'NLP',
    'Natural Language Processing Lab': 'NLP Lab',
    'Cyber Security Essentials': 'CC',
    'Computer Vision': 'CV',
    'Cloud Computing': 'CLD',
    'Project Phase-I': 'Proj-I',
    'Project Phase- I Lab': 'Proj-I Lab',
    'Data Structures and Algorithms': 'DAA',
    'Design and Analysis of Algorithms': 'DAA',
    'Database Management Systems': 'DBMS',
    'Operating Systems': 'OS',
    'Computer Networks': 'CN',
    'Theory of Computation': 'TOC',
    'Compiler Design': 'CD',
    'Digital Logic Design': 'DLD',
    'Discrete Mathematics': 'DM',
    'Linear Algebra': 'LA',
    'Probability and Statistics': 'PS',
    'Machine Learning': 'ML',
    'Artificial Intelligence': 'AI',
    'Data Mining': 'DM',
    'Data Warehousing': 'DW',
    'Web Technologies': 'WT',
    'Object Oriented Programming': 'OOP',
    'Tutorial': 'TUT',
    'Library': 'LIB',
    'Professional Communication Skills': 'PCS',
    'Environmental Science': 'EVS',
    'Engineering Ethics': 'EE',
    'Mathematics – I': 'M-I',
    'Mathematics – II': 'M-II',
    'Applied Physics': 'AP',
    'Engineering Chemistry': 'EC',
    'English': 'ENG',
    'Professional English': 'PE',
    'Technical Writing': 'TW',
    'Computer Organization and Architecture': 'COA',
    'Microprocessors and Microcontrollers': 'MPMC',
    'Digital Signal Processing': 'DSP',
    'VLSI Design': 'VLSI',
    'Embedded Systems': 'ES',
    'Internet of Things': 'IoT',
    'Cyber Security': 'CS',
    'Information Security': 'IS',
    'Cryptography': 'CRYPT',
    'Network Security': 'NS',
    'Software Testing': 'ST',
    'Software Project Management': 'SPM',
    'Data Science': 'DS',
    'Big Data': 'BD',
    'Cloud Computing Lab': 'CLD Lab',
    'Deep Learning Lab': 'DL Lab',
    'Machine Learning Lab': 'ML Lab',
    'Computer Vision Lab': 'CV Lab',
    'Data Structures Lab': 'DSA Lab',
    'Programming Lab': 'PROG Lab',
  }
  
  const matched = Object.keys(customMap).find(k => k.toLowerCase() === name.toLowerCase().trim());
  if (matched) return customMap[matched];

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

const Timetable: React.FC = () => {
  const theme = useTheme()
  const [fullMatrixOpen, setFullMatrixOpen] = useState(false)
  const { classes, loading, error, refetch } = useClasses()
  const { subjects, loading: subjectsLoading } = useSubjects()
  const { faculty: facultyList = [], loading: facultyLoading } = useFaculty()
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
  const [isConfirmPermanentOpen, setIsConfirmPermanentOpen] = useState(false)
  const [selectedFacultyDetails, setSelectedFacultyDetails] = useState<any>(null)
  const [slideDirection, setSlideDirection] = useState<'left' | 'right'>('left')

  const handleNextSection = () => {
    const currentIndex = sections.indexOf(selectedSec)
    if (currentIndex < sections.length - 1 && currentIndex !== -1) {
      setSlideDirection('left')
      setSelectedSec(sections[currentIndex + 1])
    }
  }

  const handlePrevSection = () => {
    const currentIndex = sections.indexOf(selectedSec)
    if (currentIndex > 0) {
      setSlideDirection('right')
      setSelectedSec(sections[currentIndex - 1])
    }
  }

  const isWheeling = useRef(false)

  const handleWheel = (e: React.WheelEvent) => {
    if (isWheeling.current) return;
    
    // Check if the scroll is primarily horizontal and significant
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 20) {
      isWheeling.current = true;
      if (e.deltaX > 0) {
        handleNextSection();
      } else {
        handlePrevSection();
      }
      
      // Cooldown to prevent rapid triggering from a single trackpad swipe
      setTimeout(() => {
        isWheeling.current = false;
      }, 600); 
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
  const [isConfirmTodayOpen, setIsConfirmTodayOpen] = useState(false)

  // Slot Definitions / Blueprint State
  const [slotDefinitions, setSlotDefinitions] = useState<SlotDef[]>([])
  const [slotDefsLoading, setSlotDefsLoading] = useState(true)

  // Views & Filters
  const [currentTab, setCurrentTab] = useState<'weekly' | 'list'>('weekly')
  const [selectedDept, setSelectedDept] = useState<string>('')
  const [selectedYear, setSelectedYear] = useState<string>('')
  const [selectedSec, setSelectedSec] = useState<string>('')

  const [formData, setFormData] = useState<Partial<ClassData>>({
    subjectName: '',
    subjectCode: '',
    department: 'CSE',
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
  const departments = React.useMemo(() => {
    const depts = new Set<string>()
    classes.forEach((c) => {
      if (c.department && c.department !== 'N/A') depts.add(c.department)
    })
    return Array.from(depts).sort()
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
        const matching = filteredClasses.filter((c) => {
          if (c.dayOfWeek !== day) return false
          if (c.slotDefId && col.slotDefId && c.slotDefId === col.slotDefId) return true
          return c.startTime <= col.startTime && c.endTime >= col.endTime
        })

        if (matching.length === 0) {
          dayPlan.push({ type: 'single', colIdx, col })
          continue
        }

        // Detect multi-hour lab group: consecutive slot columns with same subject
        let labSpan = 1
        const firstSubj = matching[0].subjectCode || matching[0].subjectName
        if (matching[0].slotType === 'lab') {
          for (let next = colIdx + 1; next < gridColumns.length; next++) {
            const nextCol = gridColumns[next]
            if (nextCol.type === 'break') break
            const nextMatch = filteredClasses.find((c) => {
              if (c.dayOfWeek !== day) return false
              if (c.slotDefId && nextCol.slotDefId && c.slotDefId === nextCol.slotDefId) return true
              return c.startTime <= nextCol.startTime && c.endTime >= nextCol.endTime
            })
            if (nextMatch && nextMatch.slotType === 'lab' &&
                (nextMatch.subjectCode || nextMatch.subjectName) === firstSubj) {
              labSpan++
            } else {
              break
            }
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
    const mapping = new Map<string, { code: string; name: string; faculty: string }>()
    filteredClasses.forEach((c) => {
      if (c.subjectCode && c.classTeacher) {
        if (!mapping.has(c.subjectCode)) {
          mapping.set(c.subjectCode, {
            code: c.subjectCode,
            name: c.subjectName,
            faculty: c.classTeacher,
          })
        }
      }
    })
    return Array.from(mapping.values())
  }, [filteredClasses])

  const handleOpen = (slot?: ClassData) => {
    if (slot) {
      setEditingSlot(slot)
      setFormData(slot)
    } else {
      setEditingSlot(null)
      setFormData({
        subjectName: '',
        subjectCode: '',
        department: selectedDept !== 'All' ? selectedDept : 'CSE',
        section: selectedSec !== 'All' ? selectedSec : 'A',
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
      department: selectedDept !== 'All' ? selectedDept : 'CSE',
      section: selectedSec !== 'All' ? selectedSec : 'A',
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

  const queryClient = useQueryClient();

  const handleAssignDrop = async (isPermanent: boolean) => {
    setIsAssignDialogOpen(false)
    if (!dropSlot?.slot || !draggedFaculty) return

    try {
      if (isPermanent) {
        const payload = {
          ...dropSlot.slot,
          classTeacher: draggedFaculty.faculty,
          subjectCode: draggedFaculty.code,
          subjectName: draggedFaculty.name,
          faculty_emails: [draggedFaculty.faculty],
          classroom_id: dropSlot.slot.room,
          section_id: `${dropSlot.slot.department}-${dropSlot.slot.section}`,
        }
        await AdminService.updateTimetableSlot(dropSlot.slot.id, payload)
        
        // Optimistic update for mock data
        queryClient.setQueryData(['admin', 'classes'], (oldData: any) => {
          if (!oldData) return oldData;
          return oldData.map((cls: ClassData) => 
            cls.id === dropSlot.slot!.id ? { ...cls, classTeacher: draggedFaculty.faculty, subjectCode: draggedFaculty.code, subjectName: draggedFaculty.name } : cls
          );
        });

        setSnackbar({ message: 'Faculty and class assigned permanently', severity: 'success' })
      } else {
        const todayStr = new Date().toLocaleDateString('en-CA')
        await AdminService.overrideTimetableSlot(
          dropSlot.slot.id,
          todayStr,
          draggedFaculty.faculty,
          dropSlot.slot.room,
          draggedFaculty.code,
          draggedFaculty.name
        )
        
        // Optimistic update for override
        queryClient.setQueryData(['admin', 'classes'], (oldData: any) => {
          if (!oldData) return oldData;
          return oldData.map((cls: ClassData) => 
            cls.id === dropSlot.slot!.id ? { 
              ...cls, 
              overrideFacultyName: draggedFaculty.faculty,
              overrideSubjectCode: draggedFaculty.code,
              overrideSubjectName: draggedFaculty.name
            } : cls
          );
        });

        setSnackbar({ message: 'Faculty assigned for today only', severity: 'success' })
      }
      // Removed refetch() to prevent overwriting optimistic updates with stateless mock data
    } catch (err) {
      console.error('Failed to assign faculty:', err)
      setSnackbar({ message: 'Failed to assign faculty', severity: 'error' })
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
          {params.row.department} / {params.row.section}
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
            <IconButton size="small" onClick={() => handleOpen(params.row as ClassData)}>
              <Edit size={18} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Delete">
            <IconButton size="small" color="error" onClick={() => handleDelete(params.row.id)}>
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
    <Box sx={{ pb: 2 }}>
      {/* Control Bar: Tabs & Filters */}
      <Box sx={{ mb: 3 }}>
        <Box sx={{ 
          p: { xs: 2, sm: 2.5 }, 
          borderRadius: 4, 
          bgcolor: 'background.paper', 
          boxShadow: '0 4px 20px rgba(0,0,0,0.03)',
          border: '1px solid',
          borderColor: 'divider',
          display: 'flex',
          flexDirection: { xs: 'column', lg: 'row' },
          alignItems: { xs: 'stretch', lg: 'center' },
          justifyContent: 'space-between',
          gap: 2
        }}>
          {/* Tabs: Weekly Matrix vs Batch List */}
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 2 }}>
            <Tabs
              value={currentTab}
              onChange={(_, val) => setCurrentTab(val)}
              variant="scrollable"
              scrollButtons="auto"
              allowScrollButtonsMobile
              sx={{
                minHeight: 44,
                '& .MuiTabs-indicator': { height: 3, borderRadius: '3px 3px 0 0' },
              }}
            >
              <Tab
                value="weekly"
                label={
                  <Stack direction="row" spacing={1} alignItems="center">
                    <LayoutGrid size={18} />
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, letterSpacing: 0.5 }}>
                      WEEKLY MATRIX
                    </Typography>
                  </Stack>
                }
                sx={{ minHeight: 44, px: 2.5, color: 'text.secondary', '&.Mui-selected': { color: '#14B8A6' } }}
              />
              <Tab
                value="list"
                label={
                  <Stack direction="row" spacing={1} alignItems="center">
                    <List size={18} />
                    <Typography variant="subtitle2" sx={{ fontWeight: 700, letterSpacing: 0.5 }}>
                      BATCH LIST
                    </Typography>
                  </Stack>
                }
                sx={{ minHeight: 44, px: 2.5, color: 'text.secondary', '&.Mui-selected': { color: '#14B8A6' } }}
              />
            </Tabs>
          </Box>

          {/* Filters & Actions */}
          <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: { xs: 'stretch', sm: 'center' }, gap: 2, flexWrap: 'wrap' }}>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, flexGrow: 1 }}>
              <TextField
                select
                size="small"
                label="Department"
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                sx={{ minWidth: { xs: '100%', sm: 140 }, flex: { xs: '1 1 100%', sm: '0 0 auto' }, '& .MuiOutlinedInput-root': { borderRadius: 2.5, bgcolor: 'background.paper' } }}
              >
                <MenuItem value="" disabled>Select Department</MenuItem>
                {departments.map((dept) => (
                  <MenuItem key={dept} value={dept}>{dept}</MenuItem>
                ))}
              </TextField>

              <TextField
                select
                size="small"
                label="Year"
                value={selectedYear}
                onChange={(e) => {
                  setSelectedYear(e.target.value)
                  setSelectedSec('')
                }}
                sx={{ minWidth: { xs: '48%', sm: 160 }, flex: { xs: '1 1 45%', sm: '0 0 auto' }, '& .MuiOutlinedInput-root': { borderRadius: 2.5, bgcolor: 'background.paper' } }}
              >
                <MenuItem value="" disabled>Select Year</MenuItem>
                {years.map((year) => (
                  <MenuItem key={year} value={year}>
                    {BATCH_YEAR_DISPLAY[year] || `${year} Batch`}
                  </MenuItem>
                ))}
              </TextField>

              <TextField
                select
                size="small"
                label="Section"
                value={selectedSec}
                onChange={(e) => setSelectedSec(e.target.value)}
                sx={{ minWidth: { xs: '48%', sm: 110 }, flex: { xs: '1 1 45%', sm: '0 0 auto' }, '& .MuiOutlinedInput-root': { borderRadius: 2.5, bgcolor: 'background.paper' } }}
              >
                <MenuItem value="" disabled>Select Section</MenuItem>
                {sections.map((sec) => (
                  <MenuItem key={sec} value={sec}>{sec}</MenuItem>
                ))}
              </TextField>
            </Box>

            <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="flex-end">
              <Tooltip title="Refresh data">
                <IconButton
                  onClick={() => refetch()}
                  sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2.5, p: 1 }}
                >
                  <RefreshCw size={18} />
                </IconButton>
              </Tooltip>
              <Button
                variant="contained"
                startIcon={<Plus size={18} />}
                onClick={() => handleOpen()}
                sx={{
                  borderRadius: 2.5,
                  px: 2.5,
                  py: 1,
                  fontWeight: 700,
                  boxShadow: '0 4px 14px rgba(20, 184, 166, 0.25)',
                  textTransform: 'none',
                  whiteSpace: 'nowrap'
                }}
              >
                Add Slot
              </Button>
            </Stack>
          </Box>
        </Box>
      </Box>

      {/* Main Content Area */}
      {currentTab === 'weekly' ? (
        hasSpecificFilter ? (
          filteredClasses.length > 0 || gridColumns.length > 0 ? (
            <Box>
              <Grid container spacing={3}>
                <Grid size={{ xs: 12, lg: 8.5, xl: 9 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', mb: 1.5 }}>
                  <Box sx={{ display: 'inline-flex', alignItems: 'center', bgcolor: 'background.paper', border: `1px solid ${theme.palette.divider}`, borderRadius: 10, p: 0.5, boxShadow: '0 2px 12px rgba(0,0,0,0.03)' }}>
                    <IconButton 
                      onClick={handlePrevSection} 
                      disabled={sections.filter(s => s !== 'All').indexOf(selectedSec) <= 0}
                      size="small"
                      sx={{ bgcolor: 'transparent', '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main' } }}
                    >
                      <ChevronLeft size={20} />
                    </IconButton>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, mx: 2, minWidth: 100, textAlign: 'center', color: 'text.primary', letterSpacing: 1 }}>
                      SECTION {selectedSec}
                    </Typography>
                    <IconButton 
                      onClick={handleNextSection} 
                      disabled={sections.filter(s => s !== 'All').indexOf(selectedSec) >= sections.filter(s => s !== 'All').length - 1}
                      size="small"
                      sx={{ bgcolor: 'transparent', '&:hover': { bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main' } }}
                    >
                      <ChevronRight size={20} />
                    </IconButton>
                  </Box>
              </Box>
            <AnimatePresence mode="wait" initial={false} custom={slideDirection}>
              <motion.div
                key={selectedSec}
                custom={slideDirection}
                initial={(dir: 'left' | 'right') => ({
                  opacity: 0,
                  x: dir === 'left' ? 30 : -30,
                })}
                animate={{ opacity: 1, x: 0 }}
                exit={(dir: 'left' | 'right') => ({
                  opacity: 0,
                  x: dir === 'left' ? -30 : 30,
                  transition: { duration: 0.15 },
                })}
                transition={{ type: 'tween', duration: 0.2, ease: 'easeOut' }}
              >
                {/* Fullscreen Action */}
                <Box sx={{ display: 'flex', justifyContent: 'flex-end', mb: 1.5, px: 0.5 }}>
                  <Button
                    size="small"
                    variant="contained"
                    color="primary"
                    onClick={() => setFullMatrixOpen(true)}
                    startIcon={<Maximize2 size={14} />}
                    sx={{ borderRadius: 2, fontSize: '0.75rem', py: 0.4, px: 1.5, textTransform: 'none', fontWeight: 700, boxShadow: '0 4px 12px rgba(20, 184, 166, 0.25)' }}
                  >
                    Full Screen View
                  </Button>
                </Box>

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
                          width: 100,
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
                              ...(isLabGroup && {
                                bgcolor: '#f7fee7',
                                border: `1px solid #84cc16`,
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
                                    {getSubjectShortName(effectiveSubjectName, effectiveSubjectCode)}
                                  </Typography>
                                  {isLabGroup && (
                                    <Typography
                                      variant="caption"
                                      sx={{ display: 'block', color: '#84cc16', fontWeight: 700, fontSize: '0.7rem', mt: 0.3 }}
                                    >
                                      {entry.span}h Lab
                                    </Typography>
                                  )}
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
            </Grid>
            
            {/* Teaching Faculty Legend */}
            {courseMapping.length > 0 && (
              <Grid size={{ xs: 12, lg: 3.5, xl: 3 }}>
                <Box sx={{ 
                  p: 2.5, 
                  borderRadius: 4, 
                  bgcolor: alpha(theme.palette.divider, 0.03), 
                  border: `1px solid ${theme.palette.divider}`, 
                  display: 'flex', 
                  flexDirection: 'column',
                  position: { lg: 'sticky' },
                  top: { lg: 85 },
                  maxHeight: { xs: 450, lg: 'calc(100vh - 120px)' },
                  boxShadow: '0 4px 20px rgba(0,0,0,0.02)'
                }}>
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
                      pr: 0.5,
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
                            {course.code}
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
              </Grid>
            )}
            </Grid>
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
        )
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
      <Dialog
        open={detailOpen}
        onClose={handleDetailClose}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 4, p: 1 } }}
      >
        {selectedSlot && (
          <>
            <DialogTitle sx={{ pb: 1, display: 'flex', alignItems: 'center', gap: 1.5 }}>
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
                  {selectedSlot.department} - Section {selectedSlot.section}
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
                  <Grid size={6}>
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

                  <Grid size={6}>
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
                          {(selectedSlot.overrideFacultyName || selectedSlot.overrideFacultyId).charAt(0).toUpperCase()}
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
      <Dialog
        open={open}
        onClose={handleClose}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 4 } }}
      >
        <DialogTitle sx={{ fontWeight: 800, px: 3, pt: 3 }}>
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
              getOptionLabel={(option) =>
                option.full_name ? `${option.full_name} (${option.email})` : option.email
              }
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
                const initials = (option.full_name || option.email || 'F').charAt(0).toUpperCase()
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
                        {option.full_name || option.email}
                      </Typography>
                      <Typography
                        variant="caption"
                        sx={{ color: 'text.secondary', fontWeight: 500, mt: 0.5 }}
                      >
                        {option.designation || 'Primary Instructor'}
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
                const initials = (selectedFaculty?.full_name || formData.classTeacher || 'F')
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
                        {selectedFaculty?.full_name || formData.classTeacher}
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
                label="Department"
                value={formData.department}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                sx={{ '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
              />
            </Stack>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ p: 3, display: 'flex', justifyContent: 'space-between', width: '100%' }}>
          <Button onClick={handleClose} color="inherit" sx={{ borderRadius: 3 }}>
            Cancel
          </Button>
          <Stack direction="row" spacing={1.5}>
            {editingSlot && (
              <Button
                onClick={handleSaveOverride}
                variant="outlined"
                color="secondary"
                disabled={!formData.subjectName || !formData.room || !formData.classTeacher}
                sx={{ borderRadius: 3, px: 2, borderColor: 'secondary.main', borderWidth: 1.5, '&:hover': { borderWidth: 1.5 } }}
              >
                Update for Today Only
              </Button>
            )}
            <Button
              onClick={handleSave}
              variant="contained"
              disabled={!formData.subjectName || !formData.room || !formData.classTeacher}
              sx={{ borderRadius: 3, px: 3 }}
            >
              {editingSlot ? 'Update Permanently' : 'Create Slot'}
            </Button>
          </Stack>
        </DialogActions>
      </Dialog>

      <Dialog open={isAssignDialogOpen} onClose={() => setIsAssignDialogOpen(false)}>
        <DialogTitle sx={{ fontWeight: 800 }}>Assign Faculty</DialogTitle>
        <DialogContent dividers>
          <Typography>
            Do you want to assign <strong>{draggedFaculty?.faculty}</strong> to this class ({dropSlot?.slot ? dropSlot.slot.subjectName : 'New Slot'}) for today only, or permanently?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => { setIsAssignDialogOpen(false); setIsConfirmTodayOpen(true); }} variant="outlined" color="primary">
            Today Only
          </Button>
          <Button onClick={() => { setIsAssignDialogOpen(false); setIsConfirmPermanentOpen(true); }} variant="contained" color="primary">
            Permanently
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={isConfirmTodayOpen} onClose={() => setIsConfirmTodayOpen(false)}>
        <DialogTitle sx={{ fontWeight: 800 }}>Confirm Ad-Hoc Assignment</DialogTitle>
        <DialogContent dividers>
          <Typography>
            Are you sure you want to assign <strong>{draggedFaculty?.faculty || dropSlot?.slot?.classTeacher}</strong> to this class ({dropSlot?.slot ? dropSlot.slot.subjectName : 'New Slot'}) for <strong>today only</strong>?
            This will only affect the schedule for the current date.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setIsConfirmTodayOpen(false)} color="inherit">
            Cancel
          </Button>
          <Button onClick={() => {
            setIsConfirmTodayOpen(false);
            handleAssignDrop(false);
          }} variant="contained" color="primary">
            Yes, Assign for Today
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={isConfirmPermanentOpen} onClose={() => setIsConfirmPermanentOpen(false)}>
        <DialogTitle sx={{ fontWeight: 800 }}>Confirm Permanent Assignment</DialogTitle>
        <DialogContent dividers>
          <Typography>
            Are you absolutely sure you want to permanently assign <strong>{draggedFaculty?.faculty || dropSlot?.slot?.classTeacher}</strong> to this class ({dropSlot?.slot ? dropSlot.slot.subjectName : 'New Slot'})?
            This will update the core timetable blueprint for all future weeks.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setIsConfirmPermanentOpen(false)} color="inherit">
            Cancel
          </Button>
          <Button onClick={() => {
            setIsConfirmPermanentOpen(false);
            handleAssignDrop(true);
          }} variant="contained" color="error">
            Yes, Assign Permanently
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(selectedFacultyDetails)} onClose={() => setSelectedFacultyDetails(null)}>
        <DialogTitle sx={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <User size={24} />
          Faculty Details
        </DialogTitle>
        <DialogContent dividers sx={{ minWidth: 320 }}>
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

      {/* Full Screen Matrix Dialog */}
      <Dialog
        fullScreen
        open={fullMatrixOpen}
        onClose={() => setFullMatrixOpen(false)}
        PaperProps={{ sx: { bgcolor: 'background.default', m: 0, width: '100vw', height: '100vh', maxWidth: 'none', maxHeight: 'none', borderRadius: 0 } }}
      >
        <Box sx={{ px: 2.5, py: 1.25, display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'background.paper', flexShrink: 0 }}>
          <Stack direction="row" spacing={1.5} alignItems="center">
            <Typography variant="h6" sx={{ fontWeight: 800 }}>
              Full Weekly Timetable — Section {selectedSec}
            </Typography>
            <Chip label={`${selectedDept} (${selectedYear} Batch)`} size="small" color="primary" sx={{ fontWeight: 700 }} />
          </Stack>
          <IconButton onClick={() => setFullMatrixOpen(false)} aria-label="Close full screen view">
            <X size={24} />
          </IconButton>
        </Box>
        <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', width: '100%', height: 'calc(100vh - 54px)', overflow: 'hidden', p: 0 }}>
          <TableContainer component={Paper} sx={{ borderRadius: 0, border: 'none', flex: 1, width: '100%', height: '100%', display: 'flex', flexDirection: 'column' }}>
            <Table sx={{ borderCollapse: 'collapse', width: '100%', height: '100%', tableLayout: 'fixed' }}>
              <TableHead>
                <TableRow sx={{ height: '40px' }}>
                  <TableCell align="center" sx={{ fontWeight: 800, bgcolor: alpha(theme.palette.divider, 0.05), borderRight: `2px solid ${theme.palette.divider}`, width: '80px', p: 0.5 }}>
                    DAY / HR
                  </TableCell>
                  {gridColumns.map((col, idx) => (
                    <TableCell key={idx} align="center" sx={{ fontWeight: 800, bgcolor: alpha(theme.palette.divider, 0.05), borderRight: `1px solid ${theme.palette.divider}`, p: 0.5 }}>
                      <Typography variant="caption" sx={{ fontWeight: 800, display: 'block', color: '#14B8A6', fontSize: '0.75rem' }}>
                        {col.label}
                      </Typography>
                      <Typography variant="caption" sx={{ fontWeight: 700, fontSize: '0.68rem', color: 'text.secondary', display: 'block' }}>
                        {col.timeRange}
                      </Typography>
                    </TableCell>
                  ))}
                </TableRow>
              </TableHead>
              <TableBody sx={{ flex: 1 }}>
                {DAYS_LIST.map((day, dayIdx) => (
                  <TableRow key={day} sx={{ height: 'calc((100vh - 95px) / 6)' }}>
                    <TableCell align="center" sx={{ fontWeight: 800, bgcolor: alpha(theme.palette.divider, 0.03), borderRight: `2px solid ${theme.palette.divider}`, width: '80px', p: 0.5, fontSize: '0.8rem' }}>
                      {DAYS_SHORT[day as keyof typeof DAYS_SHORT] || day.substring(0, 3).toUpperCase()}
                    </TableCell>
                    {(renderPlan[day] || []).map((entry) => {
                      if (entry.type === 'break') {
                        if (dayIdx === 0) {
                          return (
                            <TableCell key={`fs-break-${entry.colIdx}`} rowSpan={6} align="center" sx={{ fontWeight: 800, bgcolor: alpha(theme.palette.divider, 0.04), border: `1px solid ${theme.palette.divider}`, writingMode: 'vertical-rl', letterSpacing: '0.3em', color: 'text.secondary', p: 0.5, fontSize: '0.8rem' }}>
                              {entry.col?.label?.toUpperCase() || 'BREAK'}
                            </TableCell>
                          );
                        }
                        return null;
                      }
                      if (entry.type === 'lab-skip') return null;
                      const slot = entry.slot || null;
                      const isLabGroup = entry.type === 'lab-start' && (entry.span || 1) > 1;
                      return (
                        <TableCell key={`fs-cell-${entry.colIdx}`} align="center" colSpan={isLabGroup ? entry.span : 1} sx={{ p: 0.75, borderRight: `1px solid ${theme.palette.divider}`, borderBottom: `1px solid ${theme.palette.divider}`, verticalAlign: 'middle' }}>
                          {slot ? (
                            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
                              <Typography variant="subtitle2" sx={{ fontWeight: 800, color: isLabGroup ? '#84cc16' : '#14B8A6', fontSize: '0.85rem', lineHeight: 1.2 }}>
                                {getSubjectShortName(slot.overrideSubjectName || slot.subjectName, slot.overrideSubjectCode || slot.subjectCode)}
                              </Typography>
                              <Typography variant="caption" sx={{ fontSize: '0.68rem', color: 'text.secondary', fontWeight: 600, mt: 0.3 }}>
                                R: {slot.room || 'N/A'}
                              </Typography>
                            </Box>
                          ) : (
                            <Typography variant="caption" color="text.disabled" sx={{ opacity: 0.4 }}>-</Typography>
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        </Box>
      </Dialog>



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
