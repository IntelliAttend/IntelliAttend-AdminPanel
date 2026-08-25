import { Box, Typography, Card, Table, TableBody, TableCell, TableHead, TableRow, Chip, CircularProgress, alpha, useTheme } from '@mui/material'
import { useHodAllocations } from '../hooks/useHod'

const DepartmentAllocation = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { data: allocations, isLoading } = useHodAllocations()

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'

  return (
    <Box>
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>Faculty Allocation</Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>Faculty-to-course assignments in your department.</Typography>

      <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 700 }}>Faculty</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Course</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Section</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Academic Year</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Semester</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Primary</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={7} align="center" sx={{ py: 6 }}><CircularProgress size={28} /></TableCell></TableRow>
            ) : !allocations || allocations.length === 0 ? (
              <TableRow><TableCell colSpan={7} align="center" sx={{ py: 6, color: 'text.secondary' }}>No allocations found.</TableCell></TableRow>
            ) : allocations.map((a) => (
              <TableRow key={a.id} hover>
                <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{a.faculty_name || a.faculty_id}</Typography></TableCell>
                <TableCell><Typography variant="caption">{a.course_code}</Typography></TableCell>
                <TableCell><Typography variant="caption">{a.section_id}</Typography></TableCell>
                <TableCell><Typography variant="caption">{a.academic_year}</Typography></TableCell>
                <TableCell><Typography variant="caption">{a.semester}</Typography></TableCell>
                <TableCell><Chip label={a.is_primary ? 'Primary' : 'Co'} size="small" color={a.is_primary ? 'primary' : 'default'} variant="outlined" /></TableCell>
                <TableCell><Chip label={a.is_active ? 'Active' : 'Inactive'} size="small" color={a.is_active ? 'success' : 'default'} variant="outlined" /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </Box>
  )
}

export default DepartmentAllocation
