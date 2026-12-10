/**
 * Public online application portal — no login required.
 *
 * Reachable at /apply/<institution-slug>. Submitting creates a normal
 * admission enquiry (state: draft) in that institution; the office then
 * works it through the usual wizard. Rate-limited server-side.
 */
import { useMemo, useState } from 'react'
import {
  Alert, Box, Button, Card, Container, MenuItem, Stack, TextField, Typography,
} from '@mui/material'
import { useParams } from 'react-router-dom'
import { usePublicApply, usePublicPortalInfo } from '../hooks/useAdmissions'
import { apiErrorDetail } from '@shared/lib/apiErrors'

export default function PublicApplyPage() {
  const { slug } = useParams<{ slug: string }>()
  const info = usePublicPortalInfo(slug)
  const apply = usePublicApply(slug ?? '')
  const [form, setForm] = useState<Record<string, string>>({})
  const [submitted, setSubmitted] = useState<string | null>(null)

  const set = (k: string, v: string) => setForm((prev) => ({ ...prev, [k]: v }))
  const sections = useMemo(() => {
    const all = info.data?.sections ?? []
    return form.programme_id ? all.filter((s) => !s.programme_id || s.programme_id === form.programme_id) : all
  }, [info.data, form.programme_id])

  if (info.isLoading) {
    return <Container maxWidth="sm" sx={{ py: 8 }}><Typography>Loading…</Typography></Container>
  }
  if (info.isError || !info.data) {
    return (
      <Container maxWidth="sm" sx={{ py: 8 }}>
        <Alert severity="error">
          This application portal could not be found. Check the link with the institution office.
        </Alert>
      </Container>
    )
  }

  if (submitted) {
    return (
      <Container maxWidth="sm" sx={{ py: 8 }}>
        <Card sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="h5" fontWeight={700} sx={{ mb: 1 }}>Application received</Typography>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            {info.data.institution_name} will review your application and contact the guardian
            using the details you provided.
          </Typography>
          <Typography variant="body2" color="text.secondary">Your application number</Typography>
          <Typography variant="h4" fontWeight={800} color="primary.main">{submitted}</Typography>
        </Card>
      </Container>
    )
  }

  const submit = async () => {
    try {
      const out = await apply.mutateAsync({
        student_name: form.student_name,
        dob: form.dob || null,
        gender: form.gender || null,
        previous_school: form.previous_school || null,
        previous_class: form.previous_class || null,
        previous_percentage: form.previous_percentage ? Number(form.previous_percentage) : null,
        guardian_name: form.guardian_name || null,
        guardian_relation: form.guardian_relation || null,
        guardian_phone: form.guardian_phone || null,
        guardian_email: form.guardian_email || null,
        programme_id: form.programme_id || null,
        section_id: form.section_id || null,
        address: form.address || null,
        city: form.city || null,
        state_name: form.state_name || null,
        pincode: form.pincode || null,
      })
      setSubmitted(out.application_no)
    } catch (e) {
      setForm((prev) => ({ ...prev, _error: apiErrorDetail(e, 'Submission failed. Please try again.') }))
    }
  }

  return (
    <Container maxWidth="sm" sx={{ py: 6 }}>
      <Typography variant="h4" fontWeight={800} sx={{ mb: 1 }}>
        Apply to {info.data.institution_name}
      </Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>
        Fill in the student and guardian details. The office will verify documents and confirm next steps.
      </Typography>

      {form._error && <Alert severity="error" sx={{ mb: 2 }}>{form._error}</Alert>}

      <Card sx={{ p: 3 }}>
        <Stack spacing={2}>
          <TextField label="Student name *" value={form.student_name ?? ''} onChange={(e) => set('student_name', e.target.value)} fullWidth />
          <Stack direction="row" spacing={2}>
            <TextField label="Date of birth" type="date" value={form.dob ?? ''} onChange={(e) => set('dob', e.target.value)} InputLabelProps={{ shrink: true }} fullWidth />
            <TextField select label="Gender" value={form.gender ?? ''} onChange={(e) => set('gender', e.target.value)} fullWidth>
              <MenuItem value="">—</MenuItem>
              <MenuItem value="F">Female</MenuItem>
              <MenuItem value="M">Male</MenuItem>
              <MenuItem value="O">Other</MenuItem>
            </TextField>
          </Stack>
          <TextField label="Previous school" value={form.previous_school ?? ''} onChange={(e) => set('previous_school', e.target.value)} fullWidth />
          <Stack direction="row" spacing={2}>
            <TextField label="Previous class" value={form.previous_class ?? ''} onChange={(e) => set('previous_class', e.target.value)} fullWidth />
            <TextField label="Previous %" type="number" value={form.previous_percentage ?? ''} onChange={(e) => set('previous_percentage', e.target.value)} fullWidth />
          </Stack>
          <TextField label="Address" value={form.address ?? ''} onChange={(e) => set('address', e.target.value)} fullWidth />
          <Stack direction="row" spacing={2}>
            <TextField label="City" value={form.city ?? ''} onChange={(e) => set('city', e.target.value)} fullWidth />
            <TextField label="State" value={form.state_name ?? ''} onChange={(e) => set('state_name', e.target.value)} fullWidth />
            <TextField label="PIN" value={form.pincode ?? ''} onChange={(e) => set('pincode', e.target.value)} fullWidth />
          </Stack>
          <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 2 }}>
            <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>Guardian</Typography>
            <Stack spacing={2}>
              <Stack direction="row" spacing={2}>
                <TextField label="Guardian name" value={form.guardian_name ?? ''} onChange={(e) => set('guardian_name', e.target.value)} fullWidth />
                <TextField label="Relation" value={form.guardian_relation ?? ''} onChange={(e) => set('guardian_relation', e.target.value)} placeholder="Father / Mother" fullWidth />
              </Stack>
              <Stack direction="row" spacing={2}>
                <TextField label="Guardian phone" value={form.guardian_phone ?? ''} onChange={(e) => set('guardian_phone', e.target.value)} fullWidth />
                <TextField label="Guardian email" value={form.guardian_email ?? ''} onChange={(e) => set('guardian_email', e.target.value)} fullWidth />
              </Stack>
            </Stack>
          </Box>
          {(info.data.programmes.length > 0 || info.data.sections.length > 0) && (
            <Box sx={{ borderTop: 1, borderColor: 'divider', pt: 2 }}>
              <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 1.5 }}>Course preference</Typography>
              <Stack direction="row" spacing={2}>
                <TextField select label="Programme" value={form.programme_id ?? ''} onChange={(e) => { set('programme_id', e.target.value); set('section_id', '') }} fullWidth>
                  <MenuItem value="">No preference</MenuItem>
                  {info.data.programmes.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
                </TextField>
                <TextField select label="Section" value={form.section_id ?? ''} onChange={(e) => set('section_id', e.target.value)} fullWidth>
                  <MenuItem value="">No preference</MenuItem>
                  {sections.map((s) => <MenuItem key={s.id} value={s.id}>{s.name}</MenuItem>)}
                </TextField>
              </Stack>
            </Box>
          )}
          <Button variant="contained" size="large" disabled={!form.student_name?.trim() || apply.isPending}
            onClick={() => void submit()}>
            {apply.isPending ? 'Submitting…' : 'Submit application'}
          </Button>
        </Stack>
      </Card>
    </Container>
  )
}
