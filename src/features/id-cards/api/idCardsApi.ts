/** ID Cards API calls. All IDs crossing the boundary are converted to numbers. */
import apiClient from '@config/apiClient'
import type {
  AccessMatrixOut,
  CapabilityToggleInput,
  BookOrderInput,
  BulkIssueInput,
  CardOut,
  CreateTemplateInput,
  IdCardConfigOut,
  InstitutionAuditEntry,
  InstitutionSettingsOut,
  LifecycleInput,
  OrderOut,
  TemplateOut,
  TenantFeatureOut,
  WorkflowOut,
  WorkflowPresetSummary,
} from './types'
import type {
  InstitutionTemplateAssignment, PublishedVersion,
} from '../../idcard-platform/types'

const BASE = '/api/v1/id-cards'
const id = (value: string | number): number => Number(value)

export async function fetchAccessMatrix(): Promise<AccessMatrixOut> {
  return (await apiClient.get(`${BASE}/access/matrix`)).data
}

export async function setAccessCapability(payload: CapabilityToggleInput): Promise<void> {
  await apiClient.put(`${BASE}/access/capability`, payload)
}

export async function fetchConfig(): Promise<IdCardConfigOut> {
  return (await apiClient.get(`${BASE}/config`)).data
}

export async function updateConfig(payload: Partial<IdCardConfigOut>): Promise<IdCardConfigOut> {
  return (await apiClient.put(`${BASE}/config`, payload)).data
}

export async function fetchTemplates(audience?: string): Promise<TemplateOut[]> {
  return (await apiClient.get(`${BASE}/templates`, { params: audience ? { audience } : {} })).data
}

export async function createTemplate(payload: CreateTemplateInput): Promise<TemplateOut> {
  return (await apiClient.post(`${BASE}/templates`, payload)).data
}

export async function fetchTenantFeatures(): Promise<TenantFeatureOut[]> {
  return (await apiClient.get(`${BASE}/features`)).data
}

export async function fetchInstitutionSettings(): Promise<InstitutionSettingsOut> {
  return (await apiClient.get(`${BASE}/settings`)).data
}

export async function updateInstitutionSettings(payload: {
  id_code_prefix?: string
  enabled_audiences?: string[]
  qr_settings?: Record<string, unknown>
  reason: string
}): Promise<InstitutionSettingsOut> {
  return (await apiClient.put(`${BASE}/settings`, payload)).data
}

export async function fetchWorkflow(): Promise<WorkflowOut> {
  return (await apiClient.get(`${BASE}/workflow`)).data
}

export async function updateWorkflow(payload: {
  workflow: Record<string, unknown>
  reason: string
}): Promise<WorkflowOut> {
  return (await apiClient.put(`${BASE}/workflow`, payload)).data
}

export async function adoptWorkflowPreset(presetId: string, reason: string): Promise<WorkflowOut> {
  return (await apiClient.post(`${BASE}/workflow/adopt/${presetId}`, null, { params: { reason } })).data
}

export async function fetchInstitutionAudit(limit = 50): Promise<InstitutionAuditEntry[]> {
  return (await apiClient.get(`${BASE}/audit`, { params: { limit } })).data
}

export async function fetchPublishedPresets(): Promise<WorkflowPresetSummary[]> {
  return (await apiClient.get(`${BASE}/workflow-presets`)).data
}

export async function fetchPublishedTemplates(): Promise<PublishedVersion[]> {
  return (await apiClient.get(`${BASE}/templates/published`)).data
}

export async function selectPublishedTemplate(versionId: string): Promise<InstitutionTemplateAssignment> {
  return (await apiClient.post(`${BASE}/templates/select`, { version_id: versionId })).data
}

export async function fetchTemplateAssignments(): Promise<InstitutionTemplateAssignment[]> {
  return (await apiClient.get(`${BASE}/templates/assignments`)).data
}

export async function fetchCardQrToken(
  cardId: string | number,
): Promise<{ token: string; qr_value?: string; short_url?: string; version: number; status: string }> {
  return (await apiClient.get(`${BASE}/cards/${id(cardId)}/qr-token`)).data
}

export async function fetchOrders(limit = 500): Promise<OrderOut[]> {
  return (await apiClient.get(`${BASE}/orders`, { params: { limit } })).data
}

export async function bookOrder(payload: BookOrderInput): Promise<OrderOut> {
  return (await apiClient.post(`${BASE}/orders`, payload)).data
}

export async function approveOrder(orderId: string | number): Promise<OrderOut> {
  return (await apiClient.post(`${BASE}/orders/${id(orderId)}/approve`)).data
}

export async function generateCard(orderId: string | number): Promise<CardOut> {
  return (await apiClient.post(`${BASE}/orders/${id(orderId)}/generate`)).data
}

export async function issueOrder(orderId: string | number): Promise<CardOut> {
  return (await apiClient.post(`${BASE}/orders/${id(orderId)}/issue`)).data
}

export async function issueCard(cardId: string | number): Promise<CardOut> {
  return (await apiClient.post(`${BASE}/cards/${id(cardId)}/issue`)).data
}

export async function reissueCard(cardId: string | number, reason: string): Promise<CardOut> {
  const payload: LifecycleInput = { reason }
  return (await apiClient.post(`${BASE}/cards/${id(cardId)}/reissue`, payload)).data
}

export async function revokeCard(cardId: string | number, reason: string): Promise<CardOut> {
  const payload: LifecycleInput = { reason }
  return (await apiClient.post(`${BASE}/cards/${id(cardId)}/revoke`, payload)).data
}

export async function fetchCards(limit = 500): Promise<CardOut[]> {
  return (await apiClient.get(`${BASE}/cards`, { params: { limit } })).data
}

export async function bulkIssue(payload: BulkIssueInput): Promise<CardOut[]> {
  return (await apiClient.post(`${BASE}/bulk-issue`, payload)).data
}

export function cardArtifactUrl(cardId: string | number): string {
  return `${apiClient.defaults.baseURL ?? ''}${BASE}/cards/${id(cardId)}/artifact`
}
