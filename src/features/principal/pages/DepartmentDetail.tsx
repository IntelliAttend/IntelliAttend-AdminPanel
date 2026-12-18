import { useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Box, Typography, Card, Alert, CircularProgress, Stack, Button,
  Grid, IconButton, Tooltip, alpha
} from '@mui/material'
import { ArrowLeft, Building2, Users, UserSquare2, TrendingUp, AlertCircle, RefreshCw } from 'lucide-react'
import { usePrincipalDepartments } from '../hooks/usePrincipal'
import { useSections } from '../../../hooks/useApi'

const DepartmentDetail = () => {
  const { deptId } = useParams<{ deptId: string }>()
  const navigate = useNavigate()
  const brandTeal = '#0d9488'

  const { data: departments, isLoading, error, refetch } = usePrincipalDepartments()
  const { data: sections } = useSections()

  const dept = useMemo(() => {
    if (!departments || !deptId) return null
    return departments.find((d) => d.id === deptId || d.code === deptId)
  }, [departments, deptId])

  const deptSections = useMemo(() => {
    if (!sections || !dept) return []
    return sections.filter((s: any) => s.department_id === dept.id || s.department === dept.name)
  }, [sections, dept])

  if (error || (!isLoading && !dept)) {
    return (
      <Box sx={{ p: 4 }}>
        <Button variant="text" startIcon={<ArrowLeft size={18} />} onClick={() => navigate('/dashboard/oversight/departments')} sx={{ mb: 3 }}>Back to Departments</Button>
        <Alert severity="error">{error ? `Failed to load department: ${error.message}` : 'Department not found'}</Alert>
      </Box>
    )
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <Box sx={{ p: 3, borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', maxWidth: 1400, mx: 'auto' }}>
          <Stack direction="row" spacing={2} alignItems="center">
            <IconButton onClick={() => navigate('/dashboard/oversight/departments')}><ArrowLeft size={24} /></IconButton>
            {isLoading ? (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}><CircularProgress size={24} /><Typography variant="body2" color="text.secondary">Loading...</Typography></Box>
            ) : dept ? (
              <>
                <Box sx={{ width: 48, height: 48, borderRadius: 2, bgcolor: brandTeal, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Building2 size={24} color="#fff" />
                </Box>
                <Box>
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>{dept.name}</Typography>
                  <Typography variant="body2" color="text.secondary">{dept.code}</Typography>
                </Box>
              </>
            ) : null}
          </Stack>
          {!isLoading && dept && (
            <Tooltip title="Refresh"><IconButton aria-label="Refresh" onClick={() => refetch()}><RefreshCw size={20} /></IconButton></Tooltip>
          )}
        </Box>
      </Box>

      <Box sx={{ p: 3, maxWidth: 1400, mx: 'auto' }}>
        {isLoading ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}><CircularProgress /></Box>
        ) : dept ? (
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, md: 4 }}>
              <Card sx={{ p: 3, borderRadius: 3, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <Users size={32} color={brandTeal} />
                <Typography variant="h3" sx={{ fontWeight: 800, mt: 1 }}>{dept.total_students}</Typography>
                <Typography variant="body2" color="text.secondary">Total Students</Typography>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <Card sx={{ p: 3, borderRadius: 3, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <UserSquare2 size={32} color={brandTeal} />
                <Typography variant="h3" sx={{ fontWeight: 800, mt: 1 }}>{dept.total_faculty}</Typography>
                <Typography variant="body2" color="text.secondary">Total Faculty</Typography>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              <Card sx={{ p: 3, borderRadius: 3, height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                <TrendingUp size={32} color={brandTeal} />
                <Typography variant="h3" sx={{ fontWeight: 800, mt: 1, color: dept.avg_attendance >= 75 ? 'success.main' : dept.avg_attendance >= 50 ? 'warning.main' : 'error.main' }}>
                  {Number(dept.avg_attendance ?? 0).toFixed(1)}%
                </Typography>
                <Typography variant="body2" color="text.secondary">Avg Attendance</Typography>
              </Card>
            </Grid>
            {dept.defaulters_count > 0 && (
              <Grid size={{ xs: 12 }}>
                <Card sx={{ p: 3, borderRadius: 3, border: '1px solid', borderColor: alpha('#ef4444', 0.3), bgcolor: alpha('#ef4444', 0.05) }}>
                  <Stack direction="row" spacing={2} alignItems="center">
                    <AlertCircle size={24} color="#ef4444" />
                    <Box>
                      <Typography variant="h6" sx={{ fontWeight: 700, color: 'error.main' }}>{dept.defaulters_count} Defaulters</Typography>
                      <Typography variant="body2" color="text.secondary">Students below 75% attendance threshold</Typography>
                    </Box>
                  </Stack>
                </Card>
              </Grid>
            )}
            <Grid size={{ xs: 12 }}>
              <Card sx={{ borderRadius: 3 }}>
                <Box sx={{ p: 3, borderBottom: '1px solid', borderColor: 'divider' }}>
                  <Typography variant="h6" sx={{ fontWeight: 700 }}>Sections ({deptSections.length})</Typography>
                </Box>
                {deptSections.length === 0 ? (
                  <Box sx={{ p: 4, textAlign: 'center' }}><Typography variant="body2" color="text.secondary">No sections found for this department.</Typography></Box>
                ) : (
                  <Box sx={{ p: 3, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 2 }}>
                    {deptSections.map((s: any) => (
                      <Box key={s.id} sx={{ p: 2, borderRadius: 2, border: '1px solid', borderColor: 'divider', '&:hover': { borderColor: brandTeal } }}>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>{s.name}</Typography>
                        <Typography variant="caption" color="text.secondary">{s.id}</Typography>
                      </Box>
                    ))}
                  </Box>
                )}
              </Card>
            </Grid>
          </Grid>
        ) : null}
      </Box>
    </Box>
  )
}

export default DepartmentDetail
