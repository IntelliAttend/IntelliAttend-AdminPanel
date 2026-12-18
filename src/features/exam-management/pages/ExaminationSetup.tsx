/**
 * Examination setup — create or edit an examination and its question papers.
 *
 * The Phase 3 schema stores duration, start time, maximum marks and general
 * instructions in `settings_json`; everything else maps to real columns. A new
 * examination also gets its first draft paper, created against the selected
 * template so the editor opens on real, persisted content.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  MenuItem,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material'
import { Archive, ArchiveRestore, ArrowLeft, FilePlus2, FileText, Save, Settings2, Trash2, Undo2 } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import ActionSnackbar, { type SnackbarMessage } from '@shared/components/ActionSnackbar'
import { useMeContext } from '@hooks/useMeContext'
import ExamManagementTabs from '../components/ExamManagementTabs'
import { ExamPageHeader } from '../components/ExamPageUi'
import ConfirmActionDialog from '../components/ConfirmActionDialog'
import LifecycleTabs from '../components/LifecycleTabs'
import TrashDialog from '../components/TrashDialog'
import ExamFieldSchemaDialog from '../components/ExamFieldSchemaDialog'
import { useExamPermissions } from '../hooks/useExamPermissions'
import { useExamTemplates } from '../hooks/useExamTemplates'
import {
  useSetupDepartments,
  useSetupPrograms,
  useSetupSubjects,
  useExamCategories,
} from '../hooks/useExamSetupLookups'
import {
  rememberAudience,
  rememberedAudience,
  useExamPreferences,
  useUpdateExamPreferences,
} from '../hooks/useExamPreferences'
import {
  useArchiveExamPaper,
  useCreateExamPaper,
  useCreateExamination,
  useExamination,
  useExaminationPapers,
  useRestoreExamPaper,
  useRestorePaperFromTrash,
  useTrashExamPaper,
  useUpdateExamPaper,
  useUpdateExamination,
} from '../hooks/useExamPapers'
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard'
import { normaliseDesign } from '../design/designSchema'
import {
  defaultAudienceForInstitution,
  fieldDefinition,
  requiredFieldErrors,
  resolveFieldSchema,
  visibleFields,
} from '../design/examFieldPresets'
import { apiErrorMessage, visibleTemplates } from '../types'
import type {
  ExamAudience,
  ExamCategory,
  ExamCategoryOption,
  Examination,
  ExaminationSettings,
  ExamPaper,
  LifecycleFilter,
  PaperSize,
  PaperOrientation,
  TemplateStatus,
} from '../types'

type FormErrors = Partial<Record<keyof SetupForm, string>> & Record<string, string | undefined>

interface SetupForm {
  name: string
  code: string
  category: ExamCategory
  academic_year: string
  audience: ExamAudience
  /** Audience-specific values that are not dedicated columns/paper fields. */
  fields: Record<string, string>
  // Retained for existing records even though the Class / Section / Semester
  // fields are no longer part of the setup UI.
  semester: string
  department_id: string
  program_id: string
  section_id: string
  course_code: string
  starts_on: string
  start_time: string
  duration_minutes: string
  max_marks: string
  instructions: string
  subject_name: string
  subject_code: string
  regulation: string
  template_id: string
}

interface AddPaperForm {
  title: string
  subject_name: string
  subject_code: string
  template_id: string
}

function defaultAcademicYear(): string {
  const now = new Date()
  const year = now.getMonth() >= 5 ? now.getFullYear() : now.getFullYear() - 1
  return `${year}-${String((year + 1) % 100).padStart(2, '0')}`
}

function emptyForm(audience: ExamAudience = 'college'): SetupForm {
  return {
    name: '',
    code: '',
    category: '',
    academic_year: defaultAcademicYear(),
    audience,
    fields: {},
    semester: '',
    department_id: '',
    program_id: '',
    section_id: '',
    course_code: '',
    starts_on: '',
    start_time: '',
    duration_minutes: '180',
    max_marks: '100',
    instructions: '',
    subject_name: '',
    subject_code: '',
    regulation: '',
    template_id: '',
  }
}

function settingsNumber(settings: ExaminationSettings, key: string): string {
  const value = settings[key]
  return typeof value === 'number' && Number.isFinite(value) ? String(value) : ''
}

function settingsText(settings: ExaminationSettings, key: string): string {
  const value = settings[key]
  return typeof value === 'string' ? value : ''
}

function formFromExam(
  exam: Examination,
  paper: { subject_name: string; subject_code: string | null; template_id: string } | undefined,
  fallbackAudience: ExamAudience,
): SetupForm {
  const settings = exam.settings_json ?? {}
  const rawAudience = settingsText(settings, 'audience')
  const audience: ExamAudience =
    rawAudience === 'school' || rawAudience === 'college' ? rawAudience : fallbackAudience
  const rawFields = settings.fields
  const fields =
    rawFields && typeof rawFields === 'object' && !Array.isArray(rawFields)
      ? Object.fromEntries(
          Object.entries(rawFields as Record<string, unknown>).map(([key, value]) => [
            key,
            typeof value === 'string' ? value : String(value ?? ''),
          ]),
        )
      : {}
  return {
    name: exam.name,
    code: exam.code ?? '',
    category: exam.category,
    academic_year: exam.academic_year,
    audience,
    fields,
    semester: exam.semester ?? '',
    department_id: exam.department_id ?? '',
    program_id: exam.program_id ?? '',
    section_id: exam.section_id ?? '',
    course_code: exam.course_code ?? '',
    starts_on: exam.starts_on ?? '',
    start_time: settingsText(settings, 'start_time'),
    duration_minutes: settingsNumber(settings, 'duration_minutes'),
    max_marks: settingsNumber(settings, 'max_marks'),
    instructions: settingsText(settings, 'instructions'),
    subject_name: paper?.subject_name ?? '',
    subject_code: paper?.subject_code ?? '',
    regulation: settingsText(settings, 'regulation'),
    template_id: paper?.template_id ?? '',
  }
}

