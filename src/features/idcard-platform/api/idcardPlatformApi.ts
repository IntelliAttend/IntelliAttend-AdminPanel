import apiClient from '../../../config/apiClient'
import type {
  AdminRole, Blueprint, BlueprintDetail, BlueprintFormValues, CapabilityItem,
  ConfigurationAudit, InstitutionFeature, InstitutionTemplateAssignment,
  PlatformDashboard, PlatformFeature, PublishedVersion, QrConfig, QrConfigFormValues,
  TemplateVersion, WorkflowPreset, WorkflowPresetFormValues,
} from '../types'

const BASE = '/api/v1/platform/id-cards'

export const idcardPlatformKeys = {
  all: ['idcard-platform'] as const,
  dashboard: ['idcard-platform', 'dashboard'] as const,
  admins: ['idcard-platform', 'admins'] as const,
  audit: ['idcard-platform', 'audit'] as const,
  capabilities: ['idcard-platform', 'capabilities'] as const,
  blueprints: ['idcard-platform', 'blueprints'] as const,
  published: ['id-cards', 'published-templates'] as const,
  assignments: ['id-cards', 'template-assignments'] as const,
  features: ['idcard-platform', 'features'] as const,
  institutionFeatures: ['idcard-platform', 'institution-features'] as const,
  qrConfigs: ['idcard-platform', 'qr-configs'] as const,
  presets: ['idcard-platform', 'workflow-presets'] as const,
}

export async function getDashboard(): Promise<PlatformDashboard> {
  const { data } = await apiClient.get<PlatformDashboard>(`${BASE}/dashboard`)
  return data
}

export async function listAdmins(): Promise<AdminRole[]> {
  const { data } = await apiClient.get<AdminRole[]>(`${BASE}/admins`)
  return data
}

export async function grantAdmin(platformAdminId: string): Promise<AdminRole> {
  const { data } = await apiClient.post<AdminRole>(`${BASE}/admins`, {
    platform_admin_id: platformAdminId,
  })
  return data
}

export async function revokeAdmin(roleId: string): Promise<AdminRole> {
  const { data } = await apiClient.post<AdminRole>(`${BASE}/admins/${roleId}/revoke`)
  return data
}

export async function listAudit(limit = 50): Promise<ConfigurationAudit[]> {
  const { data } = await apiClient.get<ConfigurationAudit[]>(`${BASE}/audit`, {
    params: { limit },
  })
  return data
}

export async function listCapabilities(): Promise<CapabilityItem[]> {
  const { data } = await apiClient.get<{ capabilities: CapabilityItem[] }>(
    `${BASE}/capabilities`,
  )
  return data.capabilities
}

export async function listBlueprints(): Promise<Blueprint[]> {
  const { data } = await apiClient.get<Blueprint[]>(`${BASE}/templates`)
  return data
}

export async function getBlueprint(id: string): Promise<BlueprintDetail> {
  const { data } = await apiClient.get<BlueprintDetail>(`${BASE}/templates/${id}`)
  return data
}

export async function createBlueprint(values: BlueprintFormValues): Promise<BlueprintDetail> {
  const { data } = await apiClient.post<BlueprintDetail>(`${BASE}/templates`, values)
  return data
}

export async function updateBlueprint(id: string, values: BlueprintFormValues): Promise<BlueprintDetail> {
  const { data } = await apiClient.put<BlueprintDetail>(`${BASE}/templates/${id}`, values)
  return data
}

export async function publishBlueprint(id: string): Promise<TemplateVersion> {
  const { data } = await apiClient.post<TemplateVersion>(`${BASE}/templates/${id}/publish`)
  return data
}

export async function archiveBlueprint(id: string): Promise<BlueprintDetail> {
  const { data } = await apiClient.post<BlueprintDetail>(`${BASE}/templates/${id}/archive`)
  return data
}

