import { type DragEvent as ReactDragEvent, useMemo, useRef, useState } from 'react'
import {
  Box,
  Chip,
  IconButton,
  LinearProgress,
  Skeleton,
  Stack,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from '@mui/material'
import { ArrowDownToLine, Pencil, Trash2, UserPlus } from 'lucide-react'
import type { SectionRecord } from '@hooks/useApi'
import {
  parseStudentDrag,
  useSectionRoster,
  type RosterStudent,
} from '../../hooks/useSectionAllotment'
import StudentCard from './StudentCard'

export interface SectionBoxProps {
  section: SectionRecord
  sections: SectionRecord[]
  accent: string
  searchTerm: string
  draggedStudentId: string | null
  draggedStudentSectionId: string | null
  draggedStudentName: string | null
  onMoveStudent: (studentId: string, targetSectionId: string) => void
  onSwapStudents: (sourceId: string, targetId: string) => void
  onEditSection: (section: SectionRecord) => void
  onDeleteSection: (section: SectionRecord) => void
  onDragStartStudent: (student: RosterStudent) => void
  onDragEndStudent: () => void
}

interface BoxHover {
  dragId: string
  box: boolean
  cardId: string | null
}

/** One vertical section box: header details, strength bar and draggable student cards. */
export default function SectionBox({
  section,
  sections,
  accent,
  searchTerm,
  draggedStudentId,
  draggedStudentSectionId,
  draggedStudentName,
  onMoveStudent,
  onSwapStudents,
  onEditSection,
  onDeleteSection,
  onDragStartStudent,
  onDragEndStudent,
}: SectionBoxProps) {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const rosterQuery = useSectionRoster(section.id)
  const roster = useMemo(() => rosterQuery.data ?? [], [rosterQuery.data])
  // The box tracks the drag id with its hover state, so a cancelled drag never
  // leaves a stale "Drop here" overlay behind on the next drag.
  const [hover, setHover] = useState<BoxHover | null>(null)
  const dragDepth = useRef<{ dragId: string; depth: number }>({ dragId: '', depth: 0 })
  const activeHover = hover && hover.dragId === draggedStudentId ? hover : null

  const isSourceBox = Boolean(
    draggedStudentId &&
      (draggedStudentSectionId
        ? draggedStudentSectionId === section.id
        : roster.some((student) => student.id === draggedStudentId)),
  )
  const canAccept = Boolean(draggedStudentId) && !isSourceBox
  const overBox = Boolean(activeHover?.box)
  const overCardId = activeHover?.cardId ?? null

  const visibleStudents = useMemo(() => {
    const term = searchTerm.trim().toLowerCase()
    if (!term) return roster
    return roster.filter((student) =>
      student.name.toLowerCase().includes(term) ||
      (student.full_name || '').toLowerCase().includes(term) ||
      (student.roll_number || '').toLowerCase().includes(term) ||
      (student.admission_no || '').toLowerCase().includes(term),
    )
  }, [roster, searchTerm])

  const base = useMemo(() => {
    let male = 0
    let female = 0
    for (const student of roster) {
      const gender = (student.gender || '').toLowerCase()
      if (gender === 'male') male += 1
      else if (gender === 'female') female += 1
    }
    return { male, female }
  }, [roster])

  const strength = rosterQuery.isLoading ? (section.roster_count ?? 0) : roster.length
  const capacityPercent = typeof section.capacity === 'number' && section.capacity > 0
    ? Math.min(100, Math.round((strength / section.capacity) * 100))
    : null

  const adjustDepth = (dragId: string, delta: number): number => {
    if (dragDepth.current.dragId !== dragId) dragDepth.current = { dragId, depth: 0 }
    dragDepth.current.depth = Math.max(0, dragDepth.current.depth + delta)
    return dragDepth.current.depth
  }

  const resetDrag = () => {
    dragDepth.current = { dragId: '', depth: 0 }
    setHover(null)
  }

  const cardUnderPointer = (target: EventTarget | null): HTMLElement | null => {
    const element = target as HTMLElement | null
    const card = element?.closest?.('[data-student-id]') as HTMLElement | null
    return card && card.dataset.studentId ? card : null
  }

  const handleDragEnter = (event: ReactDragEvent<HTMLDivElement>) => {
    if (!canAccept || !draggedStudentId) return
    event.preventDefault()
    adjustDepth(draggedStudentId, 1)
  }

  const handleDragOver = (event: ReactDragEvent<HTMLDivElement>) => {
    if (!canAccept || !draggedStudentId) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    const card = cardUnderPointer(event.target)
    const cardId = card && event.currentTarget.contains(card) ? card.dataset.studentId ?? null : null
    const swapTarget = cardId && cardId !== draggedStudentId ? cardId : null
    setHover((current) => {
      if (
        current &&
        current.dragId === draggedStudentId &&
        current.box === !swapTarget &&
        current.cardId === swapTarget
      ) {
        return current
      }
      return { dragId: draggedStudentId, box: !swapTarget, cardId: swapTarget }
    })
  }

  const handleDragLeave = () => {
    if (!canAccept || !draggedStudentId) return
    // Drop events on children bubble into the box; counting enter/leave keeps
    // the highlight stable while the pointer crosses nested cards and labels.
    if (adjustDepth(draggedStudentId, -1) === 0) setHover(null)
  }

  const handleDrop = (event: ReactDragEvent<HTMLDivElement>) => {
    event.preventDefault()
    const payload = parseStudentDrag(event.dataTransfer)
    const sourceId = payload?.studentId ?? draggedStudentId
    const sourceSectionId = payload?.sectionId ?? draggedStudentSectionId
    const droppedInSource = sourceSectionId === section.id || isSourceBox
    resetDrag()
    if (!sourceId || droppedInSource) return
    const card = cardUnderPointer(event.target)
    const targetId = card && event.currentTarget.contains(card) ? card.dataset.studentId ?? null : null
    if (targetId && targetId !== sourceId) onSwapStudents(sourceId, targetId)
    else onMoveStudent(sourceId, section.id)
  }

  return (
    <Box
      data-section-id={section.id}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      sx={{
        position: 'relative',
        width: 336,
        flex: '0 0 336px',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 420,
        maxHeight: 'calc(100vh - 300px)',
        borderRadius: 3.5,
        border: '1px solid',
        borderColor: overBox ? accent : 'divider',
        borderTop: '5px solid',
        borderTopColor: accent,
        bgcolor: 'background.paper',
        overflow: 'hidden',
        boxShadow: overBox
          ? `0 0 0 3px ${alpha(accent, 0.2)}, 0 18px 44px rgba(15,23,42,0.14)`
          : '0 8px 22px rgba(15,23,42,0.05)',
        // Skip no-op drops: the source box is never highlighted as a target.
        outline: canAccept && !activeHover ? `1.5px dashed ${alpha(accent, 0.5)}` : 'none',
        outlineOffset: 2,
        transition: 'box-shadow 0.2s ease, border-color 0.2s ease, outline-color 0.2s ease',
      }}
    >
      <Box sx={{
        px: 2, pt: 1.75, pb: 1.5,
        // Uniform accent tint across the whole header area (no gradient).
        bgcolor: isDark ? alpha(accent, 0.16) : alpha(accent, 0.08),
        borderBottom: '1px solid', borderColor: 'divider',
      }}>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <Box sx={{
                width: 9, height: 9, borderRadius: '50%', flexShrink: 0,
                bgcolor: accent,
              }} />
              <Typography variant="subtitle1" noWrap title={section.name} sx={{ fontWeight: 800, fontSize: '0.98rem' }}>
                {section.name}
              </Typography>
            </Stack>
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', mt: 0.25 }}>
              {section.class_level || 'Unspecified'} · {section.academic_year}
            </Typography>
          </Box>
          <Stack direction="row" spacing={0.25} sx={{ mt: -0.5, mr: -0.5 }}>
            <Tooltip title="Rename / edit section">
              <IconButton size="small" aria-label={`Edit ${section.name}`} onClick={() => onEditSection(section)}>
                <Pencil size={14} />
              </IconButton>
            </Tooltip>
            <Tooltip title="Delete section">
              <IconButton
                size="small"
                aria-label={`Delete ${section.name}`}
                onClick={() => onDeleteSection(section)}
                sx={{ color: 'text.secondary', '&:hover': { color: 'error.main' } }}
              >
                <Trash2 size={14} />
              </IconButton>
            </Tooltip>
          </Stack>
        </Stack>
        <Stack direction="row" spacing={0.75} sx={{ mt: 1.25, flexWrap: 'wrap', gap: 0.75 }}>
          <Chip
            size="small"
            label={`${strength} student${strength === 1 ? '' : 's'}`}
            sx={{
              height: 23, fontWeight: 700, fontSize: '0.7rem',
              bgcolor: accent, color: '#fff', border: 'none',
            }}
          />
          <Chip
            size="small"
            variant="outlined"
            label={section.capacity != null
              ? `Capacity ${section.capacity}${capacityPercent !== null ? ` · ${capacityPercent}%` : ''}`
              : 'Capacity —'}
            sx={{
              height: 23, fontSize: '0.68rem', borderColor: alpha(accent, 0.35),
              color: 'text.secondary', bgcolor: isDark ? alpha('#fff', 0.04) : 'rgba(255,255,255,0.65)',
            }}
          />
          <Chip
            size="small"
            variant="outlined"
            label={`♂ ${base.male} · ♀ ${base.female}`}
            sx={{
              height: 23, fontSize: '0.68rem', borderColor: alpha(accent, 0.35),
              color: 'text.secondary', bgcolor: isDark ? alpha('#fff', 0.04) : 'rgba(255,255,255,0.65)',
            }}
          />
        </Stack>
        {capacityPercent !== null && (
          <LinearProgress
            variant="determinate"
            value={capacityPercent}
            sx={{
              mt: 1.25, height: 5, borderRadius: 3,
              bgcolor: isDark ? alpha('#fff', 0.14) : alpha(accent, 0.18),
              '& .MuiLinearProgress-bar': { bgcolor: accent, borderRadius: 3 },
            }}
          />
        )}
      </Box>

      <Box sx={{
        p: 1.25, flex: 1, minHeight: 160, overflowY: 'auto',
        display: 'flex', flexDirection: 'column', gap: 1,
        bgcolor: 'background.paper',
      }}>
        {rosterQuery.isLoading && (
          <Stack spacing={1}>
            {[0, 1, 2].map((item) => (
              <Skeleton key={item} variant="rounded" height={54} sx={{ borderRadius: 2 }} />
            ))}
          </Stack>
        )}
        {!rosterQuery.isLoading && visibleStudents.length === 0 && (
          <Box sx={{
            flex: 1, minHeight: 190, px: 2, borderRadius: 3,
            border: '1.5px dashed', borderColor: overBox ? accent : 'divider',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
            gap: 0.75, textAlign: 'center', color: 'text.secondary',
            transition: 'border-color 0.15s ease',
          }}>
            <UserPlus size={22} style={{ opacity: 0.5 }} />
            <Typography variant="body2" sx={{ fontWeight: 700, fontSize: '0.8rem' }}>
              {searchTerm.trim() ? 'No matching students' : 'No students yet'}
            </Typography>
            <Typography variant="caption">
              {searchTerm.trim()
                ? 'Try a different search'
                : canAccept
                  ? 'Drop here to move into this section'
                  : 'Drag a student card here'}
            </Typography>
          </Box>
        )}
        {!rosterQuery.isLoading && visibleStudents.map((student) => (
          <StudentCard
            key={student.id}
            student={student}
            sections={sections}
            currentSectionId={section.id}
            dragged={draggedStudentId === student.id}
            swapOver={overCardId === student.id}
            onDragStart={onDragStartStudent}
            onDragEnd={onDragEndStudent}
            onMoveTo={onMoveStudent}
          />
        ))}
      </Box>

      {/* Browser-style full-card "Drop here" overlay while dragging a student over this box */}
      {canAccept && overBox && draggedStudentId && (
        <Box sx={{
          position: 'absolute', inset: 0, zIndex: 10, pointerEvents: 'none',
          borderRadius: 3.5, border: '2.5px dashed', borderColor: accent,
          bgcolor: alpha(accent, isDark ? 0.26 : 0.14),
          backdropFilter: 'blur(2px)', WebkitBackdropFilter: 'blur(2px)',
          display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
          gap: 0.75, textAlign: 'center', px: 2,
        }}>
          <ArrowDownToLine size={28} color={accent} />
          <Typography variant="h6" sx={{ fontWeight: 800, color: accent, lineHeight: 1.1 }}>
            Drop here
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
            Move {draggedStudentName ?? 'student'} to {section.name}
          </Typography>
        </Box>
      )}
    </Box>
  )
}
