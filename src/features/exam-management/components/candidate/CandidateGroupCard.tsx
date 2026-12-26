/**
 * One candidate group inside the Review workspace.
 *
 * Shows every faculty candidate for one examination subject, the current
 * final-paper selection and its history, and the per-candidate actions
 * (review, open, select as final). Reused inside the Review workspace so
 * candidate management lives in one place.
 */
import { useState, type ComponentType, type CSSProperties } from 'react'
import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Avatar,
  Box,
  Button,
  Chip,
  Collapse,
  Divider,
  Skeleton,
  Stack,
  Tooltip,
  Typography,
  alpha,
} from '@mui/material'
import {
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  Clock,
  CornerDownLeft,
  ExternalLink,
  Eye,
  FileText,
  Gavel,
  History,
  Trophy,
  UserRound,
  Users,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import ConfirmActionDialog from '../ConfirmActionDialog'
import ReviewStatusChip from '../review/ReviewStatusChip'
import { IconBadge, TonePill, type PillTone } from '../review/reviewUi'
import {
  candidateCountLabel,
  candidateErrorMessage,
  candidateSelectionBlockedReason,
  candidateSubjectLabel,
  finalSelectionHistoryLabel,
  finalSelectionLabel,
  isCandidateSelectable,
} from '../../candidates'
import {
  useCandidateGroup,
  useClearFinalSelection,
  useSelectFinalPaper,
} from '../../hooks/useExamCandidates'
import { apiErrorMessage } from '../../types'
import type {
  CandidateGroupListItem,
  ExamPaperCandidate,
  FinalPaperSelection,
} from '../../types'

/** Aggregate counts for a group header, derived from the workspace rows. */
export interface CandidateGroupStats {
  submitted: number
  awaitingReview: number
  returned: number
  pending: number
  finalFacultyName: string | null
}

type IconComponent = ComponentType<{ size?: number | string; style?: CSSProperties }>

/**
 * Evaluated once per module load, outside render. Used only to flag a deadline
 * that was already in the past when this workspace was opened.
 */
const LOADED_AT = Date.now()

function formatDate(value: string | null | undefined): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' })
}

