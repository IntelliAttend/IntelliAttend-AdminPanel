/** Typed Student Expenses API. All calls go through the shared authenticated client. */
import apiClient from '@config/apiClient'
import type {
  AttendanceRoster,
  SeDashboard,
  SeFilters,
  SeReport,
  StudentDeposit,
  StudentExpenseTransaction,
  StudentExpensesConfig,
  StudentListRow,
  StudentPayback,
  StudentProfile,
  PageResult,
} from './types'

const ROOT = '/api/v1/student-expenses'

type Params = Record<string, string | number | boolean | undefined>

function qs(params?: Params): string {
  const search = new URLSearchParams()
  Object.entries(params ?? {}).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value))
  })
  const query = search.toString()
  return query ? `?${query}` : ''
}

async function get<T>(path: string, params?: Params): Promise<T> {
  const { data } = await apiClient.get<T>(`${ROOT}${path}${qs(params)}`)
  return data
}

async function mutate<T>(method: 'post' | 'put' | 'delete', path: string, body: unknown): Promise<T> {
  const { data } = await apiClient.request<T>({ method, url: `${ROOT}${path}`, data: body })
  return data
}

async function download(path: string, params?: Params): Promise<Blob> {
  const { data } = await apiClient.request<Blob>({
    method: 'get',
    url: `${ROOT}${path}${qs(params)}`,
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

export const studentExpensesApi = {
  config: () => get<StudentExpensesConfig>('/config'),
  createCategory: (body: Record<string, unknown>) => mutate<{ id: string }>('post', '/categories', body),
  updateCategory: (id: string, body: Record<string, unknown>) => mutate<{ id: string }>('put', `/categories/${encodeURIComponent(id)}`, body),
  deleteCategory: (id: string) => mutate<{ id: string }>('delete', `/categories/${encodeURIComponent(id)}`, {}),

  dashboard: (filters: Params = {}) => get<SeDashboard>('/dashboard', filters),
  students: (filters: Params = {}) => get<PageResult<StudentListRow>>('/students', filters),
  studentProfile: (id: string) => get<StudentProfile>(`/students/${encodeURIComponent(id)}`),

  deposits: (filters: SeFilters = {}) => get<PageResult<StudentDeposit>>('/deposits', { ...filters }),
  deposit: (id: string) => get<StudentDeposit>(`/deposits/${encodeURIComponent(id)}`),
  createDeposit: (body: Record<string, unknown>) => mutate<StudentDeposit>('post', '/deposits', body),
  cancelDeposit: (id: string, reason?: string) => mutate<{ id: string; status: string }>('post', `/deposits/${encodeURIComponent(id)}/cancel`, { reason }),
  depositReceiptPdf: (id: string) => download(`/deposits/${encodeURIComponent(id)}/receipt-pdf`),
  exportDeposits: (format: 'excel' | 'pdf', filters: SeFilters = {}) => download(`/deposits/export/${format}`, { ...filters }),

  transactions: (filters: SeFilters = {}) => get<PageResult<StudentExpenseTransaction>>('/transactions', { ...filters }),
  transaction: (id: string) => get<StudentExpenseTransaction>(`/transactions/${encodeURIComponent(id)}`),
  createTransaction: (body: Record<string, unknown>) => mutate<StudentExpenseTransaction>('post', '/transactions', body),
  cancelTransaction: (id: string, reason?: string) => mutate<{ id: string; status: string }>('post', `/transactions/${encodeURIComponent(id)}/cancel`, { reason }),
  transactionReceiptPdf: (id: string) => download(`/transactions/${encodeURIComponent(id)}/receipt-pdf`),
  exportTransactions: (format: 'excel' | 'pdf', filters: SeFilters = {}) => download(`/transactions/export/${format}`, { ...filters }),

  paybacks: (filters: SeFilters = {}) => get<PageResult<StudentPayback>>('/paybacks', { ...filters }),
  payback: (id: string) => get<StudentPayback>(`/paybacks/${encodeURIComponent(id)}`),
  createPayback: (body: Record<string, unknown>) => mutate<StudentPayback>('post', '/paybacks', body),
  approvePayback: (id: string, approve: boolean) => mutate<StudentPayback>('post', `/paybacks/${encodeURIComponent(id)}/approve`, { approve }),
  payPayback: (id: string) => mutate<StudentPayback>('post', `/paybacks/${encodeURIComponent(id)}/pay`, {}),
  paybackReceiptPdf: (id: string) => download(`/paybacks/${encodeURIComponent(id)}/receipt-pdf`),
  exportPaybacks: (format: 'excel' | 'pdf', filters: SeFilters = {}) => download(`/paybacks/export/${format}`, { ...filters }),

  attendanceRoster: (filters: Params = {}) => get<AttendanceRoster>('/mess-attendance', filters),
  markAttendance: (body: Record<string, unknown>) => mutate<AttendanceRoster>('post', '/mess-attendance/mark', body),
  bulkAttendance: (body: Record<string, unknown>) => mutate<AttendanceRoster>('post', '/mess-attendance/bulk', body),
  scanAttendance: (body: Record<string, unknown>) =>
    mutate<{ duplicate: boolean; attendance_id: string; student: { student_id: string; name: string }; meal_session: string; date: string; status: string; source: string }>(
      'post', '/mess-attendance/scan', body,
    ),

  report: (name: string, filters: Params = {}) => get<SeReport>(`/reports/${encodeURIComponent(name)}`, filters),
  exportReport: (name: string, format: 'excel' | 'pdf', filters: Params = {}) =>
    download(`/reports/${encodeURIComponent(name)}/export/${format}`, filters),
}
