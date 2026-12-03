import { Box, Button, Card, Stack, TextField, Typography } from '@mui/material'
import { UserX } from 'lucide-react'
import { useState } from 'react'
import { useStudents } from '@hooks/useApi'

export default function WithdrawalPage() {
  const { data: students = [] } = useStudents(500, 0)
  const [selectedStudent, setSelectedStudent] = useState('')
  const [reason, setReason] = useState('')
  const [effectiveDate, setEffectiveDate] = useState('')
  const [message, setMessage] = useState('')

  const handleWithdraw = () => {
    // Wired to workflow engine: POST /students/{id}/transitions type=WITHDRAWAL
    if (!selectedStudent || !reason.trim()) return
    setMessage(`Withdrawal requested for student. (Backend workflow integration pending)`)
    setSelectedStudent('')
    setReason('')
    setEffectiveDate('')
  }

  return (
    <Box sx={{ p: 3, maxWidth: 600, mx: 'auto' }}>
      <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>Student Withdrawal</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>Withdraw a student from the institution.</Typography>

      <Card sx={{ p: 3 }}>
        <Stack spacing={2}>
          <TextField select label="Student" value={selectedStudent} onChange={(e) => setSelectedStudent(e.target.value)} fullWidth size="small" SelectProps={{ native: true }}>
            <option value="">Select student</option>
            {students.map((s: any) => <option key={s.student_id} value={s.student_id}>{s.name} ({s.roll_number})</option>)}
          </TextField>
          <TextField label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} fullWidth size="small" multiline minRows={3} required />
          <TextField label="Effective date" type="date" value={effectiveDate} onChange={(e) => setEffectiveDate(e.target.value)} fullWidth size="small" InputLabelProps={{ shrink: true }} />
          <Button variant="contained" color="error" startIcon={<UserX size={16} />} onClick={handleWithdraw} disabled={!selectedStudent || !reason.trim()}>
            Request withdrawal
          </Button>
          {message && <Typography variant="body2" color="success.main">{message}</Typography>}
        </Stack>
      </Card>
    </Box>
  )
}