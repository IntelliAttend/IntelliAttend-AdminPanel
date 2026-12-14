/**
 * Exam Branch paper review workspace.
 *
 * Read-only preview of a submitted paper using the Phase 5 template renderer,
 * version history, version comparison and the review/feedback thread. Review
 * actions never modify the submitted content.
 */
import { useMemo, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  Paper,
  Skeleton,
  Stack,
  Tab,
  Tabs,
  Typography,
} from '@mui/material'
import {
  CalendarClock,
  Eye,
  FileText,
  GitCompareArrows,
  History,
  MessageSquare,
  User,
} from 'lucide-react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import ActionSnackbar, { type SnackbarMessage } from '@shared/components/ActionSnackbar'
import { useMeContext } from '@hooks/useMeContext'
import PaperContentPreview from '../components/paper/PaperContentPreview'
import { ExamPageHeader } from '../components/ExamPageUi'
import { ConfidentialPaperGuard } from '../protection/PaperProtectionOverlay'
import PaperPdfPanel from '../components/review/PaperPdfPanel'
import ReviewStatusChip from '../components/review/ReviewStatusChip'
import ReviewFeedbackPanel from '../components/review/ReviewFeedbackPanel'
import VersionCompare from '../components/review/VersionCompare'
import { useExamPaper, usePaperVersion, usePaperVersions } from '../hooks/useExamPapers'
import { useExamPermissions } from '../hooks/useExamPermissions'
import { usePaperReviews } from '../hooks/useExamReviews'
import { hydratePaper, paperMarks } from '../design/paperContent'
import { normaliseDesign } from '../design/designSchema'
import { applyPaperTokens, buildPaperTokenContext } from '../design/paperTokens'
import { designDefaults } from '../design/institutionDefaults'
import { apiErrorMessage } from '../types'
import type { PaperReviewThread, PaperVersion } from '../types'

type ReviewTab = 'preview' | 'history' | 'compare' | 'feedback' | 'pdf'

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

function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })
}

