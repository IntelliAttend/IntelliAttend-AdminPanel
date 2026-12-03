import { Box, Button, Card, Stack, TextField, Typography } from '@mui/material'
import { MessageSquare, Send } from 'lucide-react'
import { useState } from 'react'

export default function EnquiryCommunicationPage() {
  const [message, setMessage] = useState('')
  const [cohort, setCohort] = useState('all')
  const [sent, setSent] = useState(false)

  const handleSend = () => {
    // Wired to notification service later
    setSent(true)
    setTimeout(() => setSent(false), 3000)
    setMessage('')
  }

  return (
    <Box sx={{ p: 3, maxWidth: 700, mx: 'auto' }}>
      <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>Enquiry Communication</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>Send SMS/voice campaigns to enquiry cohorts.</Typography>

      <Card sx={{ p: 3 }}>
        <Stack spacing={2}>
          <TextField select label="Cohort" value={cohort} onChange={(e) => setCohort(e.target.value)} fullWidth size="small" SelectProps={{ native: true }}>
            <option value="all">All enquiries</option>
            <option value="draft">Draft enquiries</option>
            <option value="registered">Registered enquiries</option>
          </TextField>
          <TextField label="Message template" value={message} onChange={(e) => setMessage(e.target.value)} fullWidth size="small" multiline minRows={4} placeholder="Enter your message..." />
          <Button variant="contained" startIcon={<Send size={16} />} onClick={handleSend} disabled={!message.trim()}>
            Send campaign
          </Button>
          {sent && <Typography variant="body2" color="success.main">Campaign queued.</Typography>}
        </Stack>
      </Card>
    </Box>
  )
}