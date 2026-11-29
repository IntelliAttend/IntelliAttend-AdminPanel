/**
 * Report catalogue hooks.
 *
 * A report is a definition on the server: the columns, the formulas and the
 * saved views all live there. The client picks one, runs it, and renders
 * whatever comes back - it never draws columns itself.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray, assertShape } from '@shared/lib/responseGuards'
import type {
  ReportDefinition,
  ReportDefinitionDetail,
  ReportResult,
  ReportSavedView,
} from '../types'

const REPORTING = '/api/v1/reporting'

export const useReportDefinitions = () =>
  useQuery<ReportDefinition[]>({
    queryKey: ['admin', 'reports', 'definitions'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${REPORTING}/definitions`)
      const items = (data as { items?: ReportDefinition[] })?.items
      return assertArray<ReportDefinition>(items, `${REPORTING}/definitions`)
    },
  })

export const useReportColumns = (code: string | undefined) =>
  useQuery<ReportDefinitionDetail>({
    queryKey: ['admin', 'reports', 'definition', code],
    queryFn: async () => {
      const { data } = await apiClient.get(`${REPORTING}/definitions/${code}`)
      return assertShape<ReportDefinitionDetail>(
        data,
        ['columns', 'name'],
        `${REPORTING}/definitions/${code}`,
      )
    },
    enabled: Boolean(code),
  })

export const useRunReport = (code: string | undefined) =>
  useQuery<ReportResult>({
    queryKey: ['admin', 'reports', 'run', code],
    queryFn: async () => {
      const { data } = await apiClient.post(`${REPORTING}/${code}/run`, { limit: 500 })
      return assertShape<ReportResult>(
        data,
        ['columns', 'rows'],
        `${REPORTING}/${code}/run`,
      )
    },
    enabled: Boolean(code),
  })

export const useSaveReportView = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      code,
      name,
      visibleColumns,
    }: {
      code: string
      name: string
      visibleColumns: string[]
    }) => {
      const { data } = await apiClient.post(`${REPORTING}/definitions/${code}/views`, {
        name,
        visible_columns: visibleColumns,
      })
      return data as { id: string }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'reports'] }),
  })
}

export const useReportViews = (code: string | undefined) =>
  useQuery<ReportSavedView[]>({
    queryKey: ['admin', 'reports', 'views', code],
    queryFn: async () => {
      const { data } = await apiClient.get(`${REPORTING}/definitions/${code}/views`)
      const items = (data as { items?: ReportSavedView[] })?.items
      return assertArray<ReportSavedView>(items, `${REPORTING}/definitions/${code}/views`)
    },
    enabled: Boolean(code),
  })
