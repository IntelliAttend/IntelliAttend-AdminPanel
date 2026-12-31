/**
 * Admission data hooks.
 *
 * The admissions API is a workflow, not a CRUD table: an admission is created
 * in "draft", then moves submit -> agree_fee -> approve -> enrol. Every action
 * goes through the same endpoint, so there is one mutation hook and the page
 * decides which action it is.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray, assertShape } from '@shared/lib/responseGuards'
import { newIdempotencyKey } from '@shared/lib/idempotency'

import type {
  AdmissionState, AdmissionAction, AdmissionRow, AdmissionDetail,
  AdmissionCreatePayload, AdmissionCommitPayload, AdmissionUpdatePayload,
} from '../types'
export type { AdmissionState, AdmissionAction, AdmissionRow, AdmissionDetail,
  AdmissionCreatePayload, AdmissionCommitPayload, AdmissionUpdatePayload }

const ENDPOINT = '/api/v1/admissions'

export interface PublicLinkInfo {
  application_no: string
  institution_id: string
  slug: string
  admission: Record<string, unknown>
  phone_verified: boolean
}

export const usePublicLinkInfo = (token: string | undefined) =>
  useQuery<PublicLinkInfo>({
    queryKey: ['public', 'parent-link', token ?? ''],
    enabled: Boolean(token),
    retry: false,
    queryFn: async () => {
      const { data } = await apiClient.get(`/api/v1/admissions/public/link/${token}`)
      return data as PublicLinkInfo
    },
  })

export const usePublicParentOtp = () => useMutation({
  mutationFn: async (token: string) => {
    const { data } = await apiClient.post(`/api/v1/admissions/public/link/${token}/otp/send`)
    return data as { sent: boolean; masked_phone: string; dev_code?: string | null }
  },
})

export const usePublicParentComplete = () => useMutation({
  mutationFn: async ({ token, payload }: { token: string; payload: Record<string, unknown> }) => {
    const { data } = await apiClient.post(`/api/v1/admissions/public/link/${token}/complete`, payload)
    return data as { application_no: string; onboarding_progress: number | null; state: string }
  },
})

export interface ParentLinkResult {
  url: string
  token: string
  expires_at: number
  sent_whatsapp: boolean
  application_no: string
}

export const useParentLink = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ admissionId, sendWhatsapp }: { admissionId: string; sendWhatsapp: boolean }) => {
      const { data } = await apiClient.post(
        `${ENDPOINT}/${admissionId}/parent-link`,
        { send_whatsapp: sendWhatsapp },
      )
      return data as ParentLinkResult
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'admissions'] }),
  })
}

export interface AdmissionListParams {
  state?: string
  campus_id?: string
  section_id?: string
  academic_year?: string
  admission_type?: string
  gender?: string
  class_level?: string
  search?: string
  sort?: string
  limit?: number
  offset?: number
}

export interface AdmissionListResult {
  items: AdmissionRow[]
  total: number
  state_counts: Record<string, number>
}

export const useAdmissions = (params?: AdmissionListParams) =>
  useQuery<AdmissionListResult>({
    queryKey: ['admin', 'admissions', params ?? {}],
    // The global client sets refetchOnMount:false, which makes an
    // invalidated list serve its pre-mutation cache when the user lands
    // on it right after creating an admission (empty list until manual
    // Refresh). This operational list must always fetch fresh on mount.
    refetchOnMount: 'always',
    queryFn: async () => {
      const { data } = await apiClient.get(ENDPOINT, { params })
      const payload = data as {
        items?: AdmissionRow[]
        total?: number
        state_counts?: Record<string, number>
      }
      return {
        items: assertArray<AdmissionRow>(payload?.items, ENDPOINT),
        total: Number(payload?.total ?? 0),
        state_counts: payload?.state_counts ?? {},
      }
    },
  })

export interface AdmissionFormOptions {
  sections: Array<{
    id: string
    name: string
    class_level: string | null
    program_id: string | null
    academic_year: string
    term_id?: string | null
  }>
  campuses: Array<{ id: string; name: string; code: string; is_active?: boolean }>
  programmes: Array<{ id: string; name: string; code?: string | null; department_id?: string | null }>
  terms: Array<{ id: string; name: string; academic_year: string; semester?: string; status?: string | null }>
  fee_structures: Array<{
    id: string
    name: string
    code: string
    programme_id?: string | null
    campus_id?: string | null
    service?: string | null
    academic_year?: string | null
    total: number
    version?: number | null
  }>
  settings: {
    admission_services?: string[]
    admission_types?: string[]
    admission_quotas?: string[]
    class_levels?: string[]
    admission_edit_locks?: import('../locks').AdmissionLocks
  }
}

/** One consolidated request for every dropdown on the admission edit screen. */
export const useAdmissionFormOptions = () =>
  useQuery<AdmissionFormOptions>({
    queryKey: ['admin', 'admission-form-options'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${ENDPOINT}/form-options`)
      return assertShape<AdmissionFormOptions>(
        data,
        ['sections', 'campuses', 'programmes', 'terms', 'fee_structures', 'settings'],
        `${ENDPOINT}/form-options`,
      )
    },
    staleTime: 60_000,
  })

export interface AdmissionFilterOptions {
  academic_years: string[]
  admission_types: string[]
  genders: string[]
  class_levels: string[]
  sections: Array<{ id: string; name: string; class_level: string | null }>
}

/** Distinct filter values from the server (tenant + campus scoped). */
export const useAdmissionFilterOptions = () =>
  useQuery<AdmissionFilterOptions>({
    queryKey: ['admin', 'admissions', 'filter-options'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${ENDPOINT}/filter-options`)
      return data as AdmissionFilterOptions
    },
    staleTime: 60_000,
  })

export const useAdmission = (admissionId: string | undefined) =>
  useQuery<AdmissionDetail>({
    queryKey: ['admin', 'admission', admissionId],
    queryFn: async () => {
      const { data } = await apiClient.get(`${ENDPOINT}/${admissionId}`)
      return assertShape<AdmissionDetail>(
        data,
        ['id', 'application_no', 'state', 'student_name'],
        `${ENDPOINT}/${admissionId}`,
      )
    },
    enabled: Boolean(admissionId),
  })


export const useCreateAdmission = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: AdmissionCreatePayload) => {
      const { data } = await apiClient.post(ENDPOINT, payload)
      return data as AdmissionDetail
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'admissions'] }),
  })
}

export const useUpdateAdmission = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ admissionId, payload }: { admissionId: string; payload: AdmissionUpdatePayload }) => {
      const { data } = await apiClient.put(`${ENDPOINT}/${admissionId}`, payload)
      return data as AdmissionDetail
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['admin', 'admissions'] })
      qc.invalidateQueries({ queryKey: ['admin', 'admission', variables.admissionId] })
      qc.invalidateQueries({ queryKey: ['admin', 'admission-readiness'] })
    },
  })
}

export interface AdmissionOfficeUsePatch {
  hostel_allotted?: boolean
  transport_allotted?: boolean
  bus_route?: string | null
  stage?: string | null
}

export interface AdmissionCustomizePayload {
  admission_no?: string | null
  roll_number?: string | null
  admission_date?: string | null
  date_of_joining?: string | null
  academic_year?: string | null
  class_level?: string | null
  programme_id?: string | null
  section_id?: string | null
  term_id?: string | null
  campus_id?: string | null
  batch_year?: number | null
  admission_type?: string | null
  category?: string | null
  quota?: string | null
  branch?: string | null
  study_session?: string | null
  fee_structure_id?: string | null
  office_use?: AdmissionOfficeUsePatch
}

/** Full editor: saves every admission field and record tab for any workflow state. */
export const useEditAdmission = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ admissionId, payload }: { admissionId: string; payload: AdmissionCreatePayload }) => {
      const { data } = await apiClient.put(`${ENDPOINT}/${admissionId}/edit`, payload)
      return data as AdmissionDetail
    },
    onSuccess: (data, variables) => {
      qc.setQueryData(['admin', 'admission', variables.admissionId], data)
      qc.invalidateQueries({ queryKey: ['admin', 'admissions'] })
      qc.invalidateQueries({ queryKey: ['admin', 'admission', variables.admissionId] })
      qc.invalidateQueries({ queryKey: ['admin', 'admission-subjects', variables.admissionId] })
      qc.invalidateQueries({ queryKey: ['admin', 'admission-readiness'] })
      qc.invalidateQueries({ queryKey: ['admin', 'students'] })
      qc.invalidateQueries({ queryKey: ['admin', 'sections'] })
    },
  })
}

/** Change admission number, placement and service context (works for enrolled students too). */
export const useCustomizeAdmission = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ admissionId, payload }: { admissionId: string; payload: AdmissionCustomizePayload }) => {
      const { data } = await apiClient.put(`${ENDPOINT}/${admissionId}/customize`, payload)
      return data as AdmissionDetail
    },
    onSuccess: (data, variables) => {
      qc.setQueryData(['admin', 'admission', variables.admissionId], data)
      qc.invalidateQueries({ queryKey: ['admin', 'admissions'] })
      qc.invalidateQueries({ queryKey: ['admin', 'admission', variables.admissionId] })
      qc.invalidateQueries({ queryKey: ['admin', 'admission-subjects', variables.admissionId] })
      qc.invalidateQueries({ queryKey: ['admin', 'admission-readiness'] })
      qc.invalidateQueries({ queryKey: ['admin', 'students'] })
      qc.invalidateQueries({ queryKey: ['admin', 'sections'] })
    },
  })
}

export interface AdmissionSubject {
  code: string
  name: string
  type?: string | null
  credits?: number | null
}

export const useAdmissionSubjects = (admissionId: string | undefined) =>
  useQuery<AdmissionSubject[]>({
    queryKey: ['admin', 'admission-subjects', admissionId],
    enabled: Boolean(admissionId),
    queryFn: async () => {
      const { data } = await apiClient.get(`${ENDPOINT}/${admissionId}/subjects`)
      return assertArray<AdmissionSubject>((data as { items?: AdmissionSubject[] })?.items, `${ENDPOINT}/${admissionId}/subjects`)
    },
  })

/** Every state change is the same call with a different action. */
export const useAdmissionAction = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      admissionId,
      action,
      comment,
      feeStructureId,
    }: {
      admissionId: string
      action: AdmissionAction
      comment?: string
      feeStructureId?: string
    }) => {
      const { data } = await apiClient.post(`${ENDPOINT}/${admissionId}/act`, {
        action,
        comment,
        fee_structure_id: feeStructureId,
      })
      return data as AdmissionDetail
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['admin', 'admissions'] })
      qc.invalidateQueries({ queryKey: ['admin', 'admission', variables.admissionId] })
      qc.invalidateQueries({ queryKey: ['admin', 'admission-readiness'] })
    },
  })
}

export const useCommitAdmission = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: AdmissionCommitPayload) => {
      const idempotencyKey = newIdempotencyKey()
      const { data } = await apiClient.post(`${ENDPOINT}/commit`, payload, {
        headers: { 'Idempotency-Key': idempotencyKey },
      })
      return data as AdmissionDetail & { student_id?: string }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'admissions'] })
      qc.invalidateQueries({ queryKey: ['admin', 'students'] })
    },
  })
}

export const useEnrolAdmission = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      admissionId,
      rollNumber,
      academicYear,
      semester,
    }: {
      admissionId: string
      rollNumber: string
      academicYear: string
      semester?: string
    }) => {
      const idempotencyKey = newIdempotencyKey()
      const { data } = await apiClient.post(
        `${ENDPOINT}/${admissionId}/enrol`,
        {
          roll_number: rollNumber,
          academic_year: academicYear,
          semester: semester ?? '1',
        },
        { headers: { 'Idempotency-Key': idempotencyKey } },
      )
      return data as AdmissionDetail
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['admin', 'admissions'] })
      qc.invalidateQueries({ queryKey: ['admin', 'admission', variables.admissionId] })
      qc.invalidateQueries({ queryKey: ['admin', 'admission-readiness'] })
    },
  })
}

export interface SeatMatrixRow {
  section_id: string
  section_name: string
  programme_id: string | null
  programme_name: string | null
  academic_year: string
  capacity: number | null
  enrolled: number
  approved: number
  available: number | null
}

export const useSeatMatrix = (academicYear?: string) =>
  useQuery<SeatMatrixRow[]>({
    queryKey: ['admin', 'seat-matrix', academicYear ?? ''],
    queryFn: async () => {
      const { data } = await apiClient.get(`${ENDPOINT}/seat-matrix`, {
        params: academicYear ? { academic_year: academicYear } : {},
      })
      return assertArray<SeatMatrixRow>((data as { items?: SeatMatrixRow[] })?.items, `${ENDPOINT}/seat-matrix`)
    },
  })

export interface MeritRow {
  rank: number
  admission_id: string
  application_no: string
  student_name: string
  previous_percentage: number | null
  previous_school: string | null
  programme_id: string | null
  section_id: string | null
  state: string
  academic_year: string | null
}

export const useMeritList = (params?: { programme_id?: string; academic_year?: string; state?: string }) =>
  useQuery<MeritRow[]>({
    queryKey: ['admin', 'merit-list', params ?? {}],
    queryFn: async () => {
      const { data } = await apiClient.get(`${ENDPOINT}/merit-list`, { params })
      return assertArray<MeritRow>((data as { items?: MeritRow[] })?.items, `${ENDPOINT}/merit-list`)
    },
  })

export interface ChecklistRequirement {
  key: string
  label: string
  present: boolean
  verified: boolean
  document_id: string | null
  verified_by: string | null
}

export interface AdmissionChecklist {
  admission_id: string
  required: ChecklistRequirement[]
  complete: boolean
}

export const useAdmissionChecklist = (admissionId: string | undefined) =>
  useQuery<AdmissionChecklist>({
    queryKey: ['admin', 'admission-checklist', admissionId],
    queryFn: async () => {
      const { data } = await apiClient.get(`${ENDPOINT}/${admissionId}/checklist`)
      return data as AdmissionChecklist
    },
    enabled: Boolean(admissionId),
  })

export interface EnrolmentReadiness {
  admission_id: string
  state: string
  checks: Array<{
    key: string
    label: string
    ok: boolean
    detail: string
    required: boolean
  }>
  can_enrol: boolean
  blocking: string[]
}

export const useAdmissionReadiness = (admissionId: string | undefined) =>
  useQuery<EnrolmentReadiness>({
    queryKey: ['admin', 'admission-readiness', admissionId],
    queryFn: async () => {
      const { data } = await apiClient.get(`${ENDPOINT}/${admissionId}/enrolment-readiness`)
      return data as EnrolmentReadiness
    },
    enabled: Boolean(admissionId),
  })

export const useVerifyDocument = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ admissionId, documentId, verified }: {
      admissionId: string
      documentId: string
      verified: boolean
    }) => {
      const { data } = await apiClient.post(
        `${ENDPOINT}/${admissionId}/documents/${documentId}/verify`,
        { verified },
      )
      return data
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['admin', 'admission-checklist', variables.admissionId] })
      qc.invalidateQueries({ queryKey: ['admin', 'admission', variables.admissionId] })
      qc.invalidateQueries({ queryKey: ['admin', 'admission-readiness'] })
    },
  })
}

/** Fetch the printable admission form HTML and open it for printing. */
export async function printAdmissionForm(admissionId: string): Promise<void> {
  const { data } = await apiClient.get(`${ENDPOINT}/${admissionId}/print`, { responseType: 'text' })
  const w = window.open('', '_blank')
  if (!w) throw new Error('Popup blocked — allow popups to print the admission form.')
  w.document.write(String(data))
  w.document.close()
  w.focus()
  w.print()
}

export interface PublicPortalInfo {
  institution_id: string
  institution_name: string
  slug: string
  academic_year: string
  admission_types: string[]
  admission_services: string[]
  admission_quotas: string[]
  campuses: Array<{ id: string; name: string }>
  programmes: Array<{ id: string; name: string }>
  institution_class_levels: string[]
  class_levels_by_program: Record<string, string[]>
  sections: Array<{ id: string; name: string; programme_id: string | null; class_level?: string | null }>
  terms: Array<{ id: string; academic_year: string; name: string; semester: string; status: string }>
}

export const usePublicPortalInfo = (slug: string | undefined) =>
  useQuery<PublicPortalInfo>({
    queryKey: ['public-portal', slug],
    queryFn: async () => {
      const { data } = await apiClient.get(`${ENDPOINT}/public/${slug}`)
      return data as PublicPortalInfo
    },
    enabled: Boolean(slug),
    retry: false,
  })

export const usePublicApply = (slug: string) =>
  useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const { data } = await apiClient.post(`${ENDPOINT}/public/${slug}/apply`, payload)
      return data as { admission_id: string; application_no: string; state: string; institution_name: string }
    },
  })

export interface GuardianOtpSendResult {
  sent: boolean
  masked_phone: string
  expires_in_seconds: number
  resend_after_seconds?: number
  /** "accepted" = gateway accepted the send; NOT a delivery confirmation. */
  delivery_status?: string
  provider_message_id?: string | null
  admission_id?: string | null
  dev_code?: string | null
}

/** Send a WhatsApp OTP to a guardian phone (optional verification). */
export const useSendGuardianOtp = () =>
  useMutation({
    mutationFn: async (
      input: string | { phone: string; parentName?: string; studentName?: string },
    ) => {
      const body = typeof input === 'string'
        ? { phone: input }
        : {
            phone: input.phone,
            parent_name: input.parentName || undefined,
            student_name: input.studentName || undefined,
          }
      const { data } = await apiClient.post(`${ENDPOINT}/guardian-otp/send`, body)
      return data as GuardianOtpSendResult
    },
  })

/** Verify a guardian-phone OTP code. */
export const useVerifyGuardianOtp = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ phone, code }: { phone: string; code: string }) => {
      const { data } = await apiClient.post(`${ENDPOINT}/guardian-otp/verify`, { phone, code })
      return data as { verified: boolean; verified_at: string }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'admissions'] })
      qc.invalidateQueries({ queryKey: ['admin', 'admission-readiness'] })
    },
  })
}

/** Send an admission-bound WhatsApp OTP (approval dialog). The server reads
 * the guardian phone + names from the admission record. */
export const useSendAdmissionGuardianOtp = () =>
  useMutation({
    mutationFn: async (admissionId: string) => {
      const { data } = await apiClient.post(`${ENDPOINT}/${admissionId}/guardian-otp/send`, {})
      return data as GuardianOtpSendResult
    },
  })

/** Verify an admission-bound OTP; the server stamps the admission. */
export const useVerifyAdmissionGuardianOtp = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ admissionId, code }: { admissionId: string; code: string }) => {
      const { data } = await apiClient.post(
        `${ENDPOINT}/${admissionId}/guardian-otp/verify`,
        { code },
      )
      return data as { verified: boolean; verified_at: string; admission_id: string }
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['admin', 'admissions'] })
      qc.invalidateQueries({ queryKey: ['admin', 'admission', variables.admissionId] })
      qc.invalidateQueries({ queryKey: ['admin', 'admission-readiness'] })
    },
  })
}

export interface WhatsAppStatus {
  enabled?: boolean
  session_status?: string
  sender_number_match?: boolean | null
  message?: string
}

/** OpenWA gateway connection status (for the approval dialog). */
export const useWhatsAppStatus = (enabled: boolean) =>
  useQuery<WhatsAppStatus>({
    queryKey: ['admin', 'whatsapp-status'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/whatsapp/status')
      return data as WhatsAppStatus
    },
    enabled,
    retry: false,
    staleTime: 30_000,
  })

/** Soft-delete an admission (admin-only tombstone on the server). */
export const useDeleteAdmission = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (admissionId: string) => {
      const { data } = await apiClient.delete(`${ENDPOINT}/${admissionId}`)
      return data
    },
    onSuccess: (_data, admissionId) => {
      qc.invalidateQueries({ queryKey: ['admin', 'admissions'] })
      qc.invalidateQueries({ queryKey: ['admin', 'admission', admissionId] })
      qc.invalidateQueries({ queryKey: ['admin', 'admission-readiness'] })
    },
  })
}

/** Stamp a tab as attested-none for onboarding progress. */
export const useAttestAdmission = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, tab }: { id: string; tab: string }) => {
      const { data } = await apiClient.post(`${ENDPOINT}/${id}/attest`, { tab })
      return data
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['admin', 'admissions'] })
      qc.invalidateQueries({ queryKey: ['admin', 'admission', variables.id] })
      qc.invalidateQueries({ queryKey: ['admin', 'admission-readiness'] })
    },
  })
}
