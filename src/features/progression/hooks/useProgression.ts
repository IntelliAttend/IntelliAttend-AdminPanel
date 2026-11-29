/**
 * Progression hooks - promotion, transfer and alumni.
 *
 * A promotion moves a student up; a transfer moves them sideways. Both run
 * through the same workflow, so both go through the same endpoint.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray, assertShape } from '@shared/lib/responseGuards'
import type { AlumniRecord, BulkPromotionResult, ProgressionRecord } from '../types'

const PROGRESSION = '/api/v1/progression'

export type ProgressionAction = 'approve' | 'reject' | 'apply' | 'cancel'

export const useProgressionRecord = (
  kind: 'promotion' | 'transfer',
  recordId: string | undefined,
) =>
  useQuery<ProgressionRecord>({
    queryKey: ['admin', 'progression', kind, recordId],
    queryFn: async () => {
      const { data } = await apiClient.get(`${PROGRESSION}/${kind}s/${recordId}`)
      return assertShape<ProgressionRecord>(
        data,
        ['id', 'student_id', 'status'],
        `${PROGRESSION}/${kind}s/${recordId}`,
      )
    },
    enabled: Boolean(recordId),
  })

export const useRequestPromotion = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      student_id: string
      to_section_id?: string | null
      to_programme_id?: string | null
      to_academic_year?: string | null
      new_roll_number?: string | null
      reason?: string | null
    }) => {
      const { data } = await apiClient.post(`${PROGRESSION}/promotions`, payload)
      return data as ProgressionRecord
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'progression'] }),
  })
}

export const useRequestTransfer = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      student_id: string
      kind?: string
      to_section_id?: string | null
      to_programme_id?: string | null
      effective_from?: string | null
      reason?: string | null
    }) => {
      const { data } = await apiClient.post(`${PROGRESSION}/transfers`, payload)
      return data as ProgressionRecord
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'progression'] }),
  })
}

export const useBulkPromote = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      from_section_id: string
      to_section_id: string
      to_academic_year?: string | null
      to_programme_id?: string | null
      reason?: string | null
    }) => {
      const { data } = await apiClient.post(`${PROGRESSION}/bulk`, payload)
      return data as BulkPromotionResult
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'progression'] }),
  })
}

export const useProgressionAction = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      kind,
      recordId,
      action,
      comment,
    }: {
      kind: 'promotion' | 'transfer'
      recordId: string
      action: ProgressionAction
      comment?: string
    }) => {
      const { data } = await apiClient.post(`${PROGRESSION}/${kind}/${recordId}/act`, {
        action,
        comment,
      })
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'progression'] }),
  })
}

export const useAlumni = (search?: string) =>
  useQuery<AlumniRecord[]>({
    queryKey: ['admin', 'progression', 'alumni', search ?? ''],
    queryFn: async () => {
      const { data } = await apiClient.get(`${PROGRESSION}/alumni`, { params: { search } })
      const items = (data as { items?: AlumniRecord[] })?.items
      return assertArray<AlumniRecord>(items, `${PROGRESSION}/alumni`)
    },
  })
