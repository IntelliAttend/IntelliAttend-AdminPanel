import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray } from '@shared/lib/responseGuards';
import type { ResourceItem, ResourceActionResponse, PresignedUrlResponse } from '../types'

interface AdminListParams {
  scope?: string
  is_active?: boolean
  subject_code?: string
  faculty_id?: string
}

export const useAdminAllResources = (params: AdminListParams = {}) =>
  useQuery<ResourceItem[]>({
    queryKey: ['admin-resources', params],
    queryFn: async () => {
      const queryParams: Record<string, string> = {}
      if (params.scope) queryParams.scope = params.scope
      if (params.is_active !== undefined) queryParams.is_active = String(params.is_active)
      if (params.subject_code) queryParams.subject_code = params.subject_code
      if (params.faculty_id) queryParams.faculty_id = params.faculty_id
      const { data } = await apiClient.get<ResourceItem[]>('/api/v1/resources/admin/all', {
        params: queryParams,
      })
      return assertArray<ResourceItem>(data, 'src/features/resources/hooks/useAdminResources.ts');
    },
  })

export const useAdminRestore = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (resourceId: string) => {
      const { data } = await apiClient.post<ResourceActionResponse>(
        `/api/v1/resources/${resourceId}/restore`,
      )
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-resources'] })
    },
  })
}

export const useAdminHardDelete = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (resourceId: string) => {
      const { data } = await apiClient.delete<ResourceActionResponse>(
        `/api/v1/resources/${resourceId}/hard-delete`,
      )
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-resources'] })
    },
  })
}

export const useAdminPresignedUrl = () =>
  useMutation({
    mutationFn: async (resourceId: string) => {
      const { data } = await apiClient.get<PresignedUrlResponse>(
        `/api/v1/resources/${resourceId}/presigned-url`,
      )
      return data
    },
  })
