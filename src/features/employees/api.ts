import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'

export type Employee = {
  id: string
  employee_code: string
  official_email?: string | null
  user_id?: string | null
  display_name: string
  first_name: string
  middle_name?: string | null
  last_name?: string | null
  // Raw mobile_number is not returned by the API (D3 PII minimisation); masked only.
  mobile_masked?: string | null
  personal_email?: string | null
  department_id?: string | null
  reporting_manager_user_id?: string | null
  reporting_manager_name?: string | null
  designation?: string | null
  hierarchy?: string | null
  branch?: string | null
  branch_group?: string | null
  employment_type?: string | null
  employee_category?: string | null
  system_role?: string | null
  status: string
  onboarding_status: string
  onboarding_progress?: number
  onboarding_tabs?: Record<string, boolean>
  photo_url?: string | null
  mobile_verified_at?: string | null
  is_active: boolean
  date_of_joining?: string | null
  dob?: string | null
  gender?: string | null
  blood_group?: string | null
  marital_status?: string | null
  aadhaar_last4?: string | null
  deactivation_reason?: string | null
  created_at: string
  qualifications?: Array<Record<string, unknown>> | null
  experience?: Array<Record<string, unknown>> | null
  emergency_contacts?: Array<Record<string, unknown>> | null
  skills?: Record<string, unknown> | null
  documents?: Array<{ name?: string; storage_key?: string; kind?: string; size?: number }> | null
  notes?: string | null
  address_line1?: string | null
  city?: string | null
  state_name?: string | null
  postal_code?: string | null
  country?: string | null
}

export type EmployeeEvent = {
  id: string
  event_type: string
  effective_at: string | null
  reason?: string | null
  actor_id?: string | null
  before_state?: Record<string, unknown> | null
  after_state?: Record<string, unknown> | null
  created_at: string | null
}

const BASE = '/api/v1/employees'

export const useEmployees = (params?: Record<string, any>) => useQuery({
  queryKey: ['employees', params],
  queryFn: async () => (await apiClient.get(BASE, { params })).data as { items: Employee[]; total: number; page: number; page_size: number },
  // App default is refetchOnMount:false + 5min stale — returning from Enroll
  // must show employees created in the meantime, not the cached empty list.
  refetchOnMount: 'always',
})

export const useEmployee = (id?: string) => useQuery({
  queryKey: ['employee', id],
  queryFn: async () => (await apiClient.get(`${BASE}/${id}`)).data as Employee,
  enabled: !!id,
})

export const useUpdateEmployee = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      (await apiClient.patch(`${BASE}/${id}`, payload)).data as Employee,
    onSuccess: (_data, vars) => {
      qc.invalidateQueries({ queryKey: ['employees'] })
      qc.invalidateQueries({ queryKey: ['employee', vars.id] })
      qc.invalidateQueries({ queryKey: ['employee-history', vars.id] })
      qc.invalidateQueries({ queryKey: ['employee-stats'] })
    },
  })
}

export const useEmployeeHistory = (id?: string) => useQuery({
  queryKey: ['employee-history', id],
  queryFn: async () => (await apiClient.get(`${BASE}/${id}/history`)).data as EmployeeEvent[],
  enabled: !!id,
})

export const employeeDocumentUrl = (employeeId: string, key: string) =>
  `${apiClient.defaults.baseURL || ''}${BASE}/${employeeId}/documents/${encodeURI(key)}`

export const useCreateEmployee = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: any) => (await apiClient.post(BASE, payload)).data as Employee,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] })
      qc.invalidateQueries({ queryKey: ['employee-stats'] })
    },
  })
}

export const useDeactivateEmployee = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) => (await apiClient.post(`${BASE}/${id}/deactivate`, { reason })).data as Employee,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] })
      qc.invalidateQueries({ queryKey: ['employee-stats'] })
    },
  })
}

export const useReactivateEmployee = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => (await apiClient.post(`${BASE}/${id}/reactivate`, {})).data as Employee,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] })
      qc.invalidateQueries({ queryKey: ['employee-stats'] })
    },
  })
}