function buildSettings(
  form: SetupForm,
  previous: ExaminationSettings | undefined,
): ExaminationSettings {
  const settings: ExaminationSettings = { ...(previous ?? {}) }
  const duration = Number(form.duration_minutes)
  const maxMarks = Number(form.max_marks)
  if (form.start_time.trim()) settings.start_time = form.start_time
  else delete settings.start_time
  if (Number.isFinite(duration) && duration > 0) settings.duration_minutes = Math.round(duration)
  else delete settings.duration_minutes
  if (Number.isFinite(maxMarks) && maxMarks > 0) settings.max_marks = Math.round(maxMarks)
  else delete settings.max_marks
  if (form.instructions.trim()) settings.instructions = form.instructions
  else delete settings.instructions
  if (form.regulation.trim()) settings.regulation = form.regulation.trim()
  else delete settings.regulation
  settings.audience = form.audience
  // `settings_json.level` is left untouched. The Education level dropdown was
  // removed, but an examination that already carries a level keeps it.
  const fields = Object.fromEntries(
    Object.entries(form.fields).filter(([, value]) => value.trim().length > 0),
  )
  if (Object.keys(fields).length > 0) settings.fields = fields
  else delete settings.fields
  return settings
}

function paperFormat(
  templateId: string,
  templates: { id: string; design_json: unknown }[],
): { paper_size: PaperSize; orientation: PaperOrientation } {
  const template = templates.find((candidate) => candidate.id === templateId)
  if (!template) return { paper_size: 'A4', orientation: 'portrait' }
  const design = normaliseDesign(template.design_json)
  const size = design.page.size === 'A3' || design.page.size === 'LEGAL' ? design.page.size : 'A4'
  return {
    paper_size: size,
    orientation: design.page.orientation === 'landscape' ? 'landscape' : 'portrait',
  }
}