export default function PaperReview() {
  const { paperId = '' } = useParams()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { data: me } = useMeContext()
  const permissions = useExamPermissions()
  const [tab, setTab] = useState<ReviewTab>('preview')
  const [chosenVersionId, setChosenVersionId] = useState('')
  const [compareA, setCompareA] = useState('')
  const [compareB, setCompareB] = useState('')
  const [snack, setSnack] = useState<SnackbarMessage | null>(null)

  const paperQuery = useExamPaper(paperId)
  const versionsQuery = usePaperVersions(paperId)
  const reviewsQuery = usePaperReviews(paperId)

  const versions = useMemo<PaperVersion[]>(
    () => versionsQuery.data?.items ?? [],
    [versionsQuery.data],
  )

  const threads = useMemo<PaperReviewThread[]>(
    () => reviewsQuery.data?.items ?? [],
    [reviewsQuery.data],
  )

  // Derived defaults avoid setting state from an effect: the newest submitted
  // version is shown until the reviewer explicitly picks another. A `?version=`
  // parameter wins, so opening the final selection or a candidate's Review
  // action targets that exact immutable version instead of the newest one.
  const defaultVersion =
    versions.find((version) => version.status !== 'draft') ?? versions[0]
  const requestedVersionId = searchParams.get('version') ?? ''
  const chosenVersion = versions.some((version) => version.id === chosenVersionId)
    ? chosenVersionId
    : ''
  const requestedVersion = versions.some((version) => version.id === requestedVersionId)
    ? requestedVersionId
    : ''
  const selectedVersionId =
    chosenVersion || requestedVersion || defaultVersion?.id || ''
  const compareBId = compareB || defaultVersion?.id || ''
  const compareAId =
    compareA || versions.find((version) => version.id !== compareBId)?.id || ''

  const versionQuery = usePaperVersion(paperId, selectedVersionId)
  const selectedVersion = versions.find((version) => version.id === selectedVersionId)
  const selectedThread = threads.find((thread) => thread.version_id === selectedVersionId)
  const detail = versionQuery.data
  const paper = detail?.paper ?? paperQuery.data?.paper
  const examination = detail?.examination ?? paperQuery.data?.examination
  const template = detail?.template ?? paperQuery.data?.template

  const design = useMemo(
    () =>
      template
        ? normaliseDesign(template.design_json, designDefaults(me?.institution ?? null))
        : null,
    [template, me?.institution],
  )

  // Resolve header/footer/exam tokens against the reviewed paper so the review
  // view matches the editor preview and the generated PDF.
  const tokenContext = useMemo(
    () => buildPaperTokenContext(examination, paper),
    [examination, paper],
  )
  const previewDesign = useMemo(
    () => (design ? applyPaperTokens(design, tokenContext) : null),
    [design, tokenContext],
  )

  const sections = useMemo(() => (detail ? hydratePaper(detail) : []), [detail])
  const marks = useMemo(() => paperMarks(sections), [sections])
  const submitted = selectedVersion ? selectedVersion.status !== 'draft' : false

  const notify = (message: string, severity: 'success' | 'error') => {
    setSnack({ message, severity })
  }

  if (paperQuery.isError) {
    return (
      <Box sx={{ p: { xs: 2, sm: 3 }, maxWidth: 1500, mx: 'auto' }}>
        <Alert
          severity="error"
          action={
            <Button color="inherit" size="small" onClick={() => void paperQuery.refetch()}>
              Retry
            </Button>
          }
        >
          {apiErrorMessage(paperQuery.error, 'Could not load the paper.')}
        </Alert>
        <Button
          startIcon={<Eye size={16} />}
          onClick={() => navigate('/dashboard/examinations/reviews')}
          sx={{ mt: 2, textTransform: 'none' }}
        >
          Back to review workspace
        </Button>
      </Box>
    )
  }

  if (paperQuery.isLoading || versionsQuery.isLoading) {
    return (
      <Box sx={{ p: { xs: 2, sm: 3 }, maxWidth: 1560, mx: 'auto' }}>
        <Skeleton width="28%" height={34} />
        <Skeleton width="60%" height={20} sx={{ mb: 3 }} />
        <Skeleton variant="rounded" height={60} sx={{ mb: 2 }} />
        <Skeleton variant="rounded" height={320} />
      </Box>
    )
  }

  const previewTab = (
    <Stack spacing={2}>
      <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
        <Box
          sx={{
            display: 'grid',
            gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' },
            gap: 1.5,
          }}
        >
          <Meta label="Paper ID" value={paper?.paper_code ?? '—'} mono />
          <Meta label="Version" value={selectedVersion ? `v${selectedVersion.version_no}` : '—'} />
          <Meta
            label="Submitted"
            value={formatDateTime(detail?.submission?.submitted_at ?? selectedThread?.submitted_at)}
          />
          <Meta label="Submitted by" value={detail?.submission?.submitted_by ?? '—'} />
          <Meta label="Subject" value={`${paper?.subject_name ?? '—'}${paper?.subject_code ? ` (${paper.subject_code})` : ''}`} />
          <Meta label="Examination" value={examination?.name ?? '—'} />
          <Meta label="Maximum marks" value={String(examination?.settings_json?.max_marks ?? '—')} />
          <Meta
            label="Total marks"
            value={`${detail?.marks_total ?? marks.total} · ${detail?.question_count ?? marks.questionCount} questions`}
          />
        </Box>
      </Paper>

      {detail && previewDesign ? (
        <Box
          sx={{
            border: '1px solid',
            borderColor: 'divider',
            borderRadius: 2,
            overflow: 'hidden',
            height: { xs: 620, lg: 760 },
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <PaperContentPreview
            key={`${paperId}:${selectedVersionId}`}
            design={previewDesign}
            sections={sections}
            paperInstructions={examination?.settings_json?.instructions}
            readOnlyHint="Read-only review view. The submitted content is immutable; review feedback is stored separately."
          />
        </Box>
      ) : (
        <Alert severity="info">
          {versionQuery.isError
            ? apiErrorMessage(versionQuery.error, 'Could not load this version.')
            : 'Loading version content…'}
        </Alert>
      )}
      <Typography variant="caption" color="text.disabled">
        The layout uses the paper's official template. Page breaks are approximate until PDF
        rendering.
      </Typography>
    </Stack>
  )

  const historyTab = (
    <Stack spacing={1.25}>
      {threads.length === 0 && (
        <Alert severity="info">This paper has no submitted versions yet.</Alert>
      )}
      {threads.map((thread) => {
        const version = versions.find((item) => item.id === thread.version_id)
        return (
          <Box
            key={thread.version_id}
            sx={{
              border: '1px solid',
              borderColor: thread.version_id === selectedVersionId ? 'primary.main' : 'divider',
              borderRadius: 2,
              bgcolor: 'background.paper',
              p: 1.75,
            }}
          >
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }}>
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    Version {thread.version_no}
                  </Typography>
                  <Chip
                    size="small"
                    variant="outlined"
                    label={thread.version_status}
                    color={thread.version_status === 'draft' ? 'warning' : 'success'}
                  />
                  {version?.is_current && <Chip size="small" variant="outlined" label="current" />}
                  <ReviewStatusChip status={thread.review_status} />
                </Stack>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                  Created {formatDate(thread.created_at)}
                  {thread.submitted_at ? ` · Submitted ${formatDateTime(thread.submitted_at)}` : ''}
                  {version?.change_summary ? ` · ${version.change_summary}` : ''}
                </Typography>
                {thread.review?.overall_comment && (
                  <Typography
                    variant="body2"
                    color="text.secondary"
                    sx={{ mt: 0.5, fontStyle: 'italic' }}
                  >
                    “{thread.review.overall_comment}”
                  </Typography>
                )}
              </Box>
              <Stack direction="row" spacing={1}>
                <Button
                  size="small"
                  variant="outlined"
                  startIcon={<Eye size={14} />}
                  onClick={() => {
                    setChosenVersionId(thread.version_id)
                    setTab('preview')
                  }}
                  sx={{ textTransform: 'none' }}
                >
                  Preview
                </Button>
                {versions.length > 1 && (
                  <Button
                    size="small"
                    startIcon={<GitCompareArrows size={14} />}
                    onClick={() => {
                      const previous = versions
                        .filter((item) => item.version_no < thread.version_no)
                        .sort((a, b) => b.version_no - a.version_no)[0]
                      setCompareA(previous?.id ?? '')
                      setCompareB(thread.version_id)
                      setTab('compare')
                    }}
                    sx={{ textTransform: 'none' }}
                  >
                    Compare
                  </Button>
                )}
              </Stack>
            </Stack>
          </Box>
        )
      })}
    </Stack>
  )

  const compareTab =
    versions.length < 2 ? (
      <Alert severity="info">
        There is only one version of this paper. Compare becomes available after a reopen creates a
        new version.
      </Alert>
    ) : (
      <VersionCompare
        key={`${compareAId}-${compareBId}`}
        paperId={paperId}
        versions={versions}
        initialA={compareAId}
        initialB={compareBId}
      />
    )

  const feedbackTab = !selectedVersion ? (
    <Alert severity="info">Select a version to see its feedback.</Alert>
  ) : !submitted ? (
    <Alert severity="info">
      Version {selectedVersion.version_no} is an editable draft. Only submitted versions are
      reviewed.
    </Alert>
  ) : !detail ? (
    <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
      <CircularProgress size={22} />
    </Box>
  ) : (
    <ReviewFeedbackPanel
      paperId={paperId}
      versionId={selectedVersion.id}
      versionNo={selectedVersion.version_no}
      review={selectedThread?.review ?? detail.review ?? null}
      detail={detail}
      onNotify={notify}
    />
  )

  const pdfTab = !selectedVersion ? (
    <Alert severity="info">Select a version to view or generate its official PDF.</Alert>
  ) : (
    <PaperPdfPanel
      paperId={paperId}
      versionId={selectedVersion.id}
      versionNo={selectedVersion.version_no}
      submitted={submitted}
      onNotify={notify}
    />
  )

  return (
    <Box sx={{ p: { xs: 2, sm: 3 }, maxWidth: 1560, mx: 'auto' }}>
      <ConfidentialPaperGuard />
      <ExamPageHeader
        icon={FileText}
        title={paper?.title ?? 'Question paper'}
        description={`${paper?.paper_code ?? ''} · ${examination?.name ?? 'Examination'} · ${
          paper?.subject_name ?? ''
        }${paper?.subject_code ? ` (${paper.subject_code})` : ''}`}
        onBack={() => navigate('/dashboard/examinations/reviews')}
        backLabel="Review workspace"
        actions={
          <Button
            variant="outlined"
            size="small"
            startIcon={<Eye size={15} />}
            onClick={() => {
              if (paper) navigate(`/dashboard/examinations/papers/${paper.id}`)
            }}
            sx={{ textTransform: 'none' }}
          >
            Open paper editor
          </Button>
        }
      />

      <Stack direction="row" spacing={1} sx={{ mb: 2 }} flexWrap="wrap" useFlexGap>
        {selectedVersion && (
          <Chip size="small" variant="outlined" label={`Version ${selectedVersion.version_no}`} />
        )}
        {selectedVersion && (
          <Chip
            size="small"
            variant="outlined"
            label={selectedVersion.status}
            color={selectedVersion.status === 'draft' ? 'warning' : 'success'}
          />
        )}
        <ReviewStatusChip status={selectedThread?.review_status ?? null} />
        <Chip
          size="small"
          icon={<User size={13} />}
          variant="outlined"
          label={detail?.submission?.submitted_by ?? 'Not submitted'}
        />
        <Chip
          size="small"
          icon={<CalendarClock size={13} />}
          variant="outlined"
          label={formatDate(detail?.submission?.submitted_at ?? selectedThread?.submitted_at)}
        />
      </Stack>

      <Tabs
        value={tab}
        onChange={(_event, next: ReviewTab) => setTab(next)}
        variant="scrollable"
        allowScrollButtonsMobile
        sx={{ mb: 2, borderBottom: '1px solid', borderColor: 'divider', minHeight: 42, '& .MuiTab-root': { minHeight: 42, textTransform: 'none' } }}
      >
        <Tab value="preview" label="Preview" icon={<Eye size={15} />} iconPosition="start" />
        <Tab value="history" label="Version history" icon={<History size={15} />} iconPosition="start" />
        <Tab value="compare" label="Compare" icon={<GitCompareArrows size={15} />} iconPosition="start" />
        <Tab value="feedback" label="Feedback" icon={<MessageSquare size={15} />} iconPosition="start" />
        {permissions.canReview && (
          <Tab value="pdf" label="Official PDF" icon={<FileText size={15} />} iconPosition="start" />
        )}
      </Tabs>

      <Box
        sx={{
          p: 0,
        }}
      >
        {tab === 'preview' && previewTab}
        {tab === 'history' && historyTab}
        {tab === 'compare' && compareTab}
        {tab === 'feedback' && feedbackTab}
        {tab === 'pdf' && permissions.canReview && pdfTab}
      </Box>

      <Divider sx={{ mt: 3 }} />
      <Typography variant="caption" color="text.disabled" sx={{ display: 'block', mt: 1 }}>
        Exam branch review is read-only. Submitted snapshots are never modified by review actions.
      </Typography>

      <ActionSnackbar snack={snack} onClose={() => setSnack(null)} />
    </Box>
  )
}

function Meta({ label, value, mono = false }: { label: string; value: string; mono?: boolean }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
        {label}
      </Typography>
      <Typography
        variant="body2"
        sx={{ fontWeight: 600, fontFamily: mono ? 'monospace' : undefined, wordBreak: 'break-word' }}
      >
        {value}
      </Typography>
    </Box>
  )
}

