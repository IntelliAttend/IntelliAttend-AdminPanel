/**
 * Messaging hooks - channels, the DND list and the SMS delivery log.
 *
 * The delivery log is what makes a bulk message trustworthy: a campaign can
 * say "812 sent, 3 failed, 12 skipped as DND" because every attempt is a
 * row.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray, assertShape } from '@shared/lib/responseGuards'
import type {
  CampaignReport,
  ChannelConfig,
  CommunicationStatus,
  DndNumber,
  EmailResult,
  SmsResult,
  WhatsappResult,
  WhatsappStatus,
  WhatsappTemplate,
} from '../types'

const MESSAGING = '/api/v1/messaging'
const WHATSAPP = '/api/v1/whatsapp'

export const useDndNumbers = () =>
  useQuery<DndNumber[]>({
    queryKey: ['admin', 'messaging', 'dnd'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${MESSAGING}/dnd`)
      const items = (data as { items?: DndNumber[] })?.items
      return assertArray<DndNumber>(items, `${MESSAGING}/dnd`)
    },
  })

export const useAddDnd = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { phone: string; reason?: string | null; source?: string | null }) => {
      const { data } = await apiClient.post(`${MESSAGING}/dnd`, payload)
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'messaging'] }),
  })
}

export const useSendSms = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      phone: string
      body: string
      event?: string | null
      campaign_id?: string | null
      recipient_user_id?: string | null
    }) => {
      const { data } = await apiClient.post(`${MESSAGING}/sms`, payload)
      return data as SmsResult
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'messaging'] }),
  })
}

export const useChannels = () =>
  useQuery<ChannelConfig[]>({
    queryKey: ['admin', 'messaging', 'channels'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${MESSAGING}/channels`)
      const items = (data as { items?: ChannelConfig[] })?.items
      return assertArray<ChannelConfig>(items, `${MESSAGING}/channels`)
    },
  })

export const useSetChannel = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { event: string; channel: string; is_enabled: boolean }) => {
      const { data } = await apiClient.post(`${MESSAGING}/channels`, payload)
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'messaging'] }),
  })
}

export const useCommunicationStatus = () =>
  useQuery<CommunicationStatus>({
    queryKey: ['admin', 'messaging', 'communication-status'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${MESSAGING}/status`)
      return assertShape<CommunicationStatus>(data, ['channels'], `${MESSAGING}/status`)
    },
  })

export const useSendEmail = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      recipient: string
      subject: string
      body: string
      event?: string | null
      campaign_id?: string | null
      recipient_user_id?: string | null
    }) => {
      const { data } = await apiClient.post(`${MESSAGING}/email`, payload)
      return data as EmailResult
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'messaging'] }),
  })
}

export const useWhatsappStatus = () =>
  useQuery<WhatsappStatus>({
    queryKey: ['admin', 'messaging', 'whatsapp-status'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${WHATSAPP}/status`)
      return assertShape<WhatsappStatus>(data, ['enabled'], `${WHATSAPP}/status`)
    },
  })

export const useSendWhatsapp = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { phone: string; body: string; fallback_to_sms?: boolean }) => {
      const { data } = await apiClient.post(`${WHATSAPP}/send-text`, payload)
      return data as WhatsappResult
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'messaging'] }),
  })
}

export const useWhatsappTemplates = () =>
  useQuery<WhatsappTemplate[]>({
    queryKey: ['admin', 'messaging', 'whatsapp-templates'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${WHATSAPP}/templates`)
      return assertArray<WhatsappTemplate>(data, `${WHATSAPP}/templates`)
    },
  })

export const useCampaignReport = (campaignId: string | undefined) =>
  useQuery<CampaignReport>({
    queryKey: ['admin', 'messaging', 'campaign', campaignId],
    queryFn: async () => {
      const { data } = await apiClient.get(`${MESSAGING}/campaigns/${campaignId}`)
      return assertShape<CampaignReport>(
        data,
        ['campaign_id', 'total'],
        `${MESSAGING}/campaigns/${campaignId}`,
      )
    },
    enabled: Boolean(campaignId),
  })