export type EmployeeStats = {
  total: number
  active: number
  inactive: number
  pending_onboarding: number
  submitted_onboarding: number
  completed_onboarding: number
  by_department: Array<{ department_id: string | null; count: number }>
  recent: Array<{ id: string; display_name: string; employee_code: string; created_at: string | null; onboarding_status: string; onboarding_progress?: number; is_active: boolean }>
}

export const useEmployeeStats = () => useQuery({
  queryKey: ['employee-stats'],
  queryFn: async () => (await apiClient.get(`${BASE}/stats`)).data as EmployeeStats,
  refetchOnMount: 'always',
})

/** Mirrors GuardianOtpSendResult (admissions hooks): delivery_status
 * "accepted" = gateway accepted the send; NOT a delivery confirmation. */
export type EmployeePhoneOtpSendResult = {
  sent: boolean
  masked_phone: string
  expires_in_seconds: number
  resend_after_seconds?: number
  delivery_status?: string
  provider_message_id?: string | null
  dev_code?: string | null
}

/** Send a WhatsApp OTP to an employee mobile (Enroll wizard verification). */
export const useSendEmployeePhoneOtp = () =>
  useMutation({
    mutationFn: async (input: { phone: string; employeeName?: string }) => {
      const { data } = await apiClient.post(`${BASE}/phone-otp/send`, {
        phone: input.phone,
        employee_name: input.employeeName || undefined,
      })
      return data as EmployeePhoneOtpSendResult
    },
  })

/** Verify an employee-phone OTP code. */
export const useVerifyEmployeePhoneOtp = () =>
  useMutation({
    mutationFn: async ({ phone, code }: { phone: string; code: string }) => {
      const { data } = await apiClient.post(`${BASE}/phone-otp/verify`, { phone, code })
      return data as { verified: boolean; verified_at: string; masked_phone?: string }
    },
  })

export type OnboardingQuestion = {
  id: string
  institution_id: string
  key: string
  label: string
  category: string
  response_type: string
  options?: string[] | null
  required: boolean
  is_active: boolean
  sort_order: number
}

export const useOnboardingQuestions = () => useQuery({
  queryKey: ['employee-onboarding-questions'],
  queryFn: async () => (await apiClient.get(`${BASE}/onboarding-questions`)).data as OnboardingQuestion[],
})

export const useCreateOnboardingQuestion = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { label: string; category?: string; response_type?: string; options?: string[] | null; required?: boolean }) =>
      (await apiClient.post(`${BASE}/onboarding-questions`, payload)).data as OnboardingQuestion,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['employee-onboarding-questions'] }),
  })
}

export const useLoadStarterOnboardingQuestions = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => (await apiClient.post(`${BASE}/onboarding-questions/starter`, {})).data as OnboardingQuestion[],
    onSuccess: () => qc.invalidateQueries({ queryKey: ['employee-onboarding-questions'] }),
  })
}

export const useSetOnboardingQuestionActive = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) =>
      (await apiClient.patch(`${BASE}/onboarding-questions/${id}`, { is_active })).data as OnboardingQuestion,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['employee-onboarding-questions'] }),
  })
}

export const useApproveEmployeeOnboarding = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => (await apiClient.post(`${BASE}/${id}/onboarding/approve`, {})).data as Employee,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] })
      qc.invalidateQueries({ queryKey: ['employee-stats'] })
    },
  })
}

export const useRejectEmployeeOnboarding = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) =>
      (await apiClient.post(`${BASE}/${id}/onboarding/reject`, { reason })).data as Employee,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] })
      qc.invalidateQueries({ queryKey: ['employee-stats'] })
    },
  })
}

export const useAssistedVerifyEmployee = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, reason }: { id: string; reason?: string }) =>
      (await apiClient.post(`${BASE}/${id}/onboarding/assisted-verify`, { reason })).data as Employee,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employees'] })
      qc.invalidateQueries({ queryKey: ['employee-stats'] })
    },
  })
}

