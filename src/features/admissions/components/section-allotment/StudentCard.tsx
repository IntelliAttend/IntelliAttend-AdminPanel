import { useRef, useState } from 'react'
import {
  Avatar,
  Box,
  Chip,
  IconButton,
  Menu,
  MenuItem,
  Tooltip,
  Typography,
  alpha,
  useTheme,
} from '@mui/material'
import { MoreVertical } from 'lucide-react'
import type { SectionRecord } from '@hooks/useApi'
import {
  clearActiveStudentDrag,
  writeStudentDrag,
  type RosterStudent,
} from '../../hooks/useSectionAllotment'

const initials = (name: string): string =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]!.toUpperCase()).join('') || '?'

const capFirst = (value?: string | null): string | null =>
  value ? value.charAt(0).toUpperCase() + value.slice(1).toLowerCase() : null

export interface StudentCardProps {
  student: RosterStudent
  sections: SectionRecord[]
  currentSectionId: string
  dragged: boolean
  selected: boolean
  onDragStart: (student: RosterStudent) => void
  onDragEnd: () => void
  onSelect: (student: RosterStudent) => void
  onMoveTo: (studentId: string, sectionId: string, studentName?: string) => void
}

export default function StudentCard({
  student,
  sections,
  currentSectionId,
  dragged,
  selected,
  onDragStart,
  onDragEnd,
  onSelect,
  onMoveTo,
}: StudentCardProps) {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  const draggingRef = useRef(false)
  const dragEndedAtRef = useRef(0)
  const otherSections = sections.filter((section) => section.id !== currentSectionId)
  const gender = capFirst(student.gender)
  const fullName = student.full_name || student.name

  return (
    <Box
      draggable
      data-student-id={student.id}
      onClick={() => {
        if (draggingRef.current || Date.now() - dragEndedAtRef.current < 300) return
        onSelect(student)
      }}
      onDragStart={(event) => {
        draggingRef.current = true
        writeStudentDrag(event.dataTransfer, {
          studentId: student.id,
          sectionId: currentSectionId,
          name: fullName,
        })
        onDragStart(student)
      }}
      onDragEnd={() => {
        draggingRef.current = false
        dragEndedAtRef.current = Date.now()
        clearActiveStudentDrag()
        onDragEnd()
      }}
      sx={{
        position: 'relative',
        display: 'flex',
        alignItems: 'center',
        gap: 1.15,
        px: 1.1,
        py: 1,
        borderRadius: 2,
        border: '1px solid',
        borderColor: selected ? 'primary.main' : 'divider',
        bgcolor: selected
          ? alpha(theme.palette.primary.main, isDark ? 0.12 : 0.04)
          : 'background.paper',
        boxShadow: selected
          ? `0 0 0 2px ${alpha(theme.palette.primary.main, 0.22)}, 0 6px 16px rgba(15,23,42,0.08)`
          : '0 1px 2px rgba(15,23,42,0.04)',
        opacity: dragged ? 0.35 : 1,
        cursor: 'grab',
        userSelect: 'none',
        transition: 'box-shadow 0.16s ease, border-color 0.16s ease, transform 0.16s ease, opacity 0.16s ease',
        '&:hover': { boxShadow: '0 6px 18px rgba(15,23,42,0.08)', transform: 'translateY(-1px)' },
        '&:active': { cursor: 'grabbing' },
      }}
    >
      <Avatar
        sx={{
          width: 32,
          height: 32,
          fontSize: '0.7rem',
          fontWeight: 700,
          flexShrink: 0,
          bgcolor: isDark ? alpha(theme.palette.primary.main, 0.2) : alpha(theme.palette.primary.main, 0.12),
          color: 'primary.main',
        }}
      >
        {initials(student.name)}
      </Avatar>
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography variant="body2" noWrap title={student.full_name || student.name} sx={{ fontWeight: 700, fontSize: '0.83rem', lineHeight: 1.25 }}>
          {student.full_name || student.name}
        </Typography>
        <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block', fontSize: '0.68rem' }}>
          {student.roll_number || student.admission_no || '—'}
          {gender ? ` · ${gender}` : ''}
        </Typography>
      </Box>
      <Chip
        size="small"
        label={student.roll_number || '—'}
        sx={{ height: 20, fontFamily: 'monospace', fontSize: '0.64rem', fontWeight: 700, display: { xs: 'none', sm: 'inline-flex' } }}
      />
      {otherSections.length > 0 && (
        <>
          <Tooltip title="Move to another section">
            <IconButton
              size="small"
              aria-label={`Move ${student.name} to another section`}
              onClick={(event) => {
                event.stopPropagation()
                setMenuAnchor(event.currentTarget)
              }}
              sx={{ p: 0.35, flexShrink: 0 }}
            >
              <MoreVertical size={15} />
            </IconButton>
          </Tooltip>
          <Menu
            anchorEl={menuAnchor}
            open={Boolean(menuAnchor)}
            onClose={() => setMenuAnchor(null)}
            transformOrigin={{ horizontal: 'right', vertical: 'top' }}
            anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
          >
            {otherSections.map((section) => (
              <MenuItem
                key={section.id}
                onClick={() => {
                  setMenuAnchor(null)
                  onMoveTo(student.id, section.id, fullName)
                }}
                sx={{ fontSize: '0.82rem' }}
              >
                Move to {section.name}
              </MenuItem>
            ))}
          </Menu>
        </>
      )}
    </Box>
  )
}
