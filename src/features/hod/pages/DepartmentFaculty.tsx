import { Box, Typography, Card, Table, TableBody, TableCell, TableHead, TableRow, Chip, TextField, InputAdornment, CircularProgress, alpha, useTheme } from '@mui/material'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { useHodFaculty } from '../hooks/useHod'

const DepartmentFaculty = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { data: faculty, isLoading } = useHodFaculty(200, 0)
  const [search, setSearch] = useState('')

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'

  const filtered = faculty?.filter((f) =>
    !search || f.name?.toLowerCase().includes(search.toLowerCase()) ||
    f.email?.toLowerCase().includes(search.toLowerCase()) ||
    f.employee_id?.toLowerCase().includes(search.toLowerCase())
  ) || []

  return (
    <Box>
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>Department Faculty</Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>All faculty members in your department.</Typography>

      <TextField
        size="small" placeholder="Search by name, employee ID, or email..." value={search} onChange={(e) => setSearch(e.target.value)}
        sx={{ mb: 3, minWidth: 320 }}
        slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search size={18} /></InputAdornment> } }}
      />

      <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 700 }}>Name</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Employee ID</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Designation</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Courses Assigned</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={5} align="center" sx={{ py: 6 }}><CircularProgress size={28} /></TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={5} align="center" sx={{ py: 6, color: 'text.secondary' }}>No faculty found.</TableCell></TableRow>
            ) : filtered.map((f) => (
              <TableRow key={f.id} hover>
                <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{f.name}</Typography></TableCell>
                <TableCell><Typography variant="caption">{f.employee_id || '-'}</Typography></TableCell>
                <TableCell><Typography variant="caption">{f.designation || '-'}</Typography></TableCell>
                <TableCell><Typography variant="caption">{f.courses_assigned ?? 0}</Typography></TableCell>
                <TableCell><Chip label={f.status || 'active'} size="small" color={f.status === 'active' ? 'success' : 'default'} variant="outlined" /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </Box>
  )
}

export default DepartmentFaculty
