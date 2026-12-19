/** Typed Stores API. All calls go through the shared authenticated client. */
import apiClient from '@config/apiClient'
import type {
  StoreConfig,
  StoreDashboard,
  StoreDocument,
  StoreDocumentFilters,
  StoreDocumentPage,
  StoreReport,
  StoreStockMovement,
  StoreStockPage,
} from './types'

const ROOT = '/api/v1/stores'

type Params = Record<string, string | number | boolean | undefined>

async function get<T>(path: string, params?: Params): Promise<T> {
  const search = new URLSearchParams()
  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  })
  const query = search.toString()
  const { data } = await apiClient.get<T>(`${ROOT}${path}${query ? `?${query}` : ''}`)
  return data
}

async function mutate<T>(method: 'post' | 'put' | 'delete', path: string, body: unknown): Promise<T> {
  const { data } = await apiClient.request<T>({ method, url: `${ROOT}${path}`, data: body })
  return data
}

async function download(path: string, params?: Params): Promise<Blob> {
  const search = new URLSearchParams()
  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  })
  const query = search.toString()
  const { data } = await apiClient.request<Blob>({
    method: 'get',
    url: `${ROOT}${path}${query ? `?${query}` : ''}`,
    responseType: 'blob',
  })
  return data
}

export function saveBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}

export function openBlob(blob: Blob) {
  const url = URL.createObjectURL(blob)
  window.open(url, '_blank', 'noopener,noreferrer')
  window.setTimeout(() => URL.revokeObjectURL(url), 60000)
}

export const storesApi = {
  config: () => get<StoreConfig>('/config'),

  createCategory: (body: Record<string, unknown>) => mutate<{ id: string }>('post', '/categories', body),
  updateCategory: (id: string, body: Record<string, unknown>) =>
    mutate<{ id: string }>('put', `/categories/${encodeURIComponent(id)}`, body),
  deleteCategory: (id: string) => mutate<{ id: string }>('delete', `/categories/${encodeURIComponent(id)}`, {}),
  createItem: (body: Record<string, unknown>) => mutate<{ id: string }>('post', '/items', body),
  updateItem: (id: string, body: Record<string, unknown>) =>
    mutate<{ id: string }>('put', `/items/${encodeURIComponent(id)}`, body),
  createSupplier: (body: Record<string, unknown>) => mutate<{ id: string }>('post', '/suppliers', body),
  updateSupplier: (id: string, body: Record<string, unknown>) =>
    mutate<{ id: string }>('put', `/suppliers/${encodeURIComponent(id)}`, body),
  createLocation: (body: Record<string, unknown>) => mutate<{ id: string }>('post', '/locations', body),
  updateLocation: (id: string, body: Record<string, unknown>) =>
    mutate<{ id: string }>('put', `/locations/${encodeURIComponent(id)}`, body),
  createUnit: (body: Record<string, unknown>) => mutate<{ id: string }>('post', '/units', body),
  updateUnit: (id: string, body: Record<string, unknown>) =>
    mutate<{ id: string }>('put', `/units/${encodeURIComponent(id)}`, body),
  createCustomer: (body: Record<string, unknown>) => mutate<{ id: string }>('post', '/customers', body),
  updateCustomer: (id: string, body: Record<string, unknown>) =>
    mutate<{ id: string }>('put', `/customers/${encodeURIComponent(id)}`, body),
  createTaxRate: (body: Record<string, unknown>) => mutate<{ id: string }>('post', '/tax-rates', body),
  updateTaxRate: (id: string, body: Record<string, unknown>) =>
    mutate<{ id: string }>('put', `/tax-rates/${encodeURIComponent(id)}`, body),

  documents: (filters: StoreDocumentFilters) => get<StoreDocumentPage>('/documents', { ...filters }),
  document: (id: string) => get<StoreDocument>(`/documents/${encodeURIComponent(id)}`),
  createDocument: (body: Record<string, unknown>) => mutate<StoreDocument>('post', '/documents', body),
  submitDocument: (id: string) => mutate<StoreDocument>('post', `/documents/${encodeURIComponent(id)}/submit`, {}),
  approveDocument: (id: string) => mutate<StoreDocument>('post', `/documents/${encodeURIComponent(id)}/approve`, {}),
  confirmInward: (id: string, body: Record<string, unknown>) =>
    mutate<StoreDocument>('post', `/documents/${encodeURIComponent(id)}/confirm-inward`, body),
  cancelDocument: (id: string, reason?: string) =>
    mutate<{ id: string; status: string }>('post', `/documents/${encodeURIComponent(id)}/cancel`, { reason }),
  documentPrint: (id: string) => download(`/documents/${encodeURIComponent(id)}/print`),
  exportDocuments: (format: 'excel' | 'pdf', filters: StoreDocumentFilters) =>
    download('/documents/export', { format, ...filters }),
  printDocuments: (filters: StoreDocumentFilters) => download('/documents/print', { ...filters }),

  stock: (filters: Params) => get<StoreStockPage>('/stock', filters),
  stockMovements: (filters: Params) => get<StoreStockMovement[]>('/stock/movements', filters),

  dashboard: (filters: Params = {}) => get<StoreDashboard>('/dashboard', filters),

  report: (name: string, filters: Params) => get<StoreReport>(`/reports/${encodeURIComponent(name)}`, filters),
  exportReport: (name: string, format: 'excel' | 'pdf', filters: Params) =>
    download(`/reports/${encodeURIComponent(name)}/export`, { format, ...filters }),
}