export const useCreateOnboardingLink = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      (await apiClient.post(`${BASE}/${id}/onboarding/link`, {})).data as { employee_id: string; invitation_id: string; onboarding_url: string; expires_at: string; whatsapp_status?: string | null; whatsapp_masked_phone?: string | null; whatsapp_open_url?: string | null },
    onSuccess: (_d, id) => {
      qc.invalidateQueries({ queryKey: ['employees'] })
      qc.invalidateQueries({ queryKey: ['employee', id] })
      qc.invalidateQueries({ queryKey: ['employee-stats'] })
    },
  })
}

export type MasterKind = 'employment_type' | 'category' | 'designation'

export type MasterOption = {
  id: string
  kind: MasterKind
  value: string
  sort_order: number
  is_active: boolean
}

export const useMasterOptions = (kind?: MasterKind, activeOnly = true) => useQuery({
  queryKey: ['employee-masters', kind || 'all', activeOnly],
  queryFn: async () => (await apiClient.get(`${BASE}/masters`, { params: { kind, active_only: activeOnly } })).data as MasterOption[],
})

export const useCreateMasterOption = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { kind: MasterKind; value: string; sort_order?: number }) =>
      (await apiClient.post(`${BASE}/masters`, payload)).data as MasterOption,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['employee-masters'] }),
  })
}

export const useSeedMasterDefaults = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => (await apiClient.post(`${BASE}/masters/seed-defaults`, {})).data as { created: number },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['employee-masters'] }),
  })
}

export const useSetMasterOptionActive = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) =>
      (await apiClient.patch(`${BASE}/masters/${id}`, { is_active })).data as MasterOption,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['employee-masters'] }),
  })
}

export const SALARY_CURRENCIES = [
  { code: 'INR', label: 'INR — Indian Rupee (₹)' },
  { code: 'USD', label: 'USD — US Dollar ($)' },
  { code: 'EUR', label: 'EUR — Euro (€)' },
  { code: 'GBP', label: 'GBP — British Pound (£)' },
  { code: 'AED', label: 'AED — UAE Dirham' },
  { code: 'SGD', label: 'SGD — Singapore Dollar' },
  { code: 'AUD', label: 'AUD — Australian Dollar' },
  { code: 'CAD', label: 'CAD — Canadian Dollar' },
  { code: 'JPY', label: 'JPY — Japanese Yen (¥)' },
  { code: 'CHF', label: 'CHF — Swiss Franc' },
  { code: 'NZD', label: 'NZD — New Zealand Dollar' },
  { code: 'ZAR', label: 'ZAR — South African Rand' },
] as const

export type SalaryStructure = {
  id: string
  employee_id: string
  effective_from: string
  currency: string
  components: Record<string, number>
  deductions: Record<string, number>
  deductions_total: number
  gross: number
  notes?: string | null
  created_at?: string | null
}

export type StatutoryConfig = {
  id: string
  effective_from: string
  pf_rate_percent: number | null
  pf_employer_rate_percent: number | null
  pf_wage_ceiling: number | null
  pf_basis: string
  esi_wage_ceiling: number | null
  esi_employee_rate_percent: number | null
  esi_employer_rate_percent: number | null
}

export type SalaryEstimate = {
  pf_basis: string
  pf_wage_base: number
  pf_wage_capped: number
  pf_employee: number | null
  pf_employer: number | null
  esi_eligible: boolean
  esi_employee: number | null
  esi_employer: number | null
  fixed_deductions: number
  net_estimate: number | null
  net_annual: number | null
  ctc_monthly: number | null
  ctc_annual: number | null
  gross_annual: number
}

export type EmployeeSalary = {
  employee_id: string
  current: SalaryStructure | null
  history: SalaryStructure[]
  statutory_config: StatutoryConfig | null
  estimate: SalaryEstimate | null
  estimate_note: string | null
}

export const useEmployeeSalary = (id?: string) => useQuery({
  queryKey: ['employee-salary', id],
  queryFn: async () => (await apiClient.get(`${BASE}/${id}/salary`)).data as EmployeeSalary,
  enabled: !!id,
})

export const useSetEmployeeSalary = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      (await apiClient.post(`${BASE}/${id}/salary`, payload)).data as EmployeeSalary,
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['employee-salary', vars.id] })
      qc.invalidateQueries({ queryKey: ['employee-history', vars.id] })
    },
  })
}

