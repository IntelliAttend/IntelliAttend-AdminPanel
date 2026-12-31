/**
 * Structure hooks — campuses, academic terms, admission batches.
 *
 * Institution is the tenant; a campus is a physical site inside it.
 * Terms own the academic year; batches own the intake cohort.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray } from '@shared/lib/responseGuards'
import type { BatchItem, CampusItem, TermItem } from '../types'

const CAMPUSES = '/api/v1/campuses'
const ACADEMICS = '/api/v1/academics'

export const useCampuses = (enabled = true) =>
  useQuery<CampusItem[]>({
    queryKey: ['admin', 'structure', 'campuses'],
    queryFn: async () => {
      const { data } = await apiClient.get(CAMPUSES)
      return assertArray<CampusItem>((data as { items?: CampusItem[] })?.items, CAMPUSES)
    },
    enabled,
  })

export const useCreateCampus = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: { code: string; name: string; id?: string }) => {
      const { data } = await apiClient.post(CAMPUSES, body)
      return data as CampusItem
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['admin', 'structure', 'campuses'] })
      await qc.refetchQueries({ queryKey: ['admin', 'structure', 'campuses'] })
    },
  })
}

export const useTerms = (academicYear?: string) =>
  useQuery<TermItem[]>({
    queryKey: ['admin', 'structure', 'terms', academicYear ?? 'all'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${ACADEMICS}/terms`, {
        params: academicYear ? { academic_year: academicYear } : undefined,
      })
      return assertArray<TermItem>((data as { items?: TermItem[] })?.items, `${ACADEMICS}/terms`)
    },
  })

export const useCreateTerm = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: {
      code: string
      name: string
      academic_year: string
      semester: string
      term_scheme: string
      term_no?: number | null
      starts_on?: string | null
      ends_on?: string | null
      source?: string
    }) => {
      const { data } = await apiClient.post(`${ACADEMICS}/terms`, body)
      return data as TermItem
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'structure'] }),
  })
}

export const useConfirmTerm = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ id, starts_on, ends_on }: { id: string; starts_on: string; ends_on: string }) => {
      const { data } = await apiClient.post(`${ACADEMICS}/terms/${id}/confirm`, { starts_on, ends_on })
      return data as TermItem
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'structure'] }),
  })
}

export const useActivateTerm = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      const { data } = await apiClient.post(`${ACADEMICS}/terms/${id}/activate`)
      return data as TermItem
    },
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['admin', 'structure', 'terms'] })
      await qc.refetchQueries({ queryKey: ['admin', 'structure', 'terms'] })
    },
  })
}

export interface ProgramItem {
  id: string
  code: string | null
  name: string
  department_id: string
  duration_years: number
}

export const usePrograms = () =>
  useQuery<ProgramItem[]>({
    queryKey: ['admin', 'structure', 'programs'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${ACADEMICS}/programs`)
      return assertArray<ProgramItem>((data as { items?: ProgramItem[] })?.items, `${ACADEMICS}/programs`)
    },
  })

export const useCreateProgram = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: { id?: string; name: string; department_id: string; code?: string; duration_years?: number }) => {
      const { data } = await apiClient.post(`${ACADEMICS}/programs`, body)
      return data as ProgramItem
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'structure'] }),
  })
}

export const useBatches = (admissionYear?: number) =>
  useQuery<BatchItem[]>({
    queryKey: ['admin', 'structure', 'batches', admissionYear ?? 'all'],
    queryFn: async () => {
      const { data } = await apiClient.get(`${ACADEMICS}/batches`, {
        params: admissionYear ? { admission_year: admissionYear } : undefined,
      })
      return assertArray<BatchItem>((data as { items?: BatchItem[] })?.items, `${ACADEMICS}/batches`)
    },
  })

export const useCreateBatch = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: {
      code: string
      name: string
      admission_year: number
      program_id?: string | null
      regulation_id?: string | null
      starts_on?: string | null
      ends_on?: string | null
    }) => {
      const { data } = await apiClient.post(`${ACADEMICS}/batches`, body)
      return data as BatchItem
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'structure'] }),
  })
}

/** Hard-delete an unused programme (409 while sections reference it). */
export const useDeleteProgram = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`${ACADEMICS}/programs/${id}`)
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'structure'] }),
  })
}

/** Hard-delete an unused term (409 for the active term / section-linked). */
export const useDeleteTerm = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`${ACADEMICS}/terms/${id}`)
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'structure'] }),
  })
}

/** Hard-delete an unused intake batch (409 while in use). */
export const useDeleteBatch = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`${ACADEMICS}/batches/${id}`)
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'structure'] }),
  })
}

/** Campuses are never hard-deleted (records point at them): deactivate. */
export const useDeactivateCampus = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (id: string) => {
      await apiClient.post(`${CAMPUSES}/${id}/deactivate`)
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ['admin', 'structure', 'campuses'] }),
  })
}

/** A read-only roll-number proposal for one section (human confirms at enrolment). */
export interface RollSuggestion {
  section_id: string
  section_name: string
  series_key: string
  scope_chain: string
  fiscal_key: string
  configured: boolean
  active: boolean
  suggested_roll_number: string | null
  collision: boolean
  message: string
  last_issued_value?: number | null
  format_locked?: boolean
}

export const useRollSuggestion = (sectionId: string | null | undefined, enabled = true) =>
  useQuery<RollSuggestion>({
    queryKey: ['admin', 'structure', 'roll-suggestion', sectionId ?? 'none'],
    enabled: enabled && Boolean(sectionId),
    retry: false,
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/documents/roll/suggest', {
        params: { section_id: sectionId },
      })
      return data as RollSuggestion
    },
  })

/** Hard-delete a subject by code (curriculum cleanup). */
export const useDeleteSubject = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (code: string) => {
      await apiClient.delete(`/api/v2/admin/subjects/${code}`)
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'subjects'] })
      void qc.invalidateQueries({ queryKey: ['admin', 'structure'] })
    },
  })
}
