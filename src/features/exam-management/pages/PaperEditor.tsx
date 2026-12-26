/**
 * Question-paper editor.
 *
 * Content is authored as a nested section/question tree, then serialised into
 * the Phase 3 flat draft payload. Numbering, marks and validation are derived
 * from the same document, so reordering or adding a question updates every
 * count. The right-hand preview reuses the Phase 5 template renderer: the
 * template, not the editor, owns layout and branding.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isAxiosError } from 'axios'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  Tooltip,
  Typography,
  alpha,
} from '@mui/material'
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CloudOff,
  FileCheck2,
  LayoutTemplate,
  LockOpen,
  Plus,
  Save,
  Send,
  Settings2,
  Users,
} from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import ActionSnackbar, { type SnackbarMessage } from '@shared/components/ActionSnackbar'
import { ConfidentialPaperGuard } from '../protection/PaperProtectionOverlay'
import { useMeContext } from '@hooks/useMeContext'
import SectionCard from '../components/paper/SectionCard'
import MarksSummary from '../components/paper/MarksSummary'
import ResizableSplit from '../components/paper/ResizableSplit'
import PaperContentPreview from '../components/paper/PaperContentPreview'
import QuestionPalette from '../components/paper/QuestionPalette'
import AssignmentsPanel from '../components/paper/AssignmentsPanel'
import ReopenPaperDialog from '../components/paper/ReopenPaperDialog'
import FacultyReviewFeedback from '../components/review/FacultyReviewFeedback'
import { useExamPermissions } from '../hooks/useExamPermissions'
import { useExamTemplates } from '../hooks/useExamTemplates'
import {
  useExamPaper,
  useSavePaperDraft,
  useSubmitPaper,
  useUpdateExamPaper,
} from '../hooks/useExamPapers'
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard'
import { normaliseDesign } from '../design/designSchema'
import { designDefaults } from '../design/institutionDefaults'
import { applyPaperTokens, buildPaperTokenContext } from '../design/paperTokens'
import {
  addChoiceAlternative,
  addQuestion,
  addSubsection,
  addSubquestion,
  duplicateQuestion,
  moveQuestion,
  moveSection,
  removeQuestion,
  removeSection,
  ungroupChoice,
  updateQuestion,
  updateSection,
} from '../design/paperTree'
import {
  allSections,
  createQuestion,
  createSection,
  hydratePaper,
  numberQuestions,
  paperMarks,
  sectionLetter,
  submissionBlockers,
  toDraftPayload,
  validatePaper,
  type PaperQuestionDraft,
  type PaperSectionDraft,
  type PaperIssue,
  type PaperMarks,
} from '../design/paperContent'
import { apiErrorCode, apiErrorMessage, visibleTemplates } from '../types'
import type { PaperDetail } from '../types'
import { createQuestionForKind } from '../design/questionTypes'
import { EDUCATION_LEVEL_ORDER, type EducationLevel } from '../design/questionTypes.catalog'

interface ConfirmTarget {
  kind: 'section' | 'question'
  id: string
  label: string
}

function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/**
 * A value that trails `value` by `delay` ms. Keeps the live preview off the
 * keystroke path: a large paper re-paginates once the typist pauses instead of
 * on every character.
 */
function useDebouncedValue<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delay)
    return () => window.clearTimeout(timer)
  }, [value, delay])
  return debounced
}

