import { describe, expect, it } from 'vitest'
import { displayRoleLabel, isExamRole } from './displayRole'
import { Permission } from './rbac'

const EXAM_PERMS = [
  Permission.EXAM_TEMPLATE_MANAGE,
  Permission.EXAM_PAPER_MANAGE,
  Permission.EXAM_PAPER_ASSIGN,
  Permission.EXAM_PAPER_REVIEW,
]

const ADMIN_PERMS = [
  Permission.EXAM_TEMPLATE_MANAGE,
  Permission.EXAM_PAPER_MANAGE,
  Permission.REPORT_VIEW,
  Permission.USER_VIEW,
]

describe('displayRoleLabel', () => {
  it('shows a pure Examination Branch identity as Exam, not Admin', () => {
    // The legacy `users.role` for an exam_cell user is still "admin".
    expect(displayRoleLabel('admin', EXAM_PERMS)).toBe('Exam')
    expect(isExamRole(EXAM_PERMS)).toBe(true)
  })

  it('keeps the academic administrator label when the console is readable', () => {
    expect(displayRoleLabel('admin', ADMIN_PERMS)).toBe('Academic Administrator')
    expect(isExamRole(ADMIN_PERMS)).toBe(false)
  })

  it('keeps the other role labels unchanged', () => {
    expect(displayRoleLabel('super_admin', [])).toBe('Super Admin (Infrastructure)')
    expect(displayRoleLabel('faculty', [])).toBe('Faculty Member')
    expect(displayRoleLabel('student', [])).toBe('Student')
  })

  it('falls back to the raw role for an unknown value', () => {
    expect(displayRoleLabel('custom_role', [])).toBe('custom_role')
  })
})
