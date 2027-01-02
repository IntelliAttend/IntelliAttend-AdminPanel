import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray } from '@shared/lib/responseGuards';
import { useAuthStore } from '@store/authStore';
import type { AttendanceDetail, AttendanceSummary, StudentLeaveBalance, StudentLeaveRequest, StudentProfile, StudentResourceItem, StudentTimetableSlot } from '../types'

export const useStudentProfile = () => {
  const role = useAuthStore((s) => s.role)
  const modules = useAuthStore((s) => (s.claims?.modules as string[] | undefined) ?? [])
  const hasAttendance = modules.includes('attendance_core') || role === 'student'
  return useQuery<StudentProfile>({
    queryKey: ['student-profile'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/student/profile')
      return data
    },
    enabled: role === 'student' || hasAttendance,
    retry: false,
  })
}

export const useStudentTimetable = (weekStart?: string) =>
  useQuery<StudentTimetableSlot[]>({
    queryKey: ['student-timetable', weekStart],
    queryFn: async () => {
      const params = weekStart ? { week_start: weekStart } : {}
      const { data } = await apiClient.get('/api/v1/student/timetable', { params })
      return assertArray<StudentTimetableSlot>(data, 'src/features/student-self/hooks/useStudent.ts');
    },
  })

export const useStudentAttendance = () =>
  useQuery<AttendanceSummary[]>({
    queryKey: ['student-attendance'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/student/attendance')
      return assertArray<AttendanceSummary>(data, 'src/features/student-self/hooks/useStudent.ts');
    },
  })

export const useStudentAttendanceDetail = (courseCode?: string) =>
  useQuery<AttendanceDetail[]>({
    queryKey: ['student-attendance-detail', courseCode],
    queryFn: async () => {
      const params = courseCode ? { course_code: courseCode } : {}
      const { data } = await apiClient.get('/api/v1/student/attendance/detail', { params })
      return assertArray<AttendanceDetail>(data, 'src/features/student-self/hooks/useStudent.ts');
    },
  })

export const useStudentResources = () =>
  useQuery<StudentResourceItem[]>({
    queryKey: ['student-resources'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/student/resources')
      return assertArray<StudentResourceItem>(data, 'src/features/student-self/hooks/useStudent.ts');
    },
  })

export const useStudentPresignedUrl = () =>
  useMutation({
    mutationFn: async (resourceId: string) => {
      const { data } = await apiClient.get(`/api/v1/student/resources/${resourceId}/presigned-url`)
      return data
    },
  })

// ─── Leave Hooks ──────────────────────────────────────────────────────

export const useStudentLeaves = () =>
  useQuery<{ requests: StudentLeaveRequest[]; balances: Record<string, StudentLeaveBalance> }>({
    queryKey: ['student-leaves'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/student/leaves/mine')
      return data
    },
  })

export const useApplyStudentLeave = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      leave_type: string
      from_date: string
      to_date: string
      reason: string
      attachment_ids?: string[]
    }) => {
      const { data } = await apiClient.post('/api/v1/student/leaves', payload)
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['student-leaves'] }),
  })
}

export const useCancelStudentLeave = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (requestId: string) => {
      const { data } = await apiClient.post(`/api/v1/student/leaves/${requestId}/cancel`)
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['student-leaves'] }),
  })
}
