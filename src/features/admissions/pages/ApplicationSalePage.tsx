import { Box, Button, Card, Stack, TextField, Typography } from '@mui/material'
import { FilePlus2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'

export default function ApplicationSalePage() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ applicantName: '', phone: '', amount: '', receiptNo: '', soldBy: '', notes: '' })
  const [saved, setSaved] = useState(false)

  const handleSave = () => {
    // Store locally for now; backend endpoint can be wired later
    const sales = JSON.parse(localStorage.getItem('application_sales') || '[]')
    sales.push({ ...form, soldAt: new Date().toISOString() })
    localStorage.setItem('application_sales', JSON.stringify(sales))
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
    setForm({ applicantName: '', phone: '', amount: '', receiptNo: '', soldBy: '', notes: '' })
  }

  return (
    <Box sx={{ p: 3, maxWidth: 600, mx: 'auto' }}>
      <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>Application Sale</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>Record application form sales to walk-in enquirers.</Typography>

      <Card sx={{ p: 3 }}>
        <Stack spacing={2}>
          <TextField label="Applicant name" value={form.applicantName} onChange={(e) => setForm({ ...form, applicantName: e.target.value })} fullWidth size="small" />
          <TextField label="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} fullWidth size="small" />
          <TextField label="Amount" type="number" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} fullWidth size="small" />
          <TextField label="Receipt number" value={form.receiptNo} onChange={(e) => setForm({ ...form, receiptNo: e.target.value })} fullWidth size="small" />
          <TextField label="Sold by" value={form.soldBy} onChange={(e) => setForm({ ...form, soldBy: e.target.value })} fullWidth size="small" />
          <TextField label="Notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} fullWidth size="small" multiline minRows={2} />
          <Button variant="contained" startIcon={<FilePlus2 size={16} />} onClick={handleSave} disabled={!form.applicantName.trim()}>
            Record sale
          </Button>
          {saved && <Typography variant="body2" color="success.main">Sale recorded.</Typography>}
        </Stack>
      </Card>
    </Box>
  )
}