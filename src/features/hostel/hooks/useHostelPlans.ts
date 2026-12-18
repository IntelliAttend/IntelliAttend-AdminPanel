import { useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { validatePlanImage } from '@shared/utils/uploadValidation'
import type {
  HostelInventoryRow,
  HostelItem,
  HostelPlan,
  HostelPlanInventoryReport,
  HostelPlanPurchase,
  HostelPlanReport,
} from '../types'

const PLAN_KEY = ['hostel', 'plans'] as const

const QUERY_OPTIONS = {
  staleTime: 30_000,
  refetchOnMount: false as const,
}

const list = <T>(path: string) => async () => {
  const { data } = await apiClient.get<T>(`/api/v1/hostel${path}`)
  return data
}

export const useHostelPlans = () =>
  useQuery<HostelPlan[]>({
    ...QUERY_OPTIONS,
    queryKey: [...PLAN_KEY, 'list'],
    queryFn: list<HostelPlan[]>('/plans'),
  })

export const useHostelPlanItems = () =>
  useQuery<HostelItem[]>({
    ...QUERY_OPTIONS,
    queryKey: [...PLAN_KEY, 'items'],
    queryFn: list<HostelItem[]>('/plans/items'),
  })

export const useHostelPlanInventory = () =>
  useQuery<HostelInventoryRow[]>({
    ...QUERY_OPTIONS,
    queryKey: [...PLAN_KEY, 'inventory'],
    queryFn: list<HostelInventoryRow[]>('/plans/inventory'),
  })

export const useHostelPlanPurchases = () =>
  useQuery<HostelPlanPurchase[]>({
    ...QUERY_OPTIONS,
    queryKey: [...PLAN_KEY, 'purchases'],
    queryFn: list<HostelPlanPurchase[]>('/plans/purchases'),
  })

export const useHostelPlanReport = () =>
  useQuery<HostelPlanReport>({
    ...QUERY_OPTIONS,
    queryKey: [...PLAN_KEY, 'report', 'overview'],
    queryFn: list<HostelPlanReport>('/plans/reports/overview'),
  })

export const useHostelPlanInventoryReport = () =>
  useQuery<HostelPlanInventoryReport>({
    ...QUERY_OPTIONS,
    queryKey: [...PLAN_KEY, 'report', 'inventory'],
    queryFn: list<HostelPlanInventoryReport>('/plans/reports/inventory'),
  })

export type HostelPlanWriteMethod = 'post' | 'put' | 'delete'

/** Every plan write refreshes all plan lists, stock and reports. */
export const useHostelPlanWrite = () => {
  const queryClient = useQueryClient()
  return async (method: HostelPlanWriteMethod, path: string, body?: unknown) => {
    const { data } = await apiClient.request({
      method,
      url: `/api/v1/hostel/plans${path}`,
      data: body,
    })
    await queryClient.invalidateQueries({ queryKey: PLAN_KEY, refetchType: 'none' })
    try {
      await queryClient.refetchQueries({ queryKey: PLAN_KEY, type: 'all' })
    } catch {
      // Write already succeeded; plan queries also refetch on mount.
    }
    return data
  }
}

/** Package images are stored with the plan; max 2 MB, image types only. */
export const useUploadPlanImage = () => {
  const queryClient = useQueryClient()
  return async (planId: string, file: File) => {
    // QE-012: enforce the documented limits client-side (mirrors backend
    // 2 MiB + image content-type check; backend stays authoritative).
    const validationError = validatePlanImage(file)
    if (validationError) throw new Error(validationError)
    const formData = new FormData()
    formData.append('file', file)
    const { data } = await apiClient.put(`/api/v1/hostel/plans/${planId}/image`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    await queryClient.invalidateQueries({ queryKey: PLAN_KEY, refetchType: 'none' })
    try {
      await queryClient.refetchQueries({ queryKey: PLAN_KEY, type: 'all' })
    } catch {
      // Image saved; queries refetch on mount.
    }
    return data as HostelPlan
  }
}
