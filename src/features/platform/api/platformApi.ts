import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import apiClient from '@config/apiClient';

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

export interface CommunicationChannelStatus {
  enabled: boolean;
  quota_resource: string | null;
  limit: number | null;
  used_this_month: number;
}

export interface CommunicationSettingsResponse {
  channels: Record<string, CommunicationChannelStatus>;
  settings: {
    channels: Record<string, boolean>;
    quotas: Record<string, number | null>;
  };
}

export function useCommunicationSettings(id: string) {
  return useQuery<CommunicationSettingsResponse>({
    queryKey: ['platform', 'communication-settings', id],
    queryFn: async () => (await apiClient.get(`/api/v1/platform/institutions/${id}/communication-settings`)).data,
    enabled: !!id,
  });
}

export function useSetCommunicationSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: {
      id: string;
      channels: Record<string, boolean>;
      quotas: Record<string, number | null>;
    }) =>
      (await apiClient.post(`/api/v1/platform/institutions/${v.id}/communication-settings`, {
        channels: v.channels,
        quotas: v.quotas,
      })).data,
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ['platform', 'communication-settings', v.id] });
    },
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
