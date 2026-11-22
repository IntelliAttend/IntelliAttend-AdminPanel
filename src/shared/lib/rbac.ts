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
} as const

export type PermissionValue = (typeof Permission)[keyof typeof Permission]

// ── Role Definitions ──────────────────────────────────────────────

export type UserRole = 'student' | 'faculty' | 'hod' | 'principal' | 'admin' | 'super_admin' | 'watchman' | 'infrastructure_admin' | 'board' | 'warden' | 'hostel_admin' | 'kitchen_manager' | 'store_keeper' | 'accountant' | 'viewer'

/** Map role to its sidebar axis (used for route grouping) */
export const ROLE_AXIS: Record<UserRole, string> = {
  student: 'student',
  faculty: 'faculty',
  hod: 'hod',
  principal: 'oversight',
  admin: 'academic',
  super_admin: 'infra',
  watchman: 'operational',
  infrastructure_admin: 'infra',
  board: 'board',
  warden: 'hostel',
  hostel_admin: 'hostel',
  kitchen_manager: 'kitchen',
  store_keeper: 'kitchen',
  accountant: 'kitchen',
  viewer: 'kitchen',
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
