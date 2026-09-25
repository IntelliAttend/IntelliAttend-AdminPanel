import { Box, Typography, Card, CardContent, Grid, Chip, Stack, CircularProgress, alpha, useTheme } from '@mui/material'
import { Building2, Users, UserSquare2, TrendingUp, AlertCircle } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { usePrincipalDepartments } from '../hooks/usePrincipal'
import { Reveal } from '@shared/components/Reveal'

const AllDepartments = () => {
  const navigate = useNavigate()
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { data: departments, isLoading } = usePrincipalDepartments()

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'

  return (
    <Box>
      <Reveal as="div" delay={0.05} y={9}>
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>All Departments</Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 4 }}>College-wide department overview and comparison.</Typography>
      </Reveal>

      <Reveal as="div" delay={0.12} y={9}>
      {isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress size={28} /></Box>
      ) : !departments || departments.length === 0 ? (
        <Card sx={{ p: 4, textAlign: 'center', borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border }}>
          <Typography variant="body2" color="text.secondary">No departments found.</Typography>
        </Card>
      ) : (
        <Grid container spacing={3}>
          {departments.map((dept) => (
            <Grid size={{ xs: 12, sm: 6, md: 4 }} key={dept.id}>
              <Card sx={{ height: '100%', borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, transition: 'transform 0.2s', cursor: 'pointer', '&:hover': { transform: 'translateY(-4px)', borderColor: 'primary.main' } }}
                onClick={() => navigate(`/dashboard/oversight/departments/${dept.id}`)}>
                <CardContent>
                  <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
                    <Box sx={{ p: 1.5, borderRadius: 3, bgcolor: 'primary.light', color: 'primary.main', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Building2 size={24} />
                    </Box>
                    <Box>
                      <Typography variant="h6" sx={{ fontWeight: 700 }}>{dept.name}</Typography>
                      <Typography variant="caption" color="text.secondary">{dept.code}</Typography>
                    </Box>
                  </Stack>

                  <Stack spacing={1.5}>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <Users size={16} color="text.secondary" />
                        <Typography variant="body2">Students</Typography>
                      </Stack>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>{dept.total_students}</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <UserSquare2 size={16} color="text.secondary" />
                        <Typography variant="body2">Faculty</Typography>
                      </Stack>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>{dept.total_faculty}</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Stack direction="row" spacing={1} alignItems="center">
                        <TrendingUp size={16} color="text.secondary" />
                        <Typography variant="body2">Avg Attendance</Typography>
                      </Stack>
                      <Chip
                        label={`${Number(dept.avg_attendance ?? 0).toFixed(1)}%`}
                        size="small"
                        color={dept.avg_attendance >= 75 ? 'success' : dept.avg_attendance >= 50 ? 'warning' : 'error'}
                      />
                    </Box>
                    {dept.defaulters_count > 0 && (
                      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <AlertCircle size={16} color="error" />
                          <Typography variant="body2" color="error">Defaulters</Typography>
                        </Stack>
                        <Typography variant="body2" sx={{ fontWeight: 700, color: 'error.main' }}>{dept.defaulters_count}</Typography>
                      </Box>
                    )}
                  </Stack>
                </CardContent>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}
      </Reveal>
    </Box>
  )
}

export default AllDepartments
