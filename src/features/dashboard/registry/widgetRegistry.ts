import type { WidgetDefinition } from './types'

/** Central typed widget registry — module + permission gates, zero role checks. */
export const WIDGET_REGISTRY: readonly WidgetDefinition[] = [
  { id: 'admissions.summary_kpis', module: 'admissions', zone: 'kpis', anyOfPerms: ['admission:view'], defaultSpan: 4, priority: 10, scopeAware: true, label: 'Admissions' },
  { id: 'fees.collection_snapshot', module: 'fees', zone: 'kpis', anyOfPerms: ['fee:view', 'fee:collect'], defaultSpan: 4, priority: 20, scopeAware: true, label: 'Fee collection' },
  { id: 'students.total', module: 'attendance_core', zone: 'kpis', anyOfPerms: ['student:view'], defaultSpan: 4, priority: 30, scopeAware: true, label: 'Students' },
  { id: 'faculty.total', module: 'admin_console', zone: 'kpis', anyOfPerms: ['faculty:view', 'employee:view'], defaultSpan: 4, priority: 40, scopeAware: true, label: 'Faculty' },
  { id: 'attendance.summary', module: 'attendance_core', zone: 'kpis', anyOfPerms: ['attendance:view', 'report:view'], defaultSpan: 4, priority: 50, scopeAware: true, label: 'Attendance' },
  { id: 'accounts.overview', module: 'accounts', zone: 'worklists', anyOfPerms: ['accounts:view'], defaultSpan: 6, priority: 60, scopeAware: true, label: 'Accounts' },
  { id: 'access.summary', module: 'admin_console', zone: 'worklists', anyOfPerms: ['role:manage', 'access:assign'], defaultSpan: 6, priority: 70, scopeAware: false, label: 'Roles & Access' },
] as const

export function visibleWidgetIds(permissions: readonly string[], modules: readonly string[]): string[] {
  const p = new Set(permissions)
  const m = new Set(modules)
  return WIDGET_REGISTRY.filter((w) =>
    m.has(w.module) &&
    (!w.requiredPerms || w.requiredPerms.every((x) => p.has(x))) &&
    (!w.anyOfPerms || w.anyOfPerms.some((x) => p.has(x))),
  ).map((w) => w.id)
}
