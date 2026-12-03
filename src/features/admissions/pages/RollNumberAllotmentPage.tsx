import { Box, Button, Card, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, TextField, Typography } from '@mui/material'
import { Hash, Save } from 'lucide-react'
import { useState } from 'react'
import { useStudents, useUpdateStudent } from '@hooks/useApi'

export default function RollNumberAllotmentPage() {
  const { data: students = [] } = useStudents(500, 0)
  const updateStudent = useUpdateStudent()

  const [prefix, setPrefix] = useState('STU')
  const [startNum, setStartNum] = useState(1)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const preview = students.map((s: any, i: number) => ({
    ...s,
    newRoll: `${prefix}${String(startNum + i).padStart(4, '0')}`,
  }))

  const handleAllot = async () => {
    setSaving(true)
    setMessage('')
    try {
      for (const s of preview) {
        await updateStudent.mutateAsync({ id: s.student_id, roll_number: s.newRoll } as any)
      }
      setMessage(`Roll numbers assigned to ${preview.length} students.`)
    } catch (e: any) {
      setMessage(e?.response?.data?.detail ?? 'Allotment failed.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Box sx={{ p: 3, maxWidth: 900, mx: 'auto' }}>
      <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>Roll Number Allotment</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>Bulk assign roll numbers to students.</Typography>

      <Card sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="center">
          <TextField size="small" label="Prefix" value={prefix} onChange={(e) => setPrefix(e.target.value)} sx={{ width: 120 }} />
          <TextField size="small" label="Start number" type="number" value={startNum} onChange={(e) => setStartNum(Number(e.target.value))} sx={{ width: 140 }} />
          <Button variant="contained" startIcon={<Save size={16} />} disabled={saving || students.length === 0} onClick={handleAllot}>
            {saving ? 'Allotting...' : `Allot ${students.length} roll numbers`}
          </Button>
          {message && <Typography variant="body2" color="success.main">{message}</Typography>}
        </Stack>
      </Card>

      <Card>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Student</TableCell>
                <TableCell>Current Roll No</TableCell>
                <TableCell>New Roll No</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {preview.map((s: any) => (
                <TableRow key={s.student_id}>
                  <TableCell>{s.name ?? '—'}</TableCell>
                  <TableCell>{s.roll_number ?? '—'}</TableCell>
                  <TableCell><Typography fontWeight={600} color="primary.main">{s.newRoll}</Typography></TableCell>
                </TableRow>
              ))}
              {students.length === 0 && (
                <TableRow><TableCell colSpan={3} align="center"><Typography variant="body2" color="text.secondary" sx={{ py: 3 }}>No students found.</Typography></TableCell></TableRow>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
    </Box>
  )
}