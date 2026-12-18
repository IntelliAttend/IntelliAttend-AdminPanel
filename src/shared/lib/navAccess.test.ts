import { describe, expect, it } from 'vitest'
import { canSeeNavItem, type NavAccessItem } from './navAccess'
import { Permission } from './rbac'

const EXAM_PERMS = [
  Permission.EXAM_TEMPLATE_MANAGE,
  Permission.EXAM_PAPER_MANAGE,
  Permission.EXAM_PAPER_ASSIGN,
  Permission.EXAM_PAPER_REVIEW,
  Permission.EXAM_PAPER_CONTRIBUTE,
]

const ALL_PERMS = Object.values(Permission)
const MODULES = ['examinations', 'attendance_core', 'fees', 'admin_console']

// Representative items mirroring the real masterSidebarConfig academic block.
const items: Record<string, NavAccessItem> = {
  examManagement: {
    path: '/dashboard/examinations/templates',
    allowedAxes: ['academic'],
    requiredResolvedPermissions: [
      Permission.EXAM_TEMPLATE_MANAGE,
      Permission.EXAM_PAPER_MANAGE,
      Permission.EXAM_PAPER_ASSIGN,
      Permission.EXAM_PAPER_REVIEW,
    ],
    module: 'examinations',
  },
  dashboard: {
    path: '/dashboard/academic',
    allowedAxes: ['academic'],
    requiredPermissions: [Permission.REPORT_VIEW],
  },
  students: {
    path: '/dashboard/academic/students',
    allowedAxes: ['academic'],
    requiredPermissions: [Permission.STUDENT_VIEW],
  },
  fees: {
    path: '/dashboard/academic/fees',
    allowedAxes: ['academic'],
    requiredPermissions: [Permission.FEE_VIEW],
  },
  timetable: {
    path: '/dashboard/academic/timetable',
    allowedAxes: ['academic'],
    requiredPermissions: [Permission.SESSION_VIEW],
  },
  classes: {
    path: '/dashboard/academic/classes',
    allowedAxes: ['academic'],
    requiredPermissions: [Permission.STUDENT_VIEW],
    module: 'attendance_core',
  },
  facultyAttendance: {
    path: '/dashboard/faculty/attendance',
    allowedAxes: ['faculty'],
  },
}

describe('canSeeNavItem — resolved permissions are authoritative', () => {
  it('shows an exam_cell role only the Examination Management item', () => {
    const ctx = { axis: 'academic', permissions: EXAM_PERMS, modules: MODULES }
    expect(canSeeNavItem(items.examManagement, ctx)).toBe(true)
    expect(canSeeNavItem(items.dashboard, ctx)).toBe(false)
    expect(canSeeNavItem(items.students, ctx)).toBe(false)
    expect(canSeeNavItem(items.fees, ctx)).toBe(false)
    expect(canSeeNavItem(items.timetable, ctx)).toBe(false)
    expect(canSeeNavItem(items.classes, ctx)).toBe(false)
  })

  it('keeps the academic items for a genuine administrator', () => {
    const ctx = { axis: 'academic', permissions: ALL_PERMS, modules: MODULES }
    for (const item of [
      items.dashboard,
      items.students,
      items.fees,
      items.timetable,
      items.classes,
      items.examManagement,
    ]) {
      expect(canSeeNavItem(item, ctx)).toBe(true)
    }
  })

  it('keeps faculty navigation unchanged', () => {
    const ctx = { axis: 'faculty', permissions: ALL_PERMS, modules: MODULES }
    expect(canSeeNavItem(items.facultyAttendance, ctx)).toBe(true)
    // Wrong axis: faculty never sees the academic admin items.
    expect(canSeeNavItem(items.students, ctx)).toBe(false)
    expect(canSeeNavItem(items.examManagement, ctx)).toBe(false)
  })

  it('lets only the platform operator bypass permission checks', () => {
    const ctx = {
      axis: 'academic',
      permissions: [] as string[],
      modules: MODULES,
      isPlatformOperator: true,
    }
    expect(canSeeNavItem(items.dashboard, ctx)).toBe(true)
    expect(canSeeNavItem(items.examManagement, ctx)).toBe(true)
  })

  it('hides items whose module was not bought', () => {
    const ctx = { axis: 'academic', permissions: ALL_PERMS, modules: ['admin_console'] }
    expect(canSeeNavItem(items.examManagement, ctx)).toBe(false)
    expect(canSeeNavItem(items.classes, ctx)).toBe(false)
  })

  it('fails open while the module list is still loading', () => {
    const ctx = { axis: 'academic', permissions: EXAM_PERMS, modules: [] }
    expect(canSeeNavItem(items.examManagement, ctx)).toBe(true)
  })
})