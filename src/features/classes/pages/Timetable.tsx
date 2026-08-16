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
} from 'lucide-react'
import React, { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'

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

  // Slot Definitions / Blueprint State
  const [slotDefinitions, setSlotDefinitions] = useState<SlotDef[]>([])
  const [slotDefsLoading, setSlotDefsLoading] = useState(true)

  // Views & Filters
  const [currentTab, setCurrentTab] = useState<'weekly' | 'list'>('weekly')
  const [selectedDept, setSelectedDept] = useState<string>('All')
  const [selectedYear, setSelectedYear] = useState<string>('All')
  const [selectedSec, setSelectedSec] = useState<string>('All')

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

  // Automatically default to the first valid department and section once classes load
  useEffect(() => {
    if (classes.length > 0 && selectedDept === 'All' && selectedSec === 'All') {
      const firstWithDept = classes.find(
        (c) => c.department && c.department !== 'N/A' && c.section && c.section !== 'N/A',
      )
      if (firstWithDept) {
        setSelectedDept(firstWithDept.department)
        setSelectedSec(firstWithDept.section)
      }
    }
  }, [classes, selectedDept, selectedSec])

  // Unique departments from classes
  const departments = React.useMemo(() => {
    const depts = new Set<string>()
    classes.forEach((c) => {
      if (c.department && c.department !== 'N/A') depts.add(c.department)
    })
    return ['All', ...Array.from(depts)].sort()
  }, [classes])

  // Unique years from classes
  const years = React.useMemo(() => {
    const yearSet = new Set<string>()
    classes.forEach((c) => {
      if (c.year) yearSet.add(String(c.year))
    })
    return ['All', ...Array.from(yearSet).sort()]
  }, [classes])

  // Unique sections from classes — filtered by selected year
  const sections = React.useMemo(() => {
    const secMap = new Map<string, string>() // section letter -> display label
    classes.forEach((c) => {
      if (c.section && c.section !== 'N/A') {
        const yearMatch = selectedYear !== 'All' ? c.year === Number(selectedYear) : true
        if (yearMatch && !secMap.has(c.section)) {
          secMap.set(c.section, `Section ${c.section}`)
        }
      }
    })
    return ['All', ...Array.from(secMap.keys())].sort()
  }, [classes, selectedYear])

  // Filtered classes
  const filteredClasses = React.useMemo(() => {
    return classes.filter((c) => {
      const matchDept = selectedDept === 'All' || c.department === selectedDept
      const matchYear = selectedYear === 'All' || c.year === Number(selectedYear)
      const matchSec = selectedSec === 'All' || c.section === selectedSec
      return matchDept && matchYear && matchSec
    })
  }, [classes, selectedDept, selectedYear, selectedSec])

  // Construct table columns (from Slot Definitions blueprint, with fallback to class timings)
  const gridColumns = React.useMemo(() => {
    if (slotDefinitions.length > 0) {
      return slotDefinitions
        .map((s) => ({
          type: s.is_break ? ('break' as const) : ('slot' as const),
          label: s.period_name,
          timeRange: `${s.start} - ${s.end}`,
          slotDefId: s.id,
          startTime: s.start,
          endTime: s.end,
        }))
        .sort((a, b) => a.startTime.localeCompare(b.startTime))
    }

    // Fallback: extract unique slots from classes
    const uniqueSlots = new Set<string>()
    filteredClasses.forEach((c) => {
      if (c.startTime && c.endTime) {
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
        formData.room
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

  const hasSpecificFilter = selectedDept !== 'All' && selectedYear !== 'All' && selectedSec !== 'All'

  if (loading || slotDefsLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '80vh' }}>
        <CircularProgress />
      </Box>
    )
  }

  return (
    <Box sx={{ pb: 6 }}>
      {/* Header Section */}
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          mb: 4,
          gap: 2,
        }}
      >
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 800, mb: 1, letterSpacing: '-0.02em' }}>
            Timetable Management
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ maxWidth: 700 }}>
            Configure weekly schedules, room assignments, and faculty mapping. Changes trigger
            automatic manifest rebuilds for affected faculty.
          </Typography>
        </Box>
        <Stack direction="row" spacing={2} sx={{ alignSelf: { xs: 'stretch', sm: 'center' } }}>
          <Tooltip title="Refresh data">
            <IconButton
              onClick={() => refetch()}
              sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 3, p: 1.5 }}
            >
              <RefreshCw size={20} />
            </IconButton>
          </Tooltip>
          <Button
            variant="contained"
            startIcon={<Plus size={18} />}
            onClick={() => handleOpen()}
            sx={{
              borderRadius: 3,
              px: 4,
              py: 1.5,
              fontWeight: 700,
              boxShadow: '0 4px 14px rgba(0,0,0,0.1)',
            }}
          >
            Add Slot
          </Button>
        </Stack>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 4, borderRadius: 3 }}>
          Failed to load timetable: {error.message}
        </Alert>
      )}

      <Alert severity="info" icon={<Info size={20} />} sx={{ mb: 4, borderRadius: 3 }}>
        This weekly matrix is structured by the{' '}
        <Link
          to="/dashboard/infrastructure/slot-definitions"
          style={{
            fontWeight: 700,
            color: theme.palette.primary.main,
            textDecoration: 'underline',
          }}
        >
          Slot Definitions Blueprint
        </Link>
        . Managing periods, breaks, and hours there automatically shapes this grid.
      </Alert>

      {/* Section Info Banner */}
      {selectedDept !== 'All' && selectedYear !== 'All' && selectedSec !== 'All' && filteredClasses.length > 0 && (
        <Card sx={{ p: 3, mb: 3, borderRadius: 3, bgcolor: alpha(theme.palette.primary.main, 0.03), border: `1px solid ${alpha(theme.palette.primary.main, 0.1)}` }}>
          <Grid container spacing={2} alignItems="center">
            <Grid size={{ xs: 12, md: 4 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', mb: 0.5 }}>
                Department & Section
              </Typography>
              <Typography variant="h6" sx={{ fontWeight: 800, color: 'text.primary' }}>
                {selectedDept} — Section {selectedSec}
              </Typography>
            </Grid>
            <Grid size={{ xs: 6, md: 2 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', mb: 0.5 }}>
                Year
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                {YEAR_LABELS[selectedYear] || selectedYear}
              </Typography>
            </Grid>
            <Grid size={{ xs: 6, md: 2 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', mb: 0.5 }}>
                Semester
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                I-Sem
              </Typography>
            </Grid>
            <Grid size={{ xs: 6, md: 2 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', mb: 0.5 }}>
                Academic Year
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                2026-27
              </Typography>
            </Grid>
            <Grid size={{ xs: 6, md: 2 }}>
              <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: 0.5, display: 'block', mb: 0.5 }}>
                Total Slots
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>
                {filteredClasses.length} periods
              </Typography>
            </Grid>
          </Grid>
        </Card>
      )}

      {/* Control Bar: Tabs & Filters */}
      <Card sx={{ p: 2, mb: 4, borderRadius: 4, boxShadow: '0 2px 12px rgba(0,0,0,0.02)' }}>
        <Grid container spacing={2} alignItems="center" justifyContent="space-between">
          <Grid size={{ xs: 12, md: 'auto' }}>
            <Tabs
              value={currentTab}
              onChange={(_, val) => setCurrentTab(val)}
              sx={{
                minHeight: 44,
                '& .MuiTabs-indicator': { height: 3, borderRadius: '3px 3px 0 0' },
              }}
            >
              <Tab
                value="weekly"
                label={
                  <Stack direction="row" spacing={1} alignItems="center">
                    <LayoutGrid size={16} />
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      Weekly Matrix
                    </Typography>
                  </Stack>
                }
                sx={{ minHeight: 44, px: 3 }}
              />
              <Tab
                value="list"
                label={
                  <Stack direction="row" spacing={1} alignItems="center">
                    <List size={16} />
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      Batch List
                    </Typography>
                  </Stack>
                }
                sx={{ minHeight: 44, px: 3 }}
              />
            </Tabs>
          </Grid>

          <Grid size={{ xs: 12, md: 'auto' }}>
            <Stack direction="row" spacing={2} sx={{ width: '100%' }}>
              <TextField
                select
                size="small"
                label="Department"
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                sx={{ minWidth: 150, '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
              >
                {departments.map((dept) => (
                  <MenuItem key={dept} value={dept}>
                    {dept === 'All' ? 'All Departments' : dept}
                  </MenuItem>
                ))}
              </TextField>

              <TextField
                select
                size="small"
                label="Year"
                value={selectedYear}
                onChange={(e) => {
                  setSelectedYear(e.target.value)
                  setSelectedSec('All')
                }}
                sx={{ minWidth: 160, '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
              >
                <MenuItem value="All">All Years</MenuItem>
                {years.filter(y => y !== 'All').map((year) => (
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
                sx={{ minWidth: 130, '& .MuiOutlinedInput-root': { borderRadius: 3 } }}
              >
                {sections.map((sec) => (
                  <MenuItem key={sec} value={sec}>
                    {sec === 'All' ? 'All Sections' : sec}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>
          </Grid>
        </Grid>
      </Card>

      {/* Main Content Area */}
      {currentTab === 'weekly' ? (
        hasSpecificFilter ? (
          filteredClasses.length > 0 || gridColumns.length > 0 ? (
            <TableContainer
              component={Paper}
              sx={{
                borderRadius: 4,
                overflow: 'hidden',
                border: `1px solid ${theme.palette.divider}`,
                boxShadow: '0 4px 24px rgba(0,0,0,0.03)',
              }}
            >
              <Table sx={{ borderCollapse: 'collapse', minWidth: 800 }}>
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
                                color: 'primary.main',
                                mb: 0.5,
                              }}
                            >
                              {col.label}
                            </Typography>
                            <Typography
                              variant="body2"
                              sx={{ fontWeight: 700, fontFamily: 'monospace' }}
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
                                fontWeight: 700,
                                fontFamily: 'monospace',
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
                                  bgcolor: alpha(theme.palette.action.hover, 0.4),
                                  borderRight: `1px solid ${theme.palette.divider}`,
                                  borderBottom: `1px solid ${theme.palette.divider}`,
                                  writingMode: 'vertical-rl',
                                  textTransform: 'uppercase',
                                  letterSpacing: '0.3em',
                                  fontSize: '0.85rem',
                                  color: theme.palette.text.secondary,
                                  verticalAlign: 'middle',
                                  py: 4,
                                  userSelect: 'none',
                                }}
                              >
                                {entry.col?.label}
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
                              if (slot) {
                                handleDetailOpen(slot)
                              } else {
                                handleOpenWithPreFill(day, col)
                              }
                            }}
                            sx={{
                              cursor: 'pointer',
                              borderRight: `1px solid ${theme.palette.divider}`,
                              borderBottom: `1px solid ${theme.palette.divider}`,
                              p: 2,
                              height: 85,
                              transition: 'all 0.2s',
                              bgcolor: slot
                                ? alpha(theme.palette.primary.main, 0.01)
                                : 'transparent',
                              ...(isLabGroup && {
                                bgcolor: alpha(theme.palette.secondary.main, 0.04),
                                border: `2px solid ${alpha(theme.palette.secondary.main, 0.3)}`,
                                borderRadius: 1,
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
                              const facultyShort = slot.classTeacher
                                ? slot.classTeacher.replace(/@.*$/, '').replace(/[._]/g, ' ').replace(/\b\w/g, c => c.toUpperCase()).split(' ').map(w => w[0]).join('').substring(0, 3).toUpperCase()
                                : ''
                              return (
                                <Box>
                                  <Typography
                                    className="cell-subject"
                                    variant="subtitle2"
                                    sx={{
                                      fontWeight: 800,
                                      color: isLab ? 'secondary.main' : 'primary.main',
                                      fontSize: isLabGroup ? '1rem' : '0.9rem',
                                      letterSpacing: '0.03em',
                                      transition: 'transform 0.2s ease-in-out',
                                    }}
                                  >
                                    {getSubjectShortName(slot.subjectName, slot.subjectCode)}
                                  </Typography>
                                  {isLabGroup && (
                                    <Typography
                                      variant="caption"
                                      sx={{ display: 'block', color: 'secondary.main', fontWeight: 700, fontSize: '0.6rem', mt: 0.3 }}
                                    >
                                      {entry.span}h Lab
                                    </Typography>
                                  )}
                                  {slot.overrideFacultyId ? (
                                    <Chip
                                      size="small"
                                      label={`${facultyShort} • R: ${slot.overrideRoom || slot.room} (Sub)`}
                                      color="warning"
                                      sx={{
                                        mt: 0.5,
                                        height: 18,
                                        fontSize: '0.6rem',
                                        fontWeight: 700,
                                      }}
                                    />
                                  ) : (
                                    <Chip
                                      size="small"
                                      label={`${facultyShort}${slot.room && slot.room !== 'N/A' ? ` • R: ${slot.room}` : ''}`}
                                      color={isLab ? 'secondary' : 'default'}
                                      variant={isLab ? 'outlined' : 'filled'}
                                      sx={{
                                        mt: 0.5,
                                        height: 18,
                                        fontSize: '0.6rem',
                                        fontWeight: 600,
                                        ...(!isLab && {
                                          bgcolor: alpha(theme.palette.text.secondary, 0.05),
                                          color: 'text.secondary',
                                        })
                                      }}
                                    />
                                  )}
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
                  <Typography variant="body1" sx={{ fontWeight: 800 }}>
                    {selectedSlot.subjectName}
                  </Typography>
                  <Typography variant="body2" color="primary.main" sx={{ fontWeight: 700, mb: 1 }}>
                    {selectedSlot.subjectCode}
                  </Typography>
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
                  {selectedSlot.overrideFacultyId ? (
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

            <Stack direction="row" spacing={2}>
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

            <Stack direction="row" spacing={2}>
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

            <Stack direction="row" spacing={2}>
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
