/**
 * Institution examination preferences and reusable design blocks.
 *
 * These are tenant-scoped on the server (typed settings registry + tenant
 * audit); the client only ever sees its own institution's values.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import type {
  DesignBlock,
  DesignBlockInput,
  ExamPreferences,
  ExamPreferencesInput,
} from '../types'

const BASE = '/api/v1/exam-setup'
const QUERY_KEY = ['exam-management', 'preferences'] as const

export function useExamPreferences() {
  return useQuery<ExamPreferences>({
    queryKey: QUERY_KEY,
    queryFn: async () => (await apiClient.get(`${BASE}/preferences`)).data as ExamPreferences,
    staleTime: 300_000,
  })
}

export function useUpdateExamPreferences() {
  const queryClient = useQueryClient()
  return useMutation<ExamPreferences, unknown, ExamPreferencesInput>({
    mutationFn: async (input) =>
      (await apiClient.put(`${BASE}/preferences`, input)).data as ExamPreferences,
    onSuccess: (data) => {
      queryClient.setQueryData(QUERY_KEY, data)
    },
  })
}

export function useSaveDesignBlock() {
  const queryClient = useQueryClient()
  return useMutation<
    DesignBlock,
    unknown,
    { blockId: string; input: DesignBlockInput }
  >({
    mutationFn: async ({ blockId, input }) =>
      (
        await apiClient.post(`${BASE}/design-blocks/${encodeURIComponent(blockId)}`, input)
      ).data as DesignBlock,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY })
    },
  })
}

export function useDeleteDesignBlock() {
  const queryClient = useQueryClient()
  return useMutation<{ id: string; deleted: boolean }, unknown, string>({
    mutationFn: async (blockId) =>
      (
        await apiClient.delete(`${BASE}/design-blocks/${encodeURIComponent(blockId)}`)
      ).data as { id: string; deleted: boolean },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY })
    },
  })
}

/** Remember the last audience locally for instant UX (server value wins). */
export function rememberedAudience(institutionId: string | null | undefined): string {
  try {
    return localStorage.getItem(`ia.exam.lastAudience.${institutionId ?? 'default'}`) ?? ''
  } catch {
    return ''
  }
}

export function rememberAudience(
  institutionId: string | null | undefined,
  audience: string,
): void {
  try {
    localStorage.setItem(`ia.exam.lastAudience.${institutionId ?? 'default'}`, audience)
  } catch {
    // A UX hint only; never block the form on storage.
  }
}