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
  ADMISSION_SUBMIT: 'admission:submit',
  ADMISSION_FEE: 'admission:fee',
  ADMISSION_APPROVE: 'admission:approve',
  ADMISSION_ENROL: 'admission:enrol',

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

  // Accounts management — mirrors app/core/rbac/permissions.py
  ACCOUNTS_VIEW: 'accounts:view',
  ACCOUNTS_DASHBOARD_VIEW: 'accounts:dashboard:view',
  ACCOUNTS_VOUCHER_CREATE: 'accounts:voucher:create',
  ACCOUNTS_VOUCHER_EDIT: 'accounts:voucher:edit',
  ACCOUNTS_VOUCHER_APPROVE: 'accounts:voucher:approve',
  ACCOUNTS_VOUCHER_CANCEL: 'accounts:voucher:cancel',
  ACCOUNTS_LEDGER_MANAGE: 'accounts:ledger:manage',
  ACCOUNTS_VEHICLE_EXPENSE_MANAGE: 'accounts:vehicle-expense:manage',
  ACCOUNTS_VEHICLE_EXPENSE_APPROVE: 'accounts:vehicle-expense:approve',
  ACCOUNTS_FUEL_MANAGE: 'accounts:fuel:manage',
  ACCOUNTS_FUEL_APPROVE: 'accounts:fuel:approve',
  ACCOUNTS_CHEQUE_RECONCILE: 'accounts:cheque:reconcile',
  ACCOUNTS_REPORT_VIEW: 'accounts:report:view',
  ACCOUNTS_REPORT_EXPORT: 'accounts:report:export',
  ACCOUNTS_SETTINGS_MANAGE: 'accounts:settings:manage',
  ACCOUNTS_AUDIT_VIEW: 'accounts:audit:view',
} as const

export type PermissionValue = (typeof Permission)[keyof typeof Permission]

// ── Role Definitions ──────────────────────────────────────────────

export type UserRole = 'student' | 'faculty' | 'hod' | 'principal' | 'admin' | 'super_admin' | 'watchman' | 'infrastructure_admin' | 'institution_admin' | 'board' | 'warden' | 'hostel_admin' | 'kitchen_manager' | 'store_keeper' | 'accountant' | 'viewer' | 'accounts_admin' | 'accounts_accountant' | 'accounts_manager' | 'accounts_auditor' | 'accounts_read_only'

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
  infrastructure_admin: 'infra',
  board: 'board',
  warden: 'hostel',
  hostel_admin: 'hostel',
  kitchen_manager: 'kitchen',
  store_keeper: 'kitchen',
  accountant: 'kitchen',
  viewer: 'kitchen',
  accounts_admin: 'accounts',
  accounts_accountant: 'accounts',
  accounts_manager: 'accounts',
  accounts_auditor: 'accounts',
  accounts_read_only: 'accounts',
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
