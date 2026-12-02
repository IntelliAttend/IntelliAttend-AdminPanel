/** Withdrawal hooks — the last stage of the student spine. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray, assertShape } from '@shared/lib/responseGuards'
import type { WithdrawalAction, WithdrawalRequest } from '../types'

const BASE = '/api/v1/withdrawal'

export const useWithdrawalRequests = (status?: string) =>
  useQuery<WithdrawalRequest[]>({
    queryKey: ['admin', 'withdrawal', 'requests', status ?? 'all'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${BASE}/requests`, {
        params: status ? { status } : undefined,
      })
      const items = (data as { items?: WithdrawalRequest[] })?.items
      return assertArray<WithdrawalRequest>(items, `${BASE}/requests`)
    },
  })

export const useCreateWithdrawal = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: {
      student_id: string
      category: string
      reason?: string | null
      last_day?: string | null
    }) => {
      const { data } = await apiClient.post(`${BASE}/requests`, body)
      return assertShape<WithdrawalRequest>(data, ['id', 'status'], `${BASE}/requests`)
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'withdrawal'] }),
  })
}

export const useWithdrawalAct = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, action, comment }: { id: string; action: WithdrawalAction; comment?: string | null }) => {
      const { data } = await apiClient.post(`${BASE}/${id}/act`, { action, comment: comment ?? null })
      return data as { id: string; status: string }
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'withdrawal'] }),
  })
}
