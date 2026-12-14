import type { InstitutionAdmin } from '../api/accessApi'

/** HOD/Dean without a department is institution-scoped by decision. */
export function adminScopeLabel(admin: Pick<InstitutionAdmin, 'scope' | 'department_id'>): string {
  if (admin.scope === 'DEPARTMENT' && admin.department_id) return `Department: ${admin.department_id}`
  return 'Institution'
}

export function isActiveAdmin(admin: Pick<InstitutionAdmin, 'status'>): boolean {
  return admin.status === 'ACTIVE'
}
