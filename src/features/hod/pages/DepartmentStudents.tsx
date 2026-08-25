import { Box, Typography, Card, Table, TableBody, TableCell, TableHead, TableRow, Chip, TextField, InputAdornment, CircularProgress, alpha, useTheme } from '@mui/material'
import { Search } from 'lucide-react'
import { useState } from 'react'
import { useHodStudents } from '../hooks/useHod'

const DepartmentStudents = () => {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const { data: students, isLoading } = useHodStudents(200, 0)
  const [search, setSearch] = useState('')

  const border = isDark ? alpha('#fff', 0.08) : '#e2e8f0'

  const filtered = students?.filter((s) =>
    !search || s.name?.toLowerCase().includes(search.toLowerCase()) ||
    s.roll_number?.toLowerCase().includes(search.toLowerCase()) ||
    s.email?.toLowerCase().includes(search.toLowerCase())
  ) || []

  return (
    <Box>
      <Typography variant="h4" sx={{ fontWeight: 700, mb: 1 }}>Department Students</Typography>
      <Typography variant="body1" color="text.secondary" sx={{ mb: 3 }}>All students enrolled in your department.</Typography>

      <TextField
        size="small" placeholder="Search by name, roll number, or email..." value={search} onChange={(e) => setSearch(e.target.value)}
        sx={{ mb: 3, minWidth: 320 }}
        slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search size={18} /></InputAdornment> } }}
      />

      <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border }}>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell sx={{ fontWeight: 700 }}>Name</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Roll Number</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Section</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Year</TableCell>
              <TableCell sx={{ fontWeight: 700 }}>Status</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {isLoading ? (
              <TableRow><TableCell colSpan={5} align="center" sx={{ py: 6 }}><CircularProgress size={28} /></TableCell></TableRow>
            ) : filtered.length === 0 ? (
              <TableRow><TableCell colSpan={5} align="center" sx={{ py: 6, color: 'text.secondary' }}>No students found.</TableCell></TableRow>
            ) : filtered.map((s) => (
              <TableRow key={s.id} hover>
                <TableCell><Typography variant="body2" sx={{ fontWeight: 600 }}>{s.name}</Typography></TableCell>
                <TableCell><Typography variant="caption">{s.roll_number || '-'}</Typography></TableCell>
                <TableCell><Typography variant="caption">{s.section_id || '-'}</Typography></TableCell>
                <TableCell><Typography variant="caption">{s.year || '-'}</Typography></TableCell>
                <TableCell><Chip label={s.status || 'active'} size="small" color={s.status === 'active' ? 'success' : 'default'} variant="outlined" /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>
    </Box>
  )
}

export default DepartmentStudents
