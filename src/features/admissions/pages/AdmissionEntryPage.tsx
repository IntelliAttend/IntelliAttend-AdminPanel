import { useEffect, useMemo, useState } from 'react'
import {
  Alert, alpha, Avatar, Box, Button, Card, Chip, Dialog, DialogActions, DialogContent,
  DialogTitle, Divider, Snackbar, Stack, Tab, Tabs, Typography, useTheme,
} from '@mui/material'
import { ArrowLeft, CheckCircle2, CircleSlash, Lock, Printer, RotateCcw, Trash2 } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { useAuthStore } from '@features/auth/store/authStore'
import { useMeContext } from '@hooks/useMeContext'
import { apiErrorDetail } from '@shared/lib/apiErrors'
import { PageHeader } from '@features/platform/ui'
import { allAdmissionLocks, parseAdmissionLocks, type AdmissionLocks } from '../locks'
import ProgressDial from '@shared/components/ProgressDial'
import { formatCurrency } from '@shared/utils/currency'
import {
  printAdmissionForm, useAdmission, useAdmissionAction, useAdmissionFormOptions,
  useAttestAdmission, useCreateAdmission, useDeleteAdmission, useEditAdmission,
  useUpdateAdmission,
} from '../hooks/useAdmissions'
import type { AdmissionCreatePayload, AdmissionDetail } from '../types'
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
import { AdmissionEditContext } from '../components/AdmissionEditContext'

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

const TAB_KEYS = [
  'admission_info', 'additional_info', 'fee_record', 'medical', 'sibling',
  'office_use', 'documents', 'family_photos', 'notes', 'subjects',
]

function admissionToForm(existing: AdmissionDetail): AdmissionCreatePayload {
  const raw = existing as unknown as Record<string, unknown>
  return {
    student_name: existing.student_name ?? '',
    admission_no: existing.admission_no ?? null,
    roll_number: existing.roll_number ?? null,
    first_name: existing.first_name ?? null,
    middle_name: existing.middle_name ?? null,
    last_name: existing.last_name ?? null,
    surname: existing.surname ?? null,
    full_name: existing.full_name ?? null,
    house_name: existing.house_name ?? null,
    admission_date: existing.admission_date ?? null,
    branch: existing.branch ?? null,
    category: (existing.category ?? null) as AdmissionCreatePayload['category'],
    study_session: existing.study_session ?? null,
    date_of_joining: existing.date_of_joining ?? null,
    student_mobile: existing.student_mobile ?? null,
    student_email: existing.student_email ?? null,
    performance_contact: existing.performance_contact ?? null,
    emergency_contact: existing.emergency_contact ?? null,
    contact_emails: existing.contact_emails ?? null,
    dob: existing.dob ?? null,
    gender: existing.gender ?? null,
    blood_group: existing.blood_group ?? null,
    address: existing.address ?? null,
    city: existing.city ?? null,
    state_name: existing.state_name ?? null,
    pincode: existing.pincode ?? null,
    guardian_name: existing.guardian_name ?? null,
    guardian_relation: existing.guardian_relation ?? null,
    guardian_phone: existing.guardian_phone ?? null,
    guardian_email: existing.guardian_email ?? null,
    guardian_occupation: existing.guardian_occupation ?? null,
    previous_school: existing.previous_school ?? null,
    previous_class: existing.previous_class ?? null,
    previous_board: existing.previous_board ?? null,
    previous_percentage: existing.previous_percentage ?? null,
    previous_year: existing.previous_year ?? null,
    allergies: existing.allergies ?? null,
    chronic_conditions: existing.chronic_conditions ?? null,
    medication: existing.medication ?? null,
    medical_notes: existing.medical_notes ?? null,
    source: existing.source ?? null,
    campaign: existing.campaign ?? null,
    counsellor: existing.counsellor ?? null,
    enquiry_fee: typeof raw.enquiry_fee === 'number' ? raw.enquiry_fee : null,
    remarks: existing.remarks ?? null,
    programme_id: existing.programme_id ?? null,
    campus_id: existing.campus_id ?? null,
    section_id: existing.section_id ?? null,
    class_level: existing.class_level ?? null,
    batch_year: typeof raw.batch_year === 'number' ? raw.batch_year : null,
    academic_year: existing.academic_year ?? null,
    batch_id: typeof raw.batch_id === 'number' ? raw.batch_id : null,
    admission_type: existing.admission_type ?? null,
    quota: existing.quota ?? null,
    term_id: existing.term_id ?? null,
    fee_structure_id: existing.fee_structure_id ?? null,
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
    ...(existing.student_id ? { student_id: existing.student_id } : {}),
  } as AdmissionCreatePayload
}

