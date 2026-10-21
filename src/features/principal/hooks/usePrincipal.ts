import { useQuery } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray, assertShape } from '@shared/lib/responseGuards'
import type { DayViewResponse } from '../../../hooks/useApi'
import type {
  PrincipalProfile,
  DepartmentOverview,
  CollegeStats,
  CollegeStudent,
  CollegeFaculty,
  CollegeSession,
  AttendanceTrend,
  SecurityEvent,
} from '../types'

export const usePrincipalDayView = (date: string | null) =>
  useQuery<DayViewResponse>({
    queryKey: ['principal', 'dashboard', 'day-view', date],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/principal/dashboard/day-view', { params: { date } })
      return assertShape<DayViewResponse>(data, ['date', 'sections', 'sessions', 'counts'], '/api/v1/principal/dashboard/day-view')
    },
    enabled: !!date,
    staleTime: 30_000,
  })

export const usePrincipalProfile = () =>
  useQuery<PrincipalProfile>({
    queryKey: ['principal', 'profile'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/principal/profile')
      return data
    },
    staleTime: 60_000,
  })

export const usePrincipalDashboardStats = () =>
  useQuery<CollegeStats>({
    queryKey: ['principal', 'dashboard', 'stats'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/principal/dashboard/stats')
      return assertShape<CollegeStats>(data, ['avg_attendance'], '/api/v1/principal/dashboard/stats')
    },
    staleTime: 60_000,
  })

export const usePrincipalAttendanceTrends = (days = 14) =>
  useQuery<AttendanceTrend[]>({
    queryKey: ['principal', 'dashboard', 'attendance-trends', days],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/principal/dashboard/attendance-trends', { params: { days } })
      return assertArray<AttendanceTrend>(data, 'principal/attendance-trends')
    },
    staleTime: 60_000,
  })

export const usePrincipalDepartments = () =>
  useQuery<DepartmentOverview[]>({
    queryKey: ['principal', 'departments'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/principal/departments')
      return assertArray<DepartmentOverview>(data, 'principal/departments')
    },
    staleTime: 120_000,
  })

export const usePrincipalStudents = (limit = 100, offset = 0) =>
  useQuery<CollegeStudent[]>({
    queryKey: ['principal', 'students', limit, offset],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/principal/students', { params: { limit, offset } })
      return assertArray<CollegeStudent>(data, 'src/features/principal/hooks/usePrincipal.ts');
    },
    staleTime: 120_000,
  })

export const usePrincipalFaculty = (limit = 100, offset = 0) =>
  useQuery<CollegeFaculty[]>({
    queryKey: ['principal', 'faculty', limit, offset],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/principal/faculty', { params: { limit, offset } })
      return assertArray<CollegeFaculty>(data, 'src/features/principal/hooks/usePrincipal.ts');
    },
    staleTime: 120_000,
  })

export const usePrincipalSessions = (limit = 50, offset = 0) =>
  useQuery<CollegeSession[]>({
    queryKey: ['principal', 'sessions', limit, offset],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/principal/sessions', { params: { limit, offset } })
      return assertArray<CollegeSession>(data, 'src/features/principal/hooks/usePrincipal.ts');
    },
    refetchInterval: 30_000,
  })

export const usePrincipalActiveSessions = () =>
  useQuery<CollegeSession[]>({
    queryKey: ['principal', 'sessions', 'active'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/principal/sessions/active')
      return assertArray<CollegeSession>(data, 'principal/sessions/active')
    },
    refetchInterval: 15_000,
  })

export const usePrincipalSecurityEvents = (limit = 50) =>
  useQuery<SecurityEvent[]>({
    queryKey: ['principal', 'security-events', limit],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/principal/security/events', { params: { limit } })
      return assertArray<SecurityEvent>(data, 'src/features/principal/hooks/usePrincipal.ts');
    },
    staleTime: 30_000,
  })
