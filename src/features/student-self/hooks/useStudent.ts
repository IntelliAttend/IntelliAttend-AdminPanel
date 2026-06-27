import { useQuery, useMutation } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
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
      return data
    },
  })

export const useStudentAttendance = () =>
  useQuery<AttendanceSummary[]>({
    queryKey: ['student-attendance'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/student/attendance')
      return data
    },
  })

export const useStudentAttendanceDetail = (courseCode?: string) =>
  useQuery<AttendanceDetail[]>({
    queryKey: ['student-attendance-detail', courseCode],
    queryFn: async () => {
      const params = courseCode ? { course_code: courseCode } : {}
      const { data } = await apiClient.get('/api/v1/student/attendance/detail', { params })
      return data
    },
  })

export const useStudentResources = () =>
  useQuery<StudentResourceItem[]>({
    queryKey: ['student-resources'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/student/resources')
      return data
    },
  })

export const useStudentPresignedUrl = () =>
  useMutation({
    mutationFn: async (resourceId: string) => {
      const { data } = await apiClient.get(`/api/v1/student/resources/${resourceId}/presigned-url`)
      return data
    },
  })
