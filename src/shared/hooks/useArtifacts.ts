/** Two-step attachment contract: upload files first, then post their IDs. */
import { useMutation } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import type { ArtifactUploadResult, ArtifactUrlResult } from '@shared/types/artifact'

interface UploadVars {
  files: File[]
  kind: string
  entity_type: string
  entity_id?: string
}

const uploadOne = async (file: File, vars: UploadVars): Promise<ArtifactUploadResult> => {
  const form = new FormData()
  form.append('file', file)
  form.append('kind', vars.kind)
  form.append('entity_type', vars.entity_type)
  if (vars.entity_id) form.append('entity_id', vars.entity_id)
  const { data } = await apiClient.post('/api/v1/artifacts', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 180_000,
  })
  if (data && data.success === false) throw new Error(data.error || 'Upload failed')
  return data
}

export const useUploadArtifacts = () =>
  useMutation({
    mutationFn: async (vars: UploadVars): Promise<string[]> => {
      const ids: string[] = []
      for (const file of vars.files) {
        const result = await uploadOne(file, vars)
        ids.push(result.artifact_id)
      }
      return ids
    },
  })

export interface CaptureCodeResult {
  artifact_id: string
  code: string
  expires_at: string
  kind: string
  file_name: string
}

export const useCaptureArtifact = () =>
  useMutation({
    mutationFn: async (file: File): Promise<CaptureCodeResult> => {
      const form = new FormData()
      form.append('file', file)
      const { data } = await apiClient.post('/api/v1/artifacts/capture', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 180_000,
      })
      if (data && data.success === false) throw new Error(data.error || 'Capture upload failed')
      return data as CaptureCodeResult
    },
  })

export const useRedeemCapture = () =>
  useMutation({
    mutationFn: async (vars: {
      code: string
      entity_type?: string
      entity_id?: string
    }): Promise<{ artifact_id: string; bound: boolean }> => {
      const { data } = await apiClient.post('/api/v1/artifacts/redeem', vars)
      return data
    },
  })

export const useArtifactUrl = () =>
  useMutation({
    mutationFn: async (artifactId: string): Promise<ArtifactUrlResult> =>
      (await apiClient.get(`/api/v1/artifacts/${artifactId}/url`)).data,
  })
