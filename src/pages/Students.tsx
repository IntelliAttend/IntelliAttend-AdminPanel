import React, { useMemo, useState } from 'react'
import {
  Box, Typography, Card, Chip, Alert, CircularProgress, TextField, MenuItem, Stack, Button,
  Dialog, DialogTitle, DialogContent, DialogActions, Grid, useTheme, Avatar, alpha,
} from '@mui/material'
import { type GridColDef, type GridRowParams } from '@mui/x-data-grid'
import { Plus, UserPlus, User } from 'lucide-react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useStudents, useCreateStudent, useDepartments, useSections } from '../hooks/useApi'
import { ResponsiveDataContainer, MobileFilterBar } from '@shared/components'

const Students: React.FC = () => {
  const theme = useTheme()
  const { data: students, isLoading, error, refetch } = useStudents(2000)
  const { data: departmentsList } = useDepartments()
  const { data: sectionsList } = useSections()
  const createStudent = useCreateStudent()

  const navigate = useNavigate()
  const location = useLocation()

  const [filterDept, setFilterDept] = useState<string>('All')
  const [filterSection, setFilterSection] = useState<string>('All')
  const [filterYear, setFilterYear] = useState<string>('All')
  const [filterStatus, setFilterStatus] = useState<string>('All')

  // Dynamic Current Year Default
  const currentAcademicYear = new Date().getFullYear()

  // Add Student Form State
  const [addDialogOpen, setAddDialogOpen] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [formData, setFormData] = useState({
    roll_number: '',
    name: '',
    email: '',
    department_id: '',
    section_id: '',
    year: 1,
    enrollment_year: currentAcademicYear,
  })

  const departments = useMemo(() => {
    if (!departmentsList) return ['All']
    const names = departmentsList.map((d) => d.name)
    return ['All', ...Array.from(new Set(names)).sort()]
  }, [departmentsList])

  const sections = useMemo(() => {
    if (!sectionsList) return ['All']
    const names = sectionsList.map((s) => s.name)
    return ['All', ...Array.from(new Set(names)).sort()]
  }, [sectionsList])

  const years = useMemo(() => {
    const set = new Set<string>()
    students?.forEach((s) => { if (s.year != null) set.add(String(s.year)) })
    return ['All', ...Array.from(set).sort()]
  }, [students])

  const statuses = useMemo(() => {
    const set = new Set<string>()
    students?.forEach((s) => { if (s.status) set.add(s.status) })
    return ['All', ...Array.from(set).sort()]
  }, [students])

  const activeFilterCount = (filterDept !== 'All' ? 1 : 0) +
    (filterSection !== 'All' ? 1 : 0) +
    (filterYear !== 'All' ? 1 : 0) +
    (filterStatus !== 'All' ? 1 : 0)

  const clearFilters = () => {
    setFilterDept('All')
    setFilterSection('All')
    setFilterYear('All')
    setFilterStatus('All')
  }

  const rows = useMemo(() => {
    return (students || []).filter((s) => {
      if (filterDept !== 'All' && s.department !== filterDept) return false
      if (filterSection !== 'All' && s.section !== filterSection) return false
      if (filterYear !== 'All' && String(s.year) !== filterYear) return false
      if (filterStatus !== 'All' && s.status !== filterStatus) return false
      return true
    }).map((s) => ({ ...s, id: s.roll_number || s.id }))
  }, [students, filterDept, filterSection, filterYear, filterStatus])

  const handleAddStudent = async () => {
    if (!formData.roll_number || !formData.name || !formData.email) {
      setFormError('Please fill in all required fields.')
      return
    }
    try {
      setFormError(null)
      await createStudent.mutateAsync({
        roll_number: formData.roll_number.trim(),
        name: formData.name.trim(),
        email: formData.email.trim(),
        department_id: formData.department_id || undefined,
        section_id: formData.section_id || undefined,
        year: formData.year,
        enrollment_year: formData.enrollment_year,
      })
      setAddDialogOpen(false)
      setFormData({
        roll_number: '',
        name: '',
        email: '',
        department_id: '',
        section_id: '',
        year: 1,
        enrollment_year: currentAcademicYear,
      })
      refetch()
    } catch (err: any) {
      setFormError(err?.response?.data?.detail || 'Failed to add student. Roll number or email might already be taken.')
    }
  }

  const columns: GridColDef[] = [
    {
      field: 'roll_number',
      headerName: 'Roll No',
      flex: 1,
      minWidth: 120,
      renderCell: (params) => (
        <Typography variant="body2" sx={{ fontWeight: 600, textTransform: 'uppercase' }}>
          {params.value || '-'}
        </Typography>
      ),
    },
    { field: 'name', headerName: 'Full Name', flex: 1.5, minWidth: 160 },
    { field: 'email', headerName: 'Email', flex: 2, minWidth: 200 },
    { field: 'department', headerName: 'Department', flex: 1.2, minWidth: 130 },
    { field: 'section', headerName: 'Section', flex: 0.8, minWidth: 90 },
    { field: 'year', headerName: 'Year', flex: 0.6, minWidth: 70, type: 'number' },
    {
      field: 'status',
      headerName: 'Status',
      flex: 0.8,
      minWidth: 100,
      renderCell: (params) => (
        <Chip
          label={params.value || 'pending'}
          variant="outlined"
          size="small"
          color={params.value === 'active' ? 'primary' : params.value === 'pending' ? 'warning' : 'default'}
          sx={{ textTransform: 'capitalize', fontWeight: 600 }}
        />
      ),
    },
  ]

  return (
    <Box>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ xs: 'stretch', sm: 'center' }} gap={2} sx={{ mb: 3 }}>
        <Box>
          <Typography variant="h4" sx={{ fontWeight: 700, mb: 0.5, fontSize: { xs: '1.5rem', sm: '2rem' } }}>
            Student Registry
          </Typography>
          <Typography variant="body1" color="text.secondary">
            {rows.length} of {students?.length || 0} students
          </Typography>
        </Box>
        <Button
          variant="contained"
          color="primary"
          startIcon={<Plus size={18} />}
          onClick={() => setAddDialogOpen(true)}
          sx={{ borderRadius: 2.5, fontWeight: 700, px: 2.5, py: 1, alignSelf: { xs: 'stretch', sm: 'center' } }}
        >
          Add Student
        </Button>
      </Stack>

      {error && <Alert severity="warning" sx={{ mb: 3, borderRadius: 2 }}>Failed to load students. {error?.message || 'Sign in to view data.'}</Alert>}

      {/* Filter Controls */}
      <MobileFilterBar activeFilterCount={activeFilterCount} onClearFilters={clearFilters}>
        <Card sx={{ p: 2, borderRadius: 3 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} flexWrap="wrap" useFlexGap>
            <TextField select size="small" label="Department" value={filterDept} onChange={(e) => setFilterDept(e.target.value)} sx={{ minWidth: { xs: '100%', sm: 160 } }}>
              {departments.map((d) => <MenuItem key={d} value={d}>{d === 'All' ? 'All Departments' : d}</MenuItem>)}
            </TextField>
            <TextField select size="small" label="Section" value={filterSection} onChange={(e) => setFilterSection(e.target.value)} sx={{ minWidth: { xs: '100%', sm: 120 } }}>
              {sections.map((s) => <MenuItem key={s} value={s}>{s === 'All' ? 'All Sections' : `Section ${s}`}</MenuItem>)}
            </TextField>
            <TextField select size="small" label="Year" value={filterYear} onChange={(e) => setFilterYear(e.target.value)} sx={{ minWidth: { xs: '100%', sm: 100 } }}>
              {years.map((y) => <MenuItem key={y} value={y}>{y === 'All' ? 'All Years' : `Year ${y}`}</MenuItem>)}
            </TextField>
            <TextField select size="small" label="Status" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} sx={{ minWidth: { xs: '100%', sm: 120 } }}>
              {statuses.map((s) => <MenuItem key={s} value={s}>{s === 'All' ? 'All Statuses' : s}</MenuItem>)}
            </TextField>
          </Stack>
        </Card>
      </MobileFilterBar>

      {/* Responsive Container (DataGrid on Desktop, Touch Cards on Mobile) */}
      <Card sx={{ position: 'relative', borderRadius: 3, overflow: 'hidden' }}>
        {isLoading && (
          <Box sx={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2, bgcolor: alpha(theme.palette.background.paper, 0.7) }}>
            <CircularProgress color="primary" />
          </Box>
        )}
        <ResponsiveDataContainer
          rows={rows}
          columns={columns}
          initialState={{ pagination: { paginationModel: { page: 0, pageSize: 20 } } }}
          pageSizeOptions={[10, 20, 50, 100]}
          disableRowSelectionOnClick
          onRowClickNav={(row) => navigate(`${location.pathname}/${row.id}`)}
          onRowClick={(params: GridRowParams) => navigate(`${location.pathname}/${params.row.id}`)}
          containerHeight={650}
          renderMobileCard={({ row, onClick }) => (
            <Card
              onClick={onClick}
              sx={{
                p: 2,
                borderRadius: 2.5,
                border: `1px solid ${theme.palette.divider}`,
                '&:hover': { borderColor: 'primary.main', bgcolor: alpha(theme.palette.primary.main, 0.02) },
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  <Avatar sx={{ bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main', width: 36, height: 36 }}>
                    <User size={18} />
                  </Avatar>
                  <Box>
                    <Typography variant="body2" fontWeight={700}>
                      {row.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'monospace' }}>
                      {row.roll_number}
                    </Typography>
                  </Box>
                </Box>
                <Chip
                  label={row.status || 'pending'}
                  size="small"
                  color={row.status === 'active' ? 'primary' : row.status === 'pending' ? 'warning' : 'default'}
                  variant="outlined"
                  sx={{ textTransform: 'capitalize', fontWeight: 600 }}
                />
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', pt: 1, borderTop: `1px solid ${alpha(theme.palette.divider, 0.5)}` }}>
                <Typography variant="caption" color="text.secondary">
                  {row.department || 'No Dept'} • Sec {row.section || '-'}
                </Typography>
                <Typography variant="caption" fontWeight={600} color="primary.main">
                  Year {row.year || '-'}
                </Typography>
              </Box>
            </Card>
          )}
        />
      </Card>

      {/* Add Student Dialog */}
      <Dialog open={addDialogOpen} onClose={() => setAddDialogOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 4, p: { xs: 1, sm: 2 } } }}>
        <DialogTitle sx={{ fontWeight: 850, px: 3, pt: 3, display: 'flex', alignItems: 'center', gap: 1 }}>
          <UserPlus size={22} color={theme.palette.primary.main} /> Onboard New Student
        </DialogTitle>
        <DialogContent dividers sx={{ px: 3, py: 2 }}>
          {formError && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{formError}</Alert>}
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Roll Number"
                fullWidth
                required
                value={formData.roll_number}
                onChange={(e) => setFormData(f => ({ ...f, roll_number: e.target.value }))}
                placeholder="e.g. 23N31A6601"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Full Name"
                fullWidth
                required
                value={formData.name}
                onChange={(e) => setFormData(f => ({ ...f, name: e.target.value }))}
                placeholder="e.g. GAJAM GAGAN KUMAR"
              />
            </Grid>
            <Grid size={{ xs: 12 }}>
              <TextField
                label="Institutional Email"
                fullWidth
                required
                value={formData.email}
                onChange={(e) => setFormData(f => ({ ...f, email: e.target.value }))}
                placeholder="e.g. 23n31a6601@mrcet.ac.in"
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                label="Department"
                fullWidth
                value={formData.department_id}
                onChange={(e) => setFormData(f => ({ ...f, department_id: e.target.value }))}
              >
                <MenuItem value="">None</MenuItem>
                {departmentsList?.map((d) => (
                  <MenuItem key={d.id} value={d.id}>{d.name} ({d.code})</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                label="Section"
                fullWidth
                value={formData.section_id}
                onChange={(e) => setFormData(f => ({ ...f, section_id: e.target.value }))}
              >
                <MenuItem value="">None</MenuItem>
                {sectionsList?.map((s) => (
                  <MenuItem key={s.id} value={s.id}>{s.name} ({s.academic_year})</MenuItem>
                ))}
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                select
                label="Year of Study"
                fullWidth
                value={formData.year}
                onChange={(e) => setFormData(f => ({ ...f, year: Number(e.target.value) }))}
              >
                <MenuItem value={1}>1st Year</MenuItem>
                <MenuItem value={2}>2nd Year</MenuItem>
                <MenuItem value={3}>3rd Year</MenuItem>
                <MenuItem value={4}>4th Year</MenuItem>
                <MenuItem value={5}>5th Year</MenuItem>
              </TextField>
            </Grid>
            <Grid size={{ xs: 12, sm: 6 }}>
              <TextField
                label="Enrollment Year"
                type="number"
                fullWidth
                value={formData.enrollment_year}
                onChange={(e) => setFormData(f => ({ ...f, enrollment_year: Number(e.target.value) }))}
              />
            </Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ p: 3 }}>
          <Button onClick={() => setAddDialogOpen(false)} color="inherit" sx={{ borderRadius: 3 }}>
            Cancel
          </Button>
          <Button
            onClick={handleAddStudent}
            variant="contained"
            color="primary"
            disabled={createStudent.isPending || !formData.roll_number || !formData.name || !formData.email}
            sx={{ borderRadius: 3, px: 3 }}
          >
            {createStudent.isPending ? 'Onboarding...' : 'Onboard Student'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}

export default Students