/** Post-submission view: metadata only, never the frozen content. */
function SubmittedSummary({
  detail,
  onBack,
  onRequestReopen,
}: {
  detail: PaperDetail
  onBack: () => void
  onRequestReopen: () => void
}) {
  const submission = detail.submission
  const rows: Array<[string, string]> = [
    ['Paper ID', detail.paper.paper_code],
    ['Paper title', detail.paper.title],
    ['Subject', `${detail.paper.subject_name}${detail.paper.subject_code ? ` (${detail.paper.subject_code})` : ''}`],
    ['Examination', detail.examination.name],
    ['Version', `v${detail.version.version_no}`],
    ['Maximum marks', String(detail.examination.settings_json?.max_marks ?? '—')],
    ['Total marks', String(detail.marks_total)],
    ['Questions', String(detail.question_count ?? 0)],
    ['Submitted', formatDateTime(submission?.submitted_at ?? detail.version.submitted_at)],
    ['Status', submission?.submission_status ?? detail.version.status],
  ]
  return (
    <Box sx={{ maxWidth: 760 }}>
      <Alert severity="success" icon={<FileCheck2 size={18} />} sx={{ mb: 2 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
          This paper has been submitted
        </Typography>
        <Typography variant="body2">
          You can no longer edit its content. The examination branch reviews it from their
          management interface. If corrections are requested, you can reopen the paper to create a
          new draft.
        </Typography>
      </Alert>
      <FacultyReviewFeedback review={detail.review} versionNo={detail.version.version_no} />
      <Box
        sx={{
          border: '1px solid',
          borderColor: 'divider',
          borderRadius: 2,
          bgcolor: 'background.paper',
          p: { xs: 2, sm: 2.5 },
        }}
      >
        <Stack spacing={1.25}>
          {rows.map(([label, value]) => (
            <Stack key={label} direction={{ xs: 'column', sm: 'row' }} spacing={0.5}>
              <Typography variant="body2" color="text.secondary" sx={{ width: 180, flexShrink: 0 }}>
                {label}
              </Typography>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {value}
              </Typography>
            </Stack>
          ))}
        </Stack>
        <Divider sx={{ my: 2 }} />
        <Typography variant="caption" color="text.secondary">
          {detail.question_count ?? 0} question{(detail.question_count ?? 0) === 1 ? '' : 's'} ·
          {' '}{detail.marks_total} marks were included in the submitted version.
        </Typography>
      </Box>
      <Button startIcon={<ArrowLeft size={16} />} onClick={onBack} sx={{ mt: 2, textTransform: 'none' }}>
        Back to my papers
      </Button>
      <Button
        variant="outlined"
        color="success"
        startIcon={<LockOpen size={16} />}
        onClick={onRequestReopen}
        sx={{ mt: 2, ml: 1, textTransform: 'none' }}
      >
        {detail.review?.status === 'changes_requested'
          ? 'Reopen to make corrections'
          : 'Request reopen'}
      </Button>
    </Box>
  )
}

/** Final review + explicit confirmation before a paper is submitted. */
function ReviewSubmitDialog({
  open,
  detail,
  marks,
  sectionRows,
  blockers,
  issues,
  maxMarks,
  dirty,
  submitting,
  error,
  onClose,
  onConfirm,
  onFocusIssue,
}: {
  open: boolean
  detail: PaperDetail
  marks: PaperMarks
  sectionRows: Array<{ id: string; title: string; marks: number }>
  blockers: PaperIssue[]
  issues: PaperIssue[]
  maxMarks: number | null
  dirty: boolean
  submitting: boolean
  error: string | null
  onClose: () => void
  onConfirm: () => void
  onFocusIssue: (issue: PaperIssue) => void
}) {
  const warnings = issues.filter((issue) => issue.level === 'warning')
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Review and submit</DialogTitle>
      <DialogContent>
        <Stack spacing={1} sx={{ mb: 2 }}>
          <Stack direction="row" spacing={1}>
            <Typography variant="body2" color="text.secondary" sx={{ width: 150 }}>
              Examination
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {detail.examination.name}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1}>
            <Typography variant="body2" color="text.secondary" sx={{ width: 150 }}>
              Paper
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {detail.paper.title} · <Box component="span" sx={{ fontFamily: 'monospace' }}>{detail.paper.paper_code}</Box>
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1}>
            <Typography variant="body2" color="text.secondary" sx={{ width: 150 }}>
              Subject
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {detail.paper.subject_name}
              {detail.paper.subject_code ? ` (${detail.paper.subject_code})` : ''}
            </Typography>
          </Stack>
          <Stack direction="row" spacing={1}>
            <Typography variant="body2" color="text.secondary" sx={{ width: 150 }}>
              Marks
            </Typography>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {marks.total}
              {typeof maxMarks === 'number' ? ` of ${maxMarks} maximum` : ''} ·{' '}
              {marks.questionCount} question{marks.questionCount === 1 ? '' : 's'} ·{' '}
              {marks.choiceGroups} internal choice{marks.choiceGroups === 1 ? '' : 's'}
            </Typography>
          </Stack>
        </Stack>

        <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700 }}>
          Section-wise marks
        </Typography>
        <Stack spacing={0.5} sx={{ mt: 0.5, mb: 2 }}>
          {sectionRows.map((section) => (
            <Stack key={section.id} direction="row" spacing={1} justifyContent="space-between">
              <Typography variant="body2">{section.title || 'Untitled section'}</Typography>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {section.marks}
              </Typography>
            </Stack>
          ))}
        </Stack>

        {blockers.length > 0 && (
          <Alert severity="error" icon={<AlertTriangle size={18} />} sx={{ mb: 2 }}>
            <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.5 }}>
              {blockers.length} problem{blockers.length === 1 ? '' : 's'} must be fixed before submitting
            </Typography>
            <Stack component="ul" sx={{ pl: 2, m: 0 }}>
              {blockers.map((issue) => (
                <li key={issue.id}>
                  <Typography
                    variant="body2"
                    component="span"
                    sx={{ cursor: issue.questionId || issue.sectionId ? 'pointer' : 'default', textDecoration: issue.questionId || issue.sectionId ? 'underline' : 'none' }}
                    onClick={() => onFocusIssue(issue)}
                  >
                    {issue.message}
                  </Typography>
                </li>
              ))}
            </Stack>
          </Alert>
        )}

        {blockers.length === 0 && warnings.length > 0 && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.5 }}>
              Warnings (submission is allowed)
            </Typography>
            <Stack component="ul" sx={{ pl: 2, m: 0 }}>
              {warnings.slice(0, 6).map((issue) => (
                <li key={issue.id}>
                  <Typography variant="body2">{issue.message}</Typography>
                </li>
              ))}
            </Stack>
          </Alert>
        )}

        {blockers.length === 0 && warnings.length === 0 && (
          <Alert severity="success" sx={{ mb: 2 }}>
            All checks passed. The paper is ready to submit.
          </Alert>
        )}

        {dirty && blockers.length === 0 && (
          <Alert severity="info" sx={{ mb: 2 }}>
            Your latest changes will be saved before the paper is submitted.
          </Alert>
        )}

        {error && (
          <Alert severity="error" sx={{ mb: 1 }}>
            {error}
          </Alert>
        )}
        <Typography variant="caption" color="text.secondary">
          Submitting locks version {detail.version.version_no}. The content becomes immutable and you
          will only see submission details afterwards.
        </Typography>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={submitting} sx={{ textTransform: 'none' }}>
          Keep editing
        </Button>
        <Button
          variant="contained"
          color="success"
          startIcon={<Send size={15} />}
          disabled={submitting || blockers.length > 0}
          onClick={onConfirm}
          sx={{ textTransform: 'none' }}
        >
          {submitting ? 'Submitting…' : 'Submit paper'}
        </Button>
      </DialogActions>
    </Dialog>
  )
}

