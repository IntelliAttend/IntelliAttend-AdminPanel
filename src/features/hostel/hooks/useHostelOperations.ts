import { useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import type {
  AttendanceDashboard,
  AttendanceRecord,
  GuestAllocation,
  GuestRecord,
  HostelOperationsDashboard,
  HostelOperationsReport,
  LeaveRecord,
  TemporaryBed,
} from '../types'

const OP_KEY = ['hostel', 'operations'] as const

const QUERY_OPTIONS = {
  staleTime: 0,
  refetchOnMount: 'always' as const,
}

const list = <T>(path: string) => async () => {
  const { data } = await apiClient.get<T>(`/api/v1/hostel/operations${path}`)
  return data
}

const qs = (values: Record<string, string | undefined>) => {
  const params = new URLSearchParams()
  Object.entries(values).forEach(([key, value]) => {
    if (value) params.set(key, value)
  })
  const query = params.toString()
  return query ? `?${query}` : ''
}

export const useAttendanceDashboard = (day: string) =>
  useQuery<AttendanceDashboard>({
    ...QUERY_OPTIONS,
    queryKey: [...OP_KEY, 'attendance-dashboard', day],
    queryFn: list<AttendanceDashboard>(`/attendance/dashboard${qs({ day })}`),
  })

export const useAttendance = (day: string, studentId?: string) =>
  useQuery<AttendanceRecord[]>({
    ...QUERY_OPTIONS,
    queryKey: [...OP_KEY, 'attendance', day, studentId],
    queryFn: list<AttendanceRecord[]>(`/attendance${qs({ day, student_id: studentId })}`),
  })

export const useLeaves = (leaveStatus?: string) =>
  useQuery<LeaveRecord[]>({
    ...QUERY_OPTIONS,
    queryKey: [...OP_KEY, 'leaves', leaveStatus],
    queryFn: list<LeaveRecord[]>(`/leaves${qs({ leave_status: leaveStatus })}`),
  })

export const useEligibleBeds = (validFrom: string, validUntil: string, enabled = true) =>
  useQuery<Array<TemporaryBed & { source: 'VACANT' | 'APPROVED_LEAVE' }>>({
    ...QUERY_OPTIONS,
    enabled,
    queryKey: [...OP_KEY, 'eligible-beds', validFrom, validUntil],
    queryFn: list<Array<TemporaryBed & { source: 'VACANT' | 'APPROVED_LEAVE' }>>(
      `/temporary-beds/eligible${qs({ valid_from: validFrom, valid_until: validUntil })}`
    ),
  })

export const useTemporaryBeds = () =>
  useQuery<TemporaryBed[]>({
    ...QUERY_OPTIONS,
    queryKey: [...OP_KEY, 'temporary-beds'],
    queryFn: list<TemporaryBed[]>('/temporary-beds'),
  })

export const useGuests = () =>
  useQuery<GuestRecord[]>({
    ...QUERY_OPTIONS,
    queryKey: [...OP_KEY, 'guests'],
    queryFn: list<GuestRecord[]>('/guests'),
  })

export const useGuestAllocations = (allocationStatus?: string) =>
  useQuery<GuestAllocation[]>({
    ...QUERY_OPTIONS,
    queryKey: [...OP_KEY, 'guest-allocations', allocationStatus],
    queryFn: list<GuestAllocation[]>(`/guest-allocations${qs({ allocation_status: allocationStatus })}`),
  })

export const useOperationsDashboard = (day: string) =>
  useQuery<HostelOperationsDashboard>({
    ...QUERY_OPTIONS,
    queryKey: [...OP_KEY, 'dashboard', day],
    queryFn: list<HostelOperationsDashboard>(`/dashboard${qs({ day })}`),
  })

export const useOperationsReport = (report: string, params: Record<string, string> = {}) =>
  useQuery<HostelOperationsReport>({
    ...QUERY_OPTIONS,
    queryKey: [...OP_KEY, 'report', report, params],
    queryFn: list<HostelOperationsReport>(`/reports/${report}${qs(params)}`),
  })

export type OperationsWriteMethod = 'post' | 'put'

/** Refresh attendance, beds, guests and reports after any operation. */
export const useHostelOperationsWrite = () => {
  const queryClient = useQueryClient()
  return async (method: OperationsWriteMethod, path: string, body?: unknown) => {
    const { data } = await apiClient.request({
      method,
      url: `/api/v1/hostel/operations${path}`,
      data: body,
    })
    await queryClient.invalidateQueries({ queryKey: OP_KEY, refetchType: 'none' })
    try {
      await queryClient.refetchQueries({ queryKey: OP_KEY, type: 'all' })
    } catch {
      // Write succeeded; operations queries also refetch on mount.
    }
    return data
  }
}