export const useStatutoryConfigs = () => useQuery({
  queryKey: ['employee-statutory-configs'],
  queryFn: async () => (await apiClient.get(`${BASE}/statutory-configs`)).data as StatutoryConfig[],
})

export const useUpsertStatutoryConfig = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: Record<string, unknown>) =>
      (await apiClient.post(`${BASE}/statutory-configs`, payload)).data as StatutoryConfig,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['employee-statutory-configs'] })
      qc.invalidateQueries({ queryKey: ['employee-salary'] })
    },
  })
}

export type LinkableUser = {
  id: string
  name: string
  email: string
  role: string
}

export const useLinkableUsers = (q?: string) => useQuery({
  queryKey: ['employee-linkable-users', q || ''],
  queryFn: async () => (await apiClient.get(`${BASE}/linkable-users`, { params: { q: q || undefined } })).data as LinkableUser[],
})

export const useLinkEmployeeUser = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, user_id }: { id: string; user_id: string }) =>
      (await apiClient.post(`${BASE}/${id}/link-user`, { user_id })).data as Employee,
    onSuccess: (_d, vars) => {
      qc.invalidateQueries({ queryKey: ['employee', vars.id] })
      qc.invalidateQueries({ queryKey: ['employee-attendance', vars.id] })
      qc.invalidateQueries({ queryKey: ['employee-history', vars.id] })
      qc.invalidateQueries({ queryKey: ['employees'] })
      qc.invalidateQueries({ queryKey: ['employee-linkable-users'] })
    },
  })
}

export const useUnlinkEmployeeUser = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) =>
      (await apiClient.post(`${BASE}/${id}/unlink-user`, {})).data as Employee,
    onSuccess: (_d, id) => {
      qc.invalidateQueries({ queryKey: ['employee', id] })
      qc.invalidateQueries({ queryKey: ['employee-attendance', id] })
      qc.invalidateQueries({ queryKey: ['employee-history', id] })
      qc.invalidateQueries({ queryKey: ['employees'] })
      qc.invalidateQueries({ queryKey: ['employee-linkable-users'] })
    },
  })
}

export type AttendanceSummary = {
  employee_id: string
  linked_user_id: string | null
  linked: boolean
  sessions_conducted_total: number
  sessions_by_status: Record<string, number>
  leaves_total: number
  leaves_by_status: Record<string, number>
  leave_days_by_status: Record<string, number>
  recent_leaves: Array<{ id: string; leave_type: string; from_date: string; to_date: string; days: number; status: string; reason: string }>
  message: string | null
}

export const useEmployeeAttendance = (id?: string) => useQuery({
  queryKey: ['employee-attendance', id],
  queryFn: async () => (await apiClient.get(`${BASE}/${id}/attendance-summary`)).data as AttendanceSummary,
  enabled: !!id,
})

/** Download the filtered employee directory as CSV (Phase 6 export). */
export const downloadEmployeesCsv = async (params: Record<string, unknown>) => {
  const res = await fetch(`${apiClient.defaults.baseURL || ''}${BASE}/export?${new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => [k, String(v)]))}`, {
    credentials: 'include',
    headers: { 'X-IA-Session': '1' },
  })
  if (!res.ok) throw new Error('Export failed')
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'employees.csv'
  a.click()
  URL.revokeObjectURL(url)
}

export const employeesApi = {
  publicGet: (token: string) => apiClient.get(`${BASE}/public/onboard/${token}`).then(r => r.data),
  publicSubmit: (token: string, data: any) => apiClient.put(`${BASE}/public/onboard/${token}`, data).then(r => r.data),
  publicUpload: (token: string, file: File, kind: 'photo' | 'document') => {
    const fd = new FormData()
    fd.append('file', file)
    return apiClient.post(`${BASE}/public/onboard/${token}/upload?kind=${kind}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } }).then(r => r.data)
  },
  publicOtpSend: (token: string) => apiClient.post(`${BASE}/public/onboard/${token}/otp/send`, {}).then(r => r.data),
  publicOtpVerify: (token: string, code: string) => apiClient.post(`${BASE}/public/onboard/${token}/otp/verify`, { code }).then(r => r.data),
}