function Workspace({
  paperId,
  detail,
  refetch,
  facultyView = false,
}: {
  paperId: string
  detail: PaperDetail
  refetch: () => Promise<{ data?: PaperDetail }>
  facultyView?: boolean
}) {
  const { data: me } = useMeContext()
  const permissions = useExamPermissions()
  const templatesQuery = useExamTemplates()
  const saveDraft = useSavePaperDraft(paperId)
  const updatePaper = useUpdateExamPaper()
  const submitPaper = useSubmitPaper(paperId)

  const [doc, setDoc] = useState(() => {
    const initial = hydratePaper(detail)
    const serialized = JSON.stringify(initial)
    return { sections: initial, serialized, baseline: serialized }
  })
  const [savedHash, setSavedHash] = useState<string | null>(detail.version.content_hash)
  const [savedAt, setSavedAt] = useState<Date | null>(null)
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [staleOpen, setStaleOpen] = useState(false)
  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null)
  const [templateOpen, setTemplateOpen] = useState(false)
  const [nextTemplate, setNextTemplate] = useState(detail.paper.template_id)
  const [templateError, setTemplateError] = useState<string | null>(null)
  const [assignOpen, setAssignOpen] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [reopenOpen, setReopenOpen] = useState(false)
  const [paletteSectionId, setPaletteSectionId] = useState<string | null>(null)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const savingRef = useRef(false)
  const baselineReadyRef = useRef(false)
  // The latest serialized sections, kept in step with `doc` so a keystroke
  // serializes the paper once instead of on every render.
  const serializedRef = useRef(doc.serialized)

  // Hydration happens in the state initialiser; normalise the baseline once
  // after mount so a fresh paper never reports unsaved changes.
  useEffect(() => {
    if (baselineReadyRef.current) return
    baselineReadyRef.current = true
    setDoc((current) =>
      current.baseline === current.serialized
        ? current
        : { ...current, baseline: current.serialized },
    )
  }, [])

  const backHref = facultyView
    ? '/dashboard/faculty/exam-papers'
    : `/dashboard/examinations/setup/${detail.paper.examination_id}`
  const backLabel = facultyView ? 'My papers' : 'Exam setup'
  // Faculty only need the paper title and a light context line; exam codes,
  // version numbers and template names are administrative details.
  const headerSubtitle = facultyView
    ? [detail.examination.name, detail.paper.subject_name]
        .filter((value): value is string => Boolean(value))
        .filter((value, index, list) => list.indexOf(value) === index)
        .filter((value) => value !== detail.paper.title)
        .join(' · ')
    : `${detail.paper.paper_code} · ${detail.examination.name} · ${detail.paper.subject_name}${
        detail.paper.subject_code ? ` (${detail.paper.subject_code})` : ''
      }`

  const sections = doc.sections
  const dirty = doc.serialized !== doc.baseline
  // Keep the heavy live preview off the keystroke path: it re-paginates and
  // re-renders the whole paper only after the typist pauses.
  const previewSections = useDebouncedValue(sections, 300)
  const guard = useUnsavedChangesGuard(dirty)

  // Undo/redo for manual edits, mirroring the template designer. A burst of
  // keystrokes coalesces into one history entry.
  const sectionsRef = useRef(sections)
  useEffect(() => {
    sectionsRef.current = sections
  }, [sections])
  const historyRef = useRef<PaperSectionDraft[][]>([])
  const futureRef = useRef<PaperSectionDraft[][]>([])
  const lastEditRef = useRef(0)

  const maxMarks =
    typeof detail.examination.settings_json?.max_marks === 'number'
      ? detail.examination.settings_json.max_marks
      : null
  const design = useMemo(
    () => normaliseDesign(detail.template.design_json, designDefaults(me?.institution ?? null)),
    [detail.template.design_json, me?.institution],
  )
  // The rendered preview binds header/footer/exam tokens to this examination
  // and paper; the editable template design itself is never mutated.
  const tokenContext = useMemo(
    () => buildPaperTokenContext(detail.examination, detail.paper),
    [detail.examination, detail.paper],
  )
  const previewDesign = useMemo(
    () => applyPaperTokens(design, tokenContext),
    [design, tokenContext],
  )
  const issues = useMemo(() => validatePaper(sections, maxMarks), [sections, maxMarks])
  const blocking = issues.filter((issue) => issue.level === 'error')
  // Numbering reads only question ids, their order and choice groups, so a
  // cheap signature lets content edits reuse the same Map (and memoised cards
  // keep their place).
  const numberingKey = useMemo(() => {
    const parts: string[] = []
    const walk = (list: PaperQuestionDraft[]) => {
      for (const question of list) {
        parts.push(question.clientId)
        if (question.choiceGroup) parts.push(question.choiceGroup)
        walk(question.children)
      }
    }
    for (const section of allSections(sections)) walk(section.questions)
    return parts.join('|')
  }, [sections])
  const numbers = useMemo(
    () => numberQuestions(sections, design.body.choice_numbering),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- numberingKey covers every input
    [numberingKey, design.body.choice_numbering],
  )
  const numbersRef = useRef(numbers)
  numbersRef.current = numbers
  const marks = useMemo(() => paperMarks(sections), [sections])
  const blockers = useMemo(() => submissionBlockers(sections, maxMarks), [sections, maxMarks])
  const sectionRows = useMemo(
    () =>
      allSections(sections).map((section) => ({
        id: section.clientId,
        title: section.title,
        marks: marks.perSection[section.clientId] ?? 0,
      })),
    [sections, marks],
  )

  const editable = permissions.isBranch || permissions.canContribute
  const locked = detail.version.status !== 'draft'
  const readOnly = locked || !editable
  // Faculty see metadata only once their paper is submitted; the editor and
  // preview are replaced with a submission summary.
  const showSubmittedPanel =
    !permissions.isBranch && Boolean(detail.submission) && detail.content_available === false
  // The FlowCV-style full-height split applies to every editable paper (exam
  // cell and faculty alike); the submitted summary keeps normal document flow.
  const flowLayout = !showSubmittedPanel
  const canSubmit = permissions.canContribute && !permissions.isBranch && !readOnly
  const isReopenedDraft =
    detail.version.status === 'draft' && Boolean(detail.reopened_from_version_no)

  const setSections = useCallback(
    (updater: (current: PaperSectionDraft[]) => PaperSectionDraft[]) => {
      const previous = sectionsRef.current
      const next = updater(previous)
      if (next === previous) return
      // Serialize once: this same string is the dirty check, the undo guard and
      // (on save) the new baseline, so typing does not walk the paper 3×.
      const serialized = JSON.stringify(next)
      if (serialized === serializedRef.current) return
      const now = Date.now()
      if (now - lastEditRef.current > 1200) {
        historyRef.current = [...historyRef.current.slice(-49), previous]
        futureRef.current = []
      }
      lastEditRef.current = now
      sectionsRef.current = next
      serializedRef.current = serialized
      setDoc((current) => ({ ...current, sections: next, serialized }))
    },
    [],
  )

  const undo = () => {
    const history = historyRef.current
    if (history.length === 0) return
    const previous = history[history.length - 1]
    historyRef.current = history.slice(0, -1)
    futureRef.current = [sectionsRef.current, ...futureRef.current].slice(0, 50)
    lastEditRef.current = 0
    const serialized = JSON.stringify(previous)
    sectionsRef.current = previous
    serializedRef.current = serialized
    setDoc((current) => ({ ...current, sections: previous, serialized }))
  }

  const redo = () => {
    const future = futureRef.current
    if (future.length === 0) return
    const next = future[0]
    futureRef.current = future.slice(1)
    historyRef.current = [...historyRef.current.slice(-49), sectionsRef.current]
    lastEditRef.current = 0
    const serialized = JSON.stringify(next)
    sectionsRef.current = next
    serializedRef.current = serialized
    setDoc((current) => ({ ...current, sections: next, serialized }))
  }

  useEffect(() => {
    if (readOnly) return
    const handler = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (
        target instanceof HTMLElement &&
        target.closest('input, textarea, select, [contenteditable="true"]')
      ) {
        return
      }
      if (!(event.metaKey || event.ctrlKey)) return
      const key = event.key.toLowerCase()
      if (key === 'z') {
        event.preventDefault()
        if (event.shiftKey) redo()
        else undo()
      } else if (key === 'y') {
        event.preventDefault()
        redo()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  })

  const focusIssue = (issue: PaperIssue) => {
    if (issue.questionId) {
      setSections((current) => updateQuestion(current, issue.questionId as string, { collapsed: false }))
      window.setTimeout(() => {
        document
          .getElementById(`question-${issue.questionId}`)
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }, 50)
      return
    }
    if (issue.sectionId) {
      document
        .getElementById(`section-${issue.sectionId}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }

  const persist = async (force = false) => {
    if (savingRef.current) return
    if (!force && blocking.length > 0) return
    savingRef.current = true
    setSaveError(null)
    const payload = toDraftPayload(sections, design.body.choice_numbering)
    const snapshot = serializedRef.current
    try {
      const result = await saveDraft.mutateAsync({
        ...payload,
        change_summary: 'Draft saved from the paper editor',
        expected_content_hash: force ? null : savedHash,
      })
      setSavedHash(result.content_hash)
      setSavedAt(new Date())
      setDoc((current) => ({ ...current, baseline: snapshot }))
      setSnack({ message: 'Draft saved.', severity: 'success' })
    } catch (error) {
      if (apiErrorCode(error) === 'STALE_DRAFT') {
        setStaleOpen(true)
      } else {
        const message = apiErrorMessage(error, 'Could not save the draft.')
        setSaveError(message)
        setSnack({ message, severity: 'error' })
      }
    } finally {
      savingRef.current = false
    }
  }

  const reloadLatest = async () => {
    const fresh = await refetch()
    if (!fresh.data) {
      setSnack({ message: 'Could not reload the latest draft.', severity: 'error' })
      return
    }
    const initial = hydratePaper(fresh.data)
    const serialized = JSON.stringify(initial)
    serializedRef.current = serialized
    setDoc({ sections: initial, serialized, baseline: serialized })
    setSavedHash(fresh.data.version.content_hash)
    setStaleOpen(false)
    setSnack({ message: 'Latest draft loaded.', severity: 'info' })
  }

  const overwrite = async () => {
    setStaleOpen(false)
    await persist(true)
  }

  const openReview = () => {
    setSubmitError(null)
    setReviewOpen(true)
  }

  const handleSubmit = async () => {
    setSubmitError(null)
    // Persist pending edits first; the backend validates what is stored.
    if (dirty) {
      await persist()
    }
    try {
      const result = await submitPaper.mutateAsync()
      setReviewOpen(false)
      setSnack({
        message: `Paper submitted (version ${result.version_no}). It is now locked.`,
        severity: 'success',
      })
      await refetch()
    } catch (error) {
      setSubmitError(apiErrorMessage(error, 'Could not submit the paper.'))
    }
  }

  const handleTemplateChange = async () => {
    if (!nextTemplate || nextTemplate === detail.paper.template_id) {
      setTemplateOpen(false)
      return
    }
    setTemplateError(null)
    try {
      await updatePaper.mutateAsync({
        paperId,
        input: {
          template_id: nextTemplate,
          expected_updated_at: detail.paper.updated_at,
        },
      })
      setTemplateOpen(false)
      setSnack({ message: 'Template changed. Layout and branding now follow it.', severity: 'success' })
    } catch (error) {
      setTemplateError(apiErrorMessage(error, 'Could not change the template.'))
    }
  }

  const confirmDelete = () => {
    if (!confirmTarget) return
    if (confirmTarget.kind === 'section') {
      setSections((current) => removeSection(current, confirmTarget.id))
    } else {
      setSections((current) => removeQuestion(current, confirmTarget.id))
    }
    setConfirmTarget(null)
  }

  const sectionHandlers = useMemo(
    () => ({
      onSectionChange: (sectionId: string, patch: Partial<PaperSectionDraft>) =>
        setSections((current) => updateSection(current, sectionId, patch)),
      onSectionDelete: (sectionId: string) => {
        const section = allSections(sectionsRef.current).find(
          (candidate) => candidate.clientId === sectionId,
        )
        setConfirmTarget({
          kind: 'section',
          id: sectionId,
          label: section?.title || 'this section',
        })
      },
      onSectionMove: (sectionId: string, direction: -1 | 1) =>
        setSections((current) => moveSection(current, sectionId, direction)),
      onAddSubsection: (sectionId: string) =>
        setSections((current) =>
          addSubsection(current, sectionId, () =>
            createSection(allSections(current).length, {
              title: `Subsection ${sectionLetter(allSections(current).length)}`,
              questions: [],
            }),
          ),
        ),
      onAddQuestion: (sectionId: string) => setPaletteSectionId(sectionId),
      onQuestionChange: (questionId: string, patch: Partial<PaperQuestionDraft>) =>
        setSections((current) => updateQuestion(current, questionId, patch)),
      onQuestionDelete: (questionId: string) => {
        setConfirmTarget({
          kind: 'question',
          id: questionId,
          label: `question ${numbersRef.current.get(questionId) ?? ''}`.trim(),
        })
      },
      onQuestionMove: (questionId: string, direction: -1 | 1) =>
        setSections((current) => moveQuestion(current, questionId, direction)),
      onQuestionDuplicate: (questionId: string) =>
        setSections((current) => duplicateQuestion(current, questionId)),
      onQuestionAddChild: (questionId: string) =>
        setSections((current) => addSubquestion(current, questionId)),
      onQuestionAddAlternative: (questionId: string) =>
        setSections((current) => addChoiceAlternative(current, questionId)),
      onQuestionUngroup: (questionId: string) =>
        setSections((current) => ungroupChoice(current, questionId)),
    }),
    [setSections],
  )

  const handlePreviewEditSection = useCallback(
    (sectionId: string, patch: Partial<PaperSectionDraft>) =>
      setSections((current) => updateSection(current, sectionId, patch)),
    [setSections],
  )
  const handlePreviewEditQuestion = useCallback(
    (questionId: string, patch: Partial<PaperQuestionDraft>) =>
      setSections((current) => updateQuestion(current, questionId, patch)),
    [setSections],
  )

  const addSection = () => {
    setSections((current) => [
      ...current,
      createSection(current.length, { questions: [createQuestion()] }),
    ])
  }

  const insertPaletteQuestion = (kind: string) => {
    const sectionId = paletteSectionId
    if (!sectionId) return
    setSections((current) =>
      addQuestion(current, sectionId, () => createQuestionForKind(kind)),
    )
    setPaletteSectionId(null)
  }

  const examLevel = (() => {
    const raw = detail.examination.settings_json?.level
    return typeof raw === 'string' && (EDUCATION_LEVEL_ORDER as string[]).includes(raw)
      ? (raw as EducationLevel)
      : 'all'
  })()

  const activeTemplates = visibleTemplates(
    (templatesQuery.data ?? []).filter((template) => template.status === 'active'),
  )

  return (
    <Box
      sx={
        flowLayout
          ? {
              display: 'flex',
              flexDirection: 'column',
              // Fill the viewport below the app bar + dashboard padding so the
              // editor behaves like the FlowCV-style template designer. The
              // negative bottom margin cancels the dashboard's trailing padding
              // so there is no empty gap under the editor.
              height: { xs: 'auto', md: 'calc(100vh - 88px)' },
              minHeight: { xs: 0, md: 480 },
              mb: { xs: 0, md: -7 },
              overflow: { xs: 'visible', md: 'hidden' },
            }
          : undefined
      }
    >
      <ConfidentialPaperGuard />
      <Box
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 4,
          flexShrink: 0,
          bgcolor: (t) => alpha(t.palette.background.paper, 0.92),
          backdropFilter: 'blur(8px)',
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Box sx={{ px: { xs: 1.5, md: 2.5 }, py: { xs: 1, md: 1.25 } }}>
          <Stack
            direction="row"
            alignItems="center"
            spacing={{ xs: 0.75, md: 1.25 }}
            flexWrap="wrap"
            useFlexGap
          >
            {facultyView ? (
              <Tooltip title={backLabel}>
                <IconButton
                  size="small"
                  aria-label={backLabel}
                  onClick={() => guard.requestLeave(backHref)}
                  sx={{
                    color: 'text.secondary',
                    border: '1px solid',
                    borderColor: 'divider',
                    borderRadius: 2,
                    p: 0.6,
                  }}
                >
                  <ArrowLeft size={17} />
                </IconButton>
              </Tooltip>
            ) : (
              <Button
                size="small"
                startIcon={<ArrowLeft size={16} />}
                onClick={() => guard.requestLeave(backHref)}
                sx={{ textTransform: 'none' }}
              >
                {backLabel}
              </Button>
            )}

            <Box sx={{ minWidth: 0 }}>
              <Typography
                sx={{
                  fontWeight: 700,
                  fontSize: { xs: '0.98rem', md: '1.08rem' },
                  lineHeight: 1.2,
                  letterSpacing: '-0.01em',
                }}
                noWrap
              >
                {detail.paper.title}
              </Typography>
              {headerSubtitle && (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  noWrap
                  sx={{ display: 'block', mt: 0.1 }}
                >
                  {headerSubtitle}
                </Typography>
              )}
            </Box>

            {!facultyView && (
              <>
                <Chip size="small" label={`Version ${detail.version.version_no}`} variant="outlined" />
                <Chip
                  size="small"
                  label={detail.version.status}
                  color={locked ? 'success' : 'warning'}
                  variant="outlined"
                />
              </>
            )}

            <Box sx={{ flex: 1 }} />

            {!facultyView && (
              <>
                <Tooltip title="Template controls layout and branding">
                  <Chip
                    size="small"
                    icon={<LayoutTemplate size={14} />}
                    label={detail.template.name}
                    variant="outlined"
                  />
                </Tooltip>
                {permissions.isBranch && !locked && (
                  <Button
                    size="small"
                    startIcon={<LayoutTemplate size={15} />}
                    onClick={() => {
                      setNextTemplate(detail.paper.template_id)
                      setTemplateError(null)
                      setTemplateOpen(true)
                    }}
                    sx={{ textTransform: 'none' }}
                  >
                    Change template
                  </Button>
                )}
                {permissions.canAssign && (
                  <Button
                    size="small"
                    startIcon={<Users size={15} />}
                    onClick={() => setAssignOpen(true)}
                    sx={{ textTransform: 'none' }}
                  >
                    Assignments
                  </Button>
                )}
                <Button
                  size="small"
                  startIcon={<Settings2 size={15} />}
                  onClick={() => guard.requestLeave(backHref)}
                  sx={{ textTransform: 'none' }}
                >
                  Exam details
                </Button>
              </>
            )}

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              {dirty ? (
                <Chip
                  size="small"
                  label="Unsaved"
                  color="warning"
                  variant="outlined"
                  sx={{ bgcolor: (t) => alpha(t.palette.warning.main, 0.06) }}
                />
              ) : savedAt ? (
                <Chip
                  size="small"
                  icon={<CheckCircle2 size={13} />}
                  label={`Saved ${savedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`}
                  color="success"
                  variant="outlined"
                />
              ) : (
                <Chip size="small" label="All changes saved" variant="outlined" />
              )}
              <Button
                variant="outlined"
                size="small"
                startIcon={<Save size={15} />}
                disabled={readOnly || !dirty || saveDraft.isPending || blocking.length > 0}
                onClick={() => void persist()}
                sx={{ textTransform: 'none', borderRadius: 2, fontWeight: 600 }}
              >
                {saveDraft.isPending ? 'Saving…' : 'Save draft'}
              </Button>
              {canSubmit && (
                <Button
                  variant="contained"
                  color="success"
                  size="small"
                  startIcon={<Send size={15} />}
                  disabled={submitPaper.isPending}
                  onClick={openReview}
                  sx={{ textTransform: 'none', borderRadius: 2, fontWeight: 600, boxShadow: 'none' }}
                >
                  Review &amp; Submit
                </Button>
              )}
            </Box>
          </Stack>
        </Box>
      </Box>

      <Box
        sx={{
          p: { xs: 1.5, md: 2.5 },
          ...(flowLayout
            ? {
                flex: 1,
                minHeight: 0,
                display: 'flex',
                flexDirection: 'column',
                overflow: { xs: 'visible', md: 'hidden' },
              }
            : {}),
        }}
      >
        {isReopenedDraft && (
          <Alert severity="info" icon={<LockOpen size={18} />} sx={{ mb: 2 }}>
            <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
              Reopened — draft version {detail.version.version_no}
            </Typography>
            <Typography variant="body2">
              Version {detail.reopened_from_version_no} remains submitted and locked
              {detail.previous_submission?.submitted_at
                ? ` (submitted ${formatDateTime(detail.previous_submission.submitted_at)})`
                : ''}
              . Editing now changes the new draft only; submitting will create version{' '}
              {detail.version.version_no} as a new immutable version.
            </Typography>
          </Alert>
        )}
        {isReopenedDraft && (
          <FacultyReviewFeedback
            review={detail.previous_review}
            versionNo={detail.reopened_from_version_no ?? undefined}
          />
        )}
        {readOnly && !showSubmittedPanel && (
          <Alert severity="info" icon={<CloudOff size={18} />} sx={{ mb: 2 }}>
            {locked
              ? `This version is ${detail.version.status}; its content is read-only.`
              : 'You have read-only access to this paper.'}
          </Alert>
        )}
        {saveError && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setSaveError(null)}>
            {saveError}
          </Alert>
        )}
        {blocking.length > 0 && (
          <Alert severity="error" icon={<AlertTriangle size={18} />} sx={{ mb: 2 }}>
            Resolve {blocking.length} blocking issue{blocking.length === 1 ? '' : 's'} before saving.
            Details are in the marks panel.
          </Alert>
        )}

        {showSubmittedPanel ? (
          <SubmittedSummary
            detail={detail}
            onBack={() => guard.requestLeave(backHref)}
            onRequestReopen={() => setReopenOpen(true)}
          />
        ) : (
        <ResizableSplit
          storageKey={facultyView ? 'faculty' : 'branch'}
          defaultLeft={60}
          minLeft={30}
          maxLeft={78}
        >
          <Box
            sx={{
              flex: 1,
              minWidth: 0,
              minHeight: { md: 0 },
              overflowY: { md: 'auto' },
              overflowX: 'hidden',
              overscrollBehavior: 'contain',
            }}
          >
            {flowLayout && (
              <Box
                sx={{
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 2.5,
                  bgcolor: 'background.paper',
                  boxShadow: '0 1px 3px rgba(16, 24, 40, 0.05)',
                  mb: 1.5,
                }}
              >
                <MarksSummary sections={sections} maxMarks={maxMarks} marks={marks} issues={issues} onFocusIssue={focusIssue} />
              </Box>
            )}
            <Box
              sx={{
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: flowLayout ? 2.5 : 2,
                boxShadow: flowLayout ? '0 1px 3px rgba(16, 24, 40, 0.05)' : undefined,
                p: 1.25,
                mb: 1.5,
                bgcolor: 'background.paper',
              }}
            >
              <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
                <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
                  SECTIONS
                </Typography>
                {allSections(sections).map((section, index) => (
                  <Chip
                    key={section.clientId}
                    size="small"
                    label={`${index + 1}. ${section.title || 'Untitled'}`}
                    variant="outlined"
                    onClick={() =>
                      document
                        .getElementById(`section-${section.clientId}`)
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    }
                    sx={{ maxWidth: 210 }}
                  />
                ))}
                <Box sx={{ flex: 1 }} />
                {!readOnly && (
                  <Button
                    size="small"
                    startIcon={<Plus size={15} />}
                    onClick={addSection}
                    sx={{ textTransform: 'none' }}
                  >
                    Add section
                  </Button>
                )}
              </Stack>
            </Box>

            {sections.length === 0 ? (
              <Box
                sx={{
                  py: 6,
                  textAlign: 'center',
                  border: '1px dashed',
                  borderColor: 'divider',
                  borderRadius: 2,
                }}
              >
                <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                  This paper has no sections
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                  Add a section to begin authoring questions.
                </Typography>
                {!readOnly && (
                  <Button variant="contained" startIcon={<Plus size={16} />} onClick={addSection} sx={{ textTransform: 'none' }}>
                    Add section
                  </Button>
                )}
              </Box>
            ) : (
              <Stack spacing={2}>
                {sections.map((section, index) => (
                  <SectionCard
                    key={section.clientId}
                    section={section}
                    numbers={numbers}
                    depth={0}
                    editable={!readOnly}
                    canMoveUp={index > 0}
                    canMoveDown={index < sections.length - 1}
                    {...sectionHandlers}
                  >
                    {section.subsections.length > 0 && (
                      <Stack spacing={1.5}>
                        {section.subsections.map((child, childIndex) => (
                          <SectionCard
                            key={child.clientId}
                            section={child}
                            numbers={numbers}
                            depth={1}
                            editable={!readOnly}
                            canMoveUp={childIndex > 0}
                            canMoveDown={childIndex < section.subsections.length - 1}
                            {...sectionHandlers}
                          />
                        ))}
                      </Stack>
                    )}
                  </SectionCard>
                ))}
              </Stack>
            )}
          </Box>

          <Box
            sx={
              flowLayout
                ? {
                    minWidth: 0,
                    minHeight: { md: 0 },
                    display: 'flex',
                    flexDirection: 'column',
                    overflow: 'hidden',
                  }
                : { position: { lg: 'sticky' }, top: { lg: 86 }, minWidth: 0 }
            }
          >
            {!flowLayout && (
              <Box
                sx={{
                  border: '1px solid',
                  borderColor: 'divider',
                  borderRadius: 2,
                  bgcolor: 'background.paper',
                  mb: 2,
                }}
              >
                <MarksSummary sections={sections} maxMarks={maxMarks} marks={marks} issues={issues} onFocusIssue={focusIssue} />
              </Box>
            )}
            <Box
              sx={{
                border: '1px solid',
                borderColor: 'divider',
                borderRadius: flowLayout ? 2.5 : 2,
                boxShadow: flowLayout ? '0 1px 3px rgba(16, 24, 40, 0.05)' : undefined,
                overflow: 'hidden',
                height: flowLayout ? { xs: 540, md: 'auto' } : { xs: 540, lg: 640 },
                flex: flowLayout ? { md: 1 } : undefined,
                minHeight: flowLayout ? { md: 0 } : undefined,
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <PaperContentPreview
                design={previewDesign}
                sections={previewSections}
                paperInstructions={detail.examination.settings_json?.instructions}
                readOnlyHint={flowLayout ? 'Live preview — updates as you edit.' : undefined}
                onEditSection={readOnly ? undefined : handlePreviewEditSection}
                onEditQuestion={readOnly ? undefined : handlePreviewEditQuestion}
              />
            </Box>
            {!flowLayout && (
              <Typography
                variant="caption"
                color="text.disabled"
                sx={{ display: 'block', mt: 0.75, flexShrink: 0 }}
              >
                {marks.total} marks · {marks.questionCount} questions · {marks.choiceGroups}{' '}
                internal choices. Editing updates this preview live.
              </Typography>
            )}
          </Box>
        </ResizableSplit>
        )}
      </Box>

      <Dialog open={staleOpen} onClose={() => setStaleOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>This draft changed elsewhere</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            Someone saved a newer version while you were editing. Reload the latest draft to merge
            manually, or overwrite it with your version. Overwriting cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setStaleOpen(false)} sx={{ textTransform: 'none' }}>
            Keep editing
          </Button>
          <Button onClick={() => void reloadLatest()} sx={{ textTransform: 'none' }}>
            Reload latest
          </Button>
          <Button color="error" variant="contained" onClick={() => void overwrite()} sx={{ textTransform: 'none' }}>
            Overwrite
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(confirmTarget)} onClose={() => setConfirmTarget(null)}>
        <DialogTitle>Delete {confirmTarget?.label}?</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            {confirmTarget?.kind === 'section'
              ? 'The section and every question inside it will be removed from this draft.'
              : 'The question and its subquestions will be removed from this draft.'}
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmTarget(null)} sx={{ textTransform: 'none' }}>
            Cancel
          </Button>
          <Button color="error" variant="contained" onClick={confirmDelete} sx={{ textTransform: 'none' }}>
            Delete
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={templateOpen} onClose={() => setTemplateOpen(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Change paper template</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
            The template controls page size, margins, header, footer and branding. Content is kept.
          </Typography>
          {templateError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {templateError}
            </Alert>
          )}
          <TextField
            select
            fullWidth
            label="Template"
            value={nextTemplate}
            onChange={(event) => setNextTemplate(event.target.value)}
          >
            {activeTemplates.map((template) => (
              <MenuItem key={template.id} value={template.id}>
                {template.name}
                {template.is_system ? ' (Standard)' : ''}
              </MenuItem>
            ))}
          </TextField>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setTemplateOpen(false)} sx={{ textTransform: 'none' }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            disabled={updatePaper.isPending || nextTemplate === detail.paper.template_id}
            onClick={() => void handleTemplateChange()}
            sx={{ textTransform: 'none' }}
          >
            {updatePaper.isPending ? 'Applying…' : 'Apply template'}
          </Button>
        </DialogActions>
      </Dialog>

      <QuestionPalette
        key={paletteSectionId ?? 'closed'}
        open={paletteSectionId !== null}
        onClose={() => setPaletteSectionId(null)}
        onSelect={(entry) => insertPaletteQuestion(entry.id)}
        defaultLevel={examLevel}
        institutionId={me?.institution?.id ?? null}
      />

      <ReopenPaperDialog
        open={reopenOpen}
        paperId={paperId}
        paperTitle={detail.paper.title}
        paperCode={detail.paper.paper_code}
        onClose={() => setReopenOpen(false)}
        onReopened={(versionNo) => {
          setReopenOpen(false)
          setSnack({
            message: `Reopened as draft version ${versionNo}. The submitted version stays locked.`,
            severity: 'success',
          })
          void refetch()
        }}
      />

      <ReviewSubmitDialog
        open={reviewOpen}
        detail={detail}
        marks={marks}
        sectionRows={sectionRows}
        blockers={blockers}
        issues={issues}
        maxMarks={maxMarks}
        dirty={dirty}
        submitting={submitPaper.isPending}
        error={submitError}
        onClose={() => {
          if (submitPaper.isPending) return
          setReviewOpen(false)
        }}
        onConfirm={() => void handleSubmit()}
        onFocusIssue={focusIssue}
      />

      <Dialog open={Boolean(guard.pendingHref)} onClose={guard.cancelLeave}>
        <DialogTitle>Discard unsaved changes?</DialogTitle>
        <DialogContent>
          <Typography variant="body2">
            This draft has unsaved changes. Leaving now will lose them.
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

      {permissions.isBranch && permissions.canAssign && (
        <AssignmentsPanel paperId={paperId} open={assignOpen} onClose={() => setAssignOpen(false)} />
      )}

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}

export default function PaperEditor({ facultyView = false }: { facultyView?: boolean }) {
  const { paperId } = useParams<{ paperId: string }>()
  const navigate = useNavigate()
  const permissions = useExamPermissions()
  const paperQuery = useExamPaper(paperId)
  const backHref = facultyView ? '/dashboard/faculty/exam-papers' : '/dashboard/examinations'

  if (permissions.loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
        <Typography variant="body2" color="text.secondary">
          Checking access…
        </Typography>
      </Box>
    )
  }

  if (!permissions.isBranch && !permissions.canContribute) {
    return (
      <Box sx={{ p: 3, maxWidth: 900, mx: 'auto' }}>
        <Alert severity="info">
          Question papers are available to the examination branch and to faculty with an assigned
          paper.
        </Alert>
        <Button
          startIcon={<ArrowLeft size={16} />}
          onClick={() => navigate(backHref)}
          sx={{ mt: 2, textTransform: 'none' }}
        >
          {facultyView ? 'Back to my papers' : 'Back to examinations'}
        </Button>
      </Box>
    )
  }

  if (paperQuery.isLoading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 10 }}>
        <Typography variant="body2" color="text.secondary">
          Loading paper…
        </Typography>
      </Box>
    )
  }

  if (paperQuery.isError || !paperQuery.data || !paperId) {
    // Only 403/404 (and a missing id) mean "not found / not yours". Any other
    // failure — a 500, a network drop, an unapplied migration — must not be
    // reported as an access denial, or a server fault looks like lost rights.
    const status = isAxiosError(paperQuery.error)
      ? paperQuery.error.response?.status
      : undefined
    const unavailable = !paperId || status === 403 || status === 404
    return (
      <Box sx={{ p: 3, maxWidth: 900, mx: 'auto' }}>
        <Alert severity="error" sx={{ mb: 2 }}>
          {unavailable
            ? 'That paper could not be found, or you do not have access to it. Faculty can only open papers assigned to them.'
            : 'The paper could not be loaded because the server returned an error. This is not a permissions problem — retry, and check the backend log if it persists.'}
        </Alert>
        {!unavailable && (
          <Button
            variant="outlined"
            onClick={() => void paperQuery.refetch()}
            sx={{ mr: 1, textTransform: 'none' }}
          >
            Retry
          </Button>
        )}
        <Button
          startIcon={<ArrowLeft size={16} />}
          onClick={() => navigate(backHref)}
          sx={{ textTransform: 'none' }}
        >
          {facultyView ? 'Back to my papers' : 'Back to examinations'}
        </Button>
      </Box>
    )
  }

  return (
    <Workspace
      key={`${paperId}:${paperQuery.data.version.status}`}
      paperId={paperId}
      detail={paperQuery.data}
      refetch={paperQuery.refetch}
      facultyView={facultyView}
    />
  )
}
