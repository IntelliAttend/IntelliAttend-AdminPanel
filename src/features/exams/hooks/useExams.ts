/**
 * Examination hooks.
 *
 * An exam is a workflow too: draft -> scheduled -> approved -> conducted ->
 * evaluated -> published. The page offers the next action the flow allows
 * and nothing more, so the office cannot take a step the workflow refuses.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray, assertShape } from '@shared/lib/responseGuards'
import type {
  ExamCycle,
  ExamCycleDetail,
  ExamEvaluation,
  ExamSeatMap,
  ExamType,
} from '../types'

const EXAMS = '/api/v1/exams'

export type ExamAction =
  | 'schedule'
  | 'approve'
  | 'conduct'
  | 'evaluate'
  | 'publish'
  | 'cancel'

export const useExamTypes = () =>
  useQuery<ExamType[]>({
    queryKey: ['admin', 'exams', 'types'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${EXAMS}/types`)
      const items = (data as { items?: ExamType[] })?.items
      return assertArray<ExamType>(items, `${EXAMS}/types`)
    },
  })

export const useExamCycles = (status?: string) =>
  useQuery<ExamCycle[]>({
    queryKey: ['admin', 'exams', 'cycles', status ?? ''],
    queryFn: async () => {
      const { data } = await apiClient.get(`${EXAMS}/cycles`, { params: { status } })
      const items = (data as { items?: ExamCycle[] })?.items
      return assertArray<ExamCycle>(items, `${EXAMS}/cycles`)
    },
  })

export const useExamCycle = (cycleId: string | undefined) =>
  useQuery<ExamCycleDetail>({
    queryKey: ['admin', 'exams', 'cycle', cycleId],
    queryFn: async () => {
      const { data } = await apiClient.get(`${EXAMS}/cycles/${cycleId}`)
      return assertShape<ExamCycleDetail>(
        data,
        ['id', 'name', 'subjects'],
        `${EXAMS}/cycles/${cycleId}`,
      )
    },
    enabled: Boolean(cycleId),
  })

export const useCreateExamCycle = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      exam_type_code: string
      name: string
      section_id?: string | null
      programme_id?: string | null
      academic_year?: string | null
      exam_date?: string | null
    }) => {
      const { data } = await apiClient.post(`${EXAMS}/cycles`, payload)
      return data as ExamCycle
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'exams'] }),
  })
}

export const useAddExamSubject = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      cycleId,
      subject_code,
      name,
      max_marks,
    }: {
      cycleId: string
      subject_code: string
      name: string
      max_marks: number
    }) => {
      const { data } = await apiClient.post(`${EXAMS}/cycles/${cycleId}/subjects`, {
        subject_code,
        name,
        max_marks,
      })
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'exams'] }),
  })
}

export const useRegisterCandidates = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (cycleId: string) => {
      const { data } = await apiClient.post(`${EXAMS}/cycles/${cycleId}/register`)
      return data as { exam_cycle_id: string; registered: number }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'exams'] }),
  })
}

export const useAllocateSeating = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ cycleId, room_ids }: { cycleId: string; room_ids: string[] }) => {
      const { data } = await apiClient.post(`${EXAMS}/cycles/${cycleId}/seating`, {
        room_ids,
      })
      return data as { exam_cycle_id: string; seated: number }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'exams'] }),
  })
}

export const useExamSeatMap = (cycleId: string | undefined, roomId: string | undefined) =>
  useQuery<ExamSeatMap>({
    queryKey: ['admin', 'exams', 'seat-map', cycleId, roomId],
    queryFn: async () => {
      const { data } = await apiClient.get(`${EXAMS}/cycles/${cycleId}/seat-map`, {
        params: { room_id: roomId },
      })
      return assertShape<ExamSeatMap>(
        data,
        ['exam_cycle_id', 'room_id', 'seats'],
        `${EXAMS}/cycles/${cycleId}/seat-map`,
      )
    },
    enabled: Boolean(cycleId && roomId),
  })

export const useEnterExamMarks = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      cycleId,
      marks,
    }: {
      cycleId: string
      marks: { registration_id: string; exam_subject_id: string; marks_obtained: number | null }[]
    }) => {
      const { data } = await apiClient.post(`${EXAMS}/cycles/${cycleId}/marks`, { marks })
      return data as { exam_cycle_id: string; entered: number }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'exams'] }),
  })
}

export const useEvaluateExam = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (cycleId: string) => {
      const { data } = await apiClient.post(`${EXAMS}/cycles/${cycleId}/evaluate`)
      return data as ExamEvaluation
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'exams'] }),
  })
}

export const useExamAction = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({
      cycleId,
      action,
      comment,
    }: {
      cycleId: string
      action: ExamAction
      comment?: string
    }) => {
      const { data } = await apiClient.post(`${EXAMS}/cycles/${cycleId}/act`, {
        action,
        comment,
      })
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'exams'] }),
  })
}