export async function unarchiveBlueprint(id: string): Promise<BlueprintDetail> {
  const { data } = await apiClient.post<BlueprintDetail>(`${BASE}/templates/${id}/unarchive`)
  return data
}

export async function listPublishedVersions(): Promise<PublishedVersion[]> {
  const { data } = await apiClient.get<PublishedVersion[]>('/api/v1/id-cards/templates/published')
  return data
}

export async function selectTemplateVersion(versionId: string): Promise<InstitutionTemplateAssignment> {
  const { data } = await apiClient.post<InstitutionTemplateAssignment>(
    '/api/v1/id-cards/templates/select',
    { version_id: versionId },
  )
  return data
}

export async function listAssignments(): Promise<InstitutionTemplateAssignment[]> {
  const { data } = await apiClient.get<InstitutionTemplateAssignment[]>(
    '/api/v1/id-cards/templates/assignments',
  )
  return data
}

export async function listFeatures(): Promise<PlatformFeature[]> {
  const { data } = await apiClient.get<PlatformFeature[]>(`${BASE}/features`)
  return data
}

export async function setPlatformFeature(code: string, enabled: boolean): Promise<PlatformFeature> {
  const { data } = await apiClient.put<PlatformFeature>(`${BASE}/features/${code}`, { enabled })
  return data
}

export async function listInstitutionFeatures(institutionId: string): Promise<InstitutionFeature[]> {
  const { data } = await apiClient.get<InstitutionFeature[]>(`${BASE}/features/institutions/${institutionId}`)
  return data
}

export async function setInstitutionFeature(
  institutionId: string, code: string, enabled: boolean,
): Promise<InstitutionFeature> {
  const { data } = await apiClient.put<InstitutionFeature>(
    `${BASE}/features/institutions/${institutionId}/${code}`, { enabled },
  )
  return data
}

export async function listQrConfigs(): Promise<QrConfig[]> {
  const { data } = await apiClient.get<QrConfig[]>(`${BASE}/qr-configs`)
  return data
}

export async function createQrConfig(values: QrConfigFormValues): Promise<QrConfig> {
  const { data } = await apiClient.post<QrConfig>(`${BASE}/qr-configs`, values)
  return data
}

export async function publishQrConfig(id: string): Promise<QrConfig> {
  const { data } = await apiClient.post<QrConfig>(`${BASE}/qr-configs/${id}/publish`)
  return data
}

export async function archiveQrConfig(id: string): Promise<QrConfig> {
  const { data } = await apiClient.post<QrConfig>(`${BASE}/qr-configs/${id}/archive`)
  return data
}

export async function unarchiveQrConfig(id: string): Promise<QrConfig> {
  const { data } = await apiClient.post<QrConfig>(`${BASE}/qr-configs/${id}/unarchive`)
  return data
}

export async function listPresets(): Promise<WorkflowPreset[]> {
  const { data } = await apiClient.get<WorkflowPreset[]>(`${BASE}/workflow-presets`)
  return data
}

export async function createPreset(
  values: Omit<WorkflowPresetFormValues, 'allowed_transitions'> & { allowed_transitions: string[] },
): Promise<WorkflowPreset> {
  const { data } = await apiClient.post<WorkflowPreset>(`${BASE}/workflow-presets`, values)
  return data
}

export async function publishPreset(id: string): Promise<WorkflowPreset> {
  const { data } = await apiClient.post<WorkflowPreset>(`${BASE}/workflow-presets/${id}/publish`)
  return data
}

export async function archivePreset(id: string): Promise<WorkflowPreset> {
  const { data } = await apiClient.post<WorkflowPreset>(`${BASE}/workflow-presets/${id}/archive`)
  return data
}

export async function unarchivePreset(id: string): Promise<WorkflowPreset> {
  const { data } = await apiClient.post<WorkflowPreset>(`${BASE}/workflow-presets/${id}/unarchive`)
  return data
}

export { platformErrorMessage } from '../utils/platformError'
