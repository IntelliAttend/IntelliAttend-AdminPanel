/**
 * Frontend RBAC — Permission constants and role definitions.
 *
 * This is the frontend mirror of app/core/rbac/permissions.py.
 * Keep in sync when adding new permissions on the backend.
 */

// ── Permission Constants ──────────────────────────────────────────
// Must match backend Permission enum values exactly

export const Permission = {
  // Tenant
  TENANT_CREATE: 'tenant:create',
  TENANT_UPDATE: 'tenant:update',
  TENANT_VIEW: 'tenant:view',

  // Config
  CONFIG_VIEW: 'config:view',
  CONFIG_UPDATE: 'config:update',

  // Audit
  AUDIT_VIEW: 'audit:view',

  // Department
  DEPARTMENT_VIEW: 'department:view',
  DEPARTMENT_CREATE: 'department:create',
  DEPARTMENT_UPDATE: 'department:update',

  // User
  USER_VIEW: 'user:view',
  USER_CREATE: 'user:create',
  USER_UPDATE: 'user:update',
  USER_DELETE: 'user:delete',

  // Student
  STUDENT_VIEW: 'student:view',
  STUDENT_CREATE: 'student:create',
  STUDENT_UPDATE: 'student:update',

  // Faculty
  FACULTY_VIEW: 'faculty:view',
  FACULTY_CREATE: 'faculty:create',
  FACULTY_UPDATE: 'faculty:update',

  // Infrastructure
  ROOM_PROVISION: 'room:provision',
  ROOM_LOCK: 'room:lock',
  ROOM_VIEW: 'room:view',

  // Academic
  COURSE_CREATE: 'course:create',
  COURSE_VIEW: 'course:view',
  CURRICULUM_VIEW: 'curriculum:view',
  CURRICULUM_UPDATE: 'curriculum:update',

  // Attendance
  SESSION_CREATE: 'session:create',
  SESSION_VIEW: 'session:view',
  ATTENDANCE_OVERRIDE: 'attendance:override',
  ATTENDANCE_VIEW: 'attendance:view',

  // Reports
  REPORT_VIEW: 'report:view',
  REPORT_DEPARTMENT: 'report:department',
  REPORT_INSTITUTION: 'report:institution',
  REPORT_MANAGE: 'report:manage',
  REPORT_EXPORT: 'report:export',

  // Notifications
  NOTIFICATION_SEND: 'notification:send',
  NOTIFICATION_VIEW: 'notification:view',

  // Gate Pass & Perimeter
  GATEPASS_ISSUE: 'gatepass:issue',
  PERIMETER_SCAN: 'perimeter:scan',
  PERIMETER_SYNC: 'perimeter:sync',
  PERIMETER_LOOKUP: 'perimeter:lookup',
  PERIMETER_MANUAL_EXIT: 'perimeter:manual_exit',

  // SmartBoard
  SMARTBOARD_VIEW: 'smartboard:view',
  SMARTBOARD_MANAGE: 'smartboard:manage',
  SMARTBOARD_DISPATCH: 'smartboard:dispatch',

  // Leave
  LEAVE_APPROVE: 'leave:approve',
  LEAVE_VIEW: 'leave:view',

  // Student Lifecycle - admissions
  ADMISSION_VIEW: 'admission:view',
  ADMISSION_SUBMIT: 'admission:submit',
  ADMISSION_FEE: 'admission:fee',
  ADMISSION_APPROVE: 'admission:approve',
  ADMISSION_CANCEL: 'admission:cancel',
  ADMISSION_ENROL: 'admission:enrol',
  ADMISSION_DELETE: 'admission:delete',

  // Employee lifecycle
  EMPLOYEE_VIEW: 'employee:view',
  EMPLOYEE_CREATE: 'employee:create',
  EMPLOYEE_UPDATE: 'employee:update',
  EMPLOYEE_DEACTIVATE: 'employee:deactivate',
  EMPLOYEE_REACTIVATE: 'employee:reactivate',
  EMPLOYEE_VIEW_INACTIVE: 'employee:view_inactive',
  EMPLOYEE_ONBOARDING_INVITE: 'employee.onboarding:invite',
  EMPLOYEE_ONBOARDING_REVIEW: 'employee.onboarding:review',
  EMPLOYEE_ONBOARDING_APPROVE: 'employee.onboarding:approve',
  EMPLOYEE_ATTENDANCE_VIEW: 'employee.attendance:view',
  EMPLOYEE_ATTENDANCE_MANAGE: 'employee.attendance:manage',
  EMPLOYEE_REPORT_VIEW: 'employee.report:view',
  EMPLOYEE_REPORT_EXPORT: 'employee.report:export',
  EMPLOYEE_SALARY_VIEW: 'employee.salary:view',
  EMPLOYEE_SALARY_MANAGE: 'employee.salary:manage',
  EMPLOYEE_COMPLIANCE_VIEW: 'employee.compliance:view',
  EMPLOYEE_COMPLIANCE_MANAGE: 'employee.compliance:manage',

  // Fees
  FEE_VIEW: 'fee:view',
  FEE_MANAGE: 'fee:manage',
  FEE_COLLECT: 'fee:collect',
  REFUND_SUBMIT: 'refund:submit',
  REFUND_APPROVE: 'refund:approve',
  REFUND_PAY: 'refund:pay',

  // Progression
  PROMOTION_APPROVE: 'promotion:approve',
  WITHDRAWAL_VIEW: 'withdrawal:view',
  WITHDRAWAL_APPROVE: 'withdrawal:approve',

  // Exit / Transfer Certificate
  TC_SUBMIT: 'tc:submit',
  TC_CLEAR: 'tc:clear',
  TC_APPROVE: 'tc:approve',
  TC_ISSUE: 'tc:issue',

  // Exams
  EXAM_VIEW: 'exam:view',
  EXAM_MANAGE: 'exam:manage',
  EXAM_SCHEDULE: 'exam:schedule',
  EXAM_APPROVE: 'exam:approve',
  EXAM_CONDUCT: 'exam:conduct',
  EXAM_EVALUATE: 'exam:evaluate',
  EXAM_PUBLISH: 'exam:publish',

  // Examination paper management (templates, papers, assignments)
  EXAM_TEMPLATE_MANAGE: 'exam:template_manage',
  EXAM_PAPER_MANAGE: 'exam:paper_manage',
  EXAM_PAPER_ASSIGN: 'exam:paper_assign',
  EXAM_PAPER_REVIEW: 'exam:paper_review',
  EXAM_PAPER_CONTRIBUTE: 'exam:paper_contribute',

  // Academics - grade scales, report cards, transcripts
  ACADEMIC_VIEW: 'academic:view',
  ACADEMIC_MANAGE: 'academic:manage',

  // Discipline
  DISCIPLINE_VIEW: 'discipline:view',
  DISCIPLINE_MANAGE: 'discipline:manage',

  // Integrations - API keys and webhooks
  INTEGRATION_VIEW: 'integration:view',
  INTEGRATION_MANAGE: 'integration:manage',

  // Workflow
  WORKFLOW_VIEW: 'workflow:view',
  WORKFLOW_ACT: 'workflow:act',
  WORKFLOW_ADMIN: 'workflow:admin',
} as const

