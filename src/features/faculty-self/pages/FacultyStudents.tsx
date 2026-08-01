import { useState, useMemo } from 'react'
import {
  Box, Typography, Card, TextField, MenuItem, Chip, Stack, Table, TableBody, TableCell,
  TableContainer, TableHead, TableRow, TablePagination, InputAdornment, CircularProgress,
  useTheme,
} from '@mui/material'
import { Search, Users } from 'lucide-react'
import { useFacultyStudents, useFacultyCohorts } from '../hooks/useFaculty'
import type { FacultyStudent } from '../types'

const FacultyStudents = () => {
  const theme = useTheme()
  const { data: students, isLoading } = useFacultyStudents()
  const { data: cohorts } = useFacultyCohorts()
  const [search, setSearch] = useState('')
  const [filterSection, setFilterSection] = useState('all')
  const [filterCourse, setFilterCourse] = useState('all')
  const [page, setPage] = useState(0)
  const [rowsPerPage, setRowsPerPage] = useState(25)

  const sections = useMemo(() => {
    if (!cohorts) return []
    return [...new Set(cohorts.map((c) => c.section_id))].sort()
  }, [cohorts])

  const courses = useMemo(() => {
    if (!cohorts) return []
    return [...new Set(cohorts.map((c) => c.course_code))].sort()
  }, [cohorts])

  const filtered = useMemo(() => {
    if (!students) return []
    return students.filter((s) => {
      if (filterSection !== 'all' && s.section_id !== filterSection) return false
      if (filterCourse !== 'all' && s.course_code !== filterCourse) return false
      if (search) {
        const q = search.toLowerCase()
        return (
          s.name.toLowerCase().includes(q) ||
          s.roll_number.toLowerCase().includes(q) ||
          s.email.toLowerCase().includes(q) ||
          s.student_id.toLowerCase().includes(q)
        )
      }
      return true
    })
  }, [students, filterSection, filterCourse, search])

  const paged = filtered.slice(page * rowsPerPage, page * rowsPerPage + rowsPerPage)

  const getAttendanceColor = (pct?: number) => {
    if (pct === undefined) return 'default'
    if (pct >= 75) return 'success'
    if (pct >= 50) return 'warning'
    return 'error'
  }

  if (isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '40vh' }}>
        <CircularProgress />
      </Box>
    )
  }

  return (
    <Box>
      <Box sx={{ mb: 4 }}>
        <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>My Students</Typography>
        <Typography variant="body1" color="text.secondary">
          View students across your assigned sections and courses.
        </Typography>
      </Box>

      <Card sx={{ mb: 3 }}>
        <Box sx={{ p: 2 }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField
              size="small"
              placeholder="Search by name, roll number, or email..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(0) }}
              sx={{ minWidth: 280 }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <Search size={18} />
                    </InputAdornment>
                  ),
                },
              }}
            />
            <TextField
              select
              size="small"
              label="Section"
              value={filterSection}
              onChange={(e) => { setFilterSection(e.target.value); setPage(0) }}
              sx={{ minWidth: 140 }}
            >
              <MenuItem value="all">All Sections</MenuItem>
              {sections.map((s) => (
                <MenuItem key={s} value={s}>{s}</MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="Course"
              value={filterCourse}
              onChange={(e) => { setFilterCourse(e.target.value); setPage(0) }}
              sx={{ minWidth: 160 }}
            >
              <MenuItem value="all">All Courses</MenuItem>
              {courses.map((c) => (
                <MenuItem key={c} value={c}>{c}</MenuItem>
              ))}
            </TextField>
          </Stack>
        </Box>

        <TableContainer>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 700 }}>Name</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Roll Number</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Section</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Course</TableCell>
                <TableCell sx={{ fontWeight: 700 }}>Attendance</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {paged.map((s: FacultyStudent) => (
                <TableRow key={`${s.student_id}-${s.course_code}-${s.section_id}`} hover>
                  <TableCell>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>{s.name}</Typography>
                    <Typography variant="caption" color="text.secondary">{s.email}</Typography>
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption" sx={{ fontFamily: 'monospace', fontWeight: 600 }}>
                      {s.roll_number}
                    </Typography>
                  </TableCell>
                  <TableCell>
                    <Chip label={s.section_id} size="small" variant="outlined" sx={{ fontWeight: 600 }} />
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption">{s.course_code}</Typography>
                  </TableCell>
                  <TableCell>
                    {s.attendance_pct !== undefined ? (
                      <Chip
                        label={`${s.attendance_pct.toFixed(1)}%`}
                        size="small"
                        color={getAttendanceColor(s.attendance_pct)}
                        variant="outlined"
                        sx={{ fontWeight: 700 }}
                      />
                    ) : (
                      <Typography variant="caption" color="text.secondary">—</Typography>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {!isLoading && filtered.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} align="center">
                    <Box sx={{ py: 4 }}>
                      <Users size={40} style={{ color: theme.palette.text.disabled, marginBottom: 8 }} />
                      <Typography variant="body2" color="text.secondary">
                        {students?.length === 0 ? 'No students assigned yet' : 'No students match your filters'}
                      </Typography>
                    </Box>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>

        <TablePagination
          component="div"
          count={filtered.length}
          page={page}
          onPageChange={(_, p) => setPage(p)}
          rowsPerPage={rowsPerPage}
          onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0) }}
          rowsPerPageOptions={[10, 25, 50, 100]}
        />
      </Card>

      <Stack direction="row" spacing={2} sx={{ mt: 1 }}>
        <Typography variant="caption" color="text.secondary">
          Total: {filtered.length} student{filtered.length !== 1 ? 's' : ''}
        </Typography>
        {filterSection !== 'all' && (
          <Typography variant="caption" color="text.secondary">
            Filtered by section: {filterSection}
          </Typography>
        )}
        {filterCourse !== 'all' && (
          <Typography variant="caption" color="text.secondary">
            Filtered by course: {filterCourse}
          </Typography>
        )}
      </Stack>
    </Box>
  )
}

export default FacultyStudents
