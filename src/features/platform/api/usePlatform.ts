/** Platform operator hooks. Every call is guarded server-side by super_admin. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'

const BASE = '/api/v1/platform'

export const usePlatformDashboard = () =>
  useQuery<any>({
    queryKey: ['platform', 'dashboard'],
    queryFn: async () => (await apiClient.get(`${BASE}/dashboard`)).data,
  })

export const usePlatformInstitutions = (q = '', status = '') =>
  useQuery<any>({
    queryKey: ['platform', 'institutions', q, status],
    queryFn: async () =>
      (await apiClient.get(`${BASE}/institutions`, { params: { q, status } })).data,
  })

export const usePlatformInstitution = (id: string | null) =>
  useQuery<any>({
    queryKey: ['platform', 'institution', id],
    queryFn: async () => (await apiClient.get(`${BASE}/institutions/${id}`)).data,
    enabled: !!id,
  })

export const usePlatformCatalog = () =>
  useQuery<any>({
    queryKey: ['platform', 'catalog'],
    queryFn: async () => (await apiClient.get(`${BASE}/catalog`)).data,
  })

export const usePlatformTemplates = () =>
  useQuery<any>({
    queryKey: ['platform', 'templates'],
    queryFn: async () => (await apiClient.get(`${BASE}/templates`)).data,
  })

export const usePlatformPermissions = () =>
  useQuery<{ permissions: string[]; by_module: Record<string, string[]> }>({
    queryKey: ['platform', 'permissions'],
    queryFn: async () => (await apiClient.get(`${BASE}/permissions`)).data,
  })

export const usePlatformCapabilities = () =>
  useQuery<any>({
    queryKey: ['platform', 'capabilities'],
    queryFn: async () => (await apiClient.get(`${BASE}/capabilities`)).data,
  })

export const usePlatformAudit = (institutionId = '', limit = 50) =>
  useQuery<any>({
    queryKey: ['platform', 'audit', institutionId, limit],
    queryFn: async () =>
      (await apiClient.get(`${BASE}/audit`, { params: { institution_id: institutionId, limit } })).data,
  })

export const usePlatformSupport = (limit = 20) =>
  useQuery<any>({
    queryKey: ['platform', 'support'],
    queryFn: async () => (await apiClient.get(`${BASE}/support-sessions`, { params: { limit } })).data,
  })

export const usePlatformClients = (id: string | null) =>
  useQuery<any>({
    queryKey: ['platform', 'clients', id],
    queryFn: async () => (await apiClient.get(`${BASE}/institutions/${id}/clients`)).data,
    enabled: !!id,
  })

export const usePlatformMatrix = (id: string | null, template = 'departmental') =>
  useQuery<any>({
    queryKey: ['platform', 'matrix', id, template],
    queryFn: async () =>
      (await apiClient.get(`${BASE}/institutions/${id}/capabilities`, { params: { template } })).data,
    enabled: !!id,
  })

function usePlatformMutation<T extends Record<string, unknown>>(url: string | ((v: T) => string)) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (values: T) => {
      const path = typeof url === 'function' ? url(values) : url
      // Most platform mutation schemas require an auditable `reason`. Supply a
      // safe default so a UI action never fails 422 on a missing reason (G-15).
      const body = 'reason' in values ? values : { ...values, reason: 'Super Admin action via Platform Console' }
      return (await apiClient.post(path, body)).data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['platform'] })
      void qc.invalidateQueries({ queryKey: ['me', 'context'] })
    },
  })
}

export const useSetModule = (id: string) =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/institutions/${id}/modules`)

export const useSetClient = (id: string) =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/institutions/${id}/clients`)

export const useSetCapability = (id: string) =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/institutions/${id}/capabilities`)

export const useSetStatus = (id: string) =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/institutions/${id}/status`)

export const useUpdatePlatformProfile = (id: string) =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/institutions/${id}/profile`)

export const useCreateInstitution = () =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/institutions`)

export const useOpenSupport = () =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/support-sessions`)

export const useCloseSupport = () =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/support-sessions/close`)

export const useTenantLifecycle = (id: string | null) =>
  useQuery<any>({
    queryKey: ['platform', 'lifecycle', id],
    queryFn: async () => (await apiClient.get(`${BASE}/institutions/${id}/lifecycle`)).data,
    enabled: !!id,
  })

export const useSeedStarterKit = () => {
  const qc = useQueryClient()
  return useMutation<any, unknown, string>({
    mutationFn: async (institutionId) =>
      (await apiClient.post(`${BASE}/institutions/${institutionId}/starter-kit`, {})).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform'] }),
  })
}

export const useLifecycleMachine = () =>
  useQuery<any>({
    queryKey: ['platform', 'lifecycle-machine'],
    queryFn: async () => (await apiClient.get(`${BASE}/lifecycle/machine`)).data,
  })

export const useTransition = (id: string) =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/institutions/${id}/lifecycle/transition`)

export const useArchetype = (id: string) =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/institutions/${id}/lifecycle/archetype`)

export const usePlatformPersonas = (id: string | null) =>
  useQuery<any>({
    queryKey: ['platform', 'personas', id],
    queryFn: async () => (await apiClient.get(`${BASE}/institutions/${id}/personas`)).data,
    enabled: !!id,
  })

export const usePlatformUsers = (id: string | null, q = '') =>
  useQuery<any>({
    queryKey: ['platform', 'users', id, q],
    queryFn: async () => (await apiClient.get(`${BASE}/institutions/${id}/users`, { params: { q } })).data,
    enabled: !!id,
  })

export const useActiveSupportSessions = (enabled: boolean) =>
  useQuery<any[]>({
    queryKey: ['platform', 'support-sessions', 'active'],
    queryFn: async () => {
      const data = await apiClient.get(`${BASE}/support-sessions`, { params: { limit: 50 } })
      const rows: any[] = Array.isArray(data.data) ? data.data : data.data?.items ?? []
      const closed = new Set(
        rows.filter((r: any) => r.action === 'SUPPORT_CLOSED').map((r: any) => r.detail?.session_id),
      )
      return rows.filter((r: any) => r.action === 'SUPPORT_OPENED' && !closed.has(r.id))
    },
    enabled,
    refetchInterval: 30_000,
  })

export const useSavePlan = () =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/plans`)

export const usePlatformOrgPresets = () =>
  useQuery<any>({
    queryKey: ['platform', 'org-presets'],
    queryFn: async () => (await apiClient.get(`${BASE}/org-presets`)).data,
  })

export const usePlatformOrgStructure = (id: string | null) =>
  useQuery<any>({
    queryKey: ['platform', 'org-structure', id],
    queryFn: async () => (await apiClient.get(`${BASE}/institutions/${id}/org-structure`)).data,
    enabled: !!id,
  })

export const useApplyOrgPreset = (id: string) =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/institutions/${id}/org-structure/preset`)

export const useAssignOrgBundle = (id: string) =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/institutions/${id}/org-structure/assignments`)

export const useSaveRoleBundle = (id: string) =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/institutions/${id}/org-structure/bundles`)

export const useRevokeOrgBundle = (id: string) => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (assignmentId: string) =>
      (await apiClient.delete(`${BASE}/institutions/${id}/org-structure/assignments/${assignmentId}`)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['platform', 'org-structure', id] })
      void qc.invalidateQueries({ queryKey: ['me', 'context'] })
    },
  })
}

export const usePlatformRoles = (id: string | null) =>
  useQuery<any>({
    queryKey: ['platform', 'roles', id],
    queryFn: async () => (await apiClient.get(`${BASE}/institutions/${id}/roles`)).data,
    enabled: !!id,
  })

export const useSaveRole = (id: string) =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/institutions/${id}/roles`)

export const useDeleteRole = (id: string) => {
  const qc = useQueryClient()
  return useMutation<any, unknown, string>({
    mutationFn: async (roleKey) =>
      (await apiClient.delete(`${BASE}/institutions/${id}/roles/${roleKey}`)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform', 'roles', id] }),
  })
}

export const useAssignRole = (id: string) =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/institutions/${id}/roles/assignments`)

export const useUnassignRole = (id: string) =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/institutions/${id}/roles/assignments/remove`)

export const useSaveRoleCapabilities = (id: string) => {
  const qc = useQueryClient()
  return useMutation<any, unknown, { role_key: string; capabilities: Record<string, boolean> }>({
    mutationFn: async ({ role_key, capabilities }) =>
      (await apiClient.post(`${BASE}/institutions/${id}/roles/${role_key}/capabilities`, { capabilities })).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform', 'roles', id] }),
  })
}

export const usePlatformGroups = (id: string | null) =>
  useQuery<any>({
    queryKey: ['platform', 'groups', id],
    queryFn: async () => (await apiClient.get(`${BASE}/institutions/${id}/groups`)).data,
    enabled: !!id,
  })

export const useSaveGroup = (id: string) =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/institutions/${id}/groups`)

export const useDeleteGroup = (id: string) => {
  const qc = useQueryClient()
  return useMutation<any, unknown, string>({
    mutationFn: async (groupId) =>
      (await apiClient.delete(`${BASE}/institutions/${id}/groups/${groupId}`)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform', 'groups', id] }),
  })
}

export const useGroupMember = (id: string, remove = false) => {
  const qc = useQueryClient()
  return useMutation<any, unknown, { group_id: string; user_id: string }>({
    mutationFn: async (body) =>
      (await apiClient.post(`${BASE}/institutions/${id}/groups/members${remove ? '/remove' : ''}`, body)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform', 'groups', id] }),
  })
}

export const useGroupRole = (id: string, remove = false) => {
  const qc = useQueryClient()
  return useMutation<any, unknown, Record<string, unknown>>({
    mutationFn: async (body) =>
      (await apiClient.post(`${BASE}/institutions/${id}/groups/roles${remove ? '/remove' : ''}`, body)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform', 'groups', id] }),
  })
}

export const usePlatformTokens = (id: string | null) =>
  useQuery<any>({
    queryKey: ['platform', 'tokens', id],
    queryFn: async () => (await apiClient.get(`${BASE}/institutions/${id}/tokens`)).data,
    enabled: !!id,
  })

export const useCreateToken = (id: string) =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/institutions/${id}/tokens`)

export const useRevokeToken = (id: string) => {
  const qc = useQueryClient()
  return useMutation<any, unknown, { token_id: string }>({
    mutationFn: async (body) =>
      (await apiClient.post(`${BASE}/institutions/${id}/tokens/revoke`, body)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform', 'tokens', id] }),
  })
}

export const useEffectiveAccess = (id: string) =>
  useMutation<any, unknown, { user_id: string }>({
    mutationFn: async (body) =>
      (await apiClient.post(`${BASE}/institutions/${id}/roles/effective-access`, body)).data,
  })

export const useSetModuleSeat = (id: string) =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/institutions/${id}/module-seats`)

export const useTransferOrgBundle = (id: string) =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/institutions/${id}/org-structure/assignments/transfer`)

export const useLinkOrgUnitResource = (id: string) =>
  usePlatformMutation<Record<string, unknown>>(
    (v) => `${BASE}/institutions/${id}/org-structure/units/${v.unit_id}/resource`,
  )

export const useDeleteOrgUnit = (id: string) => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (unitId: string) =>
      (await apiClient.delete(`${BASE}/institutions/${id}/org-structure/units/${unitId}`)).data,
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['platform', 'org-structure', id] }),
  })
}

export const useSetPersonaPresence = (id: string) =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/institutions/${id}/personas`)

export const useSetCapabilityTemplate = (id: string) =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/institutions/${id}/capability-template`)

export const usePlatformPlans = () =>
  useQuery<any>({ queryKey: ['platform', 'plans'], queryFn: async () => (await apiClient.get(`${BASE}/plans`)).data })

export const usePlatformFleet = () =>
  useQuery<any>({ queryKey: ['platform', 'fleet'], queryFn: async () => (await apiClient.get(`${BASE}/fleet`)).data })

export const useTenantRooms = (id: string | null) =>
  useQuery<any>({
    queryKey: ['platform', 'tenant-rooms', id],
    queryFn: async () => (await apiClient.get(`${BASE}/institutions/${id}/rooms`)).data,
    enabled: !!id,
  })

export const useAssignBoardRoom = () => {
  const qc = useQueryClient()
  return useMutation<any, unknown, { profileId: number; roomId: string | null }>({
    mutationFn: async ({ profileId, roomId }) =>
      (await apiClient.post(`${BASE}/fleet/${profileId}/room`, { room_id: roomId })).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform', 'fleet'] }),
  })
}

export const useSetBoardStatus = () => {
  const qc = useQueryClient()
  return useMutation<any, unknown, { profileId: number; status: string }>({
    mutationFn: async ({ profileId, status }) =>
      (await apiClient.post(`${BASE}/fleet/${profileId}/status`, { status })).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform', 'fleet'] }),
  })
}

export const useIssueBoardCommand = () => {
  const qc = useQueryClient()
  return useMutation<any, unknown, { profileId: number; command: string; delaySeconds: number; reason: string }>({
    mutationFn: async ({ profileId, command, delaySeconds, reason }) =>
      (await apiClient.post(`${BASE}/fleet/${profileId}/command`, {
        command, delay_seconds: delaySeconds, reason,
      })).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform', 'fleet-commands'] }),
  })
}

export const useBoardCommandHistory = (profileId: number | null) =>
  useQuery<any>({
    queryKey: ['platform', 'fleet-commands', profileId],
    queryFn: async () => (await apiClient.get(`${BASE}/fleet/${profileId}/commands`)).data,
    enabled: profileId !== null && profileId !== undefined,
  })

export const useFirmwareReleases = () =>
  useQuery<any>({
    queryKey: ['platform', 'firmware'],
    queryFn: async () => (await apiClient.get(`${BASE}/firmware/releases`)).data,
  })

export const useStageFirmwareRelease = () => {
  const qc = useQueryClient()
  return useMutation<any, unknown, FormData>({
    mutationFn: async (form) =>
      (await apiClient.post(`${BASE}/firmware/releases`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform', 'firmware'] }),
  })
}

export const useActivateFirmwareRelease = () => {
  const qc = useQueryClient()
  return useMutation<any, unknown, { releaseId: string; rolloutPercentage: number }>({
    mutationFn: async ({ releaseId, rolloutPercentage }) =>
      (await apiClient.post(`${BASE}/firmware/releases/${releaseId}/activate`, {
        rollout_percentage: rolloutPercentage,
      })).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform', 'firmware'] }),
  })
}

export const useSetFirmwareRollout = () => {
  const qc = useQueryClient()
  return useMutation<any, unknown, { releaseId: string; rolloutPercentage: number }>({
    mutationFn: async ({ releaseId, rolloutPercentage }) =>
      (await apiClient.post(`${BASE}/firmware/releases/${releaseId}/rollout`, {
        rollout_percentage: rolloutPercentage,
      })).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform', 'firmware'] }),
  })
}

export const useRollbackFirmware = () => {
  const qc = useQueryClient()
  return useMutation<any, unknown, string>({
    mutationFn: async (releaseId) =>
      (await apiClient.post(`${BASE}/firmware/releases/${releaseId}/rollback`, {})).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform', 'firmware'] }),
  })
}

export const useTenantAutomations = (id: string | null) =>
  useQuery<any>({
    queryKey: ['platform', 'automations', id],
    queryFn: async () => (await apiClient.get(`${BASE}/institutions/${id}/automations`)).data,
    enabled: !!id,
  })

export const useSetCalendarActionEnabled = () => {
  const qc = useQueryClient()
  return useMutation<any, unknown, { institutionId: string; actionId: number; enabled: boolean }>({
    mutationFn: async ({ institutionId, actionId, enabled }) =>
      (await apiClient.post(`${BASE}/institutions/${institutionId}/automations/calendar/${actionId}/enabled`, { enabled })).data,
    onSuccess: (_out, vars) => qc.invalidateQueries({ queryKey: ['platform', 'automations', vars.institutionId] }),
  })
}

export const useCancelMediaPush = () => {
  const qc = useQueryClient()
  return useMutation<any, unknown, { institutionId: string; sessionId: string }>({
    mutationFn: async ({ institutionId, sessionId }) =>
      (await apiClient.post(`${BASE}/institutions/${institutionId}/automations/media/${sessionId}/cancel`, {})).data,
    onSuccess: (_out, vars) => qc.invalidateQueries({ queryKey: ['platform', 'automations', vars.institutionId] }),
  })
}

export const useTestAutomation = () =>
  useMutation<any, unknown, { institutionId: string; kind: string; itemId: string }>({
    mutationFn: async ({ institutionId, kind, itemId }) =>
      (await apiClient.post(`${BASE}/institutions/${institutionId}/automations/test`, { kind, item_id: itemId })).data,
  })

export const usePlatformAuditRows = (institutionId = '', limit = 100) =>
  useQuery<any>({
    queryKey: ['platform', 'audit-rows', institutionId, limit],
    queryFn: async () =>
      (await apiClient.get(`${BASE}/audit/rows`, { params: { institution_id: institutionId, limit } })).data,
  })

export const usePlatformSubscription = (id: string | null) =>
  useQuery<any>({
    queryKey: ['platform', 'subscription', id],
    queryFn: async () => (await apiClient.get(`${BASE}/institutions/${id}/subscription`)).data,
    enabled: !!id,
  })

export const usePlatformDomains = (id: string | null) =>
  useQuery<any>({
    queryKey: ['platform', 'domains', id],
    queryFn: async () => (await apiClient.get(`${BASE}/institutions/${id}/domains`)).data,
    enabled: !!id,
  })

export const usePlatformUsage = (id: string | null) =>
  useQuery<any>({
    queryKey: ['platform', 'usage', id],
    queryFn: async () => (await apiClient.get(`${BASE}/institutions/${id}/usage`)).data,
    enabled: !!id,
  })

export const useSetDomain = (id: string) =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/institutions/${id}/domains`)

export const usePlatformFunctions = (id: string | null, clientCode: string) =>
  useQuery<any>({
    queryKey: ['platform', 'functions', id, clientCode],
    queryFn: async () =>
      (await apiClient.get(`${BASE}/institutions/${id}/clients/${clientCode}/functions`)).data,
    enabled: !!id && !!clientCode,
  })

// Note: function codes live under /functions; see router for the exact path.
export const useSetFunction = (id: string) =>
  usePlatformMutation<Record<string, unknown>>(`${BASE}/institutions/${id}/functions`)

// ── Cloudflare R2 (platform operator) ─────────────────────────────────────
// Credentials never reach the browser. The backend returns status, object
// metadata and short-lived presigned URLs only.

export interface R2Status {
  configured: boolean
  bucket: string
  status: 'ok' | 'error' | 'unconfigured'
  error_code: string | null
  checked_at: string
}

export interface R2Object {
  key: string
  size: number
  last_modified: string | null
  etag: string | null
}

export interface R2ObjectList {
  items: R2Object[]
  truncated: boolean
  next_token: string | null
  available: boolean
  error_code: string | null
}

export const useR2Status = () =>
  useQuery<R2Status>({
    queryKey: ['platform', 'r2', 'status'],
    queryFn: async () => (await apiClient.get(`${BASE}/storage/r2/status`)).data,
    refetchInterval: 60_000,
  })

export const useR2Objects = (prefix: string, token: string | null) =>
  useQuery<R2ObjectList>({
    queryKey: ['platform', 'r2', 'objects', prefix, token],
    queryFn: async () =>
      (
        await apiClient.get(`${BASE}/storage/r2/objects`, {
          params: { prefix, max_keys: 100, continuation_token: token ?? undefined },
        })
      ).data,
  })

// ── Organizations (Tier 2: Super Admin only) ────────────────────────────
const ORGS = `${BASE}/organizations`

export const usePlatformOrganizations = () =>
  useQuery<any[]>({ queryKey: ['platform', 'organizations'], queryFn: async () => (await apiClient.get(ORGS)).data })

export const usePlatformOrganization = (id: string | null) =>
  useQuery<any>({
    queryKey: ['platform', 'organizations', id],
    queryFn: async () => (await apiClient.get(`${ORGS}/${id}`)).data,
    enabled: !!id,
  })

export const useCreateOrganization = () => {
  const qc = useQueryClient()
  return useMutation<any, unknown, { name: string; slug: string; plan?: string }>({
    mutationFn: async (body) => (await apiClient.post(ORGS, body)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform', 'organizations'] }),
  })
}

export const useCreateOrgInstitution = (organizationId: string | null) => {
  const qc = useQueryClient()
  return useMutation<any, unknown, {
    name: string; slug: string; timezone?: string; plan?: string
    unit_type?: 'academic' | 'central'; institution_type?: string
  }>({
    mutationFn: async (body) => (await apiClient.post(`${ORGS}/${organizationId}/institutions`, body)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['platform', 'organizations'] })
      void qc.invalidateQueries({ queryKey: ['platform', 'institutions'] })
    },
  })
}

export const usePlatformOrgDomains = (organizationId: string | null) =>
  useQuery<any[]>({
    queryKey: ['platform', 'organizations', organizationId, 'domains'],
    queryFn: async () => (await apiClient.get(`${ORGS}/${organizationId}/domains`)).data,
    enabled: !!organizationId,
  })

export const useAddOrgDomain = (organizationId: string | null) => {
  const qc = useQueryClient()
  return useMutation<any, unknown, { domain: string; is_primary?: boolean }>({
    mutationFn: async (body) => (await apiClient.post(`${ORGS}/${organizationId}/domains`, body)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform', 'organizations', organizationId, 'domains'] }),
  })
}

export const useRemoveOrgDomain = (organizationId: string | null) => {
  const qc = useQueryClient()
  return useMutation<any, unknown, string>({
    mutationFn: async (domainId) => (await apiClient.delete(`${ORGS}/${organizationId}/domains/${domainId}`)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform', 'organizations', organizationId, 'domains'] }),
  })
}

export const usePlatformOrgMembers = (organizationId: string | null) =>
  useQuery<any[]>({
    queryKey: ['platform', 'organizations', organizationId, 'members'],
    queryFn: async () => (await apiClient.get(`${ORGS}/${organizationId}/members`)).data,
    enabled: !!organizationId,
  })

export const useAddOrgMember = (organizationId: string | null) => {
  const qc = useQueryClient()
  return useMutation<any, unknown, { email: string; org_role: string; firebase_uid?: string }>({
    mutationFn: async (body) => (await apiClient.post(`${ORGS}/${organizationId}/members`, body)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['platform', 'organizations', organizationId, 'members'] }),
  })
}

export const useUpdateOrgMember = (organizationId: string | null) => {
  const qc = useQueryClient()
  return useMutation<any, unknown, { memberId: string; org_role?: string; status?: string }>({
    mutationFn: async ({ memberId, ...body }) =>
      (await apiClient.patch(`${ORGS}/${organizationId}/members/${memberId}`, body)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['platform', 'organizations', organizationId, 'members'] })
      void qc.invalidateQueries({ queryKey: ['me', 'context'] })
    },
  })
}

export const useRemoveOrgMember = (organizationId: string | null) => {
  const qc = useQueryClient()
  return useMutation<any, unknown, string>({
    mutationFn: async (memberId) => (await apiClient.delete(`${ORGS}/${organizationId}/members/${memberId}`)).data,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['platform', 'organizations', organizationId, 'members'] })
      void qc.invalidateQueries({ queryKey: ['me', 'context'] })
    },
  })
}

