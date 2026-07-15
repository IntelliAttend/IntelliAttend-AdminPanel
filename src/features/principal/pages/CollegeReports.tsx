import { Box, Typography, Card, CardContent, Stack, Avatar } from '@mui/material'
import { usePrincipalDepartments } from '../hooks/usePrincipal'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as ChartTooltip, ResponsiveContainer } from 'recharts'
import { useTheme } from '@mui/material'

const CollegeReports = () => {
  const theme = useTheme()
  const { data: departments, isLoading } = usePrincipalDepartments()

  const deptData = (departments || []).map((d) => ({
    name: d.code || d.name.slice(0, 6),
    attendance: parseFloat(d.avg_attendance.toFixed(1)),
    students: d.total_students,
    faculty: d.total_faculty,
  }))

  return (
    <Box>
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>College Reports</Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>Cross-department analytics and institutional metrics.</Typography>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, gap: 3, mb: 4 }}>
        <Card>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>Department-wise Attendance</Typography>
            {deptData.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>No data available.</Typography>
            ) : (
              <Box sx={{ width: '100%', height: 300 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={deptData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="reportGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={theme.palette.primary.main} stopOpacity={0.4}/>
                        <stop offset="95%" stopColor={theme.palette.primary.main} stopOpacity={0.0}/>
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={theme.palette.divider} />
                    <XAxis dataKey="name" tickLine={false} axisLine={false} tick={{ fill: theme.palette.text.secondary, fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tickLine={false} axisLine={false} tick={{ fill: theme.palette.text.secondary, fontSize: 11 }} />
                    <ChartTooltip contentStyle={{ backgroundColor: theme.palette.background.paper, border: `1px solid ${theme.palette.divider}`, borderRadius: 8 }} />
                    <Area type="monotone" dataKey="attendance" stroke={theme.palette.primary.main} strokeWidth={2} fillOpacity={1} fill="url(#reportGrad)" />
                  </AreaChart>
                </ResponsiveContainer>
              </Box>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent>
            <Typography variant="h6" sx={{ mb: 2, fontWeight: 600 }}>Department Summary</Typography>
            {!departments || departments.length === 0 ? (
              <Typography variant="body2" color="text.secondary" sx={{ textAlign: 'center', py: 4 }}>No data available.</Typography>
            ) : (
              <Stack spacing={1.5}>
                {departments.map((dept) => (
                  <Box key={dept.id} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', p: 1.5, bgcolor: 'action.hover', borderRadius: 2 }}>
                    <Box>
                      <Typography variant="body2" sx={{ fontWeight: 600 }}>{dept.name}</Typography>
                      <Typography variant="caption" color="text.secondary">{dept.total_students} students • {dept.total_faculty} faculty</Typography>
                    </Box>
                    <Typography variant="body2" sx={{ fontWeight: 700, color: dept.avg_attendance >= 75 ? 'success.main' : 'error.main' }}>
                      {dept.avg_attendance.toFixed(1)}%
                    </Typography>
                  </Box>
                ))}
              </Stack>
            )}
          </CardContent>
        </Card>
      </Box>
    </Box>
  )
}

export default CollegeReports
