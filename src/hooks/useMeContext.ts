/**
 * The single source of truth for what this tenant bought and what this person
 * may do. The server decides modules, capabilities, permissions and dashboards;
 * the UI only renders that decision. Never hard-code a module/role gate again.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { resolveAxis } from '@shared/lib/axis'
import { useAuthStore } from '@store/authStore'

export interface DashboardDeclaration {
  id: string
  label: string
  module: string
  route: string
}

export interface InstitutionIdentity {
  id: string
  name: string
  legal_name: string
  display_name: string
  code: string | null
  slug: string
  institution_type: string
  affiliation_board: string | null
  affiliation_code: string | null
  address_line1: string | null
  address_line2: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  country: string
  contact_email: string | null
  contact_phone: string | null
  logo_url?: string | null
  fiscal_year_start_month: number
  progression_rule: string
  address: {
    line1: string | null
    line2: string | null
    city: string | null
    state: string | null
    postal_code: string | null
    country: string
  }
  contact: { email: string | null; phone: string | null }
  status: string
}

export interface SurfaceFunction {
  code: string
  label: string
  module: string
  enabled: boolean
}

export interface Surface {
  code: string
  name: string
  enabled: boolean
  priority: number
  functions: SurfaceFunction[]
}

export interface MeContext {
  tenant_id: string | null
  institution: InstitutionIdentity | null
  role: string
  persona: string | null
  plan: string
  modules: string[]
  surfaces: Surface[]
  capabilities: string[]
  /** Commercial feature flags from the tenant's editable plan definition. */
  feature_flags: Record<string, boolean>
  /** Capability codes the platform operator explicitly switched OFF for this persona. */
  capability_denied: string[]
  permissions: string[]
  template: string
  dashboards: DashboardDeclaration[]
  /** Role the super admin defined for this person (key, label, axis, scope). */
  role_definition: {
    role_key: string
    name: string
    axis: string | null
    scope_class: string
    use_static_floor: boolean
  } | null
  /** UI partition chosen by the super admin. Preferred over the hardcoded map. */
  role_axis: string | null
}

/** The effective UI axis: server-defined role → Firebase claim → legacy map. */
export function useEffectiveAxis(): string {
  const { data } = useMeContext()
  const role = useAuthStore((s) => s.role)
  const claims = useAuthStore((s) => s.claims)
  return resolveAxis(role, claims, data?.role_axis)
}

export function useMyOrgUnits() {
  const token = useAuthStore((s) => s.token)
  return useQuery<{ units: Array<{ id: string; code: string; name: string; kind: string; parent_id: string | null; bound: boolean }> }>({
    queryKey: ['me', 'org-units'],
    queryFn: async () => (await apiClient.get('/api/v1/me/org-units')).data,
    enabled: !!token,
    staleTime: 60_000,
  })
}

export function useUpdateInstitutionProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (values: Record<string, unknown>) => {
      const { data } = await apiClient.put('/api/v1/institution/profile', values)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['me', 'context'] })
      void qc.invalidateQueries({ queryKey: ['institution', 'profile'] })
    },
  })
}

export function useMeContext() {
  // Never fire this anonymously. A 401 would reach the global interceptor,
  // which signs out, which re-triggers this query — a render loop on /login.
  const token = useAuthStore((s) => s.token)
  return useQuery<MeContext>({
    queryKey: ['me', 'context'],
    queryFn: async () => {
      const { data } = await apiClient.get<MeContext>('/api/v1/me/context')
      return data
    },
    enabled: !!token,
    staleTime: 60_000,
    retry: 1,
  })
}

/** Module that owns a sidebar path. Used to hide nav for unbought modules. */
const MODULE_PATHS: Array<[string, string]> = [
  ['/dashboard/academic/admissions', 'admissions'],
  ['/dashboard/academic/fees', 'fees'],
  ['/dashboard/academic/exams', 'examinations'],
  ['/dashboard/academic/report-catalog', 'admin_console'],
  ['/dashboard/academic/reports', 'admin_console'],
  ['/dashboard/academic/messaging', 'notifications'],
  ['/dashboard/academic/transport', 'transport'],
  ['/dashboard/academic/notifications', 'notifications'],
  ['/dashboard/academic/curriculum', 'syllabus'],
  ['/dashboard/academic/leave', 'leaves'],
  ['/dashboard/academic/smartboards', 'smartboard'],
  ['/dashboard/academic/media-push', 'media_push'],
  ['/dashboard/academic/resources', 'resources'],
  ['/dashboard/academic/storage', 'resources'],
  ['/dashboard/academic/discipline', 'admin_console'],
  ['/dashboard/academic/integrations', 'admin_console'],
  ['/dashboard/academic/settings', 'admin_console'],
  ['/dashboard/academic/allocation', 'admin_console'],
  ['/dashboard/academic/rooms', 'admin_console'],
  ['/dashboard/academic/boards', 'admin_console'],
  ['/dashboard/academic/students', 'attendance_core'],
  ['/dashboard/academic/faculty', 'attendance_core'],
  ['/dashboard/academic/classes', 'attendance_core'],
  ['/dashboard/academic/timetable', 'attendance_core'],
  ['/dashboard/academic/sessions', 'attendance_core'],
  ['/dashboard/academic/attendance', 'attendance_core'],
  ['/dashboard/student', 'student_app'],
  ['/dashboard/infrastructure', 'admin_console'],
  ['/dashboard/oversight', 'admin_console'],
  ['/dashboard/hod', 'attendance_core'],
  ['/dashboard/faculty', 'attendance_core'],
  ['/dashboard/student', 'attendance_core'],
  ['/dashboard/hostel', 'hostel_seats'],
  ['/dashboard/kitchen', 'kitchen_inventory'],
  ['/dashboard/accounts', 'accounts'],
  ['/dashboard/stores', 'stores'],
  ['/dashboard/student-expenses', 'student_expenses'],
]

export function moduleForPath(path: string): string | null {
  const hit = MODULE_PATHS.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`))
  return hit ? hit[1] : null
}

// Route-level function switches. If a path is not listed here, the module
// gate alone decides (the backend enforces the same rule on its API).
const PATH_FUNCTIONS: Array<[string, string, string]> = [
  ['/dashboard/student/timetable', 'student_mobile', 'timetable'],
  ['/dashboard/student/attendance', 'student_mobile', 'attendance'],
  ['/dashboard/student/leave', 'student_mobile', 'leave'],
  ['/dashboard/student/resources', 'student_mobile', 'resources'],
  ['/dashboard/faculty/attendance', 'faculty_mobile', 'mark'],
  ['/dashboard/faculty/sessions', 'faculty_mobile', 'schedule'],
  ['/dashboard/faculty/leave', 'faculty_mobile', 'leaves'],
  ['/dashboard/faculty/resources', 'faculty_mobile', 'resources'],
  ['/dashboard/faculty/curriculum', 'faculty_mobile', 'curriculum'],
  ['/dashboard/faculty/notifications', 'faculty_mobile', 'notify'],
  ['/dashboard/academic/students', 'admin_web', 'people'],
  ['/dashboard/academic/faculty', 'admin_web', 'people'],
  ['/dashboard/academic/timetable', 'admin_web', 'timetable'],
  ['/dashboard/academic/leave', 'admin_web', 'leaves'],
  ['/dashboard/academic/smartboards/media-push', 'smartboard', 'media'],
  ['/dashboard/academic/smartboards/notify', 'smartboard', 'notify'],
  ['/dashboard/academic/smartboards', 'smartboard', 'live'],
]

/**
 * Routes owned by a persona capability. Only explicit OFF switches are
 * enforced: an empty deny list changes nothing, so an institution that never
 * touched the capability matrix keeps its current behaviour.
 */
const PATH_CAPABILITIES: Array<[string, string]> = [
  // More specific paths first — matching is prefix-based.
  ['/dashboard/academic/attendance/mark', 'attendance.mark'],
  ['/dashboard/academic/timetable/publish', 'timetable.publish'],
  ['/dashboard/academic/exams/schedule', 'exams.schedule'],
  ['/dashboard/academic/fees/reconcile', 'fees.reconcile'],
  ['/dashboard/academic/workflow', 'office.workflow'],
  ['/dashboard/academic/reports/export', 'report.export'],
  ['/dashboard/infrastructure/users', 'user.manage'],
  ['/dashboard/academic/smartboards/media-push', 'board.update'],
  ['/dashboard/academic/smartboards/notify', 'notify.send'],
  ['/dashboard/academic/smartboards', 'board.display'],
  ['/dashboard/academic/timetable', 'timetable.view'],
  ['/dashboard/academic/sessions', 'session.create'],
  ['/dashboard/academic/attendance', 'attendance.view'],
  ['/dashboard/academic/students', 'student.view'],
  ['/dashboard/academic/faculty', 'faculty.view'],
  ['/dashboard/academic/exams', 'exams.view'],
  ['/dashboard/academic/fees', 'fees.view'],
  ['/dashboard/academic/admissions', 'admissions.verify'],
  ['/dashboard/academic/leave', 'leave.approve'],
  ['/dashboard/academic/notifications', 'notify.send'],
  ['/dashboard/academic/messaging', 'notify.send'],
  ['/dashboard/academic/report-catalog', 'report.view'],
  ['/dashboard/academic/reports', 'report.view'],
  ['/dashboard/academic/settings', 'settings.edit'],
  ['/dashboard/infrastructure/access/assign', 'access.assign'],
  ['/dashboard/hostel', 'hostel.view'],
  ['/dashboard/hostel/masters', 'hostel.seat.manage'],
  ['/dashboard/hostel/allocations', 'hostel.allocate'],
  ['/dashboard/hostel/reports', 'hostel.report.view'],
  ['/dashboard/hostel/plans', 'hostel.plan.view'],
  ['/dashboard/hostel/plans/manage', 'hostel.plan.manage'],
  ['/dashboard/hostel/plans/purchase', 'hostel.plan.purchase'],
  ['/dashboard/hostel/plans/reports', 'hostel.plan.report.view'],
  ['/dashboard/hostel/guests', 'hostel.guest.manage'],
  ['/dashboard/hostel/temporary-beds', 'hostel.bed.view'],
  ['/dashboard/hostel/temporary-beds/approve', 'hostel.bed.approve'],
  ['/dashboard/kitchen', 'kitchen.view'],
  ['/dashboard/kitchen/members', 'kitchen.member.manage'],
  ['/dashboard/kitchen/menus', 'kitchen.menu.manage'],
  ['/dashboard/kitchen/recipes', 'kitchen.recipe.manage'],
  ['/dashboard/kitchen/masters/ingredients', 'kitchen.ingredient.manage'],
  ['/dashboard/kitchen/stock', 'kitchen.stock.view'],
  ['/dashboard/kitchen/stock/post', 'kitchen.stock.post'],
  ['/dashboard/kitchen/planning', 'kitchen.plan.manage'],
  ['/dashboard/kitchen/planning/approve', 'kitchen.plan.approve'],
  ['/dashboard/kitchen/purchases', 'kitchen.purchase.manage'],
  ['/dashboard/kitchen/purchases/approve', 'kitchen.purchase.approve'],
  ['/dashboard/kitchen/operations/issues', 'kitchen.issue.post'],
  ['/dashboard/kitchen/operations/consumption', 'kitchen.consumption.post'],
  ['/dashboard/kitchen/operations/wastage', 'kitchen.wastage.post'],
  ['/dashboard/kitchen/reports', 'kitchen.report.view'],
  ['/dashboard/kitchen/reports/export', 'kitchen.report.export'],
  ['/dashboard/kitchen/audit', 'kitchen.audit.view'],
  // Accounts — more specific paths first (matching is prefix-based).
  ['/dashboard/accounts/dashboard', 'accounts.dashboard.view'],
  ['/dashboard/accounts/chart', 'accounts.ledger.manage'],
  ['/dashboard/accounts/settings/chart', 'accounts.ledger.manage'],
  ['/dashboard/accounts/vouchers/approve', 'accounts.voucher.approve'],
  ['/dashboard/accounts/vouchers/cancel', 'accounts.voucher.cancel'],
  ['/dashboard/accounts/vouchers/edit', 'accounts.voucher.edit'],
  ['/dashboard/accounts/vouchers', 'accounts.voucher.create'],
  ['/dashboard/accounts/ledger', 'accounts.ledger.manage'],
  ['/dashboard/accounts/vehicles', 'accounts.vehicle-expense.manage'],
  ['/dashboard/accounts/vehicle-expenses/approve', 'accounts.vehicle-expense.approve'],
  ['/dashboard/accounts/vehicle-expenses/cancel', 'accounts.vehicle-expense.cancel'],
  ['/dashboard/accounts/vehicle-expenses/edit', 'accounts.vehicle-expense.edit'],
  ['/dashboard/accounts/vehicle-expenses/entry', 'accounts.vehicle-expense.create'],
  ['/dashboard/accounts/vehicle-expenses/export', 'accounts.vehicle-expense.export'],
  ['/dashboard/accounts/vehicle-expenses/print', 'accounts.vehicle-expense.print'],
  ['/dashboard/accounts/vehicle-expenses', 'accounts.vehicle-expense.view'],
  ['/dashboard/accounts/fuel/approve', 'accounts.fuel.approve'],
  ['/dashboard/accounts/fuel/cancel', 'accounts.fuel.cancel'],
  ['/dashboard/accounts/fuel/edit', 'accounts.fuel.edit'],
  ['/dashboard/accounts/fuel/entry', 'accounts.fuel.create'],
  ['/dashboard/accounts/fuel/export', 'accounts.fuel.export'],
  ['/dashboard/accounts/fuel/print', 'accounts.fuel.print'],
  ['/dashboard/accounts/fuel/list', 'accounts.fuel.view'],
  ['/dashboard/accounts/fuel/manage', 'accounts.fuel.view'],
  ['/dashboard/accounts/fuel-management/manage-fuel', 'accounts.fuel.view'],
  ['/dashboard/accounts/fuel-management/fuel-report', 'accounts.fuel.view'],
  ['/dashboard/accounts/fuel/report', 'accounts.fuel.view'],
  ['/dashboard/accounts/fuel-entry', 'accounts.fuel.view'],
  ['/dashboard/accounts/fuel', 'accounts.fuel.manage'],
  ['/dashboard/accounts/cheques', 'accounts.cheque.reconcile'],
  ['/dashboard/accounts/cheque-management/to-be-cleared', 'accounts.cheque.view'],
  ['/dashboard/accounts/cheque-management/send-for-clearance', 'accounts.cheque.submit'],
  ['/dashboard/accounts/cheque-management/sent-for-clearance', 'accounts.cheque.view'],
  ['/dashboard/accounts/cheque-management/clear', 'accounts.cheque.clear'],
  ['/dashboard/accounts/cheque-management/export', 'accounts.cheque.export'],
  ['/dashboard/stores', 'stores.view'],
  ['/dashboard/stores/items', 'stores.item.manage'],
  ['/dashboard/stores/purchases', 'stores.purchase.manage'],
  ['/dashboard/stores/purchases/approve', 'stores.purchase.approve'],
  ['/dashboard/stores/sales', 'stores.sale.manage'],
  ['/dashboard/stores/outward', 'stores.outward.manage'],
  ['/dashboard/stores/inward', 'stores.inward.manage'],
  ['/dashboard/stores/stock', 'stores.stock.manage'],
  ['/dashboard/stores/reports', 'stores.report.view'],
  ['/dashboard/stores/reports/export', 'stores.report.export'],
  ['/dashboard/student-expenses/cafeteria/entry', 'student-expenses.manage'],
  ['/dashboard/student-expenses/hostel-expenses/entry', 'student-expenses.manage'],
  ['/dashboard/student-expenses/mess-expenses/entry', 'student-expenses.manage'],
  ['/dashboard/student-expenses/deposits', 'student-expenses.deposit'],
  ['/dashboard/student-expenses/paybacks/approve', 'student-expenses.payback.approve'],
  ['/dashboard/student-expenses/paybacks', 'student-expenses.manage'],
  ['/dashboard/student-expenses/mess-attendance', 'student-expenses.attendance'],
  ['/dashboard/student-expenses/categories', 'student-expenses.manage'],
  ['/dashboard/student-expenses/reports/export', 'student-expenses.report.export'],
  ['/dashboard/student-expenses/reports', 'student-expenses.report.view'],
  ['/dashboard/student-expenses/students', 'student-expenses.view'],
  ['/dashboard/student-expenses/cafeteria', 'student-expenses.view'],
  ['/dashboard/student-expenses/hostel-expenses', 'student-expenses.view'],
  ['/dashboard/student-expenses/mess-expenses', 'student-expenses.view'],
  ['/dashboard/student-expenses', 'student-expenses.view'],
  ['/dashboard/accounts/reports/export', 'accounts.report.export'],
  ['/dashboard/accounts/reports', 'accounts.report.view'],
  ['/dashboard/accounts/settings', 'accounts.settings.manage'],
  ['/dashboard/accounts/audit', 'accounts.audit.view'],
  ['/dashboard/accounts', 'accounts.view'],
]

/**
 * Routes behind a plan feature flag. The backend enforces the same flag with
 * gated_feature_flag; this keeps the UI honest so a page is not offered for a
 * feature the tenant did not buy.
 */
// Feature flags gate actions, not whole pages: basic exams remain available
// on the core plan while seating automation / auto-grading need the add-on.
const PATH_FEATURE_FLAGS: Array<[string, string]> = []

export function pathFeatureFlagAllowed(path: string, flags: Record<string, boolean> | undefined): boolean {
  if (!flags || Object.keys(flags).length === 0) return true
  const hit = PATH_FEATURE_FLAGS.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`))
  return !hit || flags[hit[1]] !== false
}

export function pathCapabilityAllowed(path: string, denied: string[] | undefined): boolean {
  if (!denied || denied.length === 0) return true
  const hit = PATH_CAPABILITIES.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`))
  return !hit || !denied.includes(hit[1])
}

/**
 * True when the tenant owns the module that owns this route. An empty module
 * list means the context endpoint has not loaded yet — fail open so the app
 * stays usable, matching the sidebar's behaviour.
 */
export function pathModuleAllowed(path: string, modules: string[] | undefined): boolean {
  if (!modules || modules.length === 0) return true
  const required = moduleForPath(path)
  return !required || modules.includes(required)
}

/** True when the route is allowed, or has no explicit function switch. */
export function pathFeatureAllowed(path: string, surfaces: Surface[] | undefined): boolean {
  if (!surfaces) return true
  const hit = PATH_FUNCTIONS.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`))
  if (!hit) return true
  const [, clientCode, functionCode] = hit
  const surface = surfaces.find((s) => s.code === clientCode)
  if (!surface || !surface.enabled) return false
  const fn = surface.functions.find((f) => f.code === functionCode)
  return fn ? fn.enabled : true
}
