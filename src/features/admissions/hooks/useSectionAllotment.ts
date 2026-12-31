import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import type { SectionRecord } from '@hooks/useApi'
import { assertArray } from '@shared/lib/responseGuards'

export const STUDENT_DRAG_MIME = 'application/x-ia-student'
export const ROSTER_QUERY_KEY = ['admin', 'students', 'roster'] as const

export interface StudentDragPayload {
  studentId: string
  sectionId: string | null
  name?: string
}

// The live drag payload is kept outside React state so dragover/drop handlers
// can accept a drop even before the dragstart re-render has committed.
let activeStudentDrag: StudentDragPayload | null = null

export function getActiveStudentDrag(): StudentDragPayload | null {
  return activeStudentDrag
}

export function clearActiveStudentDrag(): void {
  activeStudentDrag = null
}

/** Put both a structured payload and plain text on the drag so any drop zone can resolve the source. */
export function writeStudentDrag(dataTransfer: DataTransfer, payload: StudentDragPayload): void {
  activeStudentDrag = payload
  dataTransfer.effectAllowed = 'move'
  dataTransfer.setData(STUDENT_DRAG_MIME, JSON.stringify(payload))
  dataTransfer.setData('text/plain', payload.studentId)
}

/** Read the dragged student + source section from a drop event's dataTransfer. */
export function parseStudentDrag(dataTransfer: DataTransfer | null | undefined): StudentDragPayload | null {
  if (!dataTransfer) return null
  try {
    const raw = dataTransfer.getData(STUDENT_DRAG_MIME)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StudentDragPayload>
      if (parsed && typeof parsed.studentId === 'string') {
        return {
          studentId: parsed.studentId,
          sectionId: typeof parsed.sectionId === 'string' ? parsed.sectionId : null,
          name: typeof parsed.name === 'string' ? parsed.name : undefined,
        }
      }
    }
  } catch {
    // Fall back to the plain-text student id below.
  }
  const id = dataTransfer.getData('text/plain')
  return id ? { studentId: id, sectionId: null } : null
}

export interface RosterStudent {
  id: string
  student_id?: string | null
  name: string
  full_name?: string | null
  email: string
  roll_number?: string | null
  admission_no?: string | null
  class_level?: string | null
  gender?: string | null
  dob?: string | null
  guardian_name?: string | null
  guardian_phone?: string | null
  phone?: string | null
  section_id?: string | null
  section?: string | null
  status?: string | null
}

/** All active students allotted to one section (StudentProfile.section_id). */
export const useSectionRoster = (sectionId: string | null | undefined, enabled = true) =>
  useQuery<RosterStudent[]>({
    queryKey: ['admin', 'students', 'roster', sectionId ?? ''],
    enabled: Boolean(sectionId) && enabled,
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v2/admin/students', {
        params: { section: sectionId, limit: 5000 },
      })
      return assertArray<RosterStudent>(data, '/api/v2/admin/students')
    },
  })

function invalidateAllotment(qc: ReturnType<typeof useQueryClient>) {
  void qc.invalidateQueries({ queryKey: ['admin', 'students'] })
  void qc.invalidateQueries({ queryKey: ['admin', 'sections'] })
  void qc.invalidateQueries({ queryKey: ['admin', 'admissions'] })
}

type RosterSnapshot = Array<[readonly unknown[], RosterStudent[] | undefined]>

const rosterSectionId = (key: readonly unknown[]): string => String(key[3] ?? '')

/** Reflect a move in the cached section list immediately (roster_count). */
function adjustSectionRosterCounts(
  qc: ReturnType<typeof useQueryClient>,
  deltas: Record<string, number>,
): void {
  qc.setQueryData<SectionRecord[]>(['admin', 'sections'], (old) =>
    old?.map((section) => {
      const delta = deltas[section.id]
      if (!delta) return section
      return {
        ...section,
        roster_count: Math.max(0, (section.roster_count ?? 0) + delta),
      }
    }),
  )
}

