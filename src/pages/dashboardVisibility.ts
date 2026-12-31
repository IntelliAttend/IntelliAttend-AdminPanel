/** Pure permission-driven dashboard widget visibility (fail closed). */
export function dashboardVisibility(permissions: string[], modules: string[]) {
  const perms = new Set(permissions)
  const mods = new Set(modules)
  const can = (p: string) => perms.has(p)
  const hasModule = (m: string) => mods.has(m)
  return {
    setupKeys: [
      ...(can('academic:manage') || can('config:update') ? (['campus', 'course', 'section'] as const) : []),
      ...(hasModule('fees') && (can('fee:create') || can('fee:manage') || can('config:update')) ? (['fee'] as const) : []),
    ],
    totalStudents: can('student:view'),
    totalFaculty: can('faculty:view') || can('employee:view'),
    attendance: hasModule('attendance_core') && (can('attendance:view') || can('report:view')),
    feeCollection: hasModule('fees') && (can('fee:view') || can('fee:collect')),
    sectionsSessions: (hasModule('attendance_core') || hasModule('admin_console')) &&
      (can('academic:view') || can('session:view') || can('student:view')),
  }
}