export default function ExaminationSetup() {
  const { examinationId } = useParams<{ examinationId: string }>()
  const isEdit = Boolean(examinationId)
  const navigate = useNavigate()
  const permissions = useExamPermissions()
  const { data: me } = useMeContext()
  const institution = me?.institution
  const institutionId = institution?.id ?? null
  const institutionAudience = defaultAudienceForInstitution(institution?.institution_type)

  const examQuery = useExamination(examinationId)
  const formPapersQuery = useExaminationPapers(examinationId)
  const templatesQuery = useExamTemplates()
  const preferencesQuery = useExamPreferences()
  const updatePreferences = useUpdateExamPreferences()
  // The institution's category vocabulary, decided by the backend from the
  // institution type. Nothing about categories is hardcoded here.
  const categoriesQuery = useExamCategories()

  const fieldSchema = useMemo(
    () => resolveFieldSchema(preferencesQuery.data?.field_schema),
    [preferencesQuery.data?.field_schema],
  )
  const [fieldsOpen, setFieldsOpen] = useState(false)

  const createExamination = useCreateExamination()
  const updateExamination = useUpdateExamination(examinationId ?? '')
  const createPaper = useCreateExamPaper()
  const updatePaper = useUpdateExamPaper()
  const archivePaper = useArchiveExamPaper()
  const restorePaper = useRestoreExamPaper()
  const trashPaper = useTrashExamPaper()
  const restorePaperFromTrash = useRestorePaperFromTrash()

  const [form, setForm] = useState<SetupForm>(emptyForm)
  const [baseline, setBaseline] = useState<SetupForm>(emptyForm)
  const [errors, setErrors] = useState<FormErrors>({})
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [addPaperOpen, setAddPaperOpen] = useState(false)
  const [addPaper, setAddPaper] = useState<AddPaperForm>({
    title: '',
    subject_name: '',
    subject_code: '',
    template_id: '',
  })
  const [addPaperError, setAddPaperError] = useState<string | null>(null)
  const [paperLifecycle, setPaperLifecycle] = useState<LifecycleFilter>('active')
  const [paperArchive, setPaperArchive] = useState<ExamPaper | null>(null)
  const [paperRestore, setPaperRestore] = useState<ExamPaper | null>(null)
  const [paperTrash, setPaperTrash] = useState<ExamPaper | null>(null)
  const [paperRestoreTrash, setPaperRestoreTrash] = useState<ExamPaper | null>(null)
  const [paperDialogError, setPaperDialogError] = useState<string | null>(null)
  const initializedRef = useRef<string | null>(null)

  // Question-paper list for the selected bucket, plus the un-filtered
  // (active + archived) list used to hydrate the setup form.
  const papersQuery = useExaminationPapers(examinationId, paperLifecycle)

  // Dependent lookups: subjects narrow by department. The server scopes every
  // query to the caller's institution.
  const departmentsQuery = useSetupDepartments()
  const subjectsQuery = useSetupSubjects(form.department_id)
  const programsQuery = useSetupPrograms(form.department_id)


  const activeTemplates = useMemo(
    () =>
      visibleTemplates(
        (templatesQuery.data ?? []).filter(
          (template) => template.status === ('active' as TemplateStatus),
        ),
      ),
    [templatesQuery.data],
  )

  // The offered categories plus a label for every value the institution may
  // not offer but a record may still hold (a legacy category).
  const categoryLabels = useMemo(
    () =>
      new Map(
        (categoriesQuery.data?.all_categories ?? []).map((option) => [
          option.value,
          option.label,
        ]),
      ),
    [categoriesQuery.data],
  )
  const categoryOptions = useMemo<ExamCategoryOption[]>(() => {
    const offered = categoriesQuery.data?.categories ?? []
    // Keep a legacy value selectable so editing an old record never silently
    // rewrites it to a category the institution did not choose.
    if (form.category && !offered.some((option) => option.value === form.category)) {
      return [
        { value: form.category, label: categoryLabels.get(form.category) ?? form.category },
        ...offered,
      ]
    }
    return offered
  }, [categoriesQuery.data, form.category, categoryLabels])

  const visibleFieldList = useMemo(
    () => visibleFields(fieldSchema, form.audience),
    [fieldSchema, form.audience],
  )
  const hasField = (key: string) => visibleFieldList.some((field) => field.key === key)
  const fieldDef = (key: string) => fieldDefinition(fieldSchema, form.audience, key)
  const genericTextFields = visibleFieldList.filter((field) => field.kind === 'text')

  const papers = useMemo(() => papersQuery.data ?? [], [papersQuery.data])
  const formPapers = useMemo(() => formPapersQuery.data ?? [], [formPapersQuery.data])
  const primaryPaper = useMemo(
    () => formPapers.find((paper) => paper.status !== 'archived') ?? formPapers[0],
    [formPapers],
  )

  // Subject name/code (and template) live on the examination's paper, so wait
  // for the papers query to settle before the one-time hydration; otherwise a
  // fast examination response would leave those fields blank on reopen.
  const papersSettled = formPapersQuery.isFetched || formPapersQuery.isError

  // Hydrate once per examination so background refetches never overwrite edits.
  useEffect(() => {
    if (!isEdit || !examQuery.data || !papersSettled) return
    if (initializedRef.current === examQuery.data.id) return
    const next = formFromExam(examQuery.data, primaryPaper, institutionAudience)
    if (!next.template_id && activeTemplates.length > 0) next.template_id = activeTemplates[0].id
    setForm(next)
    setBaseline(next)
    initializedRef.current = examQuery.data.id
  }, [isEdit, examQuery.data, primaryPaper, activeTemplates, papersSettled, institutionAudience])

  useEffect(() => {
    if (isEdit) return
    if (initializedRef.current === 'new') return
    const preferred =
      preferencesQuery.data?.default_audience === 'school' ||
      preferencesQuery.data?.default_audience === 'college'
        ? (preferencesQuery.data.default_audience as ExamAudience)
        : undefined
    const remembered = rememberedAudience(institutionId)
    const audience: ExamAudience =
      remembered === 'school' || remembered === 'college'
        ? remembered
        : (preferred ?? institutionAudience)
    const next = emptyForm(audience)
    if (activeTemplates.length > 0) next.template_id = activeTemplates[0].id
    setForm(next)
    setBaseline(next)
    initializedRef.current = 'new'
  }, [
    isEdit,
    institutionAudience,
    institutionId,
    preferencesQuery.data?.default_audience,
    activeTemplates,
  ])

  // A new examination starts on the institution's first category once the list
  // loads; if the picked category is not offered (for example the institution
  // type changed), fall back to the first. Editing keeps the stored value,
  // which `categoryOptions` offers back when it is a legacy one. The baseline
  // is moved with it so an untouched new form is not marked dirty.
  useEffect(() => {
    const offered = categoriesQuery.data?.categories
    if (!offered || offered.length === 0 || isEdit) return
    const first = offered[0].value
    setForm((current) =>
      offered.some((option) => option.value === current.category)
        ? current
        : { ...current, category: first },
    )
    setBaseline((current) =>
      current.category === '' ? { ...current, category: first } : current,
    )
  }, [categoriesQuery.data, isEdit])

  const dirty = JSON.stringify(form) !== JSON.stringify(baseline)
  const guard = useUnsavedChangesGuard(dirty)

  const patch = (values: Partial<SetupForm>) => {
    setForm((current) => ({ ...current, ...values }))
    setErrors((current) => {
      const next = { ...current }
      for (const key of Object.keys(values) as (keyof SetupForm)[]) delete next[key]
      return next
    })
  }

  const handleSubjectNameChange = (value: string) => {
    const match = (subjectsQuery.data ?? []).find(
      (subject) => subject.subject_name.toLowerCase() === value.trim().toLowerCase(),
    )
    // The setup subject lookup is the institution's course catalogue, so the
    // selected subject code is also a valid examinations.course_code. Fill it
    // while the field is untouched, still holds the previous subject code, or
    // contains a code this institution does not know — the FK-constrained
    // column must never receive an unknown code.
    const currentCode = form.course_code.trim()
    const knownCodes = new Set((subjectsQuery.data ?? []).map((subject) => subject.subject_code))
    const courseCodeUntouched =
      !currentCode ||
      currentCode === form.subject_code ||
      (subjectsQuery.data !== undefined && !knownCodes.has(currentCode))
    patch({
      subject_name: value,
      ...(match?.subject_code ? { subject_code: match.subject_code } : {}),
      ...(match?.subject_code && courseCodeUntouched ? { course_code: match.subject_code } : {}),
      ...(match?.regulation && !form.regulation ? { regulation: match.regulation } : {}),
    })
  }

  const validate = (): boolean => {
    const next: FormErrors = {}
    const schemaKeys = visibleFields(fieldSchema, form.audience).map((field) => field.key)
    const fieldValues: Record<string, string> = {
      ...form.fields,
      subject: form.subject_name,
      subject_code: form.subject_code,
      academic_year: form.academic_year,
      regulation: form.regulation,
      semester: form.semester,
      program: form.program_id,
      branch: form.department_id,
    }
    if (!form.name.trim()) next.name = 'Enter the examination name.'
    if (!form.category.trim()) next.category = 'Choose an examination category.'
    const requiredErrors = requiredFieldErrors(fieldSchema, form.audience, fieldValues)
    for (const [key, message] of Object.entries(requiredErrors)) {
      if (key === 'subject') next.subject_name = message
      else if (key === 'academic_year') next.academic_year = message
      else next[key as keyof SetupForm] = message
    }
    if (schemaKeys.includes('academic_year') && !form.academic_year.trim()) {
      next.academic_year = 'Enter the academic year.'
    }
    if (schemaKeys.includes('subject') && !form.subject_name.trim()) {
      next.subject_name = 'Enter the subject name.'
    }
    if (!form.template_id && !isEdit) next.template_id = 'Choose the paper template.'
    const maxMarks = Number(form.max_marks)
    if (form.max_marks.trim() && (!Number.isFinite(maxMarks) || maxMarks <= 0)) {
      next.max_marks = 'Maximum marks must be a positive number.'
    }
    const duration = Number(form.duration_minutes)
    if (form.duration_minutes.trim() && (!Number.isFinite(duration) || duration <= 0)) {
      next.duration_minutes = 'Duration must be a positive number of minutes.'
    }
    if (form.starts_on && Number.isNaN(new Date(`${form.starts_on}T00:00:00`).getTime())) {
      next.starts_on = 'Enter a valid date.'
    }
    const courseCode = form.course_code.trim()
    if (courseCode && subjectsQuery.data) {
      const known = subjectsQuery.data.some((subject) => subject.subject_code === courseCode)
      if (!known) {
        next.course_code = 'Choose a course code from this institution, or leave it blank.'
      }
    }
    setErrors(next)
    return Object.keys(next).length === 0
  }

  const examFields = () => ({
    name: form.name.trim(),
    code: form.code.trim() || null,
    category: form.category,
    academic_year: form.academic_year.trim(),
    semester: form.semester.trim() || null,
    department_id: form.department_id || null,
    program_id: form.program_id || null,
    section_id: form.section_id || null,
    course_code: form.course_code.trim() || null,
    starts_on: form.starts_on || null,
    ends_on: null,
    settings_json: buildSettings(form, examQuery.data?.settings_json),
  })

  const handleSave = async () => {
    if (!validate()) return
    setSaving(true)
    setSaveError(null)
    try {
      if (!isEdit) {
        const created = await createExamination.mutateAsync(examFields())
        let paperId: string | null = null
        try {
          const paper = await createPaper.mutateAsync({
            examination_id: created.id,
            template_id: form.template_id,
            title: form.subject_name.trim(),
            subject_name: form.subject_name.trim(),
            subject_code: form.subject_code.trim() || null,
            ...paperFormat(form.template_id, activeTemplates),
          })
          paperId = paper.id
        } catch (error) {
          setSnack({
            message: `Examination created, but the paper could not be created: ${apiErrorMessage(error)}`,
            severity: 'warning',
          })
        }
        if (paperId) {
          navigate(`/dashboard/examinations/papers/${paperId}`)
        } else {
          navigate(`/dashboard/examinations/setup/${created.id}`)
        }
        return
      }

      await updateExamination.mutateAsync(examFields())
      const templateChanged =
        primaryPaper && form.template_id && form.template_id !== primaryPaper.template_id
      if (primaryPaper) {
        const patchFields: Record<string, unknown> = {}
        if (primaryPaper.subject_name !== form.subject_name.trim()) {
          patchFields.subject_name = form.subject_name.trim()
        }
        if ((primaryPaper.subject_code ?? '') !== form.subject_code.trim()) {
          patchFields.subject_code = form.subject_code.trim() || null
        }
        if (templateChanged && permissions.isBranch) {
          patchFields.template_id = form.template_id
        }
        if (Object.keys(patchFields).length > 0) {
          await updatePaper.mutateAsync({ paperId: primaryPaper.id, input: patchFields })
        }
      } else if (form.template_id) {
        await createPaper.mutateAsync({
          examination_id: examinationId as string,
          template_id: form.template_id,
          title: form.subject_name.trim(),
          subject_name: form.subject_name.trim(),
          subject_code: form.subject_code.trim() || null,
          ...paperFormat(form.template_id, activeTemplates),
        })
      }
      setBaseline(form)
      setSnack({ message: 'Examination saved.', severity: 'success' })
    } catch (error) {
      const message = apiErrorMessage(error, 'Could not save the examination.')
      setSaveError(message)
      setSnack({ message, severity: 'error' })
    } finally {
      setSaving(false)
    }
  }

  const openAddPaper = () => {
    setAddPaper({
      title: form.subject_name.trim(),
      subject_name: form.subject_name.trim(),
      subject_code: form.subject_code.trim(),
      template_id: form.template_id || activeTemplates[0]?.id || '',
    })
    setAddPaperError(null)
    setAddPaperOpen(true)
  }

  const handleAddPaper = async () => {
    if (!examinationId) return
    if (!addPaper.subject_name.trim()) {
      setAddPaperError('Enter the subject name.')
      return
    }
    if (!addPaper.template_id) {
      setAddPaperError('Choose a template.')
      return
    }
    setAddPaperError(null)
    try {
      const created = await createPaper.mutateAsync({
        examination_id: examinationId,
        template_id: addPaper.template_id,
        title: addPaper.title.trim() || addPaper.subject_name.trim(),
        subject_name: addPaper.subject_name.trim(),
        subject_code: addPaper.subject_code.trim() || null,
        ...paperFormat(addPaper.template_id, activeTemplates),
      })
      setAddPaperOpen(false)
      setSnack({ message: 'Question paper created.', severity: 'success' })
      navigate(`/dashboard/examinations/papers/${created.id}`)
    } catch (error) {
      setAddPaperError(apiErrorMessage(error, 'Could not create the paper.'))
    }
  }

  const handleBack = () => guard.requestLeave('/dashboard/examinations')

  const closePaperDialogs = () => {
    setPaperArchive(null)
    setPaperRestore(null)
    setPaperTrash(null)
    setPaperRestoreTrash(null)
    setPaperDialogError(null)
  }

  const runPaperAction = async (
    action: () => Promise<unknown>,
    successMessage: string,
    fallbackError: string,
  ) => {
    setPaperDialogError(null)
    try {
      await action()
      closePaperDialogs()
      setSnack({ message: successMessage, severity: 'success' })
    } catch (error) {
      const message = apiErrorMessage(error, fallbackError)
      setPaperDialogError(message)
      setSnack({ message, severity: 'error' })
    }
  }

  const handlePaperArchive = () =>
    paperArchive &&
    runPaperAction(
      () => archivePaper.mutateAsync(paperArchive.id),
      'Question paper archived.',
      'Could not archive the paper.',
    )

  const handlePaperRestore = () =>
    paperRestore &&
    runPaperAction(
      () => restorePaper.mutateAsync(paperRestore.id),
      'Question paper restored.',
      'Could not restore the paper.',
    )

  const handlePaperTrash = (input: { retention_days: number; force?: boolean }) =>
    paperTrash &&
    runPaperAction(
      () => trashPaper.mutateAsync({ paperId: paperTrash.id, input }),
      'Question paper moved to Trash.',
      'Could not move the paper to Trash.',
    )

  const handlePaperRestoreTrash = () =>
    paperRestoreTrash &&
    runPaperAction(
      () => restorePaperFromTrash.mutateAsync(paperRestoreTrash.id),
      'Question paper restored from Trash.',
      'Could not restore the paper.',
    )

  if (!permissions.loading && !permissions.canManagePapers) {
    return (
      <Box>
        <ExamManagementTabs value="examinations" />
        <Box sx={{ p: 3, maxWidth: 900, mx: 'auto' }}>
          <Alert severity="info">
            Examination setup is available to the examination branch. Faculty can edit the
            content of papers assigned to them from the Examinations list.
          </Alert>
          <Button
            startIcon={<ArrowLeft size={16} />}
            onClick={() => navigate('/dashboard/examinations')}
            sx={{ mt: 2, textTransform: 'none' }}
          >
            Back to examinations
          </Button>
        </Box>
      </Box>
    )
  }

  if (isEdit && examQuery.isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
        <CircularProgress />
      </Box>
    )
  }

  if (isEdit && (examQuery.isError || !examQuery.data)) {
    return (
      <Box sx={{ p: 3, maxWidth: 900, mx: 'auto' }}>
        <Alert severity="error" sx={{ mb: 2 }}>
          That examination could not be found or is not available to your institution.
        </Alert>
        <Button startIcon={<ArrowLeft size={16} />} onClick={() => navigate('/dashboard/examinations')} sx={{ textTransform: 'none' }}>
          Back to examinations
        </Button>
      </Box>
    )
  }

  return (
    <Box>
      <ExamManagementTabs value="examinations" />
      <Box sx={{ p: { xs: 2, sm: 3 }, maxWidth: 1200, mx: 'auto' }}>
        <ExamPageHeader
          icon={isEdit ? Settings2 : FilePlus2}
          title={isEdit ? 'Examination setup' : 'New examination'}
          description={
            institution?.institution_type === 'k12'
              ? 'School examination details, timetable and question paper.'
              : 'Examination details, academic context and question paper.'
          }
          onBack={handleBack}
          backLabel="Examinations"
          actions={
            <>
              {dirty && (
                <Chip size="small" label="Unsaved changes" color="warning" variant="outlined" />
              )}
              <Button
                variant="contained"
                startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <Save size={17} />}
                disabled={saving || (isEdit && !dirty)}
                onClick={() => void handleSave()}
                sx={{ textTransform: 'none' }}
              >
                {saving ? 'Saving…' : isEdit ? 'Save changes' : 'Create examination'}
              </Button>
            </>
          }
        />

        {saveError && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setSaveError(null)}>
            {saveError}
          </Alert>
        )}

        {isEdit && (
          <Box
            sx={{
              border: '1px solid',
              borderColor: 'divider',
              borderRadius: 2.5,
              bgcolor: 'background.paper',
              p: { xs: 2, sm: 2.5 },
              mb: 2.5,
            }}
          >
            <Stack
              direction={{ xs: 'column', sm: 'row' }}
              alignItems={{ sm: 'center' }}
              justifyContent="space-between"
              spacing={1}
              sx={{ mb: 1 }}
            >
              <Box>
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  Question papers
                </Typography>
                <Typography variant="body2" color="text.secondary">
                  Each paper keeps its own template, draft version and history.
                </Typography>
              </Box>
              <Button
                size="small"
                variant="contained"
                startIcon={<FilePlus2 size={15} />}
                onClick={openAddPaper}
                sx={{ textTransform: 'none', alignSelf: { xs: 'stretch', sm: 'auto' } }}
              >
                Add paper
              </Button>
            </Stack>

            <LifecycleTabs value={paperLifecycle} onChange={setPaperLifecycle} />

            {papersQuery.isLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                <CircularProgress size={22} />
              </Box>
            ) : papers.length === 0 ? (
              <Alert severity={paperLifecycle === 'trash' ? 'info' : 'info'}>
                {paperLifecycle === 'active'
                  ? 'No active question paper for this examination yet. Add one to start authoring.'
                  : paperLifecycle === 'archived'
                    ? 'No archived question papers.'
                    : 'Trash is empty. Papers moved here rest until their scheduled deletion.'}
              </Alert>
            ) : (
              <Stack spacing={1}>
                {papers.map((paper) => {
                  const bucket = paper.lifecycle ?? (paper.status === 'archived' ? 'archived' : 'active')
                  const purge = paper.purge_after
                    ? new Date(paper.purge_after).toLocaleDateString(undefined, {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })
                    : null
                  return (
                    <Box
                      key={paper.id}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 1.5,
                        p: 1.5,
                        border: '1px solid',
                        borderColor: bucket === 'trash' ? 'error.light' : 'divider',
                        borderRadius: 2,
                        flexWrap: 'wrap',
                      }}
                    >
                      <FileText size={18} style={{ opacity: 0.6 }} />
                      <Box sx={{ flex: 1, minWidth: 200 }}>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                          {paper.title}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {paper.paper_code} · {paper.subject_name}
                          {paper.subject_code ? ` (${paper.subject_code})` : ''}
                        </Typography>
                        {bucket === 'trash' && purge ? (
                          <Typography variant="caption" color="error.main" sx={{ display: 'block', fontWeight: 600 }}>
                            Permanently deletes {purge} · retention {paper.retention_days ?? 30} days
                          </Typography>
                        ) : null}
                      </Box>
                      <Stack direction="row" spacing={0.5} alignItems="center" flexWrap="wrap" useFlexGap>
                        <Chip
                          size="small"
                          variant="outlined"
                          label={bucket === 'trash' ? 'In Trash' : paper.status}
                          color={bucket === 'trash' ? 'error' : paper.status === 'draft' ? 'default' : 'primary'}
                        />
                        <Chip size="small" variant="outlined" label={`Version ${paper.current_version_no}`} />
                      </Stack>
                      <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                        {bucket !== 'trash' && (
                          <Button
                            size="small"
                            variant="contained"
                            onClick={() => navigate(`/dashboard/examinations/papers/${paper.id}`)}
                            sx={{ textTransform: 'none' }}
                          >
                            Open editor
                          </Button>
                        )}
                        {bucket === 'active' && permissions.isBranch && (
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<Archive size={14} />}
                            onClick={() => {
                              setPaperDialogError(null)
                              setPaperArchive(paper)
                            }}
                            sx={{ textTransform: 'none' }}
                          >
                            Archive
                          </Button>
                        )}
                        {bucket === 'archived' && permissions.isBranch && (
                          <Button
                            size="small"
                            variant="outlined"
                            startIcon={<Undo2 size={14} />}
                            onClick={() => {
                              setPaperDialogError(null)
                              setPaperRestore(paper)
                            }}
                            sx={{ textTransform: 'none' }}
                          >
                            Restore
                          </Button>
                        )}
                        {bucket === 'trash' && permissions.isBranch && (
                          <Button
                            size="small"
                            variant="contained"
                            color="primary"
                            startIcon={<ArchiveRestore size={14} />}
                            onClick={() => {
                              setPaperDialogError(null)
                              setPaperRestoreTrash(paper)
                            }}
                            sx={{ textTransform: 'none' }}
                          >
                            Restore
                          </Button>
                        )}
                        {bucket !== 'trash' && permissions.isBranch && (
                          <Button
                            size="small"
                            variant="outlined"
                            color="error"
                            startIcon={<Trash2 size={14} />}
                            onClick={() => {
                              setPaperDialogError(null)
                              setPaperTrash(paper)
                            }}
                            sx={{ textTransform: 'none' }}
                          >
                            Delete
                          </Button>
                        )}
                      </Stack>
                    </Box>
                  )
                })}
              </Stack>
            )}
          </Box>
        )}

        <Box
          sx={{
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 2.5,
            bgcolor: 'background.paper',
            p: { xs: 2, sm: 2.5 },
          }}
        >
          <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
            Examination details
          </Typography>
          <Stack
            direction={{ xs: 'column', sm: 'row' }}
            spacing={1.5}
            alignItems={{ sm: 'center' }}
            sx={{ mt: 1 }}
          >
            <ToggleButtonGroup
              exclusive
              size="small"
              value={form.audience}
              onChange={(_event, value: ExamAudience | null) => {
                if (!value) return
                patch({ audience: value })
                rememberAudience(institutionId, value)
              }}
            >
              <ToggleButton value="school" sx={{ textTransform: 'none', px: 2 }}>
                School
              </ToggleButton>
              <ToggleButton value="college" sx={{ textTransform: 'none', px: 2 }}>
                College / University
              </ToggleButton>
            </ToggleButtonGroup>
            {permissions.isBranch && (
              <Button
                size="small"
                variant="outlined"
                startIcon={<Settings2 size={15} />}
                onClick={() => setFieldsOpen(true)}
                sx={{ textTransform: 'none' }}
              >
                Customise fields
              </Button>
            )}
          </Stack>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' },
              gap: 2,
              mt: 1.5,
            }}
          >
            <TextField
              required
              label="Examination name"
              value={form.name}
              onChange={(event) => patch({ name: event.target.value })}
              error={Boolean(errors.name)}
              helperText={errors.name}
              sx={{ gridColumn: { md: 'span 2' } }}
            />
            <TextField
              label="Examination code"
              value={form.code}
              onChange={(event) => patch({ code: event.target.value })}
              placeholder="Optional"
            />
            <TextField
              select
              required
              label="Category"
              value={form.category}
              onChange={(event) => patch({ category: event.target.value as ExamCategory })}
              disabled={categoriesQuery.isLoading || categoryOptions.length === 0}
              error={Boolean(errors.category) || categoriesQuery.isError}
              helperText={
                errors.category ??
                (categoriesQuery.isError
                  ? apiErrorMessage(
                      categoriesQuery.error,
                      'Could not load examination categories.',
                    )
                  : categoriesQuery.isLoading
                    ? 'Loading categories…'
                    : categoryOptions.length === 0
                      ? 'No examination categories are available for this institution.'
                      : undefined)
              }
            >
              {categoriesQuery.isLoading && (
                <MenuItem value="" disabled>
                  Loading categories…
                </MenuItem>
              )}
              {!categoriesQuery.isLoading && !categoriesQuery.isError && categoryOptions.length === 0 && (
                <MenuItem value="" disabled>
                  No categories available
                </MenuItem>
              )}
              {categoryOptions.map((option) => (
                <MenuItem key={option.value} value={option.value}>
                  {option.label}
                </MenuItem>
              ))}
            </TextField>
            {/* Academic year and subject are core examination fields; institutions
                may relabel them but not hide them, because the record cannot
                be created without them. */}
            <TextField
              required={fieldDef('academic_year')?.required ?? true}
              label={fieldDef('academic_year')?.label ?? 'Academic year'}
              value={form.academic_year}
              onChange={(event) => patch({ academic_year: event.target.value })}
              placeholder="e.g. 2024-25"
              error={Boolean(errors.academic_year)}
              helperText={errors.academic_year}
            />
            {hasField('branch') && (
              <TextField
                select
                label={fieldDef('branch')?.label ?? 'Branch / Department'}
                value={form.department_id}
                onChange={(event) => patch({ department_id: event.target.value })}
                disabled={departmentsQuery.isLoading}
                error={departmentsQuery.isError}
                helperText={
                  departmentsQuery.isError
                    ? apiErrorMessage(
                        departmentsQuery.error,
                        'Could not load departments.',
                      )
                    : !departmentsQuery.isLoading &&
                        (departmentsQuery.data ?? []).length === 0
                      ? 'No departments are configured for this institution yet.'
                      : undefined
                }
              >
                <MenuItem value="">Not specified</MenuItem>
                {departmentsQuery.isLoading && (
                  <MenuItem value="" disabled>
                    Loading departments…
                  </MenuItem>
                )}
                {!departmentsQuery.isLoading &&
                  !departmentsQuery.isError &&
                  (departmentsQuery.data ?? []).length === 0 && (
                    <MenuItem value="" disabled>
                      No departments configured
                    </MenuItem>
                  )}
                {(departmentsQuery.data ?? []).map((department) => (
                  <MenuItem key={department.id} value={department.id}>
                    {department.name}
                  </MenuItem>
                ))}
              </TextField>
            )}
            {hasField('program') && (
              <TextField
                select
                label={fieldDef('program')?.label ?? 'Program'}
                value={form.program_id}
                onChange={(event) => patch({ program_id: event.target.value })}
              >
                <MenuItem value="">Not specified</MenuItem>
                {(programsQuery.data ?? []).map((program) => (
                  <MenuItem key={program.id} value={program.id}>
                    {program.name}
                  </MenuItem>
                ))}
              </TextField>
            )}
            {hasField('semester') && (
              <TextField
                label={fieldDef('semester')?.label ?? 'Semester'}
                value={form.semester}
                onChange={(event) => patch({ semester: event.target.value })}
                placeholder="e.g. IV"
              />
            )}
            {genericTextFields.map((field) => (
              <TextField
                key={field.key}
                required={field.required}
                label={field.label}
                value={form.fields[field.key] ?? ''}
                onChange={(event) =>
                  patch({ fields: { ...form.fields, [field.key]: event.target.value } })
                }
                error={Boolean(errors[field.key])}
                helperText={errors[field.key]}
              />
            ))}
            <TextField
              label="Course code"
              value={form.course_code}
              onChange={(event) => patch({ course_code: event.target.value })}
              placeholder="Optional"
              error={Boolean(errors.course_code)}
              helperText={errors.course_code}
            />
            <TextField
              label="Examination date"
              type="date"
              value={form.starts_on}
              onChange={(event) => patch({ starts_on: event.target.value })}
              InputLabelProps={{ shrink: true }}
              error={Boolean(errors.starts_on)}
              helperText={errors.starts_on}
            />
            <TextField
              label="Start time"
              type="time"
              value={form.start_time}
              onChange={(event) => patch({ start_time: event.target.value })}
              InputLabelProps={{ shrink: true }}
            />
            <TextField
              label="Duration (minutes)"
              type="number"
              value={form.duration_minutes}
              onChange={(event) => patch({ duration_minutes: event.target.value })}
              inputProps={{ min: 1, max: 720 }}
              error={Boolean(errors.duration_minutes)}
              helperText={errors.duration_minutes}
            />
            <TextField
              label="Maximum marks"
              type="number"
              value={form.max_marks}
              onChange={(event) => patch({ max_marks: event.target.value })}
              inputProps={{ min: 1, max: 1000 }}
              error={Boolean(errors.max_marks)}
              helperText={errors.max_marks}
            />
          </Box>

          <Divider sx={{ my: 2.5 }} />
          <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
            Subject and paper
          </Typography>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', md: 'repeat(3, minmax(0, 1fr))' },
              gap: 2,
              mt: 1,
            }}
          >
            <Autocomplete
              freeSolo
              options={Array.from(
                new Set((subjectsQuery.data ?? []).map((subject) => subject.subject_name)),
              )}
              value={form.subject_name}
              onInputChange={(_event, value) => handleSubjectNameChange(value)}
              renderInput={(params) => (
                <TextField
                  {...params}
                  required={fieldDef('subject')?.required ?? true}
                  label={fieldDef('subject')?.label ?? 'Subject name'}
                  error={Boolean(errors.subject_name)}
                  helperText={errors.subject_name}
                />
              )}
              sx={{ gridColumn: { md: 'span 2' } }}
            />
            {hasField('subject_code') && (
              <TextField
                required={fieldDef('subject_code')?.required}
                label={fieldDef('subject_code')?.label ?? 'Subject code'}
                value={form.subject_code}
                onChange={(event) => patch({ subject_code: event.target.value })}
                placeholder="Optional"
              />
            )}
            {hasField('regulation') && (
              <TextField
                required={fieldDef('regulation')?.required}
                label={fieldDef('regulation')?.label ?? 'Regulation'}
                value={form.regulation}
                onChange={(event) => patch({ regulation: event.target.value })}
                placeholder="e.g. R22"
                helperText="Printed at the top-right of the paper header."
              />
            )}
            <TextField
              select
              label="Paper template"
              value={form.template_id}
              onChange={(event) => patch({ template_id: event.target.value })}
              error={Boolean(errors.template_id)}
              helperText={
                errors.template_id ??
                (permissions.isBranch
                  ? 'The approved template controls layout and branding.'
                  : 'Templates are managed by the examination branch.')
              }
              disabled={!permissions.isBranch && isEdit}
              sx={{ gridColumn: { md: 'span 2' } }}
            >
              {activeTemplates.length === 0 && <MenuItem value="">No active templates</MenuItem>}
              {activeTemplates.map((template) => (
                <MenuItem key={template.id} value={template.id}>
                  {template.name}
                  {template.is_system ? ' (Standard)' : ''}
                </MenuItem>
              ))}
            </TextField>
          </Box>

          <Divider sx={{ my: 2.5 }} />
          <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
            Instructions
          </Typography>
          <TextField
            multiline
            minRows={4}
            fullWidth
            label="General instructions"
            placeholder="Answer all questions. Write neatly. Calculators are not permitted."
            value={form.instructions}
            onChange={(event) => patch({ instructions: event.target.value })}
            sx={{ mt: 1 }}
          />
        </Box>

        {!isEdit && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>
            Creating the examination also creates its first draft paper from the selected
            template, so you can start writing immediately.
          </Typography>
        )}
      </Box>

      <Dialog open={addPaperOpen} onClose={() => setAddPaperOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add a question paper</DialogTitle>
        <DialogContent>
          {addPaperError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {addPaperError}
            </Alert>
          )}
          <Stack spacing={2} sx={{ mt: 0.5 }}>
            <TextField
              label="Paper title"
              value={addPaper.title}
              onChange={(event) => setAddPaper((current) => ({ ...current, title: event.target.value }))}
              placeholder="Defaults to the subject name"
            />
            <TextField
              required
              label="Subject name"
              value={addPaper.subject_name}
              onChange={(event) =>
                setAddPaper((current) => ({ ...current, subject_name: event.target.value }))
              }
            />
            <TextField
              label="Subject code"
              value={addPaper.subject_code}
              onChange={(event) =>
                setAddPaper((current) => ({ ...current, subject_code: event.target.value }))
              }
            />
            <TextField
              select
              required
              label="Template"
              value={addPaper.template_id}
              onChange={(event) =>
                setAddPaper((current) => ({ ...current, template_id: event.target.value }))
              }
            >
              {activeTemplates.map((template) => (
                <MenuItem key={template.id} value={template.id}>
                  {template.name}
                  {template.is_system ? ' (Standard)' : ''}
                </MenuItem>
              ))}
            </TextField>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAddPaperOpen(false)} sx={{ textTransform: 'none' }}>
            Cancel
          </Button>
          <Button variant="contained" onClick={() => void handleAddPaper()} sx={{ textTransform: 'none' }}>
            Create paper
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(guard.pendingHref)} onClose={guard.cancelLeave}>
        <DialogTitle>Discard unsaved changes?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            The examination has unsaved changes. Leaving now will lose them.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={guard.cancelLeave} sx={{ textTransform: 'none' }}>
            Stay
          </Button>
          <Button color="error" variant="contained" onClick={guard.confirmLeave} sx={{ textTransform: 'none' }}>
            Discard and leave
          </Button>
        </DialogActions>
      </Dialog>

      {paperArchive && (
        <ConfirmActionDialog
          key={`pa-${paperArchive.id}`}
          open
          title="Archive question paper"
          confirmLabel="Archive"
          message={
            <>
              Archive <strong>{paperArchive.title}</strong>? It leaves the active list but can
              be restored from the Archived tab. Existing content and history are kept.
            </>
          }
          submitting={archivePaper.isPending}
          error={paperDialogError}
          onClose={() => setPaperArchive(null)}
          onConfirm={handlePaperArchive}
        />
      )}
      {paperRestore && (
        <ConfirmActionDialog
          key={`pr-${paperRestore.id}`}
          open
          title="Restore question paper"
          confirmLabel="Restore"
          message={
            <>
              Restore <strong>{paperRestore.title}</strong> to the active list?
            </>
          }
          submitting={restorePaper.isPending}
          error={paperDialogError}
          onClose={() => setPaperRestore(null)}
          onConfirm={handlePaperRestore}
        />
      )}
      {paperTrash && (
        <TrashDialog
          key={`pt-${paperTrash.id}`}
          open
          kind="paper"
          name={paperTrash.title}
          protectedContent={
            paperTrash.status === 'submitted' ||
            paperTrash.status === 'locked' ||
            paperTrash.current_version_no > 1
          }
          submitting={trashPaper.isPending}
          error={paperDialogError}
          onClose={() => setPaperTrash(null)}
          onConfirm={handlePaperTrash}
        />
      )}
      {paperRestoreTrash && (
        <ConfirmActionDialog
          key={`ptr-${paperRestoreTrash.id}`}
          open
          title="Restore from Trash"
          confirmLabel="Restore"
          message={
            <>
              Restore <strong>{paperRestoreTrash.title}</strong> from Trash? Its scheduled
              permanent deletion is cancelled.
            </>
          }
          submitting={restorePaperFromTrash.isPending}
          error={paperDialogError}
          onClose={() => setPaperRestoreTrash(null)}
          onConfirm={handlePaperRestoreTrash}
        />
      )}

      {fieldsOpen && (
        <ExamFieldSchemaDialog
          open
          schema={fieldSchema}
          submitting={updatePreferences.isPending}
          onClose={() => setFieldsOpen(false)}
          onSave={(override) => {
            void updatePreferences
              .mutateAsync({ field_schema: override })
              .then(() => {
                setFieldsOpen(false)
                setSnack({ message: 'Examination fields saved.', severity: 'success' })
              })
              .catch((error) => {
                setSnack({
                  message: apiErrorMessage(error, 'Could not save the field settings.'),
                  severity: 'error',
                })
              })
          }}
        />
      )}

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}
