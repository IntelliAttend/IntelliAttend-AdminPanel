import { useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import type {
  Allocation,
  AllocationHistory,
  AvailabilityFilters,
  AvailabilityItem,
  Block,
  Category,
  DashboardFilters,
  DashboardStats,
  Floor,
  HostelOption,
  Room,
  Seat,
  StudentOption,
} from '../types'

const HOSTEL_KEY = ['hostel'] as const

const list = <T>(path: string) => async () => {
  const { data } = await apiClient.get<T>(`/api/v1/hostel${path}`)
  return data
}

export const useHostels = () =>
  useQuery<HostelOption[]>({
    queryKey: [...HOSTEL_KEY, 'hostels'],
    queryFn: list<HostelOption[]>('/hostels'),
  })

export const useStudents = (search: string) =>
  useQuery<StudentOption[]>({
    queryKey: [...HOSTEL_KEY, 'students', search],
    queryFn: list<StudentOption[]>(`/students?q=${encodeURIComponent(search)}`),
  })

export const useBlocks = () =>
  useQuery<Block[]>({
    queryKey: [...HOSTEL_KEY, 'blocks'],
    queryFn: list<Block[]>('/blocks'),
  })

export const useFloors = () =>
  useQuery<Floor[]>({
    queryKey: [...HOSTEL_KEY, 'floors'],
    queryFn: list<Floor[]>('/floors'),
  })

export const useCategories = () =>
  useQuery<Category[]>({
    queryKey: [...HOSTEL_KEY, 'categories'],
    queryFn: list<Category[]>('/categories'),
  })

export const useRooms = () =>
  useQuery<Room[]>({
    queryKey: [...HOSTEL_KEY, 'rooms'],
    queryFn: list<Room[]>('/rooms'),
  })

export const useSeats = () =>
  useQuery<Seat[]>({
    queryKey: [...HOSTEL_KEY, 'seats'],
    queryFn: list<Seat[]>('/seats'),
  })

const params = (filters: Record<string, string | undefined>) => {
  const search = new URLSearchParams()
  Object.entries(filters).forEach(([key, value]) => {
    if (value) search.set(key, value)
  })
  const query = search.toString()
  return query ? `?${query}` : ''
}

export const useAvailability = (filters: AvailabilityFilters) =>
  useQuery<AvailabilityItem[]>({
    queryKey: [...HOSTEL_KEY, 'availability', filters],
    queryFn: list<AvailabilityItem[]>(
      `/availability${params({
        category_id: filters.categoryId,
        floor_id: filters.floorId,
        status: filters.status,
      })}`
    ),
  })

export const useDashboard = (filters: DashboardFilters = {}) =>
  useQuery<DashboardStats>({
    queryKey: [...HOSTEL_KEY, 'dashboard', filters],
    queryFn: list<DashboardStats>(
      `/dashboard${params({ category_id: filters.categoryId, floor_id: filters.floorId })}`
    ),
  })

export const useAllocations = (status?: string) =>
  useQuery<Allocation[]>({
    queryKey: [...HOSTEL_KEY, 'allocations', status],
    queryFn: list<Allocation[]>(`/allocations${params({ status })}`),
  })

export const useAllocationHistory = () =>
  useQuery<AllocationHistory[]>({
    queryKey: [...HOSTEL_KEY, 'allocation-history'],
    queryFn: list<AllocationHistory[]>('/allocation-history'),
  })

export type HostelWriteMethod = 'post' | 'put' | 'delete'

/** Single write helper: every mutation invalidates all hostel queries so
 * dashboards, availability and allocation lists stay consistent. */
export const useHostelWrite = () => {
  const queryClient = useQueryClient()
  return async (method: HostelWriteMethod, path: string, body?: unknown) => {
    const { data } = await apiClient.request({
      method,
      url: `/api/v1/hostel${path}`,
      data: body,
    })
    await queryClient.invalidateQueries({ queryKey: HOSTEL_KEY })
    return data
  }
}
