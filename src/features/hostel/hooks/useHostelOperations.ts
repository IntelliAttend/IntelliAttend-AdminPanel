import { useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import type {
  GuestAllocation,
  GuestRecord,
  HostelAttendanceHistoryRow,
  HostelAttendanceStudent,
  HostelAttendanceSummary,
  HostelOperationsDashboard,
  HostelOperationsReport,
  TemporaryBed,
} from '../types'

const HOSTEL_KEY = ['hostel'] as const
const OP_KEY = ['hostel', 'operations'] as const
const ATT_KEY = ['hostel', 'attendance'] as const

const QUERY_OPTIONS = {
  staleTime: 30_000,
  refetchOnMount: false as const,
}

const list = <T>(path: string) => async () => {
  const { data } = await apiClient.get<T>(path)
  return data
}

const opList = <T>(path: string) => list<T>(`/api/v1/hostel/operations${path}`)

const qs = (values: Record<string, string | undefined>) => {
  const params = new URLSearchParams()
  Object.entries(values).forEach(([key, value]) => {
    if (value) params.set(key, value)
  })
  const query = params.toString()
  return query ? `?${query}` : ''
}

// ── Canonical Attendance Engine (hostel category) ──────────────────────────

export const useHostelAttendanceRoster = (day: string, roomId?: string, hostelId?: string) =>
  useQuery<HostelAttendanceStudent[]>({
    ...QUERY_OPTIONS,
    queryKey: [...ATT_KEY, 'roster', day, roomId, hostelId],
    queryFn: list<HostelAttendanceStudent[]>(
      `/api/v1/hostel/attendance/roster${qs({ day, room_id: roomId, hostel_id: hostelId })}`
    ),
  })

export const useHostelAttendanceSummary = (day: string, hostelId?: string) =>
  useQuery<HostelAttendanceSummary>({
    ...QUERY_OPTIONS,
    queryKey: [...ATT_KEY, 'summary', day, hostelId],
    queryFn: list<HostelAttendanceSummary>(
      `/api/v1/hostel/attendance/summary${qs({ day, hostel_id: hostelId })}`
    ),
  })

export const useHostelAttendanceHistory = (
  start: string,
  end: string,
  studentId?: string,
  roomId?: string,
  hostelId?: string,
) =>
  useQuery<HostelAttendanceHistoryRow[]>({
    ...QUERY_OPTIONS,
    queryKey: [...ATT_KEY, 'history', start, end, studentId, roomId, hostelId],
    queryFn: list<HostelAttendanceHistoryRow[]>(
      `/api/v1/hostel/attendance/history${qs({ start, end, student_id: studentId, room_id: roomId, hostel_id: hostelId })}`
    ),
  })

// ── Guest beds ─────────────────────────────────────────────────────────────

export const useEligibleBeds = (validFrom: string, validUntil: string, enabled = true) =>
  useQuery<Array<TemporaryBed & { source: 'VACANT' | 'APPROVED_LEAVE' }>>({
    ...QUERY_OPTIONS,
    enabled,
    queryKey: [...OP_KEY, 'eligible-beds', validFrom, validUntil],
    queryFn: opList<Array<TemporaryBed & { source: 'VACANT' | 'APPROVED_LEAVE' }>>(
      `/temporary-beds/eligible${qs({ valid_from: validFrom, valid_until: validUntil })}`
    ),
  })

export const useTemporaryBeds = () =>
  useQuery<TemporaryBed[]>({
    ...QUERY_OPTIONS,
    queryKey: [...OP_KEY, 'temporary-beds'],
    queryFn: opList<TemporaryBed[]>('/temporary-beds'),
  })

export const useGuests = () =>
  useQuery<GuestRecord[]>({
    ...QUERY_OPTIONS,
    queryKey: [...OP_KEY, 'guests'],
    queryFn: opList<GuestRecord[]>('/guests'),
  })

export const useGuestAllocations = (allocationStatus?: string) =>
  useQuery<GuestAllocation[]>({
    ...QUERY_OPTIONS,
    queryKey: [...OP_KEY, 'guest-allocations', allocationStatus],
    queryFn: opList<GuestAllocation[]>(`/guest-allocations${qs({ allocation_status: allocationStatus })}`),
  })

export const useOperationsDashboard = (day: string) =>
  useQuery<HostelOperationsDashboard>({
    ...QUERY_OPTIONS,
    queryKey: [...OP_KEY, 'dashboard', day],
    queryFn: opList<HostelOperationsDashboard>(`/dashboard${qs({ day })}`),
  })

export const useOperationsReport = (report: string, params: Record<string, string> = {}) =>
  useQuery<HostelOperationsReport>({
    ...QUERY_OPTIONS,
    queryKey: [...OP_KEY, 'report', report, params],
    queryFn: opList<HostelOperationsReport>(`/reports/${report}${qs(params)}`),
  })

export type OperationsWriteMethod = 'post' | 'put'

const useHostelWrite = (prefix: string) => {
  const queryClient = useQueryClient()
  return async (method: OperationsWriteMethod, path: string, body?: unknown) => {
    const { data } = await apiClient.request({
      method,
      url: `${prefix}${path}`,
      data: body,
    })
    await queryClient.invalidateQueries({ queryKey: HOSTEL_KEY, refetchType: 'none' })
    try {
      await queryClient.refetchQueries({ queryKey: HOSTEL_KEY, type: 'all' })
    } catch {
      // Write succeeded; hostel queries also refetch on mount.
    }
    return data
  }
}

export const useHostelOperationsWrite = () =>
  useHostelWrite('/api/v1/hostel/operations')

/** Writes go through the canonical Attendance Engine adapter. */
export const useHostelAttendanceWrite = () =>
  useHostelWrite('/api/v1/hostel/attendance')
