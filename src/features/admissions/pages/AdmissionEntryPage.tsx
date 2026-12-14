import { useEffect, useState } from 'react'
import {
  Alert, alpha, Box, Button, Card, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, LinearProgress, Snackbar, Stack, Tab, Tabs, Typography,
} from '@mui/material'
import { CheckCircle2, CircleSlash, Lock, RotateCcw, Trash2 } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuthStore } from '@features/auth/store/authStore'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import {
  printAdmissionForm, useAdmission, useAdmissionAction, useAdmissionReadiness,
  useAttestAdmission, useCreateAdmission, useDeleteAdmission, useUpdateAdmission,
} from '../hooks/useAdmissions'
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
import DeletedRecordView from '../components/DeletedRecordView'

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

/** Onboarding tabs in entry order; `attest` is the backend attestation tab
 *  name for sections that can be confirmed as truthfully empty. */
const TAB_PROGRESS: { key: string; label: string; attest?: string }[] = [
  { key: 'admission_info', label: 'Admission Info' },
  { key: 'additional_info', label: 'Additional Info' },
  { key: 'fee_record', label: 'Fee Record' },
  { key: 'medical', label: 'Medical', attest: 'medical' },
  { key: 'sibling', label: 'Sibling', attest: 'siblings' },
  { key: 'office_use', label: 'Office Use' },
  { key: 'documents', label: 'Documents' },
  { key: 'family_photos', label: 'Family Photo', attest: 'family_photos' },
  { key: 'notes', label: 'Notes', attest: 'notes' },
  { key: 'subjects', label: 'Subjects' },
]

const progressTierColor = (pct: number) => (pct >= 75 ? '#10b981' : pct >= 50 ? '#f59e0b' : '#ef4444')

