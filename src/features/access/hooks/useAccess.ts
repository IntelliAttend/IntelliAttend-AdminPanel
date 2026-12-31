import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import type {
  AssignableUser,
  CreateRoleAssignmentPayload,
  MyAccess,
  RoleAssignment,
  ScopeOption,
  UpdateRoleAssignmentPayload,
} from '../types'

const ACCESS_KEY = ['access'] as const

export const useRoleAssignments = () =>
  useQuery<RoleAssignment[]>({
    queryKey: [...ACCESS_KEY, 'role-assignments'],
    queryFn: async () => {
      const { data } = await apiClient.get<RoleAssignment[]>('/api/v1/access/role-assignments')
      return data
    },
  })

export const useAssignableUsers = (search: string) =>
  useQuery<AssignableUser[]>({
    queryKey: [...ACCESS_KEY, 'users', search],
    queryFn: async () => {
      const query = search ? `?q=${encodeURIComponent(search)}` : ''
      const { data } = await apiClient.get<AssignableUser[]>(`/api/v1/access/users${query}`)
      return data
    },
  })

export const useHostelOptions = () =>
  useQuery<ScopeOption[]>({
    queryKey: [...ACCESS_KEY, 'hostels'],
    queryFn: async () => {
      const { data } = await apiClient.get<ScopeOption[]>('/api/v1/access/hostels')
      return data
    },
  })

export const useStockLocationOptions = () =>
  useQuery<ScopeOption[]>({
    queryKey: [...ACCESS_KEY, 'stock-locations'],
    queryFn: async () => {
      const { data } = await apiClient.get<ScopeOption[]>('/api/v1/access/stock-locations')
      return data
    },
  })

export const useMyAccess = () =>
  useQuery<MyAccess>({
    queryKey: [...ACCESS_KEY, 'me'],
    queryFn: async () => {
      const { data } = await apiClient.get<MyAccess>('/api/v1/access/me')
      return data
    },
  })

const useInvalidateAssignments = () => {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: [...ACCESS_KEY, 'role-assignments'] })
}

export const useCreateRoleAssignment = () => {
  const invalidate = useInvalidateAssignments()
  return useMutation({
    mutationFn: async (payload: CreateRoleAssignmentPayload) => {
      const { data } = await apiClient.post('/api/v1/access/role-assignments', payload)
      return data
    },
    onSuccess: invalidate,
  })
}

export const useUpdateRoleAssignment = () => {
  const invalidate = useInvalidateAssignments()
  return useMutation({
    mutationFn: async ({ id, ...payload }: UpdateRoleAssignmentPayload & { id: string }) => {
      const { data } = await apiClient.put(`/api/v1/access/role-assignments/${id}`, payload)
      return data
    },
    onSuccess: invalidate,
  })
}

export const useDeactivateRoleAssignment = () => {
  const invalidate = useInvalidateAssignments()
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.delete(`/api/v1/access/role-assignments/${id}`)
      return data
    },
    onSuccess: invalidate,
  })
}

export const useProvisionStaffCredentials = () => {
  const invalidate = useInvalidateAssignments()
  return useMutation({
    mutationFn: async (payload: { email: string; name: string; role_key?: string; campus_ids?: string[] }) => {
      const { data } = await apiClient.post('/api/v1/access/staff-credentials', payload)
      return data as { user_id: string; email: string; role_key: string; temp_password: string; campus_ids: string[] }
    },
    onSuccess: invalidate,
  })
}
