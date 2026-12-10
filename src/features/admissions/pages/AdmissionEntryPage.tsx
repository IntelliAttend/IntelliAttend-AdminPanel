import { useEffect, useState } from 'react'
import { Alert, Box, Button, Card, Snackbar, Tab, Tabs, Typography } from '@mui/material'
import { useNavigate, useParams } from 'react-router-dom'
import { printAdmissionForm, useAdmission, useCreateAdmission, useUpdateAdmission } from '../hooks/useAdmissions'
import type { AdmissionCreatePayload } from '../types'
import AdmissionInfoTab from '../components/AdmissionInfoTab'
import AdditionalInfoTab from '../components/AdditionalInfoTab'
import FeeRecordTab from '../components/FeeRecordTab'
import MedicalRecordTab from '../components/MedicalRecordTab'
import SiblingTab from '../components/SiblingTab'
import OfficeUseTab from '../components/OfficeUseTab'
import DocumentsTab from '../components/DocumentsTab'
import FamilyPhotoTab from '../components/FamilyPhotoTab'
import NotesTab from '../components/NotesTab'
import SubjectsTab from '../components/SubjectsTab'

const TABS = [
  'Admission Info',
  'Additional Info',
  'Fee Record',
  'Medical Record',
  'Sibling',
  'Office Use',
  'Documents',
  'Family Photo',
  'Notes',
  'Subjects',
]

const EMPTY: AdmissionCreatePayload = { student_name: '' }

