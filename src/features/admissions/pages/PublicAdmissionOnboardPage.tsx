import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Alert, Box, Button, Card, CardContent, CircularProgress, Container, Divider, Stack, TextField, Typography } from '@mui/material'
import { CheckCircle2, Save } from 'lucide-react'

type AdmissionData = {
  id: string
  student_name: string
  application_no: string
  state: string
  guardian_name?: string | null
  guardian_phone_masked?: string | null
  additional_info?: Record<string, unknown> | null
  medical_note?: { notes?: string } | null
  medical_observations?: Array<Record<string, unknown>>
  siblings?: Array<Record<string, unknown>>
  documents?: Array<Record<string, unknown>>
  family_photos?: Array<Record<string, unknown>>
  notes?: Array<Record<string, unknown>>
}

export default function PublicAdmissionOnboardPage() {
  const { token = '' } = useParams()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [data, setData] = useState<AdmissionData | null>(null)

  // simple editable fields
  const [annualIncome, setAnnualIncome] = useState('')
  const [category, setCategory] = useState('')
  const [medicalNotes, setMedicalNotes] = useState('')
  const [allergies, setAllergies] = useState('')
  const [parentNote, setParentNote] = useState('')

  useEffect(() => {
    let alive = true
    ;(async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch(`/api/v1/admissions/public/onboard/${encodeURIComponent(token)}`)
        const json = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error((json && (json.detail || json.message)) || 'Could not open this onboarding link')
        if (!alive) return
        const d = json as AdmissionData
        setData(d)
        const ai = (d.additional_info || {}) as any
        setAnnualIncome(String(ai.annual_income ?? ai.annualIncome ?? ''))
        setCategory(String(ai.category ?? ''))
        const mn = (d.medical_note || {}) as any
        setMedicalNotes(String(mn.notes ?? ''))
        setAllergies(String(mn.allergies ?? ''))
      } catch (e: any) {
        if (!alive) return
        setError(e?.message || 'This onboarding link is invalid or expired.')
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => { alive = false }
  }, [token])

  const save = async () => {
    if (!data) return
    setSaving(true)
    setError(null)
    setSuccess(null)
    try {
      const additional_info = { ...(data.additional_info || {}), annual_income: annualIncome, category }
      const medical_note = { ...(data.medical_note || {}), notes: medicalNotes, allergies }
      const notes = [...(data.notes || [])]
      if (parentNote.trim()) {
        notes.push({ note: parentNote.trim(), source: 'guardian_link', recorded_at: new Date().toISOString() })
      }
      const res = await fetch(`/api/v1/admissions/public/onboard/${encodeURIComponent(token)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ additional_info, medical_note, notes }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error((json && (json.detail || json.message)) || 'Could not save details')
      setData({ ...data, additional_info, medical_note, notes })
      setParentNote('')
      setSuccess('Details saved securely. You can reopen this link to update remaining information before it expires.')
    } catch (e: any) {
      setError(e?.message || 'Could not save details')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: '#f6f8fb', py: 4 }}>
      <Container maxWidth="md">
        <Card sx={{ borderRadius: 3, boxShadow: '0 8px 30px rgba(0,0,0,0.06)' }}>
          <CardContent sx={{ p: { xs: 2, md: 4 } }}>
            <Typography variant="h5" fontWeight={800} gutterBottom>
              Admission Onboarding
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Complete the remaining admission details for the student. This secure link was sent to the verified guardian phone.
            </Typography>

            {loading && <Stack alignItems="center" sx={{ py: 6 }}><CircularProgress /></Stack>}
            {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
            {success && <Alert severity="success" icon={<CheckCircle2 size={18} />} sx={{ mb: 2 }}>{success}</Alert>}

            {data && !loading && (
              <Stack spacing={2.5}>
                <Alert severity="info">
                  Student: <b>{data.student_name}</b> {data.application_no ? `(Application ${data.application_no})` : ''} · Guardian: {data.guardian_name || '—'} ({data.guardian_phone_masked || 'verified phone'})
                </Alert>

                <Typography variant="subtitle1" fontWeight={700}>Additional Info</Typography>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                  <TextField label="Annual income" value={annualIncome} onChange={(e) => setAnnualIncome(e.target.value)} fullWidth />
                  <TextField label="Category" value={category} onChange={(e) => setCategory(e.target.value)} fullWidth />
                </Stack>

                <Divider />
                <Typography variant="subtitle1" fontWeight={700}>Medical Record</Typography>
                <TextField label="Allergies / conditions" value={allergies} onChange={(e) => setAllergies(e.target.value)} fullWidth />
                <TextField label="Medical notes" value={medicalNotes} onChange={(e) => setMedicalNotes(e.target.value)} fullWidth multiline minRows={2} />

                <Divider />
                <Typography variant="subtitle1" fontWeight={700}>Notes for the school (optional)</Typography>
                <TextField label="Add a note" value={parentNote} onChange={(e) => setParentNote(e.target.value)} fullWidth multiline minRows={2} helperText="This note will be added to the admission record." />

                <Alert severity="warning">
                  For documents, family photo, sibling details, subjects, and fee-record supporting documents, please contact the admission office or use the next version of this portal section. The details you save here are recorded securely against this admission.
                </Alert>

                <Box>
                  <Button variant="contained" startIcon={<Save size={16} />} onClick={() => void save()} disabled={saving}>
                    {saving ? 'Saving…' : 'Save details'}
                  </Button>
                </Box>
              </Stack>
            )}
          </CardContent>
        </Card>
      </Container>
    </Box>
  )
}
