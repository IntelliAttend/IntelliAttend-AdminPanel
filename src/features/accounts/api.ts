/** Typed Accounts API. All calls go through the shared authenticated client. */
import apiClient from '@config/apiClient'
import type {
  AccountsSettings,
  Account,
  AccountHead,
  AuditEvent,
  Cheque,
  ChequeDetail,
  ChequeFilters,
  ChequeHistoryPage,
  ChequeReceipt,
  ChequeSentFilters,
  ClearanceResult,
  DashboardSnapshot,
  DraftVoucher,
  FuelEntry,
  FuelEntryConfig,
  FuelEntryPayload,
  FuelEntryReport,
  FuelMastersConfig,
  FuelReport,
  FuelReportBranches,
  FuelReportFilters,
  LedgerReport,
  LedgerReportFilters,
  LedgerTransactionTrace,
  NextVoucherNumber,
  NotificationHistory,
  PendingChequeList,
  ReturnResult,
  SentChequeList,
  NotificationSetting,
  PartySuggestion,
  PayeeType,
  PayeeTypePayload,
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

async function mutate<T>(method: 'post' | 'put' | 'delete', path: string, body: unknown): Promise<T> {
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
  accounts: (headId?: string) => get<Account[]>('/accounts', { head_id: headId }),
  ledgerBranches: () =>
    get<{ branches: Array<{ value: string; label: string }>; default_branch: string }>('/ledger/branches'),
  ledgerReport: (filters: LedgerReportFilters) =>
    get<LedgerReport>('/ledger/report', { ...filters }),
  ledgerExport: (format: 'excel' | 'pdf', filters: LedgerReportFilters) =>
    download('/ledger/export', { format, ...filters }),
  ledgerPrint: (filters: LedgerReportFilters) => download('/ledger/print', { ...filters }),
  ledgerTransaction: (id: string) =>
    get<LedgerTransactionTrace>(`/ledger/transaction/${encodeURIComponent(id)}`),
  createAccount: (body: Record<string, unknown>) => mutate<{ id: string }>('post', '/accounts', body),
  deleteAccount: (id: string) =>
    mutate<{ id: string; deleted: boolean }>('delete', `/accounts/${encodeURIComponent(id)}`, undefined),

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
  payeeTypes: (params?: { include_inactive?: boolean; search?: string }) =>
    get<PayeeType[]>('/payee-types', params as Record<string, string | number | undefined>),
  createPayeeType: (body: PayeeTypePayload) => mutate<PayeeType>('post', '/payee-types', body),
  updatePayeeType: (id: string, body: Partial<PayeeTypePayload>) =>
    mutate<PayeeType>('put', `/payee-types/${encodeURIComponent(id)}`, body),
  togglePayeeType: (id: string) =>
    mutate<PayeeType>('post', `/payee-types/${encodeURIComponent(id)}/toggle`, {}),
  defaultPayeeType: (id: string) =>
    mutate<PayeeType>('post', `/payee-types/${encodeURIComponent(id)}/default`, {}),
  deletePayeeType: (id: string) =>
    mutate<{ id: string; deleted: boolean }>('delete', `/payee-types/${encodeURIComponent(id)}`, undefined),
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
  fuelReportBranches: () => get<FuelReportBranches>('/fuel-reports/branches'),
  fuelReportGenerate: (filters: FuelReportFilters) =>
    get<FuelReport>('/fuel-reports/generate', { ...filters }),
  fuelReportExcel: (filters: FuelReportFilters) =>
    download('/fuel-reports/excel', { ...filters }),
  fuelReportPdf: (filters: FuelReportFilters) =>
    download('/fuel-reports/pdf', { ...filters }),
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

  fuelMasters: () => get<FuelMastersConfig>('/fuel-masters'),
  createFuelMaster: (body: { kind: string; value: string; sort_order?: number }) =>
    mutate<{ id: string }>('post', '/fuel-masters', body),
  updateFuelMaster: (id: string, body: { value?: string; is_active?: boolean; sort_order?: number }) =>
    mutate<{ id: string }>('put', `/fuel-masters/${encodeURIComponent(id)}`, body),
  toggleFuelMaster: (id: string) =>
    mutate<{ id: string; is_active: boolean }>('post', `/fuel-masters/${encodeURIComponent(id)}/toggle`, {}),
  deleteFuelMaster: (id: string) =>
    mutate<{ id: string; deleted: boolean }>('delete', `/fuel-masters/${encodeURIComponent(id)}`, {}),

  fuelEntries: (vehicleNumber?: string) => get<FuelEntry[]>('/fuel-entries', { vehicle_number: vehicleNumber }),
  createFuelEntry: (body: Record<string, unknown>) => mutate<{ id: string }>('post', '/fuel-entries', body),
  approveFuelEntry: (id: string) => mutate<{ id: string }>('post', `/fuel-entries/${encodeURIComponent(id)}/approve`, {}),

  cheques: (status?: string) => get<Cheque[]>('/cheques', { cheque_status: status }),
  createCheque: (body: Record<string, unknown>) => mutate<{ id: string }>('post', '/cheques', body),
  transitionCheque: (id: string, body: Record<string, unknown>) =>
    mutate<{ id: string }>('post', `/cheques/${encodeURIComponent(id)}/transition`, body),

  chequeFirms: () => get<Array<{ id: string; code: string; name: string }>>('/cheques/firms'),
  chequeStudents: (search?: string) =>
    get<Array<{ student_id: string; admission_no: string; name: string }>>('/cheques/students', { search }),
  toBeClearedCheques: (filters: ChequeFilters) =>
    get<PendingChequeList>('/cheques/to-be-cleared', { ...filters }),
  chequeDetail: (id: string) => get<ChequeDetail>(`/cheques/${encodeURIComponent(id)}`),
  clearanceHistory: (filters: Record<string, string | number | undefined>) =>
    get<ChequeHistoryPage>('/cheques/clearance-history', filters),
  receiveCheque: (body: Record<string, unknown>) =>
    mutate<{ id: string; cheque_no: string; ack_no: string; status: string; amount: number }>('post', '/cheques/receive', body),
  sendChequesForClearance: (body: { cheque_ids: string[]; sent_on?: string; remarks?: string }) =>
    mutate<{ updated: number; total_amount: number; cheque_ids: string[]; sent_on: string }>('post', '/cheques/send-for-clearance', body),
  updateChequeStatus: (id: string, body: Record<string, unknown>) =>
    mutate<{ id: string; status: string }>('post', `/cheques/${encodeURIComponent(id)}/update-status`, body),
  sentForClearanceCheques: (filters: ChequeSentFilters) =>
    get<SentChequeList>('/cheques/sent-for-clearance', { ...filters }),
  chequeReturnReasons: () => get<{ reasons: string[] }>('/cheques/return-reasons'),
  chequeReceipt: (id: string) =>
    get<ChequeReceipt>(`/cheques/receipt/${encodeURIComponent(id)}`),
  chequeReceiptPdf: (id: string) =>
    download(`/cheques/receipt/${encodeURIComponent(id)}/pdf`),
  generateChequeReceipts: (body: { cheque_ids: string[]; cleared_on?: string; remarks?: string }) =>
    mutate<ClearanceResult>('post', '/cheques/generate-receipt', body),
  returnCheques: (body: { cheque_ids: string[]; returned_on?: string; return_reason: string; remarks?: string }) =>
    mutate<ReturnResult>('post', '/cheques/returned', body),
  exportCheques: (
    format: 'excel' | 'pdf',
    filters: ChequeFilters & { bank_name?: string; scope?: 'pending' | 'sent' },
  ) => download('/cheques/export', { format, ...filters }),
  printCheques: (filters: ChequeFilters & { bank_name?: string; scope?: 'pending' | 'sent' }) =>
    download('/cheques/print', { ...filters }),

  report: (type: string, filters: Record<string, string | undefined>) =>
    get<ReportResult>(`/reports/${encodeURIComponent(type)}`, filters),

  notificationSettings: () => get<NotificationSetting[]>('/notifications/settings'),
  saveNotificationSetting: (body: Record<string, unknown>) =>
    mutate<{ event_key: string }>('post', '/notifications/settings', body),
  notificationHistory: () => get<NotificationHistory[]>('/notifications/history'),
  audit: (limit?: number) => get<AuditEvent[]>('/audit', { limit }),
}
