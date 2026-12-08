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

export type AdmissionState =
  | 'draft'
  | 'registered'
  | 'fee_agreed'
  | 'approved'
  | 'student'
  | 'rejected'
  | 'cancelled'

export type AdmissionAction =
  | 'submit'
  | 'agree_fee'
  | 'approve'
  | 'reject'
  | 'cancel'
  | 'enrol'

export interface AdmissionRow {
  id: string
  application_no: string
  admission_no: string | null
  state: AdmissionState
  student_name: string
  guardian_name: string | null
  guardian_phone: string | null
  guardian_email: string | null
  guardian_relation: string | null
  address: string | null
  city: string | null
  section_id: string | null
  programme_id: string | null
  campus_id: string | null
  source: string | null
  campaign: string | null
  remarks: string | null
  created_at: string | null
}

export interface AdmissionDetail extends AdmissionRow {
  workflow_instance_id: string | null
  guardian_occupation: string | null
  blood_group: string | null
  pincode: string | null
  state_name: string | null
  photo_url: string | null
  previous_school: string | null
  previous_class: string | null
  previous_board: string | null
  previous_percentage: number | null
  previous_year: number | null
  allergies: string | null
  chronic_conditions: string | null
  medication: string | null
  medical_notes: string | null
  fee_structure_id: string | null
  fee_agreed_at: string | null
  approved_by: string | null
  approved_at: string | null
  roll_number: string | null
  student_id: string | null
  enrolled_at: string | null
  checklist_instance_ids: string[]
}

export interface AdmissionCreatePayload {
  student_name: string
  dob?: string | null
  gender?: string | null
  guardian_name?: string | null
  guardian_relation?: string | null
  guardian_phone?: string | null
  guardian_email?: string | null
  guardian_occupation?: string | null
  address?: string | null
  city?: string | null
  state_name?: string | null
  pincode?: string | null
  previous_school?: string | null
  previous_class?: string | null
  previous_board?: string | null
  previous_percentage?: number | null
  previous_year?: number | null
  allergies?: string | null
  chronic_conditions?: string | null
  medication?: string | null
  medical_notes?: string | null
  source?: string | null
  campaign?: string | null
  counsellor?: string | null
  enquiry_fee?: number | null
  remarks?: string | null
  programme_id?: string | null
  campus_id?: string | null
  section_id?: string | null
  batch_year?: number | null
  admission_type?: string | null
}

const ENDPOINT = '/api/v1/admissions'

export const useAdmissions = (params?: {
  state?: string
  campus_id?: string
  section_id?: string
  search?: string
  limit?: number
  offset?: number
}) =>
  useQuery<AdmissionRow[]>({
    queryKey: ['admin', 'admissions', params ?? {}],
    queryFn: async () => {
      const { data } = await apiClient.get(ENDPOINT, { params })
      const items = (data as { items?: AdmissionRow[] })?.items
      return assertArray<AdmissionRow>(items, ENDPOINT)
    },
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

export type AdmissionUpdatePayload = Partial<AdmissionCreatePayload>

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
      const { data } = await apiClient.patch(`${ENDPOINT}/${admissionId}`, payload)
      return data as AdmissionDetail
    },
    onSuccess: (_data, variables) => {
      qc.invalidateQueries({ queryKey: ['admin', 'admissions'] })
      qc.invalidateQueries({ queryKey: ['admin', 'admission', variables.admissionId] })
    },
  })
}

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
    },
  })
}
