import { useMemo } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, Stack, Button,
  Grid, Avatar, IconButton, Tooltip
} from '@mui/material'
import { ArrowLeft, User, Briefcase, RefreshCw } from 'lucide-react'
import { useHodFaculty } from '../hooks/useHod'
import { useHodAllocations } from '../hooks/useHod'
import { Reveal } from '@shared/components/Reveal'

const DepartmentFacultyDetail = () => {
  const { facultyId } = useParams<{ facultyId: string }>()
  const navigate = useNavigate()
  const { data: faculty, isLoading, error, refetch } = useHodFaculty(500, 0)
  const { data: allocations } = useHodAllocations()

  const member = useMemo(() => {
    if (!faculty || !facultyId) return null
    return faculty.find((f) => f.id === facultyId || f.employee_id === facultyId)
  }, [faculty, facultyId])

  const facultyAllocations = useMemo(() => {
    if (!allocations || !member) return []
    return allocations.filter((a) => a.faculty_id === member.id)
  }, [allocations, member])

  if (error || (!isLoading && !member)) {
    return (
      <Box sx={{ p: 4 }}>
        <Button variant="text" startIcon={<ArrowLeft size={18} />} onClick={() => navigate('/dashboard/hod/faculty')} sx={{ mb: 3 }}>Back to Faculty</Button>
        <Alert severity="error">{error ? `Failed to load faculty: ${error.message}` : 'Faculty member not found'}</Alert>
      </Box>
    )
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.default' }}>
      <Reveal as="div" delay={0.05} y={9}>
      <Box sx={{ p: 3, borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'background.paper' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', maxWidth: 1400, mx: 'auto' }}>
          <Stack direction="row" spacing={2} alignItems="center">
            <IconButton onClick={() => navigate('/dashboard/hod/faculty')}><ArrowLeft size={24} /></IconButton>
            {isLoading ? (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}><CircularProgress size={24} /><Typography variant="body2" color="text.secondary">Loading...</Typography></Box>
            ) : member ? (
              <>
                <Avatar sx={{ width: 48, height: 48, bgcolor: '#0d9488' }}><User size={24} color="#fff" /></Avatar>
                <Box>
                  <Typography variant="h5" sx={{ fontWeight: 700 }}>{member.name}</Typography>
                  <Typography variant="body2" color="text.secondary">{member.email} &bull; {member.employee_id || '-'}</Typography>
                </Box>
              </>
            ) : null}
          </Stack>
          {!isLoading && member && (
            <Stack direction="row" spacing={1} alignItems="center">
              <Chip label={member.status || 'active'} size="medium" color={member.status === 'active' ? 'success' : 'default'} variant="outlined" sx={{ fontWeight: 600 }} />
              <Tooltip title="Refresh"><IconButton aria-label="Refresh" onClick={() => refetch()}><RefreshCw size={20} /></IconButton></Tooltip>
            </Stack>
          )}
        </Box>
      </Box>
      </Reveal>

      <Reveal as="div" delay={0.12} y={9}>
      <Box sx={{ p: 3, maxWidth: 1400, mx: 'auto' }}>
        {isLoading ? (
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 300 }}><CircularProgress /></Box>
        ) : member ? (
          <Grid container spacing={3}>
            <Grid size={{ xs: 12, md: 6 }}>
              <Card sx={{ p: 3, borderRadius: 3, height: '100%' }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}><User size={20} color="#0d9488" /> Faculty Information</Typography>
                <InfoTable>
                  <InfoRow label="Name" value={member.name} />
                  <InfoRow label="Email" value={member.email} />
                  <InfoRow label="Employee ID" value={member.employee_id || '-'} />
                  <InfoRow label="Designation" value={member.designation || '-'} />
                  <InfoRow label="Status" value={<Chip label={member.status || 'active'} size="small" color={member.status === 'active' ? 'success' : 'default'} />} />
                </InfoTable>
              </Card>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <Card sx={{ p: 3, borderRadius: 3, height: '100%' }}>
                <Typography variant="h6" sx={{ fontWeight: 700, mb: 2, display: 'flex', alignItems: 'center', gap: 1 }}><Briefcase size={20} color="#0d9488" /> Allocations ({facultyAllocations.length})</Typography>
                {facultyAllocations.length === 0 ? (
                  <Typography variant="body2" color="text.secondary">No allocations assigned.</Typography>
                ) : (
                  <Stack spacing={1.5}>
                    {facultyAllocations.map((a) => (
                      <Box key={a.id} sx={{ p: 1.5, borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>{a.course_code}</Typography>
                        <Typography variant="caption" color="text.secondary">
                          Section: {a.section_id} &bull; Sem {a.semester} &bull; {a.academic_year}
                        </Typography>
                      </Box>
                    ))}
                  </Stack>
                )}
              </Card>
            </Grid>
          </Grid>
        ) : null}
      </Box>
      </Reveal>
    </Box>
  )
}

const InfoTable = ({ children }: { children: React.ReactNode }) => (
  <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse' }}><Box component="tbody">{children}</Box></Box>
)

const InfoRow = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <Box component="tr" sx={{ borderBottom: '1px solid', borderColor: 'divider' }}>
    <Box component="td" sx={{ py: 1.5, pr: 2, fontWeight: 600, color: 'text.secondary', width: 140, verticalAlign: 'top' }}>{label}</Box>
    <Box component="td" sx={{ py: 1.5, color: 'text.primary' }}>{value}</Box>
  </Box>
)

export default DepartmentFacultyDetail
