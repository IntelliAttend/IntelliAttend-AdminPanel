import { useState } from 'react'
import { Box, Typography, Card, Chip, Stack, Grid, CircularProgress } from '@mui/material'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useStudentTimetable } from '../hooks/useStudent'

const DAY_LABELS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

const getWeekStart = (date: Date) => {
  const d = new Date(date); const day = d.getDay(); const diff = d.getDate() - (day === 0 ? 6 : day - 1)
  d.setDate(diff); return d.toISOString().split('T')[0]
}

const StudentTimetable = () => {
  const [weekStart, setWeekStart] = useState(getWeekStart(new Date()))
  const { data: slots, isLoading } = useStudentTimetable(weekStart)

  const weekSlots = DAY_LABELS.map((_, i) => ({
    day: i + 1,
    label: DAY_LABELS[i],
    slots: slots?.filter((s) => s.day_of_week === i + 1) || [],
  }))

  return (
    <Box>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700 }}>My Timetable</Typography>
        <Stack direction="row" spacing={1} alignItems="center">
          <Chip icon={<ChevronLeft size={16} />} label="Prev" clickable onClick={() => setWeekStart((prev) => { const d = new Date(prev); d.setDate(d.getDate() - 7); return getWeekStart(d) })} variant="outlined" />
          <Typography variant="body2" sx={{ fontWeight: 600, minWidth: 120, textAlign: 'center' }}>Week of {weekStart}</Typography>
          <Chip icon={<ChevronRight size={16} />} label="Next" clickable onClick={() => setWeekStart((prev) => { const d = new Date(prev); d.setDate(d.getDate() + 7); return getWeekStart(d) })} variant="outlined" />
        </Stack>
      </Box>

      {isLoading ? <CircularProgress /> : (
        <Grid container spacing={1.5}>
          {weekSlots.map((day) => (
            <Grid key={day.day} size={{ xs: 12, sm: 6, md: 12 / 7 }}>
              <Card sx={{ p: 2, minHeight: 200 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1.5, textAlign: 'center', color: 'primary.main' }}>{day.label}</Typography>
                {day.slots.length === 0 ? <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center', mt: 4 }}>No classes</Typography> : (
                  <Stack spacing={1}>
                    {day.slots.map((slot) => (
                      <Box key={slot.id} sx={{ p: 1, bgcolor: 'action.hover', borderRadius: 1.5, borderLeft: '3px solid', borderColor: 'primary.main' }}>
                        <Typography variant="caption" sx={{ fontWeight: 700, display: 'block' }}>{slot.course_code}</Typography>
                        <Typography variant="caption" color="text.secondary">Room: {slot.room_id || 'N/A'}</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{slot.start_time?.slice(0, 5)} - {slot.end_time?.slice(0, 5)}</Typography>
                      </Box>
                    ))}
                  </Stack>
                )}
              </Card>
            </Grid>
          ))}
        </Grid>
      )}
    </Box>
  )
}

export default StudentTimetable
