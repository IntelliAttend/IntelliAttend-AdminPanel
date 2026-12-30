/**
 * Section Allotment board — one vertical box per section for the selected
 * class + academic year. Move a student by dragging their card onto any box,
 * or click the card then click the target box. Sections themselves are boxes
 * that can be added, edited and removed from here.
 */
import { type DragEvent as ReactDragEvent, useEffect, useMemo, useRef, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  MenuItem,
  Snackbar,
  Stack,
  TextField,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from '@mui/material'
import { ChevronLeft, ChevronRight, Plus, RefreshCw, Search } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { PageHeader } from '@features/platform/ui'
import { Reveal } from '@shared/components/Reveal'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import { useCreateSection, useDeleteSection, useSections, useUpdateSection, type SectionRecord } from '@hooks/useApi'
import {
  getActiveStudentDrag,
  parseStudentDrag,
  useAllotSection,
  type RosterStudent,
} from '../hooks/useSectionAllotment'
import SectionBox, { type SelectedStudent } from '../components/section-allotment/SectionBox'

const SECTION_ACCENTS = [
  '#0d9488', '#6366f1', '#f59e0b', '#ec4899', '#8b5cf6', '#0ea5e9', '#84cc16', '#ef4444',
]

export default function SectionAllotment() {
  const navigate = useNavigate()
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const headerBg = isDark ? alpha('#fff', 0.025) : '#f8fafc'
  const queryClient = useQueryClient()
  const boardRef = useRef<HTMLDivElement>(null)

  const { data: sections = [], isFetching: sectionsFetching, refetch: refetchSections } = useSections()
  const [selectedYear, setSelectedYear] = useState('')
  const [selectedClass, setSelectedClass] = useState('')
  const [search, setSearch] = useState('')
  const [draggedStudent, setDraggedStudent] = useState<RosterStudent | null>(null)
  const [selectedStudent, setSelectedStudent] = useState<SelectedStudent | null>(null)
  const [snack, setSnack] = useState<{ message: string; severity: 'success' | 'error' } | null>(null)

  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingSection, setEditingSection] = useState<SectionRecord | null>(null)
  const [formName, setFormName] = useState('')
  const [formCapacity, setFormCapacity] = useState('')
  const [formColor, setFormColor] = useState(SECTION_ACCENTS[0])
  const [deleteTarget, setDeleteTarget] = useState<SectionRecord | null>(null)

  const allotSection = useAllotSection()
  const createSection = useCreateSection()
  const updateSection = useUpdateSection()
  const deleteSection = useDeleteSection()
  const saving = createSection.isPending || updateSection.isPending
  const deleting = deleteSection.isPending
  const busy = allotSection.isPending

  const years = useMemo(
    () => Array.from(new Set(sections.map((section) => section.academic_year).filter(Boolean))).sort().reverse(),
    [sections],
  )
  const effectiveYear = selectedYear && years.includes(selectedYear) ? selectedYear : years[0] ?? ''
  const classes = useMemo(() => {
    const relevant = effectiveYear
      ? sections.filter((section) => section.academic_year === effectiveYear)
      : sections
    return Array.from(new Set(relevant.map((section) => section.class_level || 'Unspecified'))).sort()
  }, [sections, effectiveYear])
  const effectiveClass = selectedClass && classes.includes(selectedClass) ? selectedClass : classes[0] ?? ''
  const filteredSections = useMemo(
    () => sections
      .filter((section) =>
        section.academic_year === effectiveYear &&
        (section.class_level || 'Unspecified') === effectiveClass)
      .sort((a, b) => a.name.localeCompare(b.name)),
    [sections, effectiveYear, effectiveClass],
  )
  const totalStudents = filteredSections.reduce((sum, section) => sum + (section.roster_count ?? 0), 0)

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'sections'] })
    void queryClient.invalidateQueries({ queryKey: ['admin', 'students'] })
    void refetchSections()
  }

  const scrollBoard = (direction: number) =>
    boardRef.current?.scrollBy({ left: direction * 380, behavior: 'smooth' })

  useEffect(() => {
    if (!selectedStudent) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedStudent(null)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedStudent])

  const findNearestSectionAt = (
    clientX: number,
    clientY: number,
    excludeSectionId?: string | null,
  ): HTMLElement | null => {
    const board = boardRef.current
    if (!board) return null
    let best: { el: HTMLElement; dist: number } | null = null
    for (const el of Array.from(board.querySelectorAll<HTMLElement>('[data-section-id]'))) {
      if (el.dataset.sectionId === excludeSectionId) continue
      const rect = el.getBoundingClientRect()
      const dx = clientX < rect.left ? rect.left - clientX : clientX > rect.right ? clientX - rect.right : 0
      const dy = clientY < rect.top ? rect.top - clientY : clientY > rect.bottom ? clientY - rect.bottom : 0
      const dist = Math.hypot(dx, dy)
      if (!best || dist < best.dist) best = { el, dist }
    }
    return best && best.dist <= 48 ? best.el : null
  }

  // Auto-scroll the horizontal board while dragging near either edge so any
  // section box — including ones scrolled out of view — can be a drop target.
  const handleBoardDragOver = (event: ReactDragEvent<HTMLDivElement>) => {
    const live = getActiveStudentDrag()
    if (!live && !draggedStudent) return
    const board = boardRef.current
    if (!board) return
    const rect = board.getBoundingClientRect()
    const edge = 80
    if (event.clientX < rect.left + edge) board.scrollLeft -= 16
    else if (event.clientX > rect.right - edge) board.scrollLeft += 16
    // Forgiving drop zone: hovering in the gap/edge close to a box still accepts
    // the drop, and handleBoardDrop resolves the nearest box.
    const target = event.target as HTMLElement | null
    if (!target?.closest?.('[data-section-id]')) {
      const sourceSectionId = live?.sectionId ?? draggedStudent?.section_id ?? null
      const nearest = findNearestSectionAt(event.clientX, event.clientY, sourceSectionId)
      if (nearest) {
        event.preventDefault()
        event.dataTransfer.dropEffect = 'move'
      }
    }
  }

  const handleBoardDrop = (event: ReactDragEvent<HTMLDivElement>) => {
    if (event.defaultPrevented) return
    const target = event.target as HTMLElement | null
    if (target?.closest?.('[data-section-id]')) return
    const payload = parseStudentDrag(event.dataTransfer)
    if (!payload) return
    const nearest = findNearestSectionAt(event.clientX, event.clientY, payload.sectionId)
    const targetSectionId = nearest?.dataset.sectionId
    if (!targetSectionId) return
    event.preventDefault()
    void moveStudent(payload.studentId, targetSectionId, payload.name)
  }

  const toggleSelectStudent = (student: RosterStudent, sectionId: string) => {
    setSelectedStudent((current) => {
      if (current?.id === student.id) return null
      return {
        id: student.id,
        name: student.full_name || student.name,
        sectionId: student.section_id ?? sectionId,
      }
    })
  }

  const openAddSection = () => {
    setEditingSection(null)
    setFormName('')
    setFormCapacity('')
    setFormColor(SECTION_ACCENTS[filteredSections.length % SECTION_ACCENTS.length])
    setDialogOpen(true)
  }

  const openEditSection = (section: SectionRecord) => {
    const index = filteredSections.findIndex((item) => item.id === section.id)
    setEditingSection(section)
    setFormName(section.name)
    setFormCapacity(section.capacity != null ? String(section.capacity) : '')
    setFormColor(section.color || SECTION_ACCENTS[Math.max(0, index) % SECTION_ACCENTS.length])
    setDialogOpen(true)
  }

  const saveSection = async () => {
    const name = formName.trim()
    if (!name) return
    const capacity = formCapacity.trim() === '' ? undefined : Number(formCapacity)
    if (capacity !== undefined && (!Number.isFinite(capacity) || capacity < 0)) {
      setSnack({ message: 'Capacity must be a positive number.', severity: 'error' })
      return
    }
    try {
      if (editingSection) {
        await updateSection.mutateAsync({
          id: editingSection.id,
          name,
          color: formColor,
          ...(capacity !== undefined ? { capacity } : {}),
        })
        setSnack({ message: `Section ${name} updated.`, severity: 'success' })
      } else {
        const template = filteredSections[0]
        await createSection.mutateAsync({
          name,
          // Internal legacy column only — schools have no semester concept in
          // this UI; inherit the school's existing term label (e.g. Term 1).
          semester: template?.semester ?? 'Term 1',
          academic_year: effectiveYear,
          ...(effectiveClass && effectiveClass !== 'Unspecified' ? { class_level: effectiveClass } : {}),
          ...(template?.program_id ? { program_id: template.program_id } : {}),
          ...(template?.term_id ? { term_id: template.term_id } : {}),
          ...(capacity !== undefined ? { capacity } : {}),
          color: formColor,
        })
        setSnack({ message: `Section ${name} created.`, severity: 'success' })
        window.setTimeout(() => {
          boardRef.current?.scrollTo({ left: boardRef.current.scrollWidth, behavior: 'smooth' })
        }, 350)
      }
      setDialogOpen(false)
    } catch (error) {
      setSnack({ message: apiErrorDetail(error, 'Could not save the section.'), severity: 'error' })
    }
  }

  const confirmDeleteSection = async () => {
    if (!deleteTarget) return
    try {
      await deleteSection.mutateAsync(deleteTarget.id)
      setSnack({ message: `Section ${deleteTarget.name} deleted.`, severity: 'success' })
      setDeleteTarget(null)
    } catch (error) {
      setSnack({ message: apiErrorDetail(error, 'Could not delete the section.'), severity: 'error' })
    }
  }

  const moveStudent = async (studentId: string, targetSectionId: string, explicitName?: string) => {
    if (draggedStudent?.id === studentId && draggedStudent.section_id === targetSectionId) {
      setDraggedStudent(null)
      return
    }
    if (selectedStudent?.id === studentId && selectedStudent.sectionId === targetSectionId) {
      setSelectedStudent(null)
      return
    }
    const target = filteredSections.find((section) => section.id === targetSectionId)
    if (!target) return
    const studentName = explicitName
      ?? (draggedStudent?.id === studentId ? (draggedStudent.full_name || draggedStudent.name) : 'Student')
    setSelectedStudent((current) => (current?.id === studentId ? null : current))
    try {
      await allotSection.mutateAsync({ studentId, sectionId: targetSectionId })
      setSnack({ message: `${studentName} moved to ${target.name}.`, severity: 'success' })
    } catch (error) {
      setSnack({ message: apiErrorDetail(error, 'Could not move the student.'), severity: 'error' })
    } finally {
      setDraggedStudent(null)
    }
  }

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
      <Reveal>
        <PageHeader
          title="Section allotment"
          subtitle="Drag a student card onto any section box — or click a student, then click the section box."
          breadcrumb="Academic / Admissions / Section allotment"
          actions={
            <Stack direction="row" spacing={1}>
              <Button variant="outlined" onClick={() => navigate('/dashboard/academic/admissions')}>
                Back to Admissions
              </Button>
              <Button
                variant="outlined"
                startIcon={<RefreshCw size={16} />}
                disabled={sectionsFetching || busy}
                onClick={refresh}
              >
                Refresh
              </Button>
            </Stack>
          }
        />
      </Reveal>

      <Reveal delay={0.04}>
        <Card sx={{ p: 1.75, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, mb: 2 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.25, alignItems: 'center' }}>
            <TextField
              select
              size="small"
              label="Academic year"
              value={effectiveYear}
              onChange={(event) => { setSelectedYear(event.target.value); setSelectedClass('') }}
              sx={{ minWidth: { xs: '100%', sm: 150 } }}
              slotProps={{ input: { sx: { borderRadius: 2, fontSize: '0.85rem' } } }}
            >
              {years.map((year) => (
                <MenuItem key={year} value={year}>{year}</MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="Class"
              value={effectiveClass}
              onChange={(event) => setSelectedClass(event.target.value)}
              sx={{ minWidth: { xs: '100%', sm: 165 } }}
              slotProps={{ input: { sx: { borderRadius: 2, fontSize: '0.85rem' } } }}
            >
              {classes.map((className) => (
                <MenuItem key={className} value={className}>{className}</MenuItem>
              ))}
            </TextField>
            <TextField
              size="small"
              placeholder="Search students by name, roll or admission no…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              sx={{ flexGrow: 1, minWidth: { xs: '100%', sm: 220 } }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={15} color={theme.palette.text.disabled} />
                    </InputAdornment>
                  ),
                  sx: { borderRadius: 2, fontSize: '0.85rem' },
                },
              }}
            />
            <Chip
              size="small"
              label={`${filteredSections.length} section${filteredSections.length === 1 ? '' : 's'} · ${totalStudents} student${totalStudents === 1 ? '' : 's'}`}
              sx={{ fontWeight: 600 }}
            />
            <Stack direction="row" spacing={0.5} alignItems="center">
              <Tooltip title="Scroll boxes left">
                <IconButton size="small" aria-label="Scroll sections left" onClick={() => scrollBoard(-1)}>
                  <ChevronLeft size={16} />
                </IconButton>
              </Tooltip>
              <Tooltip title="Scroll boxes right">
                <IconButton size="small" aria-label="Scroll sections right" onClick={() => scrollBoard(1)}>
                  <ChevronRight size={16} />
                </IconButton>
              </Tooltip>
            </Stack>
            <Button
              variant="contained"
              size="small"
              startIcon={<Plus size={16} />}
              onClick={openAddSection}
              sx={{ textTransform: 'none', borderRadius: 2, fontWeight: 700 }}
            >
              Add section
            </Button>
          </Box>
        </Card>
      </Reveal>

      <Reveal delay={0.08} style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        {selectedStudent && (
          <Alert
            severity="info"
            sx={{ mb: 1.5, borderRadius: 2, alignItems: 'center' }}
            action={(
              <Button size="small" color="inherit" onClick={() => setSelectedStudent(null)}>
                Cancel
              </Button>
            )}
          >
            Moving <strong>{selectedStudent.name}</strong> — click any other section box to place them, or drag the card.
          </Alert>
        )}
        {filteredSections.length === 0 ? (
          <Card sx={{ p: 5, borderRadius: 3, boxShadow: 'none', border: '1px solid', borderColor: border, textAlign: 'center' }}>
            <Typography variant="body2" color="text.secondary">
              {sections.length === 0
                ? 'No sections configured yet. Create sections in Structure first.'
                : `No sections found for ${effectiveClass} ${effectiveYear}.`}
            </Typography>
          </Card>
        ) : (
          <Box
            ref={boardRef}
            onDragOver={handleBoardDragOver}
            onDrop={handleBoardDrop}
            sx={{
              display: 'flex',
              gap: 2,
              alignItems: 'stretch',
              overflowX: 'auto',
              overflowY: 'hidden',
              pb: 1.5,
              pt: 0.5,
              WebkitOverflowScrolling: 'touch',
              '&::-webkit-scrollbar': { height: 8 },
              '&::-webkit-scrollbar-thumb': {
                backgroundColor: alpha(theme.palette.text.primary, 0.18),
                borderRadius: 8,
              },
            }}
          >
            {filteredSections.map((section, index) => (
              <SectionBox
                key={section.id}
                section={section}
                sections={filteredSections}
                accent={section.color || SECTION_ACCENTS[index % SECTION_ACCENTS.length]}
                searchTerm={search}
                draggedStudentId={draggedStudent?.id ?? null}
                draggedStudentSectionId={draggedStudent?.section_id ?? null}
                draggedStudentName={draggedStudent?.name ?? null}
                selectedStudent={selectedStudent}
                onMoveStudent={(studentId, targetSectionId, studentName) => void moveStudent(studentId, targetSectionId, studentName)}
                onSelectStudent={toggleSelectStudent}
                onEditSection={openEditSection}
                onDeleteSection={setDeleteTarget}
                onDragStartStudent={setDraggedStudent}
                onDragEndStudent={() => setDraggedStudent(null)}
              />
            ))}
          </Box>
        )}
      </Reveal>

      <Dialog
        open={dialogOpen}
        onClose={() => { if (!saving) setDialogOpen(false) }}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3, border: '1px solid', borderColor: border, boxShadow: 'none' } }}
      >
        <DialogTitle sx={{ fontWeight: 800, bgcolor: headerBg }}>
          {editingSection ? `Edit ${editingSection.name}` : `Add section · ${effectiveClass} ${effectiveYear}`}
        </DialogTitle>
        <DialogContent dividers>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <TextField
              autoFocus
              size="small"
              label="Section name"
              placeholder="e.g. SN-Grade1-C"
              value={formName}
              onChange={(event) => setFormName(event.target.value)}
              fullWidth
              helperText={editingSection
                ? 'Shown on the section box heading'
                : `Creates a new box for ${effectiveClass || 'this class'} · ${effectiveYear}`}
            />
            <TextField
              size="small"
              label="Capacity (optional)"
              type="number"
              value={formCapacity}
              onChange={(event) => setFormCapacity(event.target.value)}
              fullWidth
              slotProps={{ htmlInput: { min: 0 } }}
            />
            <Box>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75, fontWeight: 600 }}>
                Box colour
              </Typography>
              <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1 }}>
                {SECTION_ACCENTS.map((color) => {
                  const selected = formColor.toLowerCase() === color.toLowerCase()
                  return (
                    <Box
                      key={color}
                      component="button"
                      type="button"
                      aria-label={`Box colour ${color}`}
                      aria-pressed={selected}
                      onClick={() => setFormColor(color)}
                      sx={{
                        width: 30, height: 30, borderRadius: '50%', border: '2px solid',
                        borderColor: selected ? 'text.primary' : 'transparent',
                        bgcolor: color, cursor: 'pointer', p: 0,
                        boxShadow: selected ? `0 0 0 2px ${alpha(color, 0.35)}` : 'none',
                        transition: 'transform 0.12s ease, box-shadow 0.12s ease',
                        '&:hover': { transform: 'scale(1.08)' },
                      }}
                    />
                  )
                })}
              </Stack>
            </Box>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2, pb: 1.5 }}>
          <Button onClick={() => setDialogOpen(false)} disabled={saving}>Cancel</Button>
          <Button
            variant="contained"
            onClick={() => void saveSection()}
            disabled={saving || !formName.trim()}
            sx={{ textTransform: 'none', fontWeight: 700 }}
          >
            {saving ? 'Saving…' : editingSection ? 'Save changes' : 'Add section'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(deleteTarget)}
        onClose={() => { if (!deleting) setDeleteTarget(null) }}
        maxWidth="xs"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3, border: '1px solid', borderColor: border, boxShadow: 'none' } }}
      >
        <DialogTitle sx={{ fontWeight: 800, bgcolor: headerBg }}>Delete section</DialogTitle>
        <DialogContent dividers>
          <Stack spacing={1.5}>
            <Typography variant="body2">
              Delete <strong>{deleteTarget?.name}</strong> from {deleteTarget?.class_level || 'this class'} · {deleteTarget?.academic_year}?
            </Typography>
            <Alert severity="warning">
              Only empty sections can be deleted. Move its students to another section first. This cannot be undone.
            </Alert>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 2, pb: 1.5 }}>
          <Button onClick={() => setDeleteTarget(null)} disabled={deleting}>Cancel</Button>
          <Button
            color="error"
            variant="contained"
            onClick={() => void confirmDeleteSection()}
            disabled={deleting}
            sx={{ textTransform: 'none', fontWeight: 700 }}
          >
            {deleting ? 'Deleting…' : 'Delete section'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={Boolean(snack)}
        autoHideDuration={4500}
        onClose={() => setSnack(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      >
        {snack ? (
          <Alert severity={snack.severity} onClose={() => setSnack(null)} variant="filled">
            {snack.message}
          </Alert>
        ) : undefined}
      </Snackbar>
    </Box>
  )
}
