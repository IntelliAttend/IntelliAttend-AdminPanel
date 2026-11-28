/**
 * Integration hooks - webhooks and API keys.
 *
 * The raw API key is shown once, at creation. After that only its prefix
 * and counters are visible, because the server stores a hash.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray } from '@shared/lib/responseGuards'
import type { ApiKeySummary, WebhookEndpoint } from '../types'

const INTEGRATIONS = '/api/v1/integrations'

export const useWebhooks = () =>
  useQuery<WebhookEndpoint[]>({
    queryKey: ['admin', 'integrations', 'webhooks'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${INTEGRATIONS}/webhooks`)
      const items = (data as { items?: WebhookEndpoint[] })?.items
      return assertArray<WebhookEndpoint>(items, `${INTEGRATIONS}/webhooks`)
    },
  })

export const useRegisterWebhook = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { name: string; url: string; events: string[] }) => {
      const { data } = await apiClient.post(`${INTEGRATIONS}/webhooks`, payload)
      return data as WebhookEndpoint & { secret: string }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'integrations'] }),
  })
}

export const useApiKeys = () =>
  useQuery<ApiKeySummary[]>({
    queryKey: ['admin', 'integrations', 'api-keys'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${INTEGRATIONS}/api-keys`)
      const items = (data as { items?: ApiKeySummary[] })?.items
      return assertArray<ApiKeySummary>(items, `${INTEGRATIONS}/api-keys`)
    },
  })

export const useCreateApiKey = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { name: string; scopes: string[]; expires_in_days?: number | null }) => {
      const { data } = await apiClient.post(`${INTEGRATIONS}/api-keys`, payload)
      return data as ApiKeySummary & { key: string }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'integrations'] }),
  })
}

export const useRevokeApiKey = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (keyId: string) => {
      const { data } = await apiClient.delete(`${INTEGRATIONS}/api-keys/${keyId}`)
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'integrations'] }),
  })
}
