import { Box, Button, Card, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material'
import { GraduationCap, RefreshCw } from 'lucide-react'
import { useState } from 'react'
import { useStudents } from '@hooks/useApi'

export default function PromotionPage() {
  const { data: students = [] } = useStudents(500, 0)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [targetClass, setTargetClass] = useState('')
  const [message, setMessage] = useState('')

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) { next.delete(id) } else { next.add(id) }
      return next
    })
  }

  const handlePromote = () => {
    // Wired to workflow engine: POST /students/{id}/transitions type=PROMOTION
    setMessage(`Promotion requested for ${selected.size} students to ${targetClass}. (Backend workflow integration pending)`)
    setSelected(new Set())
  }

  return (
    <Box sx={{ p: 3, maxWidth: 1000, mx: 'auto' }}>
      <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>Student Promotion</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>Promote eligible students to the next class.</Typography>

      <Card sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="center">
          <TextField size="small" label="Target class" value={targetClass} onChange={(e) => setTargetClass(e.target.value)} sx={{ minWidth: 200 }} placeholder="e.g., Class 2" />
          <Button variant="contained" disabled={selected.size === 0 || !targetClass} onClick={handlePromote}>
            Promote {selected.size} student(s)
          </Button>
          {message && <Typography variant="body2" color="success.main">{message}</Typography>}
        </Stack>
      </Card>

      <Card>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell padding="checkbox">
                  <input type="checkbox" checked={selected.size === students.length && students.length > 0} onChange={() => { if (selected.size === students.length) setSelected(new Set()); else setSelected(new Set(students.map((s: any) => s.student_id))) }} />
                </TableCell>
                <TableCell>Roll No</TableCell>
                <TableCell>Name</TableCell>
                <TableCell>Section</TableCell>
                <TableCell>Year</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {students.map((s: any) => (
                <TableRow key={s.student_id} hover onClick={() => toggle(s.student_id)} sx={{ cursor: 'pointer' }}>
                  <TableCell padding="checkbox">
                    <input type="checkbox" checked={selected.has(s.student_id)} onChange={() => toggle(s.student_id)} />
                  </TableCell>
                  <TableCell>{s.roll_number ?? '—'}</TableCell>
                  <TableCell>{s.name ?? '—'}</TableCell>
                  <TableCell>{s.section ?? '—'}</TableCell>
                  <TableCell>{s.year ?? '—'}</TableCell>
                </TableRow>
              ))}
              {students.length === 0 && (
                <TableRow><TableCell colSpan={5} align="center"><Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>No students found.</Typography></TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
    </Box>
  )
}