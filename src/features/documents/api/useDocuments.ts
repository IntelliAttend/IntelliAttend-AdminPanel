/**
 * Document series hooks — gapless, scoped numbering.
 *
 * Every number a school puts on paper comes from a series. Allocation
 * is row-locked on the server, so the client only ever asks for the next
 * number and displays what the server returns.
 */
import { useMutation, useQuery } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertShape } from '@shared/lib/responseGuards'
import type { AllocatedNumber, SeriesState } from '@features/workflow/types'

const DOCUMENTS = '/api/v1/documents'

export interface SeriesQuery {
  seriesKey: string
  scopeChain: string
  fiscalKey: string
}

export const useSeriesState = (q: SeriesQuery | null) =>
  useQuery<SeriesState>({
    queryKey: ['admin', 'documents', 'series', q?.seriesKey, q?.scopeChain, q?.fiscalKey],
    queryFn: async () => {
      const { data } = await apiClient.get(
        `${DOCUMENTS}/series/${encodeURIComponent(q!.seriesKey)}`,
        { params: { scope_chain: q!.scopeChain, fiscal_key: q!.fiscalKey } },
      )
      return assertShape<SeriesState>(data, ['series_key', 'next_value'], `${DOCUMENTS}/series`)
    },
    enabled: Boolean(q?.seriesKey),
  })

export const useTakeNumber = () =>
  useMutation({
    mutationFn: async (body: {
      series_key: string
      scope_chain: string
      fiscal_key: string
      prefix?: string | null
      suffix?: string | null
      padding?: number | null
    }) => {
      const { data } = await apiClient.post(`${DOCUMENTS}/number`, body)
      return assertShape<AllocatedNumber>(data, ['number', 'value'], `${DOCUMENTS}/number`)
    },
  })

export const useEnsureSeries = () =>
  useMutation({
    mutationFn: async (body: {
      series_key: string
      scope_chain: string
      fiscal_key: string
      prefix: string
      suffix: string
      padding: number
    }) => {
      const { data } = await apiClient.post(`${DOCUMENTS}/series`, body)
      return assertShape<SeriesState>(data, ['series_key', 'next_value'], `${DOCUMENTS}/series`)
    },
  })