export default function AdmissionEntryPage({ editMode = false }: { editMode?: boolean } = {}) {
  const navigate = useNavigate()
  const { admissionId } = useParams<{ admissionId: string }>()

  const { data: existing } = useAdmission(admissionId)
  const createAdmission = useCreateAdmission()
  const updateAdmission = useUpdateAdmission()
  const editAdmission = useEditAdmission()
  const { data: formOptions } = useAdmissionFormOptions()

  const [tab, setTab] = useState(0)
  const [form, setForm] = useState<AdmissionCreatePayload>(EMPTY)
  const [serverId, setServerId] = useState<string | undefined>(admissionId)
  const [hydratedId, setHydratedId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [snack, setSnack] = useState<{ severity: 'success' | 'error' | 'info'; message: string } | null>(null)
  const actAdmission = useAdmissionAction()
  const deleteAdmission = useDeleteAdmission()
  const attestAdmission = useAttestAdmission()
  const role = useAuthStore((s) => s.role)
  const { data: me } = useMeContext()
  const canWrite = !me || (
    !me.capability_denied.includes('admissions.verify') && me.permissions.includes('admission:submit')
  )
  const locks: AdmissionLocks = canWrite
    ? parseAdmissionLocks(formOptions?.settings?.admission_edit_locks)
    : allAdmissionLocks()
  const [confirmKind, setConfirmKind] = useState<'cancel' | 'resume' | 'delete' | null>(null)
  const [editingKeys, setEditingKeys] = useState<string[]>([])
  const [editSnapshot, setEditSnapshot] = useState<AdmissionCreatePayload | null>(null)
  const isDeleted = Boolean(existing?.deleted_at)
  const isLocked = (area: keyof AdmissionLocks) => isDeleted || Boolean(locks[area])
  const toggleEdit = (key: string) => {
    if (editingKeys.includes(key)) {
      if (editSnapshot) setForm(editSnapshot)
      setEditSnapshot(null)
      setEditingKeys(editingKeys.filter((k) => k !== key))
    } else {
      if (editingKeys.length === 0) setEditSnapshot(form)
      setEditingKeys([...editingKeys, key])
    }
  }
  const editContext = useMemo(() => ({
    canEdit: (area: keyof AdmissionLocks) => !isLocked(area),
    isEditing: (key: string) => editingKeys.includes(key),
    toggle: toggleEdit,
    hasEditing: () => editingKeys.length > 0,
  }), [editingKeys, editSnapshot, form, locks, isDeleted])
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'
  const border = isDark ? alpha('#fff', 0.07) : '#e2e8f0'
  const headerBg = isDark ? alpha('#fff', 0.025) : '#f8fafc'
  const sections = formOptions?.sections ?? []

  const progressTabs = existing?.onboarding_tabs ?? {}
  const doneCount = TAB_PROGRESS.filter((t) => progressTabs[t.key]).length
  const canCancel = ['draft', 'registered', 'fee_agreed', 'fee_selected'].includes(existing?.state ?? '')
  const canResume = existing?.state === 'cancelled'
  const canDelete = !isDeleted && existing?.state !== 'student' && ['admin', 'principal', 'super_admin'].includes(role ?? '')
  const feeTotals = existing?.fee_ledger?.totals ?? existing?.fee_summary ?? null
  const fee = feeTotals
    ? { paid: Number(feeTotals.paid ?? 0), agreed: Number(feeTotals.agreed ?? 0), due: Number(feeTotals.due ?? 0) }
    : undefined
  const sectionName = sections.find((s) => s.id === existing?.section_id)?.name ?? existing?.section_id ?? '—'
  const initials = (existing?.full_name || existing?.student_name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('')

  // hydrate from server detail once per admission id (effect, not render-time setState)
  useEffect(() => {
    if (existing && existing.id !== hydratedId) {
      setHydratedId(existing.id)
      setServerId(existing.id)
      setForm(admissionToForm(existing))
    }
  }, [existing, hydratedId])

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
      if (serverId && editMode) {
        const updated = await editAdmission.mutateAsync({ admissionId: serverId, payload: form })
        setForm(admissionToForm(updated))
        setEditingKeys([])
        setEditSnapshot(null)
        setSnack({ severity: 'success', message: 'Saved successfully.' })
      } else if (serverId) {
        await updateAdmission.mutateAsync({ admissionId: serverId, payload: form })
        setEditingKeys([])
        setEditSnapshot(null)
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

  const pageTitle = existing?.full_name || existing?.student_name || (editMode ? 'Edit admission' : 'Admission entry')
  const backButton = (
    <Button size="small" variant="outlined" startIcon={<ArrowLeft size={15} />}
      onClick={() => navigate('/dashboard/academic/admissions')} sx={{ borderRadius: 2, textTransform: 'none' }}>
      Back
    </Button>
  )
  const workflowActions = (
    <>
      <Button size="small" variant="outlined" startIcon={<Printer size={15} />} disabled={!serverId}
        onClick={() => serverId && printAdmissionForm(serverId).catch((e: any) =>
          setSnack({ severity: 'error', message: String(e?.response?.data?.detail ?? e?.message ?? 'Print failed') }))}
        sx={{ borderRadius: 2, textTransform: 'none' }}>
        Print form
      </Button>
      {canResume && (
        <Button size="small" variant="outlined" color="success" startIcon={<RotateCcw size={15} />} onClick={() => setConfirmKind('resume')} sx={{ borderRadius: 2, textTransform: 'none' }}>
          Resume
        </Button>
      )}
      {canCancel && (
        <Button size="small" variant="outlined" color="error" startIcon={<CircleSlash size={15} />} onClick={() => setConfirmKind('cancel')} sx={{ borderRadius: 2, textTransform: 'none' }}>
          Cancel
        </Button>
      )}
      {canDelete && (
        <Button size="small" variant="outlined" color="error" startIcon={<Trash2 size={15} />} onClick={() => setConfirmKind('delete')} sx={{ borderRadius: 2, textTransform: 'none' }}>
          Delete
        </Button>
      )}
    </>
  )

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, maxWidth: 1280, mx: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
      {editMode ? (
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ sm: 'center' }}
          spacing={2}
          sx={{ mb: 3 }}
        >
          <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 0 }}>
            {backButton}
            <Typography variant="h5" fontWeight={700} noWrap title={pageTitle} sx={{ letterSpacing: '-0.02em', lineHeight: 1.25 }}>
              {pageTitle}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap justifyContent="flex-end" sx={{ flexShrink: 0 }}>
            {workflowActions}
          </Stack>
        </Stack>
      ) : (
        <PageHeader
          title={pageTitle}
          subtitle="Complete candidate record, onboarding progress and all record tabs."
          breadcrumb={`Academic / Admissions / ${existing?.admission_no || existing?.application_no || 'New'}`}
          actions={
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap justifyContent="flex-end">
              {backButton}
              {workflowActions}
            </Stack>
          }
        />
      )}

      {isDeleted && (
        <Alert severity="error" variant="outlined" icon={<Lock size={18} />} sx={{ borderRadius: 2.5 }}>
          This admission was deleted — the record below is read-only and kept for audit. It cannot be edited or restored.
        </Alert>
      )}

      {/* Candidate identity + guardian + fee context — real server data only */}
      {existing && (
        <Card sx={{ p: 2, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: headerBg }}>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} alignItems={{ sm: 'center' }} justifyContent="space-between">
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, minWidth: 0, flex: 1 }}>
              <Stack direction="row" spacing={2} alignItems="center">
                <Avatar sx={{ width: 48, height: 48, bgcolor: alpha('#0d9488', 0.12), color: '#0d9488', border: `1px solid ${alpha('#0d9488', 0.25)}`, fontWeight: 700, fontSize: '0.95rem' }}>
                  {initials}
                </Avatar>
                <Box>
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                    <Typography fontWeight={700}>{existing.full_name || existing.student_name}</Typography>
                    <Chip size="small" label={existing.state ?? '—'} sx={{ height: 20, fontSize: '0.66rem', fontWeight: 600, borderRadius: 1.5, bgcolor: '#0d9488', color: '#fff' }} />
                  </Stack>
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                    {existing.guardian_relation ? `${existing.guardian_relation}: ` : ''}{existing.guardian_name || 'Guardian not recorded'}
                    {existing.guardian_phone ? ` · ${existing.guardian_phone}` : ''}
                    {existing.guardian_phone_verified_at ? ' · OTP verified' : ''}
                  </Typography>
                </Box>
              </Stack>
              <Stack direction="row" spacing={2.5} alignItems="center" flexWrap="wrap" useFlexGap>
                {([
                  ['ADMISSION NO', existing.admission_no || '—'],
                  ['APPLICATION NO', existing.application_no || '—'],
                  ['SECTION', sectionName],
                  ['ACADEMIC YEAR', existing.academic_year || '—'],
                ] as const).map(([label, value]) => (
                  <Box key={label}>
                    <Typography variant="caption" sx={{ color: 'text.secondary', display: 'block', fontSize: '0.66rem', textTransform: 'uppercase', letterSpacing: 0.6, fontWeight: 700 }}>
                      {label}
                    </Typography>
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>{value}</Typography>
                  </Box>
                ))}
              </Stack>
            </Box>
            {fee && (
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', ml: { sm: 'auto' }, flexShrink: 0, alignSelf: { xs: 'flex-end', sm: 'center' } }}>
                <ProgressDial
                  size={72}
                  value={Number(fee.paid)} max={Number(fee.agreed)}
                  label={formatCurrency(Number(fee.paid))}
                  hint={Number(fee.due) > 0 ? `Due ${formatCurrency(Number(fee.due))}` : 'Fully paid'}
                />
              </Box>
            )}
          </Stack>
        </Card>
      )}

      {existing && !isDeleted && (
        <Card sx={{ p: 2, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border }}>
          <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
            <ProgressDial size={56} value={doneCount} max={TAB_PROGRESS.length} label={`${doneCount} of ${TAB_PROGRESS.length}`} hint="sections completed" />
            <Box>
              <Typography variant="subtitle1" fontWeight={700}>Admission onboarding</Typography>
              <Typography variant="caption" color="text.secondary">
                Tap a highlighted section to confirm nothing is to record.
              </Typography>
            </Box>
          </Stack>
          <Divider sx={{ mb: 2 }} />
          <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', sm: 'repeat(3, 1fr)', md: 'repeat(5, 1fr)' }, gap: 1 }}>
            {TAB_PROGRESS.map((t) => {
              const done = Boolean(progressTabs[t.key])
              const attestable = Boolean(t.attest) && !done
              return (
                <Box
                  key={t.key}
                  onClick={attestable ? () => void handleAttest(t.attest as string, t.label) : undefined}
                  title={attestable ? `Confirm: no ${t.label.toLowerCase()} to record` : undefined}
                  sx={{
                    display: 'flex', alignItems: 'center', gap: 0.75, px: 1.25, py: 1, borderRadius: 2,
                    border: '1px solid', borderColor: done ? alpha('#10b981', 0.25) : attestable ? alpha('#f59e0b', 0.3) : border,
                    bgcolor: done ? alpha('#10b981', 0.08) : attestable ? alpha('#f59e0b', 0.08) : headerBg,
                    cursor: attestable ? 'pointer' : 'default',
                    '&:hover': attestable ? { borderColor: alpha('#f59e0b', 0.55) } : {},
                  }}
                >
                  {done
                    ? <CheckCircle2 size={15} color="#10b981" style={{ flexShrink: 0 }} />
                    : <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: attestable ? '#f59e0b' : 'text.disabled', flexShrink: 0 }} />}
                  <Typography variant="caption" noWrap sx={{ fontWeight: 600, color: done ? '#0f766e' : attestable ? '#b45309' : 'text.secondary' }}>
                    {t.label}
                  </Typography>
                </Box>
              )
            })}
          </Box>
        </Card>
      )}

      <Card sx={{ p: 0.75, borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border, bgcolor: headerBg, overflow: 'hidden' }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto"
          sx={{ flexWrap: 'nowrap', whiteSpace: 'nowrap', minHeight: 42,
            '& .MuiTabs-flexContainer': { flexWrap: 'nowrap' },
            '& .MuiTabs-indicator': { height: 3, borderRadius: 2, bgcolor: '#0d9488' },
            '& .MuiTab-root': { minHeight: 42, py: 0.75, px: 1.5, flexShrink: 0, whiteSpace: 'nowrap', textTransform: 'none', fontWeight: 600, fontSize: '0.82rem', borderRadius: 2, '&.Mui-selected': { color: '#0d9488' } } }}>
          {TABS.map((t, i) => (
            <Tab key={t} value={i}
              label={
                <Stack direction="row" spacing={0.6} alignItems="center" sx={{ whiteSpace: 'nowrap', flexShrink: 0 }}>
                  {Boolean(progressTabs[TAB_KEYS[i]]) && <CheckCircle2 size={13} color="#10b981" />}
                  <span>{t}</span>
                </Stack>
              }
            />
          ))}
        </Tabs>
      </Card>

      <AdmissionEditContext.Provider value={editContext}>
      <Card sx={{ borderRadius: 2.5, boxShadow: 'none', border: '1px solid', borderColor: border }}>
        <Box component="fieldset" disabled={isDeleted} sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
        {isDeleted ? (
          tab === 9 ? <SubjectsTab admissionId={serverId} items={existing?.subjects ?? []} /> : <DeletedRecordView tab={tab} detail={existing!} />
        ) : (<>
        {tab === 0 && (
          <AdmissionInfoTab
            value={form}
            onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
            onSave={save}
            saving={saving}
            applicationNo={existing?.application_no}
            locks={locks}
            readOnly={!editMode}
          />
        )}
        {tab === 1 && (
          <AdditionalInfoTab
            value={form}
            onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
            onSave={save}
            saving={saving}
            readOnly={isLocked('additional_info')}
          />
        )}
        {tab === 2 && (
          <FeeRecordTab
            studentId={(existing as any)?.student_id ?? (form as any)?.student_id ?? null}
            ledger={existing ? (existing.fee_ledger ?? null) : undefined}
          />
        )}
        {tab === 3 && (
          <MedicalRecordTab
            value={form}
            onChange={(patch) => setForm((prev) => ({ ...prev, ...patch }))}
            onSave={save}
            saving={saving}
            readOnly={isLocked('medical')}
          />
        )}
        {tab === 4 && (
          <SiblingTab
            value={form.siblings ?? []}
            onChange={(siblings) => setForm((prev) => ({ ...prev, siblings }))}
            onSave={save}
            saving={saving}
            readOnly={isLocked('siblings')}
          />
        )}
        {tab === 5 && (
          <OfficeUseTab
            value={form.office_use ?? null}
            onChange={(office_use) => setForm((prev) => ({ ...prev, office_use }))}
            onSave={save}
            saving={saving}
            readOnly={isLocked('office_use')}
            facilitiesReadOnly={isLocked('hostel_transport')}
          />
        )}
        {tab === 6 && (
          <DocumentsTab
            admissionId={serverId}
            value={form.documents ?? []}
            onChange={(documents) => setForm((prev) => ({ ...prev, documents }))}
            onSave={save}
            saving={saving}
            readOnly={isLocked('documents')}
          />
        )}
        {tab === 7 && (
          <FamilyPhotoTab
            admissionId={serverId}
            value={form.family_photos ?? []}
            onChange={(family_photos) => setForm((prev) => ({ ...prev, family_photos }))}
            onSave={save}
            saving={saving}
            readOnly={isLocked('family_photos')}
          />
        )}
        {tab === 8 && (
          <NotesTab
            value={form.notes ?? []}
            onChange={(notes) => setForm((prev) => ({ ...prev, notes }))}
            onSave={save}
            saving={saving}
            readOnly={isLocked('notes')}
          />
        )}
        {tab === 9 && <SubjectsTab admissionId={serverId} items={existing?.subjects ?? []} />}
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
      </AdmissionEditContext.Provider>

      <Dialog
        open={Boolean(confirmKind)}
        onClose={() => setConfirmKind(null)}
        maxWidth="sm"
        fullWidth
        PaperProps={{ sx: { borderRadius: 2.5, border: '1px solid', borderColor: border, boxShadow: 'none' } }}
      >
        <DialogTitle sx={{ fontWeight: 700, bgcolor: headerBg }}>
          {confirmKind === 'delete' ? 'Delete admission?' : confirmKind === 'cancel' ? 'Cancel admission?' : 'Resume admission?'}
        </DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2" color="text.secondary">
            {confirmKind === 'delete'
              ? 'This permanently deletes the admission. The record stays visible read-only for audit but can never be edited or restored.'
              : confirmKind === 'cancel'
                ? 'The application will be paused as cancelled. You can resume it later and continue where you left off.'
                : 'The admission returns to draft so the office can continue working on it.'}
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 2, pb: 1.5 }}>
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
