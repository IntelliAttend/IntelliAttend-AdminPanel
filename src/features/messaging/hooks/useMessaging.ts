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
import type { CampaignReport, DndNumber, SmsResult } from '../types'

const MESSAGING = '/api/v1/messaging'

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
