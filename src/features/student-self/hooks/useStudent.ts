import { useQuery, useMutation } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray } from '@shared/lib/responseGuards';
import type { AttendanceDetail, AttendanceSummary, StudentProfile, StudentResourceItem, StudentTimetableSlot } from '../types'

export const useStudentProfile = () =>
  useQuery<StudentProfile>({
    queryKey: ['student-profile'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/student/profile')
      return data
    },
  })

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
