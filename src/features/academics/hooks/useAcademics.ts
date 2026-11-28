/**
 * Academics hooks - grade scales, report cards, transcripts.
 *
 * The pass mark lives in the scale, not in the code. One school passes at
 * 33%, another at 40%, and a programme can carry its own scale.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray, assertShape } from '@shared/lib/responseGuards'
import type { GradeScale, SectionReportCards, Transcript } from '../types'

const ACADEMICS = '/api/v1/academics'

export interface GradeBandSpec {
  code: string
  name: string
  min_percentage: number
  max_percentage: number
  grade_point?: number | null
  is_passing?: boolean
}

export const useGradeScales = () =>
  useQuery<GradeScale[]>({
    queryKey: ['admin', 'academics', 'grade-scales'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${ACADEMICS}/grade-scales`)
      const items = (data as { items?: GradeScale[] })?.items
      return assertArray<GradeScale>(items, `${ACADEMICS}/grade-scales`)
    },
  })

export const useCreateGradeScale = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      code: string
      name: string
      bands: GradeBandSpec[]
      passing_percentage?: number
      scope_type?: string
      scope_id?: string | null
    }) => {
      const { data } = await apiClient.post(`${ACADEMICS}/grade-scales`, payload)
      return data as GradeScale
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'academics'] }),
  })
}

export const useSectionReportCards = (cycleId: string | undefined) =>
  useQuery<SectionReportCards>({
    queryKey: ['admin', 'academics', 'report-cards', cycleId],
    queryFn: async () => {
      const { data } = await apiClient.get(`${ACADEMICS}/report-cards/${cycleId}`)
      return assertShape<SectionReportCards>(
        data,
        ['exam_cycle_id', 'cards'],
        `${ACADEMICS}/report-cards/${cycleId}`,
      )
    },
    enabled: Boolean(cycleId),
  })

export const useStudentReportCard = (
  cycleId: string | undefined,
  studentId: string | undefined,
) =>
  useQuery<SectionReportCards>({
    queryKey: ['admin', 'academics', 'report-card', cycleId, studentId],
    queryFn: async () => {
      const { data } = await apiClient.get(`${ACADEMICS}/report-cards/${cycleId}/${studentId}`)
      return assertShape<SectionReportCards>(
        data,
        ['exam_cycle_id', 'cards'],
        `${ACADEMICS}/report-cards/${cycleId}/${studentId}`,
      )
    },
    enabled: Boolean(cycleId && studentId),
  })

export const useTranscript = (studentId: string | undefined) =>
  useQuery<Transcript>({
    queryKey: ['admin', 'academics', 'transcript', studentId],
    queryFn: async () => {
      const { data } = await apiClient.get(`${ACADEMICS}/transcript/${studentId}`)
      return assertShape<Transcript>(
        data,
        ['student_id', 'entries', 'count'],
        `${ACADEMICS}/transcript/${studentId}`,
      )
    },
    enabled: Boolean(studentId),
  })
