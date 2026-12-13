import { useState } from 'react'
import { Alert, Box, Button, Card, Chip, Grid, Stack, TextField, Typography } from '@mui/material'
import { ArrowLeft, Copy, Send } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAdmission, useParentLink } from '../hooks/useAdmissions'
import { STATE_LABELS, STATE_COLORS } from '../constants'

export default function AdmissionDetail() {
  const navigate = useNavigate()
  const { admissionId } = useParams<{ admissionId: string }>()
  const { data: admission, isLoading } = useAdmission(admissionId)
  const parentLink = useParentLink()
  const [link, setLink] = useState<string | null>(null)
  const [linkNotice, setLinkNotice] = useState<string | null>(null)

  if (isLoading) return <Box sx={{ p: 3 }}><Typography>Loading admission...</Typography></Box>
  if (!admission) return <Box sx={{ p: 3 }}><Typography>Admission not found.</Typography></Box>

  const a = admission as any

  return (
    <Box sx={{ p: 3, maxWidth: 1000, mx: 'auto' }}>
      <Button startIcon={<ArrowLeft size={16} />} onClick={() => navigate('/dashboard/academic/admissions')} sx={{ mb: 2 }}>
        Back to admissions
      </Button>

      <Stack direction="row" alignItems="center" spacing={2} sx={{ mb: 3 }}>
        <Typography variant="h5" fontWeight={700}>{a.student_name}</Typography>
        <Chip label={STATE_LABELS[a.state] ?? a.state} color={STATE_COLORS[a.state] ?? 'default'} />
      </Stack>

      <Card sx={{ p: 2, mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={700} sx={{ mb: 0.5 }}>
          Parent completion link
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
          The office captured the minimum details. Send this signed link to the guardian so they can
          verify their phone by WhatsApp OTP and complete the remaining application on the same admission.
        </Typography>
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          <Button
            variant="contained"
            disabled={parentLink.isPending || !a.guardian_phone}
            onClick={() => void parentLink.mutateAsync({ admissionId: a.id, sendWhatsapp: false })
              .then((r) => { setLink(r.url); setLinkNotice('Link ready — copy it or send it on WhatsApp.') })}
          >
            Generate link
          </Button>
          <Button
            variant="outlined"
            startIcon={<Send size={15} />}
            disabled={parentLink.isPending || !a.guardian_phone}
            onClick={() => void parentLink.mutateAsync({ admissionId: a.id, sendWhatsapp: true })
              .then((r) => {
                setLink(r.url)
                setLinkNotice(r.sent_whatsapp
                  ? `Link sent to ${a.guardian_phone} on WhatsApp.`
                  : 'WhatsApp is not configured here — copy and send the link manually.')
              })}
          >
            Send on WhatsApp
          </Button>
        </Stack>
        {link && (
          <Stack direction="row" spacing={1} sx={{ mt: 1.5 }}>
            <TextField fullWidth size="small" label="Parent form link" value={link} InputProps={{ readOnly: true }} />
            <Button
              variant="outlined"
              startIcon={<Copy size={15} />}
              onClick={() => void navigator.clipboard.writeText(link)}
            >
              Copy
            </Button>
          </Stack>
        )}
        {linkNotice && <Alert severity="info" sx={{ mt: 1.5 }}>{linkNotice}</Alert>}
      </Card>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>Applicant</Typography>
            <Stack spacing={0.5}>
              <Typography variant="body2">Application No: {a.application_no}</Typography>
              <Typography variant="body2">Admission No: {a.admission_no ?? '—'}</Typography>
              <Typography variant="body2">DOB: {a.dob ?? '—'}</Typography>
              <Typography variant="body2">Gender: {a.gender ?? '—'}</Typography>
              <Typography variant="body2">Blood Group: {a.blood_group ?? '—'}</Typography>
              <Typography variant="body2">Surname: {a.surname ?? '—'}</Typography>
              <Typography variant="body2">Full Name: {a.full_name ?? '—'}</Typography>
            </Stack>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>Guardian & Contact</Typography>
            <Stack spacing={0.5}>
              <Typography variant="body2">Guardian: {a.guardian_name ?? '—'}</Typography>
              <Typography variant="body2">Relation: {a.guardian_relation ?? '—'}</Typography>
              <Typography variant="body2">Phone: {a.guardian_phone ?? '—'}</Typography>
              <Typography variant="body2">Email: {a.guardian_email ?? '—'}</Typography>
              <Typography variant="body2">Occupation: {a.guardian_occupation ?? '—'}</Typography>
              <Typography variant="body2">Address: {a.address ?? '—'}</Typography>
              <Typography variant="body2">City: {a.city ?? '—'}</Typography>
              <Typography variant="body2">State: {a.state_name ?? '—'}</Typography>
              <Typography variant="body2">Pincode: {a.pincode ?? '—'}</Typography>
            </Stack>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>Academic</Typography>
            <Stack spacing={0.5}>
              <Typography variant="body2">Admission Type: {a.admission_type ?? '—'}</Typography>
              <Typography variant="body2">Campus: {a.campus_id ?? '—'}</Typography>
              <Typography variant="body2">Programme: {a.programme_id ?? '—'}</Typography>
              <Typography variant="body2">Section: {a.section_id ?? '—'}</Typography>
              <Typography variant="body2">Batch Year: {a.batch_year ?? '—'}</Typography>
              <Typography variant="body2">Previous School: {a.previous_school ?? '—'}</Typography>
              <Typography variant="body2">Previous Class: {a.previous_class ?? '—'}</Typography>
              <Typography variant="body2">Previous Board: {a.previous_board ?? '—'}</Typography>
              <Typography variant="body2">Previous %: {a.previous_percentage ?? '—'}</Typography>
            </Stack>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>Medical & Office</Typography>
            <Stack spacing={0.5}>
              <Typography variant="body2">Allergies: {a.allergies ?? '—'}</Typography>
              <Typography variant="body2">Chronic: {a.chronic_conditions ?? '—'}</Typography>
              <Typography variant="body2">Medication: {a.medication ?? '—'}</Typography>
              <Typography variant="body2">Medical Notes: {a.medical_notes ?? '—'}</Typography>
              <Typography variant="body2">Source: {a.source ?? '—'}</Typography>
              <Typography variant="body2">Campaign: {a.campaign ?? '—'}</Typography>
              <Typography variant="body2">Counsellor: {a.counsellor ?? '—'}</Typography>
              <Typography variant="body2">Enquiry Fee: {a.enquiry_fee ?? '—'}</Typography>
              <Typography variant="body2">Remarks: {a.remarks ?? '—'}</Typography>
            </Stack>
          </Card>
        </Grid>

        <Grid size={{ xs: 12 }}>
          <Card sx={{ p: 2 }}>
            <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 1 }}>Workflow & Enrolment</Typography>
            <Stack spacing={0.5}>
              <Typography variant="body2">State: {STATE_LABELS[a.state] ?? a.state}</Typography>
              <Typography variant="body2">Fee Structure: {a.fee_structure_id ?? '—'}</Typography>
              <Typography variant="body2">Approved By: {a.approved_by ?? '—'}</Typography>
              <Typography variant="body2">Approved At: {a.approved_at ?? '—'}</Typography>
              <Typography variant="body2">Student ID: {a.student_id ?? '—'}</Typography>
              <Typography variant="body2">Roll Number: {a.roll_number ?? '—'}</Typography>
              <Typography variant="body2">Enrolled At: {a.enrolled_at ?? '—'}</Typography>
              <Typography variant="body2">Checklists: {a.checklist_instance_ids?.length ?? 0}</Typography>
              <Typography variant="body2">Created: {a.created_at ?? '—'}</Typography>
            </Stack>
          </Card>
        </Grid>
      </Grid>
    </Box>
  )
}