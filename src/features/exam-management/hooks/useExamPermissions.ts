/**
 * Resolved examination-management permissions.
 *
 * The authoritative source is /api/v1/me/context (the server resolves the
 * institution-defined exam_cell role). The legacy store list is merged in so
 * the UI still works before the context request resolves, and for built-in
 * roles whose static map already carries the permission.
 */
import { useMemo } from 'react'
import { useMeContext } from '@hooks/useMeContext'
import { useAuthStore } from '@store/authStore'
import { Permission, type PermissionValue, hasAnyPermission } from '@shared/lib/rbac'

/** Any of these means "Exam Branch": templates, papers, assignments, review. */
export const EXAM_BRANCH_PERMISSIONS: PermissionValue[] = [
  Permission.EXAM_TEMPLATE_MANAGE,
  Permission.EXAM_PAPER_MANAGE,
  Permission.EXAM_PAPER_ASSIGN,
  Permission.EXAM_PAPER_REVIEW,
]

export interface ExamPermissions {
  loading: boolean
  isBranch: boolean
  canManageTemplates: boolean
  canManagePapers: boolean
  canAssign: boolean
  canReview: boolean
  canContribute: boolean
}

export function useExamPermissions(): ExamPermissions {
  const { data, isLoading } = useMeContext()
  const storePermissions = useAuthStore((s) => s.permissions)

  return useMemo(() => {
    const resolved = data?.permissions ?? []
    const merged = Array.from(new Set([...resolved, ...storePermissions]))
    return {
      loading: isLoading && resolved.length === 0,
      isBranch: hasAnyPermission(merged, EXAM_BRANCH_PERMISSIONS),
      canManageTemplates: merged.includes(Permission.EXAM_TEMPLATE_MANAGE),
      canManagePapers: merged.includes(Permission.EXAM_PAPER_MANAGE),
      canAssign: merged.includes(Permission.EXAM_PAPER_ASSIGN),
      canReview: merged.includes(Permission.EXAM_PAPER_REVIEW),
      canContribute: merged.includes(Permission.EXAM_PAPER_CONTRIBUTE),
    }
  }, [data, storePermissions, isLoading])
}
