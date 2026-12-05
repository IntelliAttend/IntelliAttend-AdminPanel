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
  NextVoucherNumber,
  NotificationHistory,
  NotificationSetting,
  PartySuggestion,
  ReportResult,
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

export const accountsApi = {
  settings: () => get<AccountsSettings>('/settings'),
  updateSettings: (body: Partial<AccountsSettings>) => mutate<AccountsSettings>('put', '/settings', body),

  heads: () => get<AccountHead[]>('/account-heads'),
  createHead: (body: Record<string, unknown>) => mutate<{ id: string }>('post', '/account-heads', body),
  accounts: () => get<Account[]>('/accounts'),
  createAccount: (body: Record<string, unknown>) => mutate<{ id: string }>('post', '/accounts', body),

  dashboard: () => get<DashboardSnapshot>('/dashboard'),

  vouchers: (filters: Record<string, string | number | undefined>) =>
    get<VoucherPage>('/vouchers', filters),
  voucher: (id: string) => get<VoucherDetail>(`/vouchers/${encodeURIComponent(id)}`),
  createVoucher: (body: DraftVoucher) => mutate<{ id: string; voucher_no: string }>('post', '/vouchers', body),
  nextVoucherNumber: (voucherType: string, voucherDate?: string) =>
    get<NextVoucherNumber>('/vouchers/next-number', {
      voucher_type: voucherType,
      voucher_date: voucherDate,
    }),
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
