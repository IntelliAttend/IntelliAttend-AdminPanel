/**
 * Discipline hooks.
 *
 * A record of a type marked "blocks exit" and still open stops the transfer
 * certificate. So this is not just a log - it is a gate.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray } from '@shared/lib/responseGuards'
import type { DisciplineRecord } from '../types'

const DISCIPLINE = '/api/v1/discipline'

export const useStudentDiscipline = (studentId: string | undefined) =>
  useQuery<DisciplineRecord[]>({
    queryKey: ['admin', 'discipline', studentId],
    queryFn: async () => {
      const { data } = await apiClient.get(`${DISCIPLINE}/students/${studentId}`)
      const items = (data as { items?: DisciplineRecord[] })?.items
      return assertArray<DisciplineRecord>(items, `${DISCIPLINE}/students/${studentId}`)
    },
    enabled: Boolean(studentId),
  })

export const useExitBlocking = (studentId: string | undefined) =>
  useQuery<DisciplineRecord[]>({
    queryKey: ['admin', 'discipline', 'blocking', studentId],
    queryFn: async () => {
      const { data } = await apiClient.get(`${DISCIPLINE}/students/${studentId}/exit-blocking`)
      const items = (data as { items?: DisciplineRecord[] })?.items
      return assertArray<DisciplineRecord>(
        items,
        `${DISCIPLINE}/students/${studentId}/exit-blocking`,
      )
    },
    enabled: Boolean(studentId),
  })

export const useRecordDiscipline = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      student_id: string
      type_code: string
      details?: string | null
      action_taken?: string | null
      occurred_on?: string | null
    }) => {
      const { data } = await apiClient.post(`${DISCIPLINE}/records`, payload)
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'discipline'] }),
  })
}

export const useResolveDiscipline = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ recordId, comment }: { recordId: string; comment?: string | null }) => {
      const { data } = await apiClient.post(`${DISCIPLINE}/records/${recordId}/resolve`, { comment })
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'discipline'] }),
  })
}
