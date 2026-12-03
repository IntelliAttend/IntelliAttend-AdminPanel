import { Box, Button, Card, Checkbox, FormControl, InputLabel, MenuItem, Select, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material'
import { Save, Users } from 'lucide-react'
import { useState } from 'react'
import { useStudents, useSections, useUpdateStudent } from '@hooks/useApi'

export default function SectionAllotmentPage() {
  const { data: students = [] } = useStudents(500, 0)
  const { data: sections = [] } = useSections()
  const updateStudent = useUpdateStudent()

  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [targetSection, setTargetSection] = useState('')
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) { next.delete(id) } else { next.add(id) }
      return next
    })
  }

  const selectAll = () => {
    if (selected.size === students.length) setSelected(new Set())
    else setSelected(new Set(students.map((s: any) => s.student_id)))
  }

  const handleAllot = async () => {
    if (!targetSection || selected.size === 0) return
    setSaving(true)
    setMessage('')
    try {
      for (const sid of selected) {
        await updateStudent.mutateAsync({ id: sid, section_id: targetSection } as any)
      }
      setMessage(`Allotted ${selected.size} students to section ${targetSection}.`)
      setSelected(new Set())
    } catch (e: any) {
      setMessage(e?.response?.data?.detail ?? 'Allotment failed.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Box sx={{ p: 3, maxWidth: 1100, mx: 'auto' }}>
      <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>Section Allotment</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>Bulk assign students to sections.</Typography>

      <Card sx={{ p: 2, mb: 2 }}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems="center">
          <FormControl size="small" sx={{ minWidth: 240 }}>
            <InputLabel>Target section</InputLabel>
            <Select label="Target section" value={targetSection} onChange={(e) => setTargetSection(e.target.value)}>
              <MenuItem value="">Select section</MenuItem>
              {sections.map((s: any) => <MenuItem key={s.id ?? s.section_id} value={s.id ?? s.section_id}>{s.name ?? s.id}</MenuItem>)}
            </Select>
          </FormControl>
          <Button variant="contained" startIcon={<Save size={16} />} disabled={!targetSection || selected.size === 0 || saving} onClick={handleAllot}>
            {saving ? 'Allotting...' : `Allot ${selected.size} student(s)`}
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
                  <input type="checkbox" checked={selected.size === students.length && students.length > 0} onChange={selectAll} />
                </TableCell>
                <TableCell>Roll No</TableCell>
                <TableCell>Name</TableCell>
                <TableCell>Section</TableCell>
                <TableCell>Department</TableCell>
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
                  <TableCell>{s.section ?? s.section_id ?? '—'}</TableCell>
                  <TableCell>{s.department ?? '—'}</TableCell>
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