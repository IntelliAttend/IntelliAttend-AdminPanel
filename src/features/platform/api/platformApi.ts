/** Super Admin platform operations — tenant identity/entitlements only, never tenant records. */
import apiClient from '@config/apiClient'

const BASE = '/api/v1/platform'

export interface PlatformInstitution {
  id: string
  slug: string
  name: string
  timezone: string
  status: string
  plan_code: string | null
  module_count: number
  address: string
}

export interface PlatformSupportSession {
  id: string
  institution_id: string
  status: string
  reason: string
  requested_by: string
  approved_by: string | null
  expires_at: string | null
  created_at: string | null
}

export interface PlatformInstitutionDetail extends PlatformInstitution {
  isolation_mode: string
  created_at: string | null
  modules: Array<{
    module_code: string
    enabled: boolean
    plan_code: string | null
    expires_at: string | null
  }>
  domains: string[]
}

export interface PlatformCatalogItem {
  code: string
  name: string
  description?: string
  status: string
  requires?: string[]
  clients?: string[]
}

export interface PlatformClient {
  code: string
  name: string
  implies: string | null
  enabled: boolean
  priority: number
  status: string
  scopes: string[]
  has_credential: boolean
  modules_serving: string[]
}

export interface PlatformFunction {
  code: string
  label: string
  module: string
  enabled: boolean
}

export interface PlatformAudit {
  id: string
  actor: string
  tenant: string | null
  action: string
  reason?: string | null
  detail: Record<string, unknown>
  at: string | null
}

export interface CapabilityMatrix {
  institution_id: string
  template: string
  personas: string[]
  matrix: Record<string, Record<string, boolean>>
}

export const platformKeys = {
  institutions: ['platform', 'institutions'] as const,
  catalog: ['platform', 'catalog'] as const,
  audit: ['platform', 'audit'] as const,
  clients: ['platform', 'clients'] as const,
  matrix: ['platform', 'matrix'] as const,
}

export const listInstitutions = async (): Promise<PlatformInstitution[]> =>
  (await apiClient.get(`${BASE}/institutions`)).data

export const getInstitution = async (id: string): Promise<PlatformInstitutionDetail> =>
  (await apiClient.get(`${BASE}/institutions/${encodeURIComponent(id)}`)).data

export const getCatalog = async (): Promise<PlatformCatalogItem[]> =>
  (await apiClient.get(`${BASE}/catalog`)).data

export const createInstitution = async (payload: {
  name: string; slug: string; timezone: string; plan: string; reason: string
}): Promise<PlatformInstitution> => (await apiClient.post(`${BASE}/institutions`, payload)).data

export const setInstitutionStatus = async (
  id: string, status: 'active' | 'suspended' | 'archived', reason: string,
): Promise<{ id: string; status: string }> =>
  (await apiClient.post(`${BASE}/institutions/${encodeURIComponent(id)}/status`, { status, reason })).data

export const setModule = async (
  id: string, moduleCode: string, enabled: boolean, reason: string,
): Promise<{ module_code: string; enabled: boolean }> =>
  (await apiClient.post(`${BASE}/institutions/${encodeURIComponent(id)}/modules`, {
    module_code: moduleCode, enabled, reason,
  })).data

export const listClients = async (id: string): Promise<PlatformClient[]> =>
  (await apiClient.get(`${BASE}/institutions/${encodeURIComponent(id)}/clients`)).data

export const listFunctions = async (id: string, clientCode: string): Promise<PlatformFunction[]> =>
  (await apiClient.get(`${BASE}/institutions/${encodeURIComponent(id)}/clients/${encodeURIComponent(clientCode)}/functions`)).data

export const setClient = async (
  id: string, clientCode: string, enabled: boolean | null, reason: string,
): Promise<{ institution_id: string; client_code: string; enabled: boolean; priority: number }> =>
  (await apiClient.post(`${BASE}/institutions/${encodeURIComponent(id)}/clients`, {
    client_code: clientCode, enabled, reason,
  })).data

export const getMatrix = async (id: string): Promise<CapabilityMatrix> =>
  (await apiClient.get(`${BASE}/institutions/${encodeURIComponent(id)}/capabilities`)).data

export const setCapability = async (
  id: string, persona: string, capability: string, allowed: boolean, reason: string,
): Promise<{ persona: string; capability: string; allowed: boolean }> =>
  (await apiClient.post(`${BASE}/institutions/${encodeURIComponent(id)}/capabilities`, {
    persona, capability, allowed, reason,
  })).data

export const listAudit = async (limit = 50): Promise<PlatformAudit[]> =>
  (await apiClient.get(`${BASE}/audit`, { params: { limit } })).data

export const listSupportSessions = async (): Promise<PlatformSupportSession[]> =>
  (await apiClient.get(`${BASE}/support-sessions`)).data

export const rotateClientSecret = async (
  id: string, clientCode: string, reason: string,
): Promise<{ client_code: string; secret: string }> =>
  (await apiClient.post(`${BASE}/institutions/${encodeURIComponent(id)}/clients/${encodeURIComponent(clientCode)}/rotate-secret`, { reason })).data

export const setClientScopes = async (
  id: string, clientCode: string, scopes: string[], reason: string,
): Promise<{ scopes: string[] }> =>
  (await apiClient.put(`${BASE}/institutions/${encodeURIComponent(id)}/clients/${encodeURIComponent(clientCode)}/scopes`, { scopes, reason })).data

export const revokeClient = async (
  id: string, clientCode: string, reason: string,
): Promise<{ status: string }> =>
  (await apiClient.post(`${BASE}/institutions/${encodeURIComponent(id)}/clients/${encodeURIComponent(clientCode)}/revoke`, { reason })).data
