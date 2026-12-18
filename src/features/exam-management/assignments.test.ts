import { describe, expect, it } from 'vitest'
import { assignmentStatusLabel, buildAssignmentLink, isAssignmentUsable } from './assignments'
import type { PaperAssignment } from './types'

function assignment(overrides: Partial<PaperAssignment> = {}): PaperAssignment {
  return {
    id: 'asg-1',
    paper_id: 'paper-1',
    faculty_user_id: 'fac-1',
    assigned_by: 'admin-1',
    status: 'pending',
    deadline_at: null,
    token_expires_at: null,
    revoked_at: null,
    instructions: null,
    has_token: true,
    created_at: '2026-12-01T10:00:00Z',
    ...overrides,
  }
}

describe('assignment links', () => {
  it('targets the authenticated faculty landing and encodes the token', () => {
    const link = buildAssignmentLink('https://app.example.com', 'asg-1', 'a b+c/d')
    expect(link).toBe(
      'https://app.example.com/dashboard/faculty/exam-papers/accept/asg-1?token=a%20b%2Bc%2Fd',
    )
  })

  it('normalises a trailing slash on the origin', () => {
    expect(buildAssignmentLink('http://localhost:5173/', 'asg-2', 't')).toBe(
      'http://localhost:5173/dashboard/faculty/exam-papers/accept/asg-2?token=t',
    )
  })
})

describe('assignment usability', () => {
  it('allows pending and accepted assignments', () => {
    expect(isAssignmentUsable(assignment())).toBe(true)
    expect(isAssignmentUsable(assignment({ status: 'accepted' }))).toBe(true)
  })

  it('rejects revoked, expired and computed-expired assignments', () => {
    expect(isAssignmentUsable(assignment({ status: 'revoked' }))).toBe(false)
    expect(isAssignmentUsable(assignment({ status: 'expired' }))).toBe(false)
    expect(isAssignmentUsable(assignment({ status: 'pending', is_expired: true }))).toBe(false)
  })

  it('prefers the computed expiry in the status label', () => {
    expect(assignmentStatusLabel(assignment({ status: 'pending', is_expired: true }))).toBe('expired')
    expect(assignmentStatusLabel(assignment({ status: 'accepted' }))).toBe('accepted')
  })

  it('labels a submitted or completed assignment as submitted', () => {
    expect(assignmentStatusLabel(assignment({ status: 'completed' }))).toBe('submitted')
    expect(assignmentStatusLabel(assignment({ status: 'accepted', submitted: true }))).toBe(
      'submitted',
    )
  })

  it('labels a reopened submitted assignment as reopened', () => {
    expect(
      assignmentStatusLabel(assignment({ status: 'completed', submitted: true, is_reopened: true })),
    ).toBe('reopened')
  })
})