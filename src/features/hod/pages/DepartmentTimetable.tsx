import { Box, Typography, Card, CardContent, Stack, Chip, CircularProgress, alpha, useTheme } from '@mui/material'
import { useHodTimetable } from '../hooks/useHod'
import { Reveal } from '@shared/components/Reveal'

const dayNames = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

const DepartmentTimetable = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { data: timetable, isLoading } = useHodTimetable()

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'

  const grouped = (timetable || []).reduce<Record<number, typeof timetable>>((acc, slot) => {
    const day = slot.day_of_week
    if (!acc[day]) acc[day] = []
    acc[day].push(slot)
    return acc
  }, {})

  return (
    <Box>
      <Reveal as="div" delay={0.05} y={9}>
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>Department Timetable</Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>Weekly class schedule for your department.</Typography>
      </Reveal>

      <Reveal as="div" delay={0.12} y={9}>
      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress size={28} /></Box>
      ) : timetable?.length === 0 ? (
        <Card sx={{ p: 4, textAlign: 'center', borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border }}>
          <Typography variant="body2" color="text.secondary">No timetable data available.</Typography>
        </Card>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'repeat(2, 1fr)', lg: 'repeat(3, 1fr)' }, gap: 3 }}>
          {[1, 2, 3, 4, 5, 6].map((day) => {
            const slots = grouped[day] || []
            if (slots.length === 0) return null
            return (
              <Card key={day} sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border }}>
                <CardContent>
                  <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>{dayNames[day]}</Typography>
                  <Stack spacing={1.5}>
                    {slots.map((slot) => (
                      <Box key={slot.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1.5, bgcolor: isDark ? alpha('#fff', 0.04) : '#f8fafc', borderRadius: 2 }}>
                        <Box>
                          <Typography variant="body2" sx={{ fontWeight: 600 }}>{slot.course_code}</Typography>
                          <Typography variant="caption" color="text.secondary">{slot.faculty_name || slot.faculty_id} • {slot.section_id}</Typography>
                        </Box>
                        <Chip label={`${slot.start_time?.slice(0, 5)} - ${slot.end_time?.slice(0, 5)}`} size="small" variant="outlined" />
                      </Box>
                    ))}
                  </Stack>
                </CardContent>
              </Card>
            )
          })}
        </Box>
      )}
      </Reveal>
    </Box>
  )
}

export default DepartmentTimetable