export default function AdmissionEntryPage() {
  const navigate = useNavigate()
  const { admissionId } = useParams<{ admissionId: string }>()

  const { data: existing } = useAdmission(admissionId)
  const createAdmission = useCreateAdmission()
  const updateAdmission = useUpdateAdmission()

  const [tab, setTab] = useState(0)
  const [form, setForm] = useState<AdmissionCreatePayload>(EMPTY)
  const [serverId, setServerId] = useState<string | undefined>(admissionId)
  const [saving, setSaving] = useState(false)
  const [snack, setSnack] = useState<{ severity: 'success' | 'error' | 'info'; message: string } | null>(null)

  // hydrate from server detail once (effect, not render-time setState)
  useEffect(() => {
    if (existing && existing.id !== serverId) {
      setServerId(existing.id)
      // Map the server detail into the wizard payload (nested lists included).
      setForm({
        student_name: existing.student_name ?? '',
        first_name: existing.first_name ?? null,
        middle_name: existing.middle_name ?? null,
        last_name: existing.last_name ?? null,
        surname: existing.surname ?? null,
        full_name: existing.full_name ?? null,
        admission_date: existing.admission_date ?? null,
        branch: existing.branch ?? null,
        category: existing.category as AdmissionCreatePayload['category'] ?? null,
        study_session: existing.study_session ?? null,
        date_of_joining: existing.date_of_joining ?? null,
        student_mobile: existing.student_mobile ?? null,
        student_email: existing.student_email ?? null,
        performance_contact: existing.performance_contact ?? null,
        emergency_contact: existing.emergency_contact ?? null,
        contact_emails: existing.contact_emails ?? null,
        guardians: existing.guardians ?? [],
        addresses: existing.addresses ?? [],
        contacts: existing.contacts ?? [],
        medical_note: existing.medical_note ?? { notes: '' },
        medical_observations: existing.medical_observations ?? [],
        illness_records: existing.illness_records ?? [],
        office_use: existing.office_use ?? null,
        documents: existing.documents ?? [],
        family_photos: existing.family_photos ?? [],
        siblings: existing.siblings ?? [],
        notes: existing.notes ?? [],
        additional_info: existing.additional_info ?? null,
        ...(existing as any).student_id ? { student_id: (existing as any).student_id } : {},
      } as any)
    }
  }, [existing])

  // This page edits an existing admission; it is not a creation flow.
  if (!admissionId) {
    navigate('/dashboard/academic/admissions', { replace: true })
    return null
  }

  const save = async () => {
    setSaving(true)
    setSnack(null)
    try {
      if (serverId) {
        await updateAdmission.mutateAsync({ admissionId: serverId, payload: form })
        setSnack({ severity: 'success', message: 'Saved successfully.' })
      } else {
        const created = await createAdmission.mutateAsync(form)
        setServerId(created.id)
        navigate(`/dashboard/academic/admissions/${created.id}/entry`, { replace: true })
      }
    } catch (err: any) {
      const status = err?.response?.status
      const detail = err?.response?.data?.detail || err?.message || 'Save failed'
      if (status === 401) setSnack({ severity: 'error', message: 'Session expired. Please log in again.' })
      else if (status === 403) setSnack({ severity: 'error', message: 'You do not have permission to save this admission.' })
      else if (status === 409) setSnack({ severity: 'error', message: `Conflict: ${detail}` })
      else setSnack({ severity: 'error', message: String(detail) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280, mx: 'auto' }}>
      <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>Admission entry</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Capture the student's full record across the tabs below. Save each tab; the workflow
        actions (submit, agree fee, approve, enrol) run from the admissions list.
      </Typography>

      <Card sx={{ mb: 2 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto">
          {TABS.map((t, i) => <Tab key={t} label={t} value={i} />)}
        </Tabs>
      </Card>

      <Card>
        {tab === 0 && (
          <AdmissionInfoTab
            value={form}
            onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
            onSave={save}
            saving={saving}
          />
        )}
        {tab === 1 && (
          <AdditionalInfoTab
            value={form}
            onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
            onSave={save}
            saving={saving}
          />
        )}
        {tab === 2 && (
          <FeeRecordTab
            studentId={(existing as any)?.student_id ?? (form as any)?.student_id ?? null}
          />
        )}
        {tab === 3 && (
          <MedicalRecordTab
            value={form}
            onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
            onSave={save}
            saving={saving}
          />
        )}
        {tab === 4 && (
          <SiblingTab
            value={form.siblings ?? []}
            onChange={(siblings) => setForm((prev) => ({ ...prev, siblings }))}
            onSave={save}
            saving={saving}
          />
        )}
        {tab === 5 && (
          <OfficeUseTab
            value={form.office_use ?? null}
            onChange={(office_use) => setForm((prev) => ({ ...prev, office_use }))}
            onSave={save}
            saving={saving}
          />
        )}
        {tab === 6 && (
          <DocumentsTab
            admissionId={serverId}
            value={form.documents ?? []}
            onChange={(documents) => setForm((prev) => ({ ...prev, documents }))}
            onSave={save}
            saving={saving}
          />
        )}
        {tab === 7 && (
          <FamilyPhotoTab
            admissionId={serverId}
            value={form.family_photos ?? []}
            onChange={(family_photos) => setForm((prev) => ({ ...prev, family_photos }))}
            onSave={save}
            saving={saving}
          />
        )}
        {tab === 8 && (
          <NotesTab
            value={form.notes ?? []}
            onChange={(notes) => setForm((prev) => ({ ...prev, notes }))}
            onSave={save}
            saving={saving}
          />
        )}
        {tab === 9 && <SubjectsTab admissionId={serverId} />}
        {tab > 9 && (
          <Box sx={{ p: 4, textAlign: 'center' }}>
            <Typography color="text.secondary">
              {TABS[tab]} — OPEN: not yet implemented.
            </Typography>
          </Box>
        )}
      </Card>

      <Box sx={{ mt: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Button variant="text" onClick={() => navigate('/dashboard/academic/admissions')}>Back to admissions</Button>
        <Button variant="outlined" disabled={!serverId}
          onClick={() => serverId && printAdmissionForm(serverId).catch((e: any) =>
            setSnack({ severity: 'error', message: String(e?.response?.data?.detail ?? e?.message ?? 'Print failed') }))}>
          Print admission form
        </Button>
      </Box>
      <Snackbar open={!!snack} autoHideDuration={4000} onClose={() => setSnack(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity={snack?.severity ?? 'info'} onClose={() => setSnack(null)} variant="filled" sx={{ width: '100%' }}>
          {snack?.message}
        </Alert>
      </Snackbar>
    </Box>
  )
}