export default function AdmissionEntryPage() {
  const navigate = useNavigate()
  const { admissionId } = useParams<{ admissionId: string }>()

  const { data: existing } = useAdmission(admissionId)
  const { data: readiness } = useAdmissionReadiness(admissionId)
  const createAdmission = useCreateAdmission()
  const updateAdmission = useUpdateAdmission()

  const [tab, setTab] = useState(0)
  const [form, setForm] = useState<AdmissionCreatePayload>(EMPTY)
  const [serverId, setServerId] = useState<string | undefined>(admissionId)
  const [saving, setSaving] = useState(false)
  const [snack, setSnack] = useState<{ severity: 'success' | 'error' | 'info'; message: string } | null>(null)
  const actAdmission = useAdmissionAction()
  const deleteAdmission = useDeleteAdmission()
  const attestAdmission = useAttestAdmission()
  const role = useAuthStore((s) => s.role)
  const [confirmKind, setConfirmKind] = useState<'cancel' | 'resume' | 'delete' | null>(null)

  const isDeleted = Boolean(existing?.deleted_at)
  const progressPct = existing?.onboarding_progress ?? 0
  const progressTabs = existing?.onboarding_tabs ?? {}
  const doneCount = TAB_PROGRESS.filter((t) => progressTabs[t.key]).length
  const canCancel = ['draft', 'registered', 'fee_agreed', 'fee_selected'].includes(existing?.state ?? '')
  const canResume = existing?.state === 'cancelled'
  const canDelete = !isDeleted && existing?.state !== 'student' && ['admin', 'principal', 'super_admin'].includes(role ?? '')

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
    if (isDeleted) {
      setSnack({ severity: 'error', message: 'Deleted admissions are read-only.' })
      return
    }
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

  const performWorkflow = async () => {
    if (!serverId || !confirmKind) return
    try {
      if (confirmKind === 'delete') {
        await deleteAdmission.mutateAsync(serverId)
        setSnack({ severity: 'success', message: 'Admission deleted. The record is now read-only.' })
        setConfirmKind(null)
        navigate('/dashboard/academic/admissions')
        return
      }
      await actAdmission.mutateAsync({ admissionId: serverId, action: confirmKind })
      setSnack({
        severity: 'success',
        message: confirmKind === 'cancel' ? 'Admission cancelled. You can resume it later.' : 'Admission resumed as draft.',
      })
      setConfirmKind(null)
    } catch (e: unknown) {
      setSnack({ severity: 'error', message: apiErrorDetail(e, 'That action was refused.') })
    }
  }

  const handleAttest = async (tab: string, label: string) => {
    if (!serverId) return
    try {
      await attestAdmission.mutateAsync({ id: serverId, tab })
      setSnack({ severity: 'success', message: `${label} confirmed as none.` })
    } catch (e: unknown) {
      setSnack({ severity: 'error', message: apiErrorDetail(e, 'Could not confirm.') })
    }
  }

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280, mx: 'auto' }}>
      <Typography variant="h5" fontWeight={700} sx={{ mb: 0.5 }}>Admission entry</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Capture the student's full record across the tabs below. Save each tab; the workflow
        actions (submit, agree fee, approve, enrol) run from the admissions list.
      </Typography>

      {isDeleted && (
        <Alert severity="error" variant="outlined" icon={<Lock size={18} />} sx={{ mb: 2 }}>
          This admission was deleted — the record below is read-only and kept for audit. It cannot be edited or restored.
        </Alert>
      )}

      {existing && !isDeleted && (
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>
          {canResume && (
            <Button size="small" variant="outlined" color="success" startIcon={<RotateCcw size={15} />} onClick={() => setConfirmKind('resume')}>
              Resume admission
            </Button>
          )}
          {canCancel && (
            <Button size="small" variant="outlined" color="error" startIcon={<CircleSlash size={15} />} onClick={() => setConfirmKind('cancel')}>
              Cancel admission
            </Button>
          )}
          {canDelete && (
            <Button size="small" variant="outlined" color="error" startIcon={<Trash2 size={15} />} onClick={() => setConfirmKind('delete')}>
              Delete admission
            </Button>
          )}
        </Stack>
      )}

      {existing && !isDeleted && (
        <Card variant="outlined" sx={{ p: 2, mb: 2 }}>
          <Stack spacing={1.5}>
            <Stack direction="row" alignItems="center" spacing={2}>
              <Box sx={{ flexGrow: 1 }}>
                <Typography variant="subtitle1" fontWeight={700}>Admission onboarding</Typography>
                <Typography variant="body2" color="text.secondary">
                  {doneCount} of {TAB_PROGRESS.length} sections complete — 100% means the student is fully onboarded.
                </Typography>
              </Box>
              <Typography sx={{ fontWeight: 800, fontSize: '1.4rem', color: progressTierColor(progressPct), lineHeight: 1 }}>
                {progressPct}%
              </Typography>
            </Stack>
            <LinearProgress
              variant="determinate"
              value={progressPct}
              sx={{
                height: 10, borderRadius: 5,
                bgcolor: (theme) => (theme.palette.mode === 'dark' ? alpha('#fff', 0.06) : alpha('#000', 0.06)),
                '& .MuiLinearProgress-bar': { borderRadius: 5, bgcolor: progressTierColor(progressPct) },
              }}
            />
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
              {TAB_PROGRESS.map((t) => {
                const done = Boolean(progressTabs[t.key])
                const attestable = Boolean(t.attest) && !done
                return (
                  <Chip
                    key={t.key}
                    size="small"
                    label={t.label}
                    icon={done ? <CheckCircle2 size={13} /> : undefined}
                    color={done ? 'success' : attestable ? 'warning' : 'default'}
                    variant={done ? 'filled' : 'outlined'}
                    onClick={attestable ? () => void handleAttest(t.attest as string, t.label) : undefined}
                    sx={attestable ? { cursor: 'pointer' } : undefined}
                    title={attestable ? `Confirm: no ${t.label.toLowerCase()} to record` : undefined}
                  />
                )
              })}
            </Box>
            <Typography variant="caption" color="text.secondary">
              Highlighted sections can be tapped to confirm there is nothing to record for them.
            </Typography>
          </Stack>
        </Card>
      )}

      {readiness && !isDeleted && (
        <Card variant="outlined" sx={{ p: 2, mb: 2 }}>
          <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mb: 1.5 }}>
            <Typography variant="subtitle1" fontWeight={700}>Ready to enrol</Typography>
            <Chip
              size="small"
              color={readiness.can_enrol ? 'success' : 'warning'}
              label={readiness.can_enrol ? 'All checks passed' : `${readiness.blocking.length} blocking item(s)`}
            />
            <Typography variant="caption" color="text.secondary">
              Enrol is available from the admissions list — these checks run again at enrolment.
            </Typography>
          </Stack>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
            {readiness.checks.map((c) => (
              <Chip
                key={c.key}
                size="small"
                label={`${c.label}: ${c.ok ? 'OK' : 'Pending'}${c.required ? '' : ' (optional)'}`}
                color={c.ok ? 'success' : c.required ? 'error' : 'default'}
                variant="outlined"
                title={c.detail}
              />
            ))}
          </Box>
          {readiness.blocking.length > 0 && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
              Complete first: {readiness.blocking.join(', ')}
            </Typography>
          )}
        </Card>
      )}

      <Card sx={{ mb: 2 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto">
          {TABS.map((t, i) => <Tab key={t} label={t} value={i} />)}
        </Tabs>
      </Card>

      <Card>
        <Box component="fieldset" disabled={isDeleted} sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
        {isDeleted ? (
          tab === 9 ? <SubjectsTab admissionId={serverId} /> : <DeletedRecordView tab={tab} detail={existing!} />
        ) : (<>
        {tab === 0 && (
          <Box component="fieldset" disabled sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
            <Alert severity="info" variant="outlined" icon={<Lock size={16} />} sx={{ m: 2, mb: 0 }}>
              Captured during admission — locked. Corrections are recorded in Office Use notes.
            </Alert>
          <AdmissionInfoTab
            value={form}
            onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
            onSave={save}
            saving={saving}
          />
          </Box>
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
        </>)}
        </Box>
      </Card>

      <Box sx={{ mt: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Button variant="text" onClick={() => navigate('/dashboard/academic/admissions')}>Back to admissions</Button>
        <Button variant="outlined" disabled={!serverId}
          onClick={() => serverId && printAdmissionForm(serverId).catch((e: any) =>
            setSnack({ severity: 'error', message: String(e?.response?.data?.detail ?? e?.message ?? 'Print failed') }))}>
          Print admission form
        </Button>
      </Box>
      <Dialog open={Boolean(confirmKind)} onClose={() => setConfirmKind(null)} maxWidth="sm" fullWidth>
        <DialogTitle>
          {confirmKind === 'delete' ? 'Delete admission?' : confirmKind === 'cancel' ? 'Cancel admission?' : 'Resume admission?'}
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            {confirmKind === 'delete'
              ? 'This permanently deletes the admission. The record stays visible read-only for audit but can never be edited or restored.'
              : confirmKind === 'cancel'
                ? 'The application will be paused as cancelled. You can resume it later and continue where you left off.'
                : 'The admission returns to draft so the office can continue working on it.'}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmKind(null)}>Keep</Button>
          <Button
            variant="contained"
            color={confirmKind === 'resume' ? 'primary' : 'error'}
            disabled={actAdmission.isPending || deleteAdmission.isPending}
            onClick={() => void performWorkflow()}
          >
            {confirmKind === 'delete' ? 'Delete admission' : confirmKind === 'cancel' ? 'Cancel admission' : 'Resume admission'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={!!snack} autoHideDuration={4000} onClose={() => setSnack(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity={snack?.severity ?? 'info'} onClose={() => setSnack(null)} variant="filled" sx={{ width: '100%' }}>
          {snack?.message}
        </Alert>
      </Snackbar>
    </Box>
  )
}