function formatDateTime(value: string | null | undefined): string | null {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function initials(name: string | null | undefined, email: string | null | undefined): string {
  const source = (name ?? email ?? '?').trim()
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

function MetaItem({
  icon: Icon,
  label,
  value,
  color,
}: {
  icon: IconComponent
  label: string
  value: string
  color?: string
}) {
  return (
    <Stack direction="row" spacing={0.5} alignItems="center" sx={{ minWidth: 0 }}>
      <Icon size={13} style={{ opacity: 0.6, flexShrink: 0 }} />
      <Typography variant="caption" color="text.secondary" noWrap>
        {label}
      </Typography>
      <Typography variant="caption" sx={{ fontWeight: 700, color: color ?? 'text.primary' }} noWrap>
        {value}
      </Typography>
    </Stack>
  )
}

function GroupHeader({
  group,
  stats,
}: {
  group: CandidateGroupListItem
  stats?: CandidateGroupStats
}) {
  const candidates = group.candidate_count
  const submitted = stats?.submitted ?? 0
  const awaiting = stats?.awaitingReview ?? 0
  const returned = stats?.returned ?? 0
  const finalFaculty = stats?.finalFacultyName ?? null

  return (
    <Stack spacing={1.1} sx={{ width: '100%', minWidth: 0, py: 0.25 }}>
      <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
        <IconBadge icon={BookOpen} tone="primary" size={36} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
            <Typography variant="subtitle1" sx={{ fontWeight: 700 }} noWrap>
              {candidateSubjectLabel(group)}
            </Typography>
            {group.has_final_selection ? (
              <Chip
                size="small"
                color="success"
                icon={<Trophy size={13} />}
                label={finalFaculty ? `Final · ${finalFaculty}` : 'Final selected'}
                sx={{
                  maxWidth: 260,
                  '& .MuiChip-label': { overflow: 'hidden', textOverflow: 'ellipsis' },
                }}
              />
            ) : (
              <Chip size="small" variant="outlined" label="No final paper" />
            )}
          </Stack>
          <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
            {[group.examination_name, group.academic_year].filter(Boolean).join(' · ')}
          </Typography>
        </Box>
      </Stack>
      <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
        <TonePill icon={Users} tone="primary" label={`${candidates} candidate${candidates === 1 ? '' : 's'}`} />
        <TonePill
          icon={CheckCircle2}
          tone={submitted ? 'success' : 'neutral'}
          label={`${submitted} submitted`}
        />
        <TonePill
          icon={Eye}
          tone={awaiting ? 'warning' : 'neutral'}
          label={`${awaiting} awaiting review`}
        />
        {returned > 0 && (
          <TonePill icon={CornerDownLeft} tone="error" label={`${returned} returned`} />
        )}
      </Stack>
    </Stack>
  )
}

function SelectionHistory({
  items,
  onView,
}: {
  items: FinalPaperSelection[]
  onView: (selection: FinalPaperSelection) => void
}) {
  return (
    <Stack divider={<Divider flexItem />} sx={{ mt: 1 }}>
      {items.map((selection) => (
        <Stack
          key={selection.id}
          direction={{ xs: 'column', sm: 'row' }}
          spacing={{ xs: 0.5, sm: 1 }}
          alignItems={{ sm: 'center' }}
          sx={{ py: 1 }}
        >
          <Chip
            size="small"
            variant="outlined"
            label={finalSelectionHistoryLabel(selection)}
            sx={{ alignSelf: { xs: 'flex-start', sm: 'auto' } }}
          />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
              {finalSelectionLabel(selection)}
            </Typography>
            <Typography
              variant="caption"
              color="text.secondary"
              noWrap
              sx={{ display: 'block' }}
            >
              {[selection.faculty_name, formatDateTime(selection.selected_at)]
                .filter(Boolean)
                .join(' · ')}
            </Typography>
            {selection.note ? (
              <Typography
                variant="caption"
                color="text.secondary"
                noWrap
                sx={{ display: 'block', fontStyle: 'italic' }}
              >
                “{selection.note}”
              </Typography>
            ) : null}
          </Box>
          <Button
            size="small"
            onClick={() => onView(selection)}
            sx={{ textTransform: 'none', alignSelf: { xs: 'flex-start', sm: 'auto' } }}
          >
            View
          </Button>
        </Stack>
      ))}
    </Stack>
  )
}

function FinalSelectionPanel({
  current,
  previous,
  onView,
  onClear,
}: {
  current: FinalPaperSelection | null
  previous: FinalPaperSelection[]
  onView: (selection: FinalPaperSelection) => void
  onClear: () => void
}) {
  const [historyOpen, setHistoryOpen] = useState(false)

  return (
    <Box
      sx={(theme) => {
        const success = theme.palette.success.main
        const dark = theme.palette.mode === 'dark'
        return {
          borderRadius: 2.5,
          border: '1px solid',
          borderColor: current ? alpha(success, dark ? 0.42 : 0.32) : 'divider',
          bgcolor: current
            ? alpha(success, dark ? 0.09 : 0.05)
            : alpha(theme.palette.text.primary, dark ? 0.025 : 0.014),
          p: { xs: 1.5, sm: 2 },
        }
      }}
    >
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }}>
        <IconBadge icon={current ? Trophy : Gavel} tone={current ? 'success' : 'primary'} size={38} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {current ? (
            <>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography
                  variant="overline"
                  color="text.secondary"
                  sx={{ letterSpacing: '0.08em', lineHeight: 1.4 }}
                >
                  Final paper
                </Typography>
                <Chip size="small" color="success" label="Selected" />
              </Stack>
              <Typography variant="subtitle1" sx={{ fontWeight: 700, lineHeight: 1.35 }} noWrap>
                {finalSelectionLabel(current)}
              </Typography>
              <Typography variant="body2" color="text.secondary" noWrap>
                {[current.faculty_name, current.faculty_email].filter(Boolean).join(' · ') ||
                  'Faculty not recorded'}
              </Typography>
              <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap sx={{ mt: 0.75 }}>
                <MetaItem
                  icon={CalendarDays}
                  label="Selected"
                  value={formatDateTime(current.selected_at) ?? '—'}
                />
                {current.version_no != null && (
                  <MetaItem icon={FileText} label="Version" value={`v${current.version_no}`} />
                )}
              </Stack>
              {current.note ? (
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ display: 'block', mt: 0.75, fontStyle: 'italic' }}
                >
                  “{current.note}”
                </Typography>
              ) : null}
            </>
          ) : (
            <>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                No final paper selected
              </Typography>
              <Typography variant="body2" color="text.secondary">
                Choose one complete faculty submission below. Questions are never combined across
                candidates.
              </Typography>
            </>
          )}
        </Box>
        {current && (
          <Stack
            direction={{ xs: 'row', md: 'column' }}
            spacing={0.75}
            alignItems={{ xs: 'flex-start', md: 'flex-end' }}
            flexShrink={0}
          >
            <Button
              size="small"
              variant="outlined"
              startIcon={<Eye size={15} />}
              onClick={() => onView(current)}
              sx={{ textTransform: 'none' }}
            >
              View paper
            </Button>
            <Button
              size="small"
              color="error"
              onClick={onClear}
              sx={{ textTransform: 'none' }}
            >
              Clear selection
            </Button>
          </Stack>
        )}
      </Stack>

      {previous.length > 0 && (
        <>
          <Button
            size="small"
            startIcon={<History size={14} />}
            endIcon={
              <ChevronDown
                size={14}
                style={{
                  transform: historyOpen ? 'rotate(180deg)' : undefined,
                  transition: 'transform 160ms ease',
                }}
              />
            }
            onClick={() => setHistoryOpen((open) => !open)}
            aria-expanded={historyOpen}
            sx={{ mt: 1.25, textTransform: 'none' }}
          >
            Previous selections ({previous.length})
          </Button>
          <Collapse in={historyOpen} unmountOnExit>
            <SelectionHistory items={previous} onView={onView} />
          </Collapse>
        </>
      )}
    </Box>
  )
}

