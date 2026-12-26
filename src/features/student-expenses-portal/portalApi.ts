/** Portal user provisioning API (Super Admin / tenant admin). */
import apiClient from '@config/apiClient'

const ROOT = '/api/v1/student-expenses/portal'

export interface PortalUser {
  id: string
  email: string
  name: string
  role: string
  persona?: string | null
  is_portal_admin: boolean
  is_active: boolean
  auth_status?: string | null
  created_at?: string | null
  updated_at?: string | null
}

async function get<T>(path: string, params?: Record<string, string | undefined>): Promise<T> {
  const search = new URLSearchParams()
  Object.entries(params ?? {}).forEach(([k, v]) => { if (v) search.set(k, v) })
  const q = search.toString()
  const { data } = await apiClient.get<T>(`${ROOT}${path}${q ? `?${q}` : ''}`)
  return data
}

async function post<T>(path: string, body: unknown): Promise<T> {
  const { data } = await apiClient.post<T>(`${ROOT}${path}`, body)
  return data
}

export const portalUsersApi = {
  list: (institutionId?: string) => get<{ items: PortalUser[]; total: number }>('/users', { institution_id: institutionId }),
  create: (body: { name: string; email: string; institution_id?: string }) =>
    post<PortalUser & { invite_link?: string | null }>('/users', body),
  activate: (id: string, institutionId?: string) => post<PortalUser>(`/users/${id}/activate`, { institution_id: institutionId }),
  deactivate: (id: string, institutionId?: string) => post<PortalUser>(`/users/${id}/deactivate`, { institution_id: institutionId }),
  resetLink: (id: string, institutionId?: string) =>
    post<{ user_id: string; email: string; reset_link: string }>(`/users/${id}/reset-link`, { institution_id: institutionId }),
}
