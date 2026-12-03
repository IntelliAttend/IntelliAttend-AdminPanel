import { Box, Button, Card, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material'
import { Search, User } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStudents } from '@hooks/useApi'

export default function StudentSearchPage() {
  const navigate = useNavigate()
  const [term, setTerm] = useState('')
  const { data: students = [], isLoading } = useStudents(500, 0)

  const filtered = students.filter((s: any) => {
    if (!term.trim()) return true
    const t = term.trim().toLowerCase()
    return (
      (s.name ?? '').toLowerCase().includes(t) ||
      (s.roll_number ?? '').toLowerCase().includes(t) ||
      (s.student_id ?? '').toLowerCase().includes(t) ||
      (s.email ?? '').toLowerCase().includes(t) ||
      (s.phone ?? '').includes(t)
    )
  })

  return (
    <Box sx={{ p: 3, maxWidth: 1100, mx: 'auto' }}>
      <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>Student Search</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>Search students by name, roll number, ID, email, or phone.</Typography>

      <TextField
        size="small"
        placeholder="Search..."
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        InputProps={{ startAdornment: <Search size={16} /> }}
        sx={{ mb: 2, minWidth: 320 }}
      />

      <Card>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Roll No</TableCell>
                <TableCell>Name</TableCell>
                <TableCell>Section</TableCell>
                <TableCell>Department</TableCell>
                <TableCell>Year</TableCell>
                <TableCell>Email</TableCell>
                <TableCell align="right">Action</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading && <TableRow><TableCell colSpan={7}><Typography sx={{ py: 3, textAlign: 'center' }}>Loading...</Typography></TableCell></TableRow>}
              {!isLoading && filtered.length === 0 && <TableRow><TableCell colSpan={7}><Typography sx={{ py: 3, textAlign: 'center' }} color="text.secondary">No students found.</Typography></TableCell></TableRow>}
              {filtered.map((s: any) => (
                <TableRow key={s.student_id} hover>
                  <TableCell>{s.roll_number ?? '—'}</TableCell>
                  <TableCell>
                    <Typography variant="body2" fontWeight={600} sx={{ cursor: 'pointer', '&:hover': { color: 'primary.main' } }}
                      onClick={() => navigate(`/dashboard/academic/students/${s.student_id}`)}>
                      {s.name ?? '—'}
                    </Typography>
                  </TableCell>
                  <TableCell>{s.section ?? '—'}</TableCell>
                  <TableCell>{s.department ?? '—'}</TableCell>
                  <TableCell>{s.year ?? '—'}</TableCell>
                  <TableCell>{s.email ?? '—'}</TableCell>
                  <TableCell align="right">
                    <Button size="small" variant="text" startIcon={<User size={14} />} onClick={() => navigate(`/dashboard/academic/students/${s.student_id}`)}>
                      Profile
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
    </Box>
  )
}