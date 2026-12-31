import apiClient from '@config/apiClient'
import type {
  PermissionCatalogResponse,
  RoleTemplateListResponse,
  InstitutionRole,
  AccessAssignment,
  AccessUser,
  EffectiveAccessResponse,
  AuditLogResponseItem,
  SaveRoleRequest,
  CreateAccessAssignmentRequest,
  ProvisionStaffResponse,
  ResetPasswordResponse,
} from '../types'

export const formatAccessError = (err: unknown): string => {
  const anyErr = err as { response?: { data?: { detail?: unknown } }; message?: string }
  const detail = anyErr?.response?.data?.detail
  const code = typeof detail === 'object' && detail !== null ? (detail as { error_code?: string }).error_code : undefined
  const map: Record<string, string> = {
    INSUFFICIENT_PRIVILEGES: 'You do not have permission to perform this action.',
    INVALID_RANK: 'Rank exceeds your authority ceiling.',
    SCOPE_VIOLATION: 'Mixed scopes are not allowed for this assignment.',
    LAST_ADMIN_LOCKOUT: 'Cannot remove the last institution administrator.',
    SYSTEM_ROLE_LOCKED: 'System roles cannot be modified.',
    ROLE_HAS_HOLDERS: 'Unassign all users before deleting this role.',
    EMAIL_EXISTS: 'A user with this email already exists.',
    SHARED_ACCOUNT: 'This Firebase account is shared across institutions.',
  }
  if (code && map[code]) return map[code]
  if (typeof detail === 'string') return detail
  return anyErr?.message ?? 'Request failed'
}

export const accessApi = {
  listRoles: async (): Promise<InstitutionRole[]> => {
    const res = await apiClient.get('/api/v1/access/roles')
    return (res.data ?? []) as InstitutionRole[]
  },
  createRole: async (body: SaveRoleRequest): Promise<InstitutionRole> => {
    const res = await apiClient.post('/api/v1/access/roles', body)
    return res.data as InstitutionRole
  },
  updateRole: async (roleKey: string, body: SaveRoleRequest): Promise<InstitutionRole> => {
    const res = await apiClient.put(`/api/v1/access/roles/${roleKey}`, body)
    return res.data as InstitutionRole
  },
  deleteRole: async (roleKey: string): Promise<void> => {
    await apiClient.delete(`/api/v1/access/roles/${roleKey}`)
  },
  cloneRole: async (roleKey: string, body: { new_role_key: string; new_name?: string }): Promise<InstitutionRole> => {
    const res = await apiClient.post(`/api/v1/access/roles/${roleKey}/clone`, body)
    return res.data as InstitutionRole
  },
  resetRole: async (roleKey: string): Promise<InstitutionRole> => {
    const res = await apiClient.post(`/api/v1/access/roles/${roleKey}/reset-default`)
    return res.data as InstitutionRole
  },
  saveCapabilities: async (roleKey: string, capabilities: Record<string, boolean>): Promise<void> => {
    await apiClient.put(`/api/v1/access/roles/${roleKey}/capabilities`, { capabilities })
  },
  getPermissionCatalog: async (): Promise<PermissionCatalogResponse> => {
    const res = await apiClient.get('/api/v1/access/permission-catalog')
    return res.data as PermissionCatalogResponse
  },
  getRoleTemplates: async (): Promise<RoleTemplateListResponse> => {
    const res = await apiClient.get('/api/v1/access/role-templates')
    return res.data as RoleTemplateListResponse
  },
  listAssignments: async (params?: Record<string, unknown>): Promise<AccessAssignment[]> => {
    const res = await apiClient.get('/api/v1/access/assignments', { params })
    return (res.data ?? []) as AccessAssignment[]
  },
  createAssignment: async (body: CreateAccessAssignmentRequest): Promise<AccessAssignment> => {
    const res = await apiClient.post('/api/v1/access/assignments', body)
    return res.data as AccessAssignment
  },
  deleteAssignment: async (id: string): Promise<void> => {
    await apiClient.delete(`/api/v1/access/assignments/${id}`)
  },
  listUsers: async (params?: Record<string, unknown>): Promise<AccessUser[]> => {
    const res = await apiClient.get('/api/v1/access/users', { params })
    return (res.data ?? []) as AccessUser[]
  },
  provision: async (body: { email: string; name: string; role_key: string; campus_ids: string[]; confirm_high_privilege: boolean }): Promise<ProvisionStaffResponse> => {
    const res = await apiClient.post('/api/v1/access/staff-credentials', body)
    return res.data as ProvisionStaffResponse
  },
  deactivateUser: async (userId: string): Promise<void> => {
    await apiClient.post(`/api/v1/access/users/${userId}/deactivate`)
  },
  resetPassword: async (userId: string): Promise<ResetPasswordResponse> => {
    const res = await apiClient.post(`/api/v1/access/users/${userId}/reset-password`)
    return res.data as ResetPasswordResponse
  },
  getEffectiveAccess: async (userId: string): Promise<EffectiveAccessResponse> => {
    const res = await apiClient.get('/api/v1/access/effective-access', { params: { user_id: userId } })
    return res.data as EffectiveAccessResponse
  },
  getAuditLog: async (params?: Record<string, unknown>): Promise<AuditLogResponseItem[]> => {
    const res = await apiClient.get('/api/v1/access/audit-log', { params })
    return (res.data ?? []) as AuditLogResponseItem[]
  },
  listHostels: async (): Promise<{ id: string; name: string }[]> => {
    const res = await apiClient.get('/api/v1/access/hostels')
    return (res.data ?? []) as { id: string; name: string }[]
  },
  listStockLocations: async (): Promise<{ id: string; name: string }[]> => {
    const res = await apiClient.get('/api/v1/access/stock-locations')
    return (res.data ?? []) as { id: string; name: string }[]
  },
}
