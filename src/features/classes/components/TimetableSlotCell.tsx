import { Box, Typography } from '@mui/material'
import { getSubjectShortName } from '../../../shared/utils/subjectShortName'

// Exact visual copy of the Admin Timetable's rendered slot cell (see
// src/features/classes/pages/Timetable.tsx): teal subject for theory, lime-green
// styling for labs, and the faculty-initials + room pill.
// Kept as a single shared source so the Session Detail "Timetable Slot" section
// matches the Admin Timetable cell pixel-for-pixel without duplicating styles.
interface TimetableSlotCellProps {
  subjectName: string
  subjectCode: string
  faculty?: string
  room?: string
  isLab?: boolean
  isLabGroup?: boolean
  dbShortName?: string
  hidePill?: boolean
}

const facultyInitials = (faculty?: string): string => {
  if (!faculty) return ''
  return faculty
    .replace(/@.*$/, '')
    .replace(/[._]/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .split(' ')
    .map((w) => w[0])
    .join('')
    .substring(0, 3)
    .toUpperCase()
}

export const TimetableSlotCell: React.FC<TimetableSlotCellProps> = ({
  subjectName,
  subjectCode,
  faculty,
  room,
  isLab = false,
  isLabGroup,
  dbShortName,
  hidePill = false,
}) => {
  const group = !!isLabGroup
  return (
    <Box sx={{ textAlign: 'center' }}>
      <Typography
        variant="subtitle2"
        sx={{
          fontWeight: 800,
          color: isLab ? '#84cc16' : '#14B8A6',
          fontSize: group ? '1.1rem' : '1rem',
          letterSpacing: '0.03em',
          lineHeight: 1.2,
        }}
      >
        {getSubjectShortName(subjectName, subjectCode, dbShortName)}
      </Typography>
      {!hidePill && (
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
            {facultyInitials(faculty)}
            {room && room !== 'N/A' ? ` • R: ${room}` : ''}
          </Typography>
        </Box>
      )}
    </Box>
  )
}