/** Typed Accounts API. All calls go through the shared authenticated client. */
import apiClient from '@config/apiClient'
import type {
  AccountsSettings,
  Account,
  AccountHead,
  AuditEvent,
  Cheque,
  DashboardSnapshot,
  DraftVoucher,
  FuelEntry,
  FuelEntryConfig,
  FuelEntryPayload,
  FuelEntryReport,
  NextVoucherNumber,
  NotificationHistory,
  NotificationSetting,
  PartySuggestion,
  ReportResult,
  VehicleExpenseConfig,
  VehicleExpenseEntryPayload,
  VehicleExpenseReport,
  VoucherConfig,
  VoucherDetail,
  VoucherEntryPayload,
  VoucherPage,
  Vehicle,
  VehicleExpense,
} from './types'

const ROOT = '/api/v1/accounts'

async function get<T>(path: string, params?: Record<string, string | number | undefined>): Promise<T> {
  const search = new URLSearchParams()
  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  })
  const query = search.toString()
  const { data } = await apiClient.get<T>(`${ROOT}${path}${query ? `?${query}` : ''}`)
  return data
}

async function mutate<T>(method: 'post' | 'put', path: string, body: unknown): Promise<T> {
  const { data } = await apiClient.request<T>({ method, url: `${ROOT}${path}`, data: body })
  return data
}

async function download(path: string, params?: Record<string, string | number | undefined>): Promise<Blob> {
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

export const accountsApi = {
  settings: () => get<AccountsSettings>('/settings'),
  updateSettings: (body: Partial<AccountsSettings>) => mutate<AccountsSettings>('put', '/settings', body),

  heads: () => get<AccountHead[]>('/account-heads'),
  createHead: (body: Record<string, unknown>) => mutate<{ id: string }>('post', '/account-heads', body),
  accounts: () => get<Account[]>('/accounts'),
  createAccount: (body: Record<string, unknown>) => mutate<{ id: string }>('post', '/accounts', body),

  dashboard: (filters?: Record<string, string | undefined>) =>
    get<DashboardSnapshot>('/dashboard', filters),

  vouchers: (filters: Record<string, string | number | undefined>) =>
    get<VoucherPage>('/vouchers', filters),
  voucher: (id: string) => get<VoucherDetail>(`/vouchers/${encodeURIComponent(id)}`),
  createVoucher: (body: DraftVoucher) => mutate<{ id: string; voucher_no: string }>('post', '/vouchers', body),
  nextVoucherNumber: (voucherType: string, voucherDate?: string) =>
    get<NextVoucherNumber>('/vouchers/next-number', {
      voucher_type: voucherType,
      voucher_date: voucherDate,
    }),
  voucherConfig: () => get<VoucherConfig>('/vouchers/config'),
  exportVouchers: (format: 'excel' | 'pdf', filters: Record<string, string | number | undefined>) =>
    download(`/vouchers/export/${format}`, filters),
  voucherPdf: (id: string) => download(`/vouchers/${encodeURIComponent(id)}/pdf`),
  parties: (search?: string) => get<PartySuggestion[]>('/vouchers/parties', { search }),
  createVoucherEntry: (body: VoucherEntryPayload) =>
    mutate<VoucherDetail>('post', '/vouchers/entry', body),
  updateVoucher: (id: string, body: VoucherEntryPayload) =>
    mutate<VoucherDetail>('put', `/vouchers/${encodeURIComponent(id)}`, body),
  approveVoucher: (id: string) => mutate<{ id: string }>('post', `/vouchers/${encodeURIComponent(id)}/approve`, {}),
  postVoucher: (id: string) => mutate<{ id: string }>('post', `/vouchers/${encodeURIComponent(id)}/post`, {}),
  cancelVoucher: (id: string, reason: string) =>
    mutate<{ id: string }>('post', `/vouchers/${encodeURIComponent(id)}/cancel`, { reason }),

  vehicles: () => get<Vehicle[]>('/vehicles'),
  createVehicle: (body: Record<string, unknown>) => mutate<{ id: string }>('post', '/vehicles', body),
  vehicleExpenses: () => get<VehicleExpense[]>('/vehicle-expenses'),
  createVehicleExpense: (body: Record<string, unknown>) =>
    mutate<{ id: string }>('post', '/vehicle-expenses', body),
  approveVehicleExpense: (id: string) =>
    mutate<{ id: string }>('post', `/vehicle-expenses/${encodeURIComponent(id)}/approve`, {}),

  vehicleExpenseConfig: () => get<VehicleExpenseConfig>('/vehicle-expenses/config'),
  vehicleExpenseReport: (filters: Record<string, string | undefined>) =>
    get<VehicleExpenseReport>('/vehicle-expenses/report', filters),
  createVehicleExpenseVoucher: (body: VehicleExpenseEntryPayload) =>
    mutate<VoucherDetail>('post', '/vehicle-expenses/entry', body),
  updateVehicleExpenseVoucher: (id: string, body: VehicleExpenseEntryPayload) =>
    mutate<VoucherDetail>('put', `/vehicle-expenses/vouchers/${encodeURIComponent(id)}`, body),
  cancelVehicleExpenseVoucher: (id: string, reason: string) =>
    mutate<{ id: string; status: string }>(
      'post',
      `/vehicle-expenses/vouchers/${encodeURIComponent(id)}/cancel`,
      { reason },
    ),
  vehicleExpenseVoucherPdf: (id: string) =>
    download(`/vehicle-expenses/vouchers/${encodeURIComponent(id)}/pdf`),
  vehicleExpenseVoucherExcel: (id: string) =>
    download(`/vehicle-expenses/vouchers/${encodeURIComponent(id)}/excel`),
  vehicleExpenseExport: (
    format: 'excel' | 'pdf',
    filters: Record<string, string | number | undefined>,
  ) => download(`/vehicle-expenses/export/${format}`, filters),

  fuelEntryConfig: () => get<FuelEntryConfig>('/fuel-entry/config'),
  fuelEntryReport: (filters: Record<string, string | undefined>) =>
    get<FuelEntryReport>('/fuel-entry/report', filters),
  fuelEntryList: (filters: Record<string, string | number | undefined>) =>
    get<VoucherPage>('/fuel-entry/list', filters),
  fuelEntrySummary: (filters: Record<string, string | number | undefined>) =>
    get<{
      count: number
      total_amount: number
      total_quantity: number
      avg_cost_per_litre: number
      filters: Record<string, string | number | undefined>
    }>('/fuel-entry/summary', filters),
  createFuelEntryVoucher: (body: FuelEntryPayload) =>
    mutate<VoucherDetail>('post', '/fuel-entry/entry', body),
  updateFuelEntryVoucher: (id: string, body: FuelEntryPayload) =>
    mutate<VoucherDetail>('put', `/fuel-entry/vouchers/${encodeURIComponent(id)}`, body),
  cancelFuelEntryVoucher: (id: string, reason: string) =>
    mutate<{ id: string; status: string }>(
      'post',
      `/fuel-entry/vouchers/${encodeURIComponent(id)}/cancel`,
      { reason },
    ),
  fuelEntryVoucherPdf: (id: string) =>
    download(`/fuel-entry/vouchers/${encodeURIComponent(id)}/pdf`),
  fuelEntryVoucherExcel: (id: string) =>
    download(`/fuel-entry/vouchers/${encodeURIComponent(id)}/excel`),
  fuelEntryExport: (
    format: 'excel' | 'pdf',
    filters: Record<string, string | number | undefined>,
  ) => download(`/fuel-entry/export/${format}`, filters),

  fuelEntries: (vehicleNumber?: string) => get<FuelEntry[]>('/fuel-entries', { vehicle_number: vehicleNumber }),
  createFuelEntry: (body: Record<string, unknown>) => mutate<{ id: string }>('post', '/fuel-entries', body),
  approveFuelEntry: (id: string) => mutate<{ id: string }>('post', `/fuel-entries/${encodeURIComponent(id)}/approve`, {}),

  cheques: (status?: string) => get<Cheque[]>('/cheques', { cheque_status: status }),
  createCheque: (body: Record<string, unknown>) => mutate<{ id: string }>('post', '/cheques', body),
  transitionCheque: (id: string, body: Record<string, unknown>) =>
    mutate<{ id: string }>('post', `/cheques/${encodeURIComponent(id)}/transition`, body),

  report: (type: string, filters: Record<string, string | undefined>) =>
    get<ReportResult>(`/reports/${encodeURIComponent(type)}`, filters),

  notificationSettings: () => get<NotificationSetting[]>('/notifications/settings'),
  saveNotificationSetting: (body: Record<string, unknown>) =>
    mutate<{ event_key: string }>('post', '/notifications/settings', body),
  notificationHistory: () => get<NotificationHistory[]>('/notifications/history'),
  audit: (limit?: number) => get<AuditEvent[]>('/audit', { limit }),
}
