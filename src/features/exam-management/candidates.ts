/**
 * Pure helpers for the candidate/final-selection hooks.
 *
 * Keeping the state derivation here (instead of inside a page) means the
 * loading/error/empty/success contract and the candidate status labels are
 * testable without rendering, and every future page uses the same rules.
 */
import type {
  CandidateGroupListItem,
  ExamPaperCandidate,
  FinalPaperSelection,
  FinalSelectionState,
} from './types'
import { apiErrorMessage } from './types'

/** The four states every candidate/selection view must handle. */
export type QueryViewState = 'loading' | 'error' | 'empty' | 'success'

/**
 * Derive one view state. Loading wins, then error, then empty; a successful
 * refetch keeps showing data because `isLoading` is false once data exists.
 */
export function queryViewState(input: {
  isLoading: boolean
  isError: boolean
  isEmpty: boolean
}): QueryViewState {
  if (input.isLoading) return 'loading'
  if (input.isError) return 'error'
  if (input.isEmpty) return 'empty'
  return 'success'
}

/** A human label for one candidate row. */
export function candidateStatusLabel(candidate: ExamPaperCandidate): string {
  if (candidate.is_selected_final) return 'selected'
  if (candidate.submitted) return 'submitted'
  if (candidate.paper_status === 'archived') return 'archived'
  switch (candidate.assignment_status) {
    case 'revoked':
      return 'revoked'
    case 'expired':
      return 'expired'
    case 'pending':
      return 'pending'
    case 'accepted':
      return 'in progress'
    default:
      break
  }
  if (candidate.paper_status === 'assigned') return 'assigned'
  return 'draft'
}

/**
 * True when the candidate has a complete, frozen submission that the branch
 * may choose as the final paper. A reopened draft is still selectable through
 * its earlier submitted version, so the *current* version status is not used.
 */
export function isCandidateSelectable(candidate: ExamPaperCandidate): boolean {
  return Boolean(
    candidate.submitted &&
      candidate.submission_id &&
      candidate.submitted_version_id,
  )
}

/** Label for the group subject, e.g. "JAVA (R22A6678)". */
export function candidateSubjectLabel(
  group: Pick<CandidateGroupListItem, 'subject_name' | 'subject_code'>,
): string {
  return group.subject_code
    ? `${group.subject_name} (${group.subject_code})`
    : group.subject_name
}

/** "1 candidate" / "3 candidates". */
export function candidateCountLabel(count: number): string {
  return `${count} candidate${count === 1 ? '' : 's'}`
}

/** True when a group currently has a final paper chosen. */
export function hasActiveFinalSelection(
  state: FinalSelectionState | null | undefined,
): boolean {
  return Boolean(state?.current)
}

/** The backend's subject key rule: code first, otherwise collapsed/lower name. */
export function normaliseSubjectKey(
  subjectName: string | null | undefined,
  subjectCode: string | null | undefined,
): string {
  const code = (subjectCode ?? '').trim().toLowerCase()
  if (code) return code
  return (subjectName ?? '').trim().replace(/\s+/g, ' ').toLowerCase()
}

/** "examination::subject-key" for a review-workspace row. */
export function reviewRowGroupKey(row: {
  examination_id: string
  subject_name: string | null
  subject_code: string | null
}): string {
  return `${row.examination_id}::${normaliseSubjectKey(row.subject_name, row.subject_code)}`
}

/** "examination::subject-key" for a candidate group. */
export function candidateGroupKey(group: {
  examination_id: string
  subject_key: string
}): string {
  return `${group.examination_id}::${group.subject_key}`
}

/** The most readable identifier for a selection row. */
export function finalSelectionLabel(
  selection: FinalPaperSelection | null | undefined,
): string {
  if (!selection) return 'No final paper selected'
  return (
    selection.paper_code ??
    selection.paper_title ??
    selection.subject_name ??
    selection.paper_id
  )
}

/** "Current" or "Superseded" for a history row. */
export function finalSelectionHistoryLabel(
  selection: Pick<FinalPaperSelection, 'is_active'>,
): string {
  return selection.is_active ? 'Current' : 'Superseded'
}

/** The server's error message, with a local fallback. */
export function candidateErrorMessage(
  error: unknown,
  fallback = 'The request could not be completed',
): string {
  return apiErrorMessage(error, fallback)
}

/**
 * Why a candidate cannot be chosen as the final paper, or null when it can.
 * Mirrors the backend rule: only a complete submitted version is eligible.
 */
export function candidateSelectionBlockedReason(
  candidate: ExamPaperCandidate,
): string | null {
  if (candidate.is_selected_final) return 'Already the final paper'
  if (!candidate.submitted) return 'No complete submission yet'
  if (!candidate.submission_id) return 'The submission is not ready to select'
  if (!candidate.submitted_version_id) return 'No submitted version to select'
  return null
}