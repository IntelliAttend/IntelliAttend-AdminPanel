/** Stage 5 — explicit ID Card Institution Admin access management. */
import apiClient from '@config/apiClient'

const PLATFORM = '/api/v1/platform/id-cards/access'
const TENANT = '/api/v1/id-cards/access'

export interface AdminUser {
  id: string
  email: string
  name: string
  role: string
  department_id: string | null
}

export interface InstitutionAdmin {
  id: string
  institution_id: string
  user_id: string
  scope: 'INSTITUTION' | 'DEPARTMENT'
  department_id: string | null
  designation: string | null
  status: string
  granted_by: string
  reason: string
  granted_at: string | null
  revoked_at: string | null
}

export interface UserCapabilities {
  user_id: string
  capabilities: string[]
  overrides: Record<string, 'GRANT' | 'DENY'>
}

export const listAccessAdmins = async (institutionId: string): Promise<InstitutionAdmin[]> =>
  (await apiClient.get(`${PLATFORM}/admins`, { params: { institution_id: institutionId } })).data

export const listAccessCandidates = async (institutionId: string): Promise<AdminUser[]> =>
  (await apiClient.get(`${PLATFORM}/users`, { params: { institution_id: institutionId } })).data

export const grantAccessAdmin = async (payload: {
  institution_id: string
  user_id: string
  scope: 'INSTITUTION' | 'DEPARTMENT'
  department_id?: string | null
  designation?: string | null
  reason: string
}): Promise<InstitutionAdmin> => (await apiClient.post(`${PLATFORM}/admins`, payload)).data

export const revokeAccessAdmin = async (id: string, reason: string): Promise<InstitutionAdmin> =>
  (await apiClient.post(`${PLATFORM}/admins/${encodeURIComponent(id)}/revoke`, { reason })).data

export const listTenantAdmins = async (): Promise<InstitutionAdmin[]> =>
  (await apiClient.get(`${TENANT}/admins`)).data

export const listUserCapabilities = async (userId: string): Promise<UserCapabilities> =>
  (await apiClient.get(`${TENANT}/capabilities`, { params: { user_id: userId } })).data

export const delegateCapability = async (payload: {
  user_id: string
  capability: string
  allowed: boolean
  reason: string
}): Promise<{ capability: string; allowed: boolean }> =>
  (await apiClient.put(`${TENANT}/delegate`, payload)).data
