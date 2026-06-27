import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import type { AttendanceSummaryData, FacultyCohort, ResourceItem, TimetableSlot } from '../types'

export const useFacultyProfile = () =>
  useQuery({
    queryKey: ['faculty-profile'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/sync')
      return data
    },
  })

export const useFacultyCohorts = () =>
  useQuery<FacultyCohort[]>({
    queryKey: ['faculty-cohorts'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/cohorts')
      return data.cohorts || data || []
    },
  })

export const useFacultyTimetable = (weekStart?: string) =>
  useQuery<TimetableSlot[]>({
    queryKey: ['faculty-timetable', weekStart],
    queryFn: async () => {
      const params = weekStart ? { week_start: weekStart } : {}
      const { data } = await apiClient.get('/api/v1/faculty/timetable', { params })
      return data
    },
  })

export const useFacultyResources = (scope: string = 'faculty_private') =>
  useQuery<ResourceItem[]>({
    queryKey: ['faculty-resources', scope],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/resources', { params: { scope } })
      return data
    },
  })

export const useFacultyCollegeResources = () =>
  useQuery<ResourceItem[]>({
    queryKey: ['faculty-college-resources'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/college-resources')
      return data
    },
  })

export const useFacultyUploadResource = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ file, scope, allowedSections, onProgress }: { file: File; scope: string; allowedSections?: string; onProgress?: (pct: number) => void }) => {
      const form = new FormData()
      form.append('file', file)
      form.append('scope', scope)
      if (allowedSections) form.append('allowed_sections', allowedSections)
      const { data } = await apiClient.post('/api/v1/faculty/resources/upload', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: onProgress
          ? (e) => { if (e.total) onProgress(Math.round((e.loaded / e.total) * 100)) }
          : undefined,
      })
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['faculty-resources'] })
      qc.invalidateQueries({ queryKey: ['faculty-college-resources'] })
    },
  })
}

export const useFacultyDeleteResource = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (resourceId: string) => {
      const { data } = await apiClient.delete(`/api/v1/faculty/resources/${resourceId}`)
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['faculty-resources'] })
      qc.invalidateQueries({ queryKey: ['faculty-college-resources'] })
    },
  })
}

export const useFacultyPresignedUrl = () =>
  useMutation({
    mutationFn: async (resourceId: string) => {
      const { data } = await apiClient.get(`/api/v1/faculty/resources/${resourceId}/presigned-url`)
      return data
    },
  })

export const useFacultyPushToSession = () =>
  useMutation({
    mutationFn: async ({ resourceId, sessionId }: { resourceId: string; sessionId: string }) => {
      const { data } = await apiClient.post(`/api/v1/faculty/resources/${resourceId}/push-to-session`, { session_id: sessionId })
      return data
    },
  })

export const useFacultyPushToSection = () =>
  useMutation({
    mutationFn: async ({ resourceId, sectionId }: { resourceId: string; sectionId: string }) => {
      const { data } = await apiClient.post(`/api/v1/faculty/resources/${resourceId}/push-to-section`, { section_id: sectionId })
      return data
    },
  })

export const useFacultySessionHistory = (limit = 50, offset = 0) =>
  useQuery({
    queryKey: ['faculty-sessions', limit, offset],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/sessions/history', { params: { limit, offset } })
      return data
    },
  })

export const useFacultyAttendanceSummary = (sessionId: string) =>
  useQuery<AttendanceSummaryData>({
    queryKey: ['faculty-attendance-summary', sessionId],
    queryFn: async () => {
      const { data } = await apiClient.get(`/api/v1/faculty/attendance-summary/${sessionId}`)
      return data
    },
    enabled: !!sessionId,
  })
