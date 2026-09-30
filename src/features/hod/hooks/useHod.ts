import { useQuery } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray, assertShape } from '@shared/lib/responseGuards'
import type { DayViewResponse } from '../../../hooks/useApi'
import type {
  HodProfile,
  DepartmentStudent,
  DepartmentFaculty,
  DepartmentAllocation,
  DepartmentSession,
  DepartmentStats,
  AttendanceTrend,
  DepartmentTimetableSlot,
} from '../types'

export const useHodDayView = (date: string | null) =>
  useQuery<DayViewResponse>({
    queryKey: ['hod', 'dashboard', 'day-view', date],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/hod/dashboard/day-view', { params: { date } })
      return assertShape<DayViewResponse>(data, ['date', 'sections', 'sessions', 'counts'], '/api/v1/hod/dashboard/day-view')
    },
    enabled: !!date,
    staleTime: 30_000,
  })

export const useHodProfile = () =>
  useQuery<HodProfile>({
    queryKey: ['hod', 'profile'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/hod/profile')
      return data
    },
    staleTime: 60_000,
  })

export const useHodDashboardStats = () =>
  useQuery<DepartmentStats>({
    queryKey: ['hod', 'dashboard', 'stats'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/hod/dashboard/stats')
      return assertShape<DepartmentStats>(data, ['avg_attendance'], '/api/v1/hod/dashboard/stats')
    },
    staleTime: 60_000,
  })

export const useHodAttendanceTrends = (days = 14) =>
  useQuery<AttendanceTrend[]>({
    queryKey: ['hod', 'dashboard', 'attendance-trends', days],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/hod/dashboard/attendance-trends', { params: { days } })
      return assertArray<AttendanceTrend>(data, 'hod/attendance-trends')
    },
    staleTime: 60_000,
  })

export const useHodStudents = (limit = 100, offset = 0) =>
  useQuery<DepartmentStudent[]>({
    queryKey: ['hod', 'students', limit, offset],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/hod/students', { params: { limit, offset } })
      return assertArray<DepartmentStudent>(data, 'src/features/hod/hooks/useHod.ts');
    },
    staleTime: 120_000,
  })

export const useHodFaculty = (limit = 100, offset = 0) =>
  useQuery<DepartmentFaculty[]>({
    queryKey: ['hod', 'faculty', limit, offset],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/hod/faculty', { params: { limit, offset } })
      return assertArray<DepartmentFaculty>(data, 'src/features/hod/hooks/useHod.ts');
    },
    staleTime: 120_000,
  })

export const useHodAllocations = (filters?: Record<string, unknown>) =>
  useQuery<DepartmentAllocation[]>({
    queryKey: ['hod', 'allocations', filters],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/hod/allocations', { params: filters })
      return assertArray<DepartmentAllocation>(data, 'src/features/hod/hooks/useHod.ts');
    },
    staleTime: 60_000,
  })

export const useHodSessions = (limit = 50, offset = 0) =>
  useQuery<DepartmentSession[]>({
    queryKey: ['hod', 'sessions', limit, offset],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/hod/sessions', { params: { limit, offset } })
      return assertArray<DepartmentSession>(data, 'src/features/hod/hooks/useHod.ts');
    },
    refetchInterval: 30_000,
  })

export const useHodTimetable = (weekStart?: string) =>
  useQuery<DepartmentTimetableSlot[]>({
    queryKey: ['hod', 'timetable', weekStart],
    queryFn: async () => {
      const params = weekStart ? { week_start: weekStart } : {}
      const { data } = await apiClient.get('/api/v1/hod/timetable', { params })
      return assertArray<DepartmentTimetableSlot>(data, 'src/features/hod/hooks/useHod.ts');
    },
  })

export const useHodActiveSessions = () =>
  useQuery<DepartmentSession[]>({
    queryKey: ['hod', 'sessions', 'active'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/hod/sessions/active')
      return assertArray<DepartmentSession>(data, 'hod/sessions/active')
    },
    refetchInterval: 15_000,
  })
