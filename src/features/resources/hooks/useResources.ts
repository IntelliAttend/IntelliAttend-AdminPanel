import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import type { ResourceItem, ResourceUploadResponse, PresignedUrlResponse, ResourceActionResponse, PushResponse } from '../types'

export const useMyResources = () =>
  useQuery<ResourceItem[]>({
    queryKey: ['my-resources'],
    queryFn: async () => {
      const { data } = await apiClient.get<ResourceItem[]>('/api/v1/resources/my-resources')
      return data
    },
  })

export const useCollegeResources = () =>
  useQuery<ResourceItem[]>({
    queryKey: ['college-resources'],
    queryFn: async () => {
      const { data } = await apiClient.get<ResourceItem[]>('/api/v1/resources/college-resources')
      return data
    },
  })

export const useUploadResource = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ file, scope, allowedSections, subjectCode }: { file: File; scope: string; allowedSections?: string; subjectCode?: string }) => {
      const form = new FormData()
      form.append('file', file)
      form.append('scope', scope)
      if (allowedSections) form.append('allowed_sections', allowedSections)
      if (subjectCode) form.append('subject_code', subjectCode)
      const { data } = await apiClient.post<ResourceUploadResponse>('/api/v1/resources/upload', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-resources'] })
      queryClient.invalidateQueries({ queryKey: ['college-resources'] })
      queryClient.invalidateQueries({ queryKey: ['admin-resources'] })
    },
  })
}

export const useBulkUploadResource = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async ({ files, scope, subjectCode }: { files: File[]; scope: string; subjectCode?: string }) => {
      const results: ResourceUploadResponse[] = []
      for (const file of files) {
        const form = new FormData()
        form.append('file', file)
        form.append('scope', scope)
        if (subjectCode) form.append('subject_code', subjectCode)
        const { data } = await apiClient.post<ResourceUploadResponse>('/api/v1/resources/upload', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
        results.push(data)
      }
      return results
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-resources'] })
      queryClient.invalidateQueries({ queryKey: ['college-resources'] })
      queryClient.invalidateQueries({ queryKey: ['admin-resources'] })
    },
  })
}

export const usePresignedUrl = () =>
  useMutation({
    mutationFn: async (resourceId: string) => {
      const { data } = await apiClient.get<PresignedUrlResponse>(`/api/v1/resources/${resourceId}/presigned-url`)
      return data
    },
  })

export const useDeleteResource = () => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (resourceId: string) => {
      const { data } = await apiClient.delete<ResourceActionResponse>(`/api/v1/resources/${resourceId}`)
      return data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['my-resources'] })
      queryClient.invalidateQueries({ queryKey: ['college-resources'] })
    },
  })
}

export const usePushToSession = () =>
  useMutation({
    mutationFn: async ({ resourceId, sessionId }: { resourceId: string; sessionId: string }) => {
      const { data } = await apiClient.post<PushResponse>(`/api/v1/resources/${resourceId}/push-to-session`, {
        session_id: sessionId,
      })
      return data
    },
  })

export const usePushToSection = () =>
  useMutation({
    mutationFn: async ({ resourceId, sectionId }: { resourceId: string; sectionId: string }) => {
      const { data } = await apiClient.post<PushResponse>(`/api/v1/resources/${resourceId}/push-to-section`, {
        section_id: sectionId,
      })
      return data
    },
  })

export const useActiveSessions = () =>
  useQuery<{ id: string; section_id: string; course_code: string; status: string }[]>({
    queryKey: ['active-sessions'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/sessions', {
        params: { status: 'active', limit: 50 },
      })
      return data.sessions || data || []
    },
    enabled: false,
  })

export const useSections = () =>
  useQuery<{ id: string; name: string }[]>({
    queryKey: ['sections-list'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/classes/sections')
      return data.sections || data || []
    },
    enabled: false,
  })

export const useCourses = () =>
  useQuery<{ code: string; name: string; short_name: string | null }[]>({
    queryKey: ['courses-list'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/subjects')
      return data.subjects || data || []
    },
  })