export type PermissionValue = (typeof Permission)[keyof typeof Permission]

// ── Role Definitions ──────────────────────────────────────────────

export type UserRole = 'student' | 'faculty' | 'hod' | 'principal' | 'admin' | 'super_admin' | 'watchman' | 'institution_admin' | 'board'

/** Map role to its sidebar axis (used for route grouping) */
export const ROLE_AXIS: Record<UserRole, string> = {
  student: 'student',
  faculty: 'faculty',
  hod: 'hod',
  principal: 'oversight',
  admin: 'academic',
  super_admin: 'infra',
  watchman: 'operational',
  institution_admin: 'infra',
  board: 'board',
}

// ── Permission Checking Helpers ───────────────────────────────────

/**
 * Check if a permission set includes a specific permission.
 */
export function hasPermission(
  permissions: string[],
  permission: PermissionValue,
): boolean {
  return permissions.includes(permission)
}

/**
 * Check if a permission set includes ALL of the given permissions.
 */
export function hasAllPermissions(
  permissions: string[],
  required: PermissionValue[],
): boolean {
  return required.every((p) => permissions.includes(p))
}

/**
 * Check if a permission set includes ANY of the given permissions.
 */
export function hasAnyPermission(
  permissions: string[],
  required: PermissionValue[],
): boolean {
  return required.some((p) => permissions.includes(p))
}

/** Any permission that identifies an Examination Branch role. */
export const EXAM_BRANCH_PERMISSIONS: PermissionValue[] = [
  Permission.EXAM_TEMPLATE_MANAGE,
  Permission.EXAM_PAPER_MANAGE,
  Permission.EXAM_PAPER_ASSIGN,
  Permission.EXAM_PAPER_REVIEW,
]

/** True when the resolved permission set is an Examination Branch one. */
export function isExamBranch(permissions: string[]): boolean {
  return hasAnyPermission(permissions, EXAM_BRANCH_PERMISSIONS)
}

/**
 * True when the resolved permission set carries general administrative
 * console visibility. Used to keep a pure Exam Branch role on its dedicated
 * experience instead of the full academic sidebar / dashboard.
 */
export function hasAdminConsoleRead(permissions: string[]): boolean {
  return [
    Permission.REPORT_VIEW,
    Permission.USER_VIEW,
    Permission.STUDENT_VIEW,
    Permission.FACULTY_VIEW,
  ].some((p) => permissions.includes(p))
}
