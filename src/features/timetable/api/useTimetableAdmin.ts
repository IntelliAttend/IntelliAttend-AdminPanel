import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'

export interface PeriodGrid {
  id: string
  code: string
  name: string
  scope_type: string
  scope_id: string | null
  is_default: boolean
}

export interface PeriodRow {
  id?: number
  period_number: number
  label: string
  start_time: string
  end_time: string
  kind: 'class' | 'break' | 'lab'
  sort_order: number
}

export interface TimetableVersion {
  id: string
  section_id: string
  term_id: string | null
  grid_id: string | null
  status: 'draft' | 'published' | 'retired'
  version_no: number
  effective_from: string | null
  published_at: string | null
  notes: string | null
}

export interface TimetableEntry {
  id: number
  day_of_week: number
  period_id: number | null
  period_number: number | null
  entry_kind: string
  course_code: string | null
  exam_series_id: number | null
  faculty_id: string | null
  room_id: string | null
  slot_type: string
  is_lab: boolean
  notes: string | null
}

export interface TimetableVersionDetail extends TimetableVersion {
  entries: TimetableEntry[]
}

export interface SubstitutionPreview {
  leave_request_id: string
  faculty_id: string
  substitute_faculty_id: string | null
  status: string
  from_date: string
  to_date: string
  affected: Array<{
    date: string
    entry_id: number
    section_id: string
    period_number: number | null
    period_start: string | null
    period_end: string | null
    course_code: string | null
    room_id: string | null
    is_lab: boolean
  }>
  conflicts: Array<Record<string, unknown>>
  can_assign: boolean
}

const BASE = '/api/v2/admin'

// ── Period grids ─────────────────────────────────────────────────────────

export const usePeriodGrids = () =>
  useQuery<PeriodGrid[]>({
    queryKey: ['timetable', 'period-grids'],
    queryFn: async () => (await apiClient.get(`${BASE}/period-grids`)).data,
  })

export const useCreatePeriodGrid = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: { code: string; name: string }) =>
      (await apiClient.post(`${BASE}/period-grids`, body)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['timetable', 'period-grids'] }),
  })
}

export const usePeriods = (gridId: string | null) =>
  useQuery<PeriodRow[]>({
    queryKey: ['timetable', 'periods', gridId],
    enabled: Boolean(gridId),
    queryFn: async () => (await apiClient.get(`${BASE}/period-grids/${gridId}/periods`)).data,
  })

export const useSavePeriods = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ gridId, periods }: { gridId: string; periods: PeriodRow[] }) =>
      (await apiClient.put(`${BASE}/period-grids/${gridId}/periods`, periods)).data,
    onSuccess: (_data, vars) =>
      qc.invalidateQueries({ queryKey: ['timetable', 'periods', vars.gridId] }),
  })
}

// ── Versions ─────────────────────────────────────────────────────────────

export const useTimetableVersions = (sectionId: string) =>
  useQuery<TimetableVersion[]>({
    queryKey: ['timetable', 'versions', sectionId],
    enabled: Boolean(sectionId),
    queryFn: async () =>
      (await apiClient.get(`${BASE}/timetable-versions`, { params: { section_id: sectionId } })).data,
  })

export const useTimetableVersion = (versionId: string | null) =>
  useQuery<TimetableVersionDetail>({
    queryKey: ['timetable', 'version', versionId],
    enabled: Boolean(versionId),
    queryFn: async () =>
      (await apiClient.get(`${BASE}/timetable-versions/${versionId}`)).data,
  })

export const useCreateTimetableVersion = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: {
      section_id: string
      term_id?: string
      grid_id?: string
      source_version_id?: string
      notes?: string
    }) => (await apiClient.post(`${BASE}/timetable-versions`, body)).data,
    onSuccess: (_data, vars) =>
      qc.invalidateQueries({ queryKey: ['timetable', 'versions', vars.section_id] }),
  })
}

export const useUpsertTimetableEntry = (versionId: string) => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: Record<string, unknown>) =>
      (await apiClient.put(`${BASE}/timetable-versions/${versionId}/entries`, body)).data,
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: ['timetable', 'version', versionId] }),
  })
}

export const useValidateTimetableVersion = () =>
  useMutation({
    mutationFn: async (versionId: string) =>
      (await apiClient.post(`${BASE}/timetable-versions/${versionId}/validate`)).data,
  })

export const usePublishTimetableVersion = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ versionId, effectiveFrom }: { versionId: string; effectiveFrom?: string }) =>
      (
        await apiClient.post(`${BASE}/timetable-versions/${versionId}/publish`, {
          effective_from: effectiveFrom || undefined,
        })
      ).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['timetable', 'versions'] }),
  })
}

export const useRetireTimetableVersion = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (versionId: string) =>
      (await apiClient.post(`${BASE}/timetable-versions/${versionId}/retire`)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['timetable', 'versions'] }),
  })
}

// ── Substitution ─────────────────────────────────────────────────────────

export const useSubstitutionPreview = (leaveRequestId: string | null) =>
  useQuery<SubstitutionPreview>({
    queryKey: ['timetable', 'substitution-preview', leaveRequestId],
    enabled: Boolean(leaveRequestId),
    queryFn: async () =>
      (
        await apiClient.get(`${BASE}/substitutions/preview`, {
          params: { leave_request_id: leaveRequestId },
        })
      ).data,
  })

export const useAssignSubstitution = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (body: {
      leave_request_id: string
      substitute_faculty_id: string
      entry_ids?: number[]
      dates?: string[]
      room_id?: string
    }) => (await apiClient.post(`${BASE}/substitutions`, body)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['timetable', 'substitution-preview'] }),
  })
}

export const useCancelSubstitution = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (leaveRequestId: string) =>
      (await apiClient.delete(`${BASE}/substitutions/${leaveRequestId}`)).data,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['timetable', 'substitution-preview'] }),
  })
}