/** Optimistically move a student between cached section rosters before the API answers. */
export const useAllotSection = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ studentId, sectionId }: { studentId: string; sectionId: string }) => {
      const { data } = await apiClient.post('/api/v2/admin/students/allot-section', {
        student_ids: [studentId],
        section_id: sectionId,
      })
      return data as { success: boolean; allotted: number }
    },
    onMutate: async ({ studentId, sectionId }) => {
      await qc.cancelQueries({ queryKey: ROSTER_QUERY_KEY })
      const previous = qc.getQueriesData<RosterStudent[]>({ queryKey: ROSTER_QUERY_KEY }) as RosterSnapshot
      const previousSections = qc.getQueryData<SectionRecord[]>(['admin', 'sections'])
      let moved: RosterStudent | undefined
      let sourceKey: readonly unknown[] | null = null
      for (const [key, list] of previous) {
        if (!Array.isArray(list)) continue
        const found = list.find((student) => student.id === studentId)
        if (found) {
          moved = found
          sourceKey = key
          break
        }
      }
      const sourceSectionId = moved?.section_id ?? (sourceKey ? rosterSectionId(sourceKey) : null)
      if (moved && sourceKey && sourceSectionId && sourceSectionId !== sectionId) {
        qc.setQueryData<RosterStudent[]>(sourceKey, (old) => (old ?? []).filter((s) => s.id !== studentId))
        qc.setQueryData<RosterStudent[]>(['admin', 'students', 'roster', sectionId], (old) =>
          old?.some((s) => s.id === studentId) ? old : old ? [...old, { ...moved!, section_id: sectionId }] : old,
        )
        adjustSectionRosterCounts(qc, { [sourceSectionId]: -1, [sectionId]: 1 })
      }
      return { previous, previousSections }
    },
    onError: (_error, _variables, context) => {
      context?.previous.forEach(([key, data]) => qc.setQueryData(key, data))
      if (context?.previousSections) qc.setQueryData(['admin', 'sections'], context.previousSections)
    },
    onSettled: () => invalidateAllotment(qc),
  })
}

/** Optimistically swap two cached section rosters before the API answers. */
export const useSwapSections = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ studentId, otherStudentId }: { studentId: string; otherStudentId: string }) => {
      const { data } = await apiClient.post('/api/v2/admin/students/swap-sections', {
        student_id: studentId,
        other_student_id: otherStudentId,
      })
      return data as { success: boolean; swapped: number }
    },
    onMutate: async ({ studentId, otherStudentId }) => {
      await qc.cancelQueries({ queryKey: ROSTER_QUERY_KEY })
      const previous = qc.getQueriesData<RosterStudent[]>({ queryKey: ROSTER_QUERY_KEY }) as RosterSnapshot
      let first: RosterStudent | undefined
      let second: RosterStudent | undefined
      let keyOne: readonly unknown[] | null = null
      let keyTwo: readonly unknown[] | null = null
      for (const [key, list] of previous) {
        if (!Array.isArray(list)) continue
        if (!first) {
          const found = list.find((student) => student.id === studentId)
          if (found) {
            first = found
            keyOne = key
          }
        }
        if (!second) {
          const found = list.find((student) => student.id === otherStudentId)
          if (found) {
            second = found
            keyTwo = key
          }
        }
      }
      if (first && second && keyOne && keyTwo && rosterSectionId(keyOne) !== rosterSectionId(keyTwo)) {
        const sectionOne = rosterSectionId(keyOne)
        const sectionTwo = rosterSectionId(keyTwo)
        qc.setQueryData<RosterStudent[]>(keyOne, (old) =>
          (old ?? []).map((student) =>
            student.id === studentId ? { ...second!, section_id: sectionOne } : student,
          ),
        )
        qc.setQueryData<RosterStudent[]>(keyTwo, (old) =>
          (old ?? []).map((student) =>
            student.id === otherStudentId ? { ...first!, section_id: sectionTwo } : student,
          ),
        )
      }
      return { previous }
    },
    onError: (_error, _variables, context) => {
      context?.previous.forEach(([key, data]) => qc.setQueryData(key, data))
    },
    onSettled: () => invalidateAllotment(qc),
  })
}
