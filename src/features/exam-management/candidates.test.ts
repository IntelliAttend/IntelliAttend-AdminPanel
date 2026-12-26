import { describe, expect, it } from 'vitest'
import { candidatePaths } from './candidatePaths'
import {
  candidateCountLabel,
  candidateErrorMessage,
  candidateGroupKey,
  candidateSelectionBlockedReason,
  candidateStatusLabel,
  candidateSubjectLabel,
  finalSelectionHistoryLabel,
  finalSelectionLabel,
  hasActiveFinalSelection,
  isCandidateSelectable,
  normaliseSubjectKey,
  queryViewState,
  reviewRowGroupKey,
} from './candidates'
import type { ExamPaperCandidate, FinalPaperSelection } from './types'

function candidate(overrides: Partial<ExamPaperCandidate> = {}): ExamPaperCandidate {
  return {
    paper_id: 'paper-1',
    group_id: 'group-1',
    examination_id: 'exam-1',
    paper_code: 'EXM-AAAA0001',
    title: 'JAVA',
    subject_name: 'JAVA',
    subject_code: 'R22A6678',
    paper_status: 'assigned',
    current_version_no: 1,
    current_version_id: 'version-1',
    current_version_status: 'draft',
    assignment_id: 'assignment-1',
    assignment_status: 'pending',
    assigned_by: 'admin-1',
    deadline_at: null,
    token_expires_at: null,
    instructions: null,
    has_assignment_token: true,
    faculty_user_id: 'fac-1',
    faculty_name: 'Faculty One',
    faculty_email: 'fac-1@example.com',
    submitted: false,
    submitted_version_id: null,
    submitted_version_no: null,
    submitted_at: null,
    submission_id: null,
    submission_status: null,
    submission_content_hash: null,
    review_status: null,
    is_selected_final: false,
    final_selection_id: null,
    selected_at: null,
    updated_at: null,
    ...overrides,
  }
}

function selection(overrides: Partial<FinalPaperSelection> = {}): FinalPaperSelection {
  return {
    id: 'selection-1',
    group_id: 'group-1',
    examination_id: 'exam-1',
    subject_name: 'JAVA',
    subject_code: 'R22A6678',
    paper_id: 'paper-1',
    version_id: 'version-1',
    submission_id: 'submission-1',
    assignment_id: 'assignment-1',
    faculty_user_id: 'fac-1',
    selected_by: 'admin-1',
    selected_at: '2026-12-10T10:00:00Z',
    superseded_at: null,
    is_active: true,
    note: null,
    paper_code: 'EXM-AAAA0001',
    paper_title: 'JAVA',
    paper_status: 'locked',
    version_no: 1,
    version_status: 'locked',
    content_hash: 'a'.repeat(64),
    submission_status: 'locked',
    submission_content_hash: 'a'.repeat(64),
    submitted_at: '2026-12-09T10:00:00Z',
    assignment_status: 'completed',
    faculty_name: 'Faculty One',
    faculty_email: 'fac-1@example.com',
    selected_by_name: 'Admin',
    ...overrides,
  }
}

describe('subject grouping keys', () => {
  it('normalises the subject key the way the backend does', () => {
    expect(normaliseSubjectKey(' Data   Structures ', ' CS201 ')).toBe('cs201')
    expect(normaliseSubjectKey(' Data   Structures ', null)).toBe('data structures')
    expect(normaliseSubjectKey('JAVA', '')).toBe('java')
  })

  it('builds matching keys for workspace rows and candidate groups', () => {
    expect(
      reviewRowGroupKey({
        examination_id: 'exam-1',
        subject_name: 'JAVA',
        subject_code: 'R22A6678',
      }),
    ).toBe('exam-1::r22a6678')
    expect(
      candidateGroupKey({ examination_id: 'exam-1', subject_key: 'r22a6678' }),
    ).toBe('exam-1::r22a6678')
    expect(
      reviewRowGroupKey({ examination_id: 'exam-2', subject_name: 'Java', subject_code: null }),
    ).not.toBe('exam-1::java')
  })
})

describe('candidatePaths', () => {
  it('matches the Phase 4 backend paths exactly', () => {
    expect(candidatePaths.groups()).toBe('/api/v1/exam-papers/groups')
    expect(candidatePaths.group('g1')).toBe('/api/v1/exam-papers/groups/g1')
    expect(candidatePaths.attachPaper('g1')).toBe(
      '/api/v1/exam-papers/groups/g1/papers',
    )
    expect(candidatePaths.candidates('g1')).toBe(
      '/api/v1/exam-papers/groups/g1/candidates',
    )
    expect(candidatePaths.candidate('g1', 'p1')).toBe(
      '/api/v1/exam-papers/groups/g1/candidates/p1',
    )
    expect(candidatePaths.finalSelection('g1')).toBe(
      '/api/v1/exam-papers/groups/g1/final-selection',
    )
  })
})

