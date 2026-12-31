import apiClient from '@config/apiClient'
import type {
  PermissionCatalogResponse,
  RoleTemplateListResponse,
  InstitutionRole,
  RoleAssignment,
  AssignableUser,
  EffectiveAccess,
  AuditLogEntry,
} from '../types'

export const accessApi = {
  listRoles: async (): Promise<InstitutionRole[]> => {
    const res = await apiClient.get('/api/v1/access/roles')
    return res.data?.roles ?? res.data ?? []
  },
  createRole: async (body: Record<string, unknown>): Promise<InstitutionRole> => {
    const res = await apiClient.post('/api/v1/access/roles', body)
    return res.data
  },
  updateRole: async (roleKey: string, body: Record<string, unknown>): Promise<InstitutionRole> => {
    const res = await apiClient.put(`/api/v1/access/roles/${roleKey}`, body)
    return res.data
  },
  deleteRole: async (roleKey: string): Promise<void> => {
    await apiClient.delete(`/api/v1/access/roles/${roleKey}`)
  },
  cloneRole: async (roleKey: string, body: Record<string, unknown>): Promise<InstitutionRole> => {
    const res = await apiClient.post(`/api/v1/access/roles/${roleKey}/clone`, body)
    return res.data
  },
  resetRole: async (roleKey: string): Promise<InstitutionRole> => {
    const res = await apiClient.post(`/api/v1/access/roles/${roleKey}/reset-default`)
    return res.data
  },
  saveCapabilities: async (roleKey: string, capabilities: string[]): Promise<void> => {
    await apiClient.put(`/api/v1/access/roles/${roleKey}/capabilities`, { capabilities })
  },
  getPermissionCatalog: async (): Promise<PermissionCatalogResponse> => {
    const res = await apiClient.get('/api/v1/access/permission-catalog')
    return res.data
  },
  getRoleTemplates: async (): Promise<RoleTemplateListResponse> => {
    const res = await apiClient.get('/api/v1/access/role-templates')
    return res.data
  },
  listAssignments: async (params?: Record<string, unknown>): Promise<RoleAssignment[]> => {
    const res = await apiClient.get('/api/v1/access/assignments', { params })
    return res.data?.assignments ?? res.data ?? []
  },
  createAssignment: async (body: Record<string, unknown>): Promise<RoleAssignment> => {
    const res = await apiClient.post('/api/v1/access/assignments', body)
    return res.data
  },
  deleteAssignment: async (id: string): Promise<void> => {
    await apiClient.delete(`/api/v1/access/assignments/${id}`)
  },
  listUsers: async (params?: Record<string, unknown>): Promise<AssignableUser[]> => {
    const res = await apiClient.get('/api/v1/access/users', { params })
    return res.data?.users ?? res.data ?? []
  },
  provision: async (body: Record<string, unknown>): Promise<unknown> => {
    const res = await apiClient.post('/api/v1/access/staff-credentials', body)
    return res.data
  },
  deactivateUser: async (userId: string): Promise<void> => {
    await apiClient.post(`/api/v1/access/users/${userId}/deactivate`)
  },
  resetPassword: async (userId: string): Promise<{ temp_password?: string }> => {
    const res = await apiClient.post(`/api/v1/access/users/${userId}/reset-password`)
    return res.data
  },
  getEffectiveAccess: async (userId: string): Promise<EffectiveAccess> => {
    const res = await apiClient.get('/api/v1/access/effective-access', { params: { user_id: userId } })
    return res.data
  },
  getAuditLog: async (params?: Record<string, unknown>): Promise<AuditLogEntry[]> => {
    const res = await apiClient.get('/api/v1/access/audit-log', { params })
    return res.data?.events ?? res.data ?? []
  },
  listHostels: async (): Promise<{ id: string; name: string }[]> => {
    const res = await apiClient.get('/api/v1/access/hostels')
    return res.data ?? []
  },
  listStockLocations: async (): Promise<{ id: string; name: string }[]> => {
    const res = await apiClient.get('/api/v1/access/stock-locations')
    return res.data ?? []
  },
}
