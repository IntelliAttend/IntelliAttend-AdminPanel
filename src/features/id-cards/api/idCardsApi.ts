/** ID Cards API calls. All IDs crossing the boundary are converted to numbers. */
import apiClient from '@config/apiClient'
import type {
  BookOrderInput,
  BulkIssueInput,
  CardOut,
  CreateTemplateInput,
  IdCardConfigOut,
  LifecycleInput,
  OrderOut,
  TemplateOut,
} from './types'

const BASE = '/api/v1/id-cards'
const id = (value: string | number): number => Number(value)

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