describe('queryViewState', () => {
  it('prefers loading, then error, then empty, then success', () => {
    expect(queryViewState({ isLoading: true, isError: true, isEmpty: true })).toBe('loading')
    expect(queryViewState({ isLoading: false, isError: true, isEmpty: true })).toBe('error')
    expect(queryViewState({ isLoading: false, isError: false, isEmpty: true })).toBe('empty')
    expect(queryViewState({ isLoading: false, isError: false, isEmpty: false })).toBe('success')
  })
})

describe('candidateStatusLabel', () => {
  it('prioritises selected and submitted over the assignment state', () => {
    expect(candidateStatusLabel(candidate({ is_selected_final: true }))).toBe('selected')
    expect(candidateStatusLabel(candidate({ submitted: true }))).toBe('submitted')
  })

  it('labels archived papers and assignment states', () => {
    expect(candidateStatusLabel(candidate({ paper_status: 'archived' }))).toBe('archived')
    expect(candidateStatusLabel(candidate({ assignment_status: 'revoked' }))).toBe('revoked')
    expect(candidateStatusLabel(candidate({ assignment_status: 'expired' }))).toBe('expired')
    expect(candidateStatusLabel(candidate({ assignment_status: 'accepted' }))).toBe('in progress')
    expect(
      candidateStatusLabel(
        candidate({ paper_status: 'assigned', assignment_id: null, assignment_status: null }),
      ),
    ).toBe('assigned')
  })

  it('falls back to draft for an unassigned paper', () => {
    expect(
      candidateStatusLabel(
        candidate({ assignment_id: null, assignment_status: null, paper_status: 'draft' }),
      ),
    ).toBe('draft')
  })
})

describe('isCandidateSelectable', () => {
  it('requires a complete submission with its version', () => {
    expect(
      isCandidateSelectable(
        candidate({ submitted: true, submission_id: 's-1', submitted_version_id: 'v-1' }),
      ),
    ).toBe(true)
    expect(isCandidateSelectable(candidate())).toBe(false)
    expect(
      isCandidateSelectable(candidate({ submitted: true, submission_id: 's-1' })),
    ).toBe(false)
  })

  it('keeps a reopened paper selectable through its earlier submission', () => {
    expect(
      isCandidateSelectable(
        candidate({
          submitted: true,
          submission_id: 's-1',
          submitted_version_id: 'v-1',
          current_version_status: 'draft',
        }),
      ),
    ).toBe(true)
  })
})

describe('labels', () => {
  it('formats the subject with and without a code', () => {
    expect(candidateSubjectLabel({ subject_name: 'JAVA', subject_code: 'R22A6678' })).toBe(
      'JAVA (R22A6678)',
    )
    expect(candidateSubjectLabel({ subject_name: 'JAVA', subject_code: null })).toBe('JAVA')
  })

  it('pluralises the candidate count', () => {
    expect(candidateCountLabel(0)).toBe('0 candidates')
    expect(candidateCountLabel(1)).toBe('1 candidate')
    expect(candidateCountLabel(2)).toBe('2 candidates')
  })

  it('labels the active selection and history rows', () => {
    expect(finalSelectionLabel(selection())).toBe('EXM-AAAA0001')
    expect(finalSelectionLabel(selection({ paper_code: null, paper_title: null }))).toBe('JAVA')
    expect(finalSelectionLabel(null)).toBe('No final paper selected')
    expect(finalSelectionHistoryLabel(selection())).toBe('Current')
    expect(finalSelectionHistoryLabel(selection({ is_active: false }))).toBe('Superseded')
  })

  it('detects an active selection', () => {
    expect(hasActiveFinalSelection({ group_id: 'g', current: selection(), history: [] })).toBe(true)
    expect(hasActiveFinalSelection({ group_id: 'g', current: null, history: [] })).toBe(false)
    expect(hasActiveFinalSelection(null)).toBe(false)
  })
})

describe('candidateSelectionBlockedReason', () => {
  it('allows a complete submitted candidate', () => {
    expect(
      candidateSelectionBlockedReason(
        candidate({ submitted: true, submission_id: 's-1', submitted_version_id: 'v-1' }),
      ),
    ).toBeNull()
  })

  it('explains each ineligible state', () => {
    expect(candidateSelectionBlockedReason(candidate())).toBe('No complete submission yet')
    expect(
      candidateSelectionBlockedReason(
        candidate({ submitted: true, submission_id: null, submitted_version_id: 'v-1' }),
      ),
    ).toBe('The submission is not ready to select')
    expect(
      candidateSelectionBlockedReason(
        candidate({ submitted: true, submission_id: 's-1', submitted_version_id: null }),
      ),
    ).toBe('No submitted version to select')
    expect(
      candidateSelectionBlockedReason(
        candidate({
          submitted: true,
          submission_id: 's-1',
          submitted_version_id: 'v-1',
          is_selected_final: true,
        }),
      ),
    ).toBe('Already the final paper')
  })
})

describe('candidateErrorMessage', () => {
  it('reads the flattened backend envelope and the fallback', () => {
    const error = { response: { data: { error_code: 'CANDIDATE_EXISTS', message: 'Already exists' } } }
    expect(candidateErrorMessage(error)).toBe('Already exists')
    expect(candidateErrorMessage({}, 'Try again')).toBe('Try again')
  })
})