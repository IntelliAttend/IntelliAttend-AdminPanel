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
  AdmissionCreatePayload, AdmissionUpdatePayload,
} from '../types'
export type { AdmissionState, AdmissionAction, AdmissionRow, AdmissionDetail,
  AdmissionCreatePayload, AdmissionUpdatePayload }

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
