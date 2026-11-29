/**
 * Exit / transfer certificate hooks.
 *
 * A certificate is not a row you write. It is issued only when the dues
 * gate, the documents gate and the conduct gate all pass - and two of those
 * three are recomputed by the server at the moment of issue. The UI's job
 * is to show which gate is blocking, not to tick it.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray, assertShape } from '@shared/lib/responseGuards'
import type { ExitDetail, ExitRequest } from '../types'

const EXITS = '/api/v1/exits'

export type ExitAction = 'clear_dues' | 'approve' | 'reject' | 'cancel' | 'issue'

export const useExitRequests = (status?: string) =>
  useQuery<ExitRequest[]>({
    queryKey: ['admin', 'exits', status ?? ''],
    queryFn: async () => {
      const { data } = await apiClient.get(EXITS, { params: { status } })
      const items = (data as { items?: ExitRequest[] })?.items
      return assertArray<ExitRequest>(items, EXITS)
    },
  })

export const useExitRequest = (exitId: string | undefined) =>
  useQuery<ExitDetail>({
    queryKey: ['admin', 'exit', exitId],
    queryFn: async () => {
      const { data } = await apiClient.get(`${EXITS}/${exitId}`)
      return assertShape<ExitDetail>(
        data,
        ['id', 'student_id', 'clearances'],
        `${EXITS}/${exitId}`,
      )
    },
    enabled: Boolean(exitId),
  })

export const useRequestExit = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      student_id: string
      reason?: string | null
      destination?: string | null
      last_day?: string | null
    }) => {
      const { data } = await apiClient.post(EXITS, payload)
      return data as ExitRequest
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'exits'] }),
  })
}

export const useClearExitDues = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (exitId: string) => {
      const { data } = await apiClient.post(`${EXITS}/${exitId}/clear-dues`)
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'exits'] })
      qc.invalidateQueries({ queryKey: ['admin', 'exit'] })
    },
  })
}

export const useSetExitClearance = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      exitId,
      kind,
      cleared,
      detail,
    }: {
      exitId: string
      kind: string
      cleared: boolean
      detail?: string | null
    }) => {
      const { data } = await apiClient.post(`${EXITS}/${exitId}/clearances`, {
        kind,
        cleared,
        detail,
      })
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'exits'] })
      qc.invalidateQueries({ queryKey: ['admin', 'exit'] })
    },
  })
}

export const useExitAction = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      exitId,
      action,
      comment,
    }: {
      exitId: string
      action: ExitAction
      comment?: string
    }) => {
      const { data } = await apiClient.post(`${EXITS}/${exitId}/act`, { action, comment })
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'exits'] })
      qc.invalidateQueries({ queryKey: ['admin', 'exit'] })
    },
  })
}

export const useIssueExitDocuments = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      exitId,
      kinds,
    }: {
      exitId: string
      kinds?: string[]
    }) => {
      const { data } = await apiClient.post(`${EXITS}/${exitId}/issue`, { kinds })
      return data as { documents: { kind: string; number: string | null }[] }
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin', 'exits'] })
      qc.invalidateQueries({ queryKey: ['admin', 'exit'] })
    },
  })
}
