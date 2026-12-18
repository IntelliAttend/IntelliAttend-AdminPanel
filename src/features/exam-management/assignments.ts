/**
 * Pure helpers for faculty assignment links and status.
 *
 * Kept free of React so the URL shape and usability rules are unit-testable and
 * used identically by the branch panel and the faculty views.
 */
import type { PaperAssignment } from './types'

const FACULTY_ACCEPT_PATH = '/dashboard/faculty/exam-papers/accept'

export type ChipColor = 'default' | 'primary' | 'success' | 'warning' | 'error' | 'info'

/** Status-chip colours, shared by the branch panel and the faculty views. */
export const ASSIGNMENT_STATUS_COLOR: Record<string, ChipColor> = {
  pending: 'warning',
  accepted: 'success',
  completed: 'success',
  submitted: 'success',
  reopened: 'info',
  expired: 'default',
  revoked: 'error',
}

/** The single shareable link for an assignment. The token is never stored. */
export function buildAssignmentLink(origin: string, assignmentId: string, token: string): string {
  const base = origin.replace(/\/+$/, '')
  return `${base}${FACULTY_ACCEPT_PATH}/${assignmentId}?token=${encodeURIComponent(token)}`
}

/** A revoked or expired assignment grants no access. */
export function isAssignmentUsable(assignment: PaperAssignment): boolean {
  if (assignment.status === 'revoked' || assignment.status === 'expired') return false
  if (assignment.is_expired) return false
  return true
}

/**
 * Human label. A submitted/completed assignment reads "submitted", otherwise
 * the computed expiry wins over the stored status.
 */
export function assignmentStatusLabel(assignment: PaperAssignment): string {
  if (assignment.is_reopened) return 'reopened'
  if (assignment.submitted || assignment.status === 'completed') return 'submitted'
  return assignment.is_expired ? 'expired' : assignment.status
}