function CandidateCard({
  candidate,
  hasCurrentFinal,
  disabled,
  blockedReason,
  onReview,
  onOpenPaper,
  onSelect,
}: {
  candidate: ExamPaperCandidate
  hasCurrentFinal: boolean
  disabled: boolean
  blockedReason: string | null
  onReview: () => void
  onOpenPaper: () => void
  onSelect: () => void
}) {
  const selected = candidate.is_selected_final
  const deadlineDate = candidate.deadline_at ? new Date(candidate.deadline_at) : null
  const deadlineValid = deadlineDate !== null && !Number.isNaN(deadlineDate.getTime())
  const overdue = Boolean(
    deadlineValid && !candidate.submitted && deadlineDate!.getTime() < LOADED_AT,
  )
  const deadlineLabel = deadlineValid ? formatDate(candidate.deadline_at) : null

  const submissionTone: PillTone = candidate.submitted
    ? 'success'
    : candidate.assignment_status
      ? 'warning'
      : 'neutral'
  const submissionLabel = candidate.submitted
    ? candidate.submitted_version_no
      ? `Submitted v${candidate.submitted_version_no}`
      : 'Submitted'
    : candidate.assignment_status
      ? 'Awaiting submission'
      : 'No assignment'

  const assignmentAlert =
    candidate.assignment_status && candidate.assignment_status !== 'accepted'
      ? candidate.assignment_status
      : null

  const selectButton = (
    <Button
      size="small"
      variant="contained"
      startIcon={<Trophy size={14} />}
      onClick={onSelect}
      disabled={disabled}
      sx={{ textTransform: 'none' }}
    >
      {hasCurrentFinal ? 'Replace final' : 'Select final'}
    </Button>
  )

  return (
    <Box
      sx={(theme) => {
        const success = theme.palette.success.main
        const dark = theme.palette.mode === 'dark'
        return {
          borderRadius: 2.5,
          border: '1px solid',
          borderColor: selected ? alpha(success, dark ? 0.5 : 0.4) : 'divider',
          bgcolor: selected ? alpha(success, dark ? 0.07 : 0.035) : 'background.paper',
          p: { xs: 1.5, sm: 1.75 },
          transition: 'border-color 160ms ease, background-color 160ms ease',
          '&:hover': {
            borderColor: selected ? alpha(success, dark ? 0.6 : 0.5) : 'text.disabled',
          },
        }
      }}
    >
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={1.5}
        alignItems={{ sm: 'flex-start' }}
      >
        <Stack direction="row" spacing={1.25} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
          <Avatar
            sx={(theme) => ({
              width: 36,
              height: 36,
              fontSize: '0.78rem',
              fontWeight: 700,
              bgcolor: alpha(theme.palette.primary.main, theme.palette.mode === 'dark' ? 0.24 : 0.12),
              color: 'primary.main',
            })}
          >
            {initials(candidate.faculty_name, candidate.faculty_email)}
          </Avatar>
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }} noWrap>
                {candidate.faculty_name ?? candidate.faculty_user_id ?? 'Unassigned'}
              </Typography>
              {selected && (
                <Chip size="small" color="success" icon={<Trophy size={13} />} label="Final paper" />
              )}
            </Stack>
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
              {candidate.faculty_email ?? 'No faculty email on record'}
            </Typography>
          </Box>
        </Stack>

        <Stack
          direction="row"
          spacing={0.75}
          alignItems="center"
          flexWrap="wrap"
          useFlexGap
          justifyContent={{ xs: 'flex-start', sm: 'flex-end' }}
        >
          {candidate.submitted && (
            <Button
              size="small"
              variant="outlined"
              startIcon={<FileText size={14} />}
              onClick={onReview}
              sx={{ textTransform: 'none' }}
            >
              Review
            </Button>
          )}
          <Button
            size="small"
            startIcon={<ExternalLink size={14} />}
            onClick={onOpenPaper}
            sx={{ textTransform: 'none' }}
          >
            Open
          </Button>
          {!selected &&
            (disabled && blockedReason ? (
              <Tooltip title={blockedReason}>
                <span>{selectButton}</span>
              </Tooltip>
            ) : (
              selectButton
            ))}
        </Stack>
      </Stack>

      <Divider sx={{ my: 1.25 }} />

      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 0.75 }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
          {candidate.title}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {candidate.paper_code}
        </Typography>
      </Stack>

      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={{ xs: 1, sm: 1.5 }}
        alignItems={{ sm: 'center' }}
        flexWrap="wrap"
        useFlexGap
      >
        <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
          <TonePill
            icon={candidate.submitted ? CheckCircle2 : Clock}
            tone={submissionTone}
            label={submissionLabel}
          />
          <ReviewStatusChip
            status={candidate.review_status}
            emptyLabel={candidate.submitted ? 'Not reviewed yet' : 'No submission'}
          />
          {assignmentAlert && (
            <TonePill
              icon={UserRound}
              tone={assignmentAlert === 'revoked' ? 'error' : 'warning'}
              label={`Assignment ${assignmentAlert}`}
            />
          )}
        </Stack>
        <Box sx={{ flex: 1 }} />
        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap>
          <MetaItem
            icon={CalendarDays}
            label="Submitted"
            value={formatDate(candidate.submitted_at) ?? '—'}
          />
          <MetaItem
            icon={Clock}
            label="Deadline"
            value={deadlineLabel ?? 'No deadline'}
            color={overdue ? 'error.main' : undefined}
          />
        </Stack>
      </Stack>
    </Box>
  )
}

function DetailSkeleton() {
  return (
    <Stack spacing={1.5}>
      <Skeleton variant="rounded" height={82} />
      <Skeleton variant="rounded" height={112} />
      <Skeleton variant="rounded" height={112} />
    </Stack>
  )
}

export default function CandidateGroupCard({
  group,
  stats,
  defaultExpanded = false,
}: {
  group: CandidateGroupListItem
  stats?: CandidateGroupStats
  defaultExpanded?: boolean
}) {
  const navigate = useNavigate()
  const [expanded, setExpanded] = useState(defaultExpanded)
  const detailQuery = useCandidateGroup(expanded ? group.id : undefined)
  const selectFinal = useSelectFinalPaper(group.id)
  const clearFinal = useClearFinalSelection(group.id)
  const [pendingSelect, setPendingSelect] = useState<ExamPaperCandidate | null>(null)
  const [clearOpen, setClearOpen] = useState(false)
  const [dialogError, setDialogError] = useState<string | null>(null)

  const candidates = detailQuery.data?.candidates ?? []
  const selection = detailQuery.data?.final_selection
  const current = selection?.current ?? null
  const previous = (selection?.history ?? []).filter((item) => !item.is_active)

  const reviewPaper = (paperId: string, versionId?: string | null) =>
    navigate(
      `/dashboard/examinations/reviews/${paperId}${
        versionId ? `?version=${encodeURIComponent(versionId)}` : ''
      }`,
    )

  const viewSelection = (item: FinalPaperSelection) => {
    if (item.paper_status && item.paper_status !== 'archived') {
      // Open the exact version that was chosen as the final paper, not the
      // paper's newest submitted version.
      reviewPaper(item.paper_id, item.version_id)
    } else {
      navigate(`/dashboard/examinations/papers/${item.paper_id}`)
    }
  }

  const confirmSelect = async () => {
    if (!pendingSelect) return
    setDialogError(null)
    try {
      await selectFinal.mutateAsync({
        paper_id: pendingSelect.paper_id,
        version_id: pendingSelect.submitted_version_id!,
      })
      setPendingSelect(null)
      setExpanded(true)
    } catch (error) {
      setDialogError(candidateErrorMessage(error, 'Could not select the final paper.'))
    }
  }

  const confirmClear = async () => {
    setDialogError(null)
    try {
      await clearFinal.mutateAsync()
      setClearOpen(false)
      setExpanded(true)
    } catch (error) {
      setDialogError(candidateErrorMessage(error, 'Could not clear the final selection.'))
    }
  }

  return (
    <>
      <Accordion
        expanded={expanded}
        onChange={(_event, next) => setExpanded(next)}
        variant="outlined"
        disableGutters
        sx={(theme) => ({
          borderRadius: '14px !important',
          boxShadow: 'none',
          bgcolor: 'background.paper',
          borderColor: group.has_final_selection
            ? alpha(theme.palette.success.main, theme.palette.mode === 'dark' ? 0.38 : 0.3)
            : 'divider',
          transition: 'border-color 160ms ease',
          '&:before': { display: 'none' },
          '&.Mui-expanded': { margin: 0, boxShadow: 'none' },
        })}
      >
        <AccordionSummary
          expandIcon={<ChevronDown size={18} />}
          sx={{
            px: { xs: 1.5, sm: 2 },
            minHeight: 0,
            '& .MuiAccordionSummary-content': { my: 1.5, minWidth: 0 },
            '& .MuiAccordionSummary-content.Mui-expanded': { my: 1.5, minWidth: 0 },
            '&.Mui-expanded': { minHeight: 0 },
          }}
        >
          <GroupHeader group={group} stats={stats} />
        </AccordionSummary>

        <AccordionDetails sx={{ px: { xs: 1.5, sm: 2 }, pb: { xs: 1.5, sm: 2 }, pt: 0 }}>
          <Divider sx={{ mb: 1.5 }} />
          {detailQuery.isError ? (
            <Alert
              severity="error"
              action={
                <Button color="inherit" size="small" onClick={() => void detailQuery.refetch()}>
                  Retry
                </Button>
              }
            >
              {apiErrorMessage(detailQuery.error, 'Could not load this candidate group.')}
            </Alert>
          ) : detailQuery.isLoading ? (
            <DetailSkeleton />
          ) : (
            <Stack spacing={2}>
              <FinalSelectionPanel
                current={current}
                previous={previous}
                onView={viewSelection}
                onClear={() => {
                  setDialogError(null)
                  setClearOpen(true)
                }}
              />

              {candidates.length === 0 ? (
                <Box
                  sx={{
                    textAlign: 'center',
                    py: 4,
                    px: 2,
                    border: '1px dashed',
                    borderColor: 'divider',
                    borderRadius: 2,
                  }}
                >
                  <Users size={22} style={{ opacity: 0.5 }} />
                  <Typography variant="subtitle2" sx={{ fontWeight: 700, mt: 1 }}>
                    No faculty candidates yet
                  </Typography>
                  <Typography variant="body2" color="text.secondary">
                    Assign faculty to a paper for this subject; their submission will appear here.
                  </Typography>
                </Box>
              ) : (
                <Box>
                  <Stack
                    direction="row"
                    alignItems="baseline"
                    justifyContent="space-between"
                    sx={{ mb: 1 }}
                  >
                    <Typography
                      variant="overline"
                      color="text.secondary"
                      sx={{ fontWeight: 700, letterSpacing: '0.08em' }}
                    >
                      Faculty submissions
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {candidateCountLabel(candidates.length)}
                    </Typography>
                  </Stack>
                  <Stack spacing={1.25}>
                    {candidates.map((candidate) => {
                      const blockedReason = candidateSelectionBlockedReason(candidate)
                      return (
                        <CandidateCard
                          key={candidate.paper_id}
                          candidate={candidate}
                          hasCurrentFinal={current !== null}
                          disabled={blockedReason !== null || !isCandidateSelectable(candidate)}
                          blockedReason={blockedReason}
                          onReview={() =>
                            reviewPaper(candidate.paper_id, candidate.submitted_version_id)
                          }
                          onOpenPaper={() =>
                            navigate(`/dashboard/examinations/papers/${candidate.paper_id}`)
                          }
                          onSelect={() => {
                            setDialogError(null)
                            setPendingSelect(candidate)
                          }}
                        />
                      )
                    })}
                  </Stack>
                </Box>
              )}
            </Stack>
          )}
        </AccordionDetails>
      </Accordion>

      <ConfirmActionDialog
        open={pendingSelect !== null}
        title={current ? 'Replace the final paper' : 'Select the final paper'}
        confirmLabel={current ? 'Replace final paper' : 'Select final paper'}
        confirmColor="primary"
        submitting={selectFinal.isPending}
        error={dialogError}
        onClose={() => setPendingSelect(null)}
        onConfirm={() => void confirmSelect()}
        message={
          pendingSelect ? (
            <>
              Select <strong>{pendingSelect.paper_code}</strong>
              {pendingSelect.faculty_name || pendingSelect.faculty_user_id ? (
                <>
                  {' '}
                  by{' '}
                  <strong>{pendingSelect.faculty_name ?? pendingSelect.faculty_user_id}</strong>
                </>
              ) : null}{' '}
              as the final paper for <strong>{candidateSubjectLabel(group)}</strong>?
              {current ? (
                <>
                  {' '}
                  This replaces the current final paper
                  {current.paper_code ? ` (${current.paper_code})` : ''}; the previous choice is
                  kept in the history.
                </>
              ) : null}
              <br />
              Only this one complete submission is used — questions are never combined across
              faculty.
            </>
          ) : null
        }
      />

      <ConfirmActionDialog
        open={clearOpen}
        title="Clear the final selection"
        confirmLabel="Clear selection"
        confirmColor="error"
        submitting={clearFinal.isPending}
        error={dialogError}
        onClose={() => setClearOpen(false)}
        onConfirm={() => void confirmClear()}
        message={
          <>
            Remove the current final paper for{' '}
            <strong>{candidateSubjectLabel(group)}</strong>? The paper and its submission are not
            deleted, and the decision stays in the selection history.
          </>
        }
      />
    </>
  )
}