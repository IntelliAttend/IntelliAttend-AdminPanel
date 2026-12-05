/** Super Admin platform operations — tenant identity/entitlements only, never tenant records. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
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

export interface Dashboard {
  live_tenants: number;
  suspended: number;
  archived: number;
  modules_shipping: number;
  boards_online: number;
  boards_total: number;
  attention: Array<{ tenant: string | null; kind: string; text: string }>;
  boards_dark: number;
  users_total: number;
  users_by_role: Record<string, number>;
  sessions_today: number;
  expiring: Array<{ tenant: string; module: string; expires_at: string | null }>;
  recent_activity: Array<{ id: string; actor: string; action: string; tenant: string | null; at: string | null }>;
}

export interface InstitutionSummary {
  id: string; slug: string; name: string; timezone: string; status: string;
  plan_code: string | null; module_count: number; user_count: number; board_count: number;
  users_by_role: Record<string, number>; sessions_today: number;
  boards_total: number; boards_online: number;
  address: string;
}

export interface InstitutionDetail extends InstitutionSummary {
  isolation_mode: string; created_at: string | null;
  modules: Array<{ module_code: string; enabled: boolean; plan_code: string | null; expires_at: string | null }>;
  domains: string[];
}

export interface CatalogEntry {
  module_code: string; status: string; requires: string[]; clients: string[];
  summary: string; tenants_live: number;
}

export interface AuditRow {
  id: string; actor: string; tenant: string | null; action: string;
  detail: Record<string, unknown>; at: string | null;
}

export function usePlatformDashboard() {
  return useQuery<Dashboard>({
    queryKey: ['platform', 'dashboard'],
    queryFn: async () => (await apiClient.get('/api/v1/platform/dashboard')).data,
  });
}

export function usePlatformInstitutions(q = '', status = '') {
  return useQuery<InstitutionSummary[]>({
    queryKey: ['platform', 'institutions', q, status],
    queryFn: async () => (await apiClient.get('/api/v1/platform/institutions', { params: { q, status } })).data,
  });
}

export function usePlatformInstitution(id: string) {
  return useQuery<InstitutionDetail>({
    queryKey: ['platform', 'institutions', id],
    queryFn: async () => (await apiClient.get(`/api/v1/platform/institutions/${id}`)).data,
    enabled: !!id,
  });
}

export function useCatalog() {
  return useQuery<CatalogEntry[]>({
    queryKey: ['platform', 'catalog'],
    queryFn: async () => (await apiClient.get('/api/v1/platform/catalog')).data,
  });
}

export function useAudit(tenant = '') {
  return useQuery<AuditRow[]>({
    queryKey: ['platform', 'audit', tenant],
    queryFn: async () => (await apiClient.get('/api/v1/platform/audit', { params: { institution_id: tenant, limit: 100 } })).data,
  });
}

export function useSetModule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; module_code: string; enabled: boolean; with_dependencies?: boolean }) =>
      (await apiClient.post(`/api/v1/platform/institutions/${v.id}/modules`, { module_code: v.module_code, enabled: v.enabled, with_dependencies: v.with_dependencies ?? false })).data,
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ['platform', 'institutions', v.id] });
      qc.invalidateQueries({ queryKey: ['platform', 'capabilities', v.id] });
      qc.invalidateQueries({ queryKey: ['platform', 'dashboard'] });
      qc.invalidateQueries({ queryKey: ['platform', 'catalog'] });
    },
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; name: string; timezone: string }) =>
      (await apiClient.post(`/api/v1/platform/institutions/${v.id}/profile`, { name: v.name, timezone: v.timezone })).data,
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ['platform', 'institutions', v.id] });
      qc.invalidateQueries({ queryKey: ['platform', 'institutions'] });
    },
  });
}

export function useSetStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; status: string }) =>
      (await apiClient.post(`/api/v1/platform/institutions/${v.id}/status`, { status: v.status })).data,
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ['platform', 'institutions', v.id] });
      qc.invalidateQueries({ queryKey: ['platform', 'institutions'] });
      qc.invalidateQueries({ queryKey: ['platform', 'dashboard'] });
    },
  });
}

export function useCreateInstitution() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { name: string; slug: string; timezone: string; plan: string }) =>
      (await apiClient.post('/api/v1/platform/institutions', v)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['platform', 'institutions'] });
      qc.invalidateQueries({ queryKey: ['platform', 'dashboard'] });
    },
  });
}

export function useOpenSupport() {
  return useMutation({
    mutationFn: async (v: { institution_id: string; reason: string }) =>
      (await apiClient.post('/api/v1/platform/support-sessions', v)).data,
  });
}

export interface TenantUser { id: string; email: string; name: string; role: string; status: string | null }

export function useTenantUsers(id: string, role = '') {
  return useQuery<TenantUser[]>({
    queryKey: ['platform', 'users', id, role],
    queryFn: async () => (await apiClient.get(`/api/v1/platform/institutions/${id}/users`, { params: { limit: 100, role } })).data,
    enabled: !!id,
  });
}

export function useSupportList() {
  return useQuery<AuditRow[]>({
    queryKey: ['platform', 'support'],
    queryFn: async () => (await apiClient.get('/api/v1/platform/support-sessions')).data,
  });
}

export interface ClientSurface {
  code: string;
  name: string;
  implies: string | null;
  enabled: boolean;
  priority: number;
  modules_serving: string[];
}

export function useClients(id: string) {
  return useQuery<ClientSurface[]>({
    queryKey: ['platform', 'clients', id],
    queryFn: async () => (await apiClient.get(`/api/v1/platform/institutions/${id}/clients`)).data,
    enabled: !!id,
  });
}

export function useSetClient() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; client_code: string; enabled?: boolean; priority?: number }) =>
      (await apiClient.post(`/api/v1/platform/institutions/${v.id}/clients`, v)).data,
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ['platform', 'clients', v.id] });
    },
  });
}

export interface SurfaceFunction { code: string; label: string; module: string; enabled: boolean }

export function useSurfaceFunctions(id: string, clientCode: string | null) {
  return useQuery<SurfaceFunction[]>({
    queryKey: ['platform', 'functions', id, clientCode],
    queryFn: async () => (await apiClient.get(`/api/v1/platform/institutions/${id}/clients/${clientCode}/functions`)).data,
    enabled: !!id && !!clientCode,
  });
}

export interface PersonaMatrix {
  institution_id: string;
  template: string;
  personas: string[];
  matrix: Record<string, Record<string, boolean>>;
}

export function usePersonaMatrix(id: string) {
  return useQuery<PersonaMatrix>({
    queryKey: ['platform', 'capabilities', id],
    queryFn: async () => (await apiClient.get(`/api/v1/platform/institutions/${id}/capabilities`)).data,
    enabled: !!id,
  });
}

export function useSetCapability() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; persona: string; capability: string; allowed: boolean }) =>
      (await apiClient.post(`/api/v1/platform/institutions/${v.id}/capabilities`, { persona: v.persona, capability: v.capability, allowed: v.allowed })).data,
    onSuccess: (_, v) => {
      qc.invalidateQueries({ queryKey: ['platform', 'capabilities', v.id] });
    },
  });
}
