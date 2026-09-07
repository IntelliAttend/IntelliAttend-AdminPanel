import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray } from '@shared/lib/responseGuards';
import type {
  AbsentStreak,
  AtRiskStudent,
  AttendanceSummaryData,
  FacultyCohort,
  FacultyReportOverview,
  FacultyStudent,
  ResourceItem,
  SessionStartResponse,
  SessionStateInfo,
  TimetableSlot,
  TopStudent,
} from '../types'

export const useFacultyProfile = () =>
  useQuery({
    queryKey: ['faculty-profile'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/sync')
      return data
    },
  })

export const useFacultyCohorts = () =>
  useQuery<FacultyCohort[]>({
    queryKey: ['faculty-cohorts'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/cohorts')
      return asList<FacultyCohort>(data, 'cohorts')
    },
  })

const DAY_NAMES = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

/** Unwrap list payloads that may nest under a key; reject non-array garbage. */
const asList = <T,>(data: unknown, key?: string): T[] => {
  const candidate =
    key && typeof data === 'object' && data !== null && !Array.isArray(data)
      ? (data as Record<string, unknown>)[key]
      : data
  return Array.isArray(candidate) ? (candidate as T[]) : []
}

// Normalize day_of_week which may be an integer (1-7), full name, or abbreviation
const normalizeDay = (d: any): string => {
  if (typeof d === 'number') return DAY_NAMES[d - 1] || ''
  if (typeof d === 'string') {
    const idx = DAY_NAMES.findIndex((n) => n.startsWith(d.toLowerCase()))
    return idx >= 0 ? DAY_NAMES[idx] : d.toLowerCase()
  }
  return ''
}

export const useFacultyTimetable = (weekStart?: string) =>
  useQuery<TimetableSlot[]>({
    queryKey: ['faculty-timetable', weekStart],
    queryFn: async () => {
      const params = weekStart ? { week_start: weekStart } : {}
      const { data } = await apiClient.get('/api/v1/faculty/timetable', { params })
      const rows = Array.isArray(data) ? data : data?.slots || []
      return rows.map((s: any) => ({
        ...s,
        day_of_week: normalizeDay(s.day_of_week),
        start_time: typeof s.start_time === 'string' ? s.start_time.slice(0, 5) : s.start_time,
        end_time: typeof s.end_time === 'string' ? s.end_time.slice(0, 5) : s.end_time,
      }))
    },
  })

export const useFacultyResources = (scope: string = 'faculty_private') =>
  useQuery<ResourceItem[]>({
    queryKey: ['faculty-resources', scope],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/resources', { params: { scope } })
      return assertArray<ResourceItem>(data, 'src/features/faculty-self/hooks/useFaculty.ts');
    },
  })

export const useFacultyCollegeResources = () =>
  useQuery<ResourceItem[]>({
    queryKey: ['faculty-college-resources'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/college-resources')
      return assertArray<ResourceItem>(data, 'src/features/faculty-self/hooks/useFaculty.ts');
    },
  })

export const useFacultyUploadResource = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ file, scope, allowedSections, onProgress }: { file: File; scope: string; allowedSections?: string; onProgress?: (pct: number) => void }) => {
      const form = new FormData()
      form.append('file', file)
      form.append('scope', scope)
      if (allowedSections) form.append('allowed_sections', allowedSections)
      const { data } = await apiClient.post('/api/v1/faculty/resources/upload', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: onProgress
          ? (e) => { if (e.total) onProgress(Math.round((e.loaded / e.total) * 100)) }
          : undefined,
      })
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['faculty-resources'] })
      qc.invalidateQueries({ queryKey: ['faculty-college-resources'] })
    },
  })
}

export const useFacultyDeleteResource = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (resourceId: string) => {
      const { data } = await apiClient.delete(`/api/v1/faculty/resources/${resourceId}`)
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['faculty-resources'] })
      qc.invalidateQueries({ queryKey: ['faculty-college-resources'] })
    },
  })
}

export const useFacultyPresignedUrl = () =>
  useMutation({
    mutationFn: async (resourceId: string) => {
      const { data } = await apiClient.get(`/api/v1/faculty/resources/${resourceId}/presigned-url`)
      return data
    },
  })

export const useFacultyPushToSession = () =>
  useMutation({
    mutationFn: async ({ resourceId, sessionId }: { resourceId: string; sessionId: string }) => {
      const { data } = await apiClient.post(`/api/v1/faculty/resources/${resourceId}/push-to-session`, { session_id: sessionId })
      return data
    },
  })

export const useFacultyPushToSection = () =>
  useMutation({
    mutationFn: async ({ resourceId, sectionId }: { resourceId: string; sectionId: string }) => {
      const { data } = await apiClient.post(`/api/v1/faculty/resources/${resourceId}/push-to-section`, { section_id: sectionId })
      return data
    },
  })

export const useFacultySessionHistory = (limit = 50, offset = 0) =>
  useQuery({
    queryKey: ['faculty-sessions', limit, offset],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/sessions/history', { params: { limit, offset } })
      return data
    },
  })

export const useFacultyAttendanceSummary = (sessionId: string) =>
  useQuery<AttendanceSummaryData>({
    queryKey: ['faculty-attendance-summary', sessionId],
    queryFn: async () => {
      const { data } = await apiClient.get(`/api/v1/faculty/attendance-summary/${sessionId}`)
      return data
    },
    enabled: !!sessionId,
  })

// ─── Reports Hooks ─────────────────────────────────────────────────────

export const useFacultyReportOverview = (academicYear?: string, semester?: string) =>
  useQuery<FacultyReportOverview>({
    queryKey: ['faculty-report-overview', academicYear, semester],
    queryFn: async () => {
      const params: Record<string, string> = {}
      if (academicYear) params.academic_year = academicYear
      if (semester) params.semester = semester
      const { data } = await apiClient.get('/api/v1/faculty/reports/overview', { params })
      return data
    },
  })

export const useFacultyCourseReport = (courseCode: string, sectionId?: string) =>
  useQuery<{
    course_code: string
    section_id?: string | null
    sessions: Array<Record<string, unknown>>
    students?: Array<Record<string, unknown>>
    day_distribution: Array<Record<string, unknown>>
  }>({
    queryKey: ['faculty-course-report', courseCode, sectionId],
    queryFn: async () => {
      const params = sectionId ? { section_id: sectionId } : {}
      const { data } = await apiClient.get(`/api/v1/faculty/reports/course/${courseCode}`, { params })
      return data
    },
    enabled: !!courseCode,
  })

export const useFacultyAtRiskStudents = (academicYear?: string, semester?: string) =>
  useQuery<AtRiskStudent[]>({
    queryKey: ['faculty-at-risk', academicYear, semester],
    queryFn: async () => {
      const params: Record<string, string> = {}
      if (academicYear) params.academic_year = academicYear
      if (semester) params.semester = semester
      const { data } = await apiClient.get('/api/v1/faculty/reports/students/at-risk', { params })
      return asList<AtRiskStudent>(data, 'students')
    },
  })

export const useFacultyTopStudents = (academicYear?: string, semester?: string) =>
  useQuery<TopStudent[]>({
    queryKey: ['faculty-top-students', academicYear, semester],
    queryFn: async () => {
      const params: Record<string, string> = {}
      if (academicYear) params.academic_year = academicYear
      if (semester) params.semester = semester
      const { data } = await apiClient.get('/api/v1/faculty/reports/students/top', { params })
      return asList<TopStudent>(data, 'students')
    },
  })

export const useFacultyAbsentStreak = (minStreak = 3) =>
  useQuery<AbsentStreak[]>({
    queryKey: ['faculty-absent-streak', minStreak],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/reports/streak', { params: { min_streak: minStreak } })
      return asList<AbsentStreak>(data, 'students')
    },
  })

// ─── Students from Roster (derived from sync) ─────────────────────────

/** Parse roster key like "AIML_2026_CS401", "R22A6606_AIML_2026", or "CS101__A" */
export const parseRosterKey = (key: string): { sectionId: string; courseCode: string } => {
  if (!key) return { sectionId: '', courseCode: '' }

  // Double underscore separator
  if (key.includes('__')) {
    const [p1, p2] = key.split('__')
    if (/\d{4}$/.test(p1)) return { sectionId: p1, courseCode: p2 }
    return { sectionId: p2, courseCode: p1 }
  }

  // Section with 4-digit graduation year at the start e.g. "AIML_2026_CS401" or "CSE-AIML-E_2026_R22A6606"
  const midYearMatch = key.match(/^(.+?_\d{4})_(.+)$/)
  if (midYearMatch) {
    return { sectionId: midYearMatch[1], courseCode: midYearMatch[2] }
  }

  // Course code first, section with year at end e.g. "R22A6606_AIML_2026" or "R22A6606_CSE-AIML-E_2026"
  const endYearMatch = key.match(/^([A-Za-z0-9-]+)_(.+_\d{4})$/)
  if (endYearMatch) {
    return { courseCode: endYearMatch[1], sectionId: endYearMatch[2] }
  }

  // Generic lastUnderscore fallback
  const idx = key.lastIndexOf('_')
  if (idx <= 0) return { sectionId: key, courseCode: '' }
  return { sectionId: key.slice(0, idx), courseCode: key.slice(idx + 1) }
}

export const useFacultyStudents = () =>
  useQuery<FacultyStudent[]>({
    queryKey: ['faculty-students'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/sync')
      const rosters = data.rosters || {}
      const statsByCohort = data.attendance_stats || {}

      const students: FacultyStudent[] = []
      for (const [key, roster] of Object.entries(rosters)) {
        const { sectionId, courseCode } = parseRosterKey(key)
        const statsMap: Record<string, any> = (statsByCohort as any)?.[key] || {}
        const studentList = roster as Array<Record<string, unknown>>
        for (const s of studentList) {
          const rosterId = String(s.student_id || s.id || '')
          const stat = statsMap[rosterId]
          const finalSectionId = String(s.section_id || sectionId || '')
          const finalCourseCode = String(s.course_code || courseCode || '')
          const roll = String(s.roll_number || s.roll || s.roll_no || '')
          const attPct =
            typeof s.attendance_pct === 'number'
              ? s.attendance_pct
              : typeof s.percentage === 'number'
                ? s.percentage
                : typeof s.pct === 'number'
                  ? s.pct
                  : typeof stat?.attendance_pct === 'number'
                    ? stat.attendance_pct
                    : typeof stat?.percentage === 'number'
                      ? stat.percentage
                      : undefined

          students.push({
            student_id: rosterId,
            name: String(s.name || s.full_name || s.student_name || ''),
            email: String(s.email || ''),
            roll_number: roll,
            section_id: finalSectionId,
            course_code: finalCourseCode,
            subject_name: String(s.subject_name || ''),
            attendance_pct: attPct,
            father_name: s.father_name ? String(s.father_name) : undefined,
            father_phone: s.father_phone ? String(s.father_phone) : undefined,
          } as FacultyStudent)
        }
      }
      return students
    },
  })

// ─── Leave Hooks ──────────────────────────────────────────────────────

export interface LeaveRequestItem {
  id: string
  leave_type: string
  from_date: string
  to_date: string
  days: number
  reason: string
  status: 'pending' | 'approved' | 'rejected' | 'cancelled'
  substitute_faculty_id?: string | null
  review_comment?: string | null
  reviewer_name?: string | null
  created_at?: string | null
}

export const useMyLeaves = () =>
  useQuery<{ requests: LeaveRequestItem[]; balances: Record<string, { used: number; total: number; remaining: number }> }>({
    queryKey: ['faculty-leaves'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/leaves/mine')
      return data
    },
  })

export const useApplyLeave = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      leave_type: string
      from_date: string
      to_date: string
      reason: string
      substitute_faculty_id?: string
    }) => {
      const { data } = await apiClient.post('/api/v1/faculty/leaves', payload)
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['faculty-leaves'] }),
  })
}

export const useCancelLeave = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (requestId: string) => {
      const { data } = await apiClient.post(`/api/v1/faculty/leaves/${requestId}/cancel`)
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['faculty-leaves'] }),
  })
}

// ─── Session / OTP Hooks ──────────────────────────────────────────────

export const useStartSession = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (slotId: string) => {
      const { data } = await apiClient.post<SessionStartResponse>('/api/v1/faculty/start_session', { slot_id: slotId })
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['faculty-current-session'] })
    },
  })
}

export const useRefreshOtp = () =>
  useMutation({
    mutationFn: async (sessionId: string) => {
      const { data } = await apiClient.post<SessionStartResponse>('/api/v1/faculty/refresh_otp', { session_id: sessionId })
      return data
    },
  })

export const useCurrentSessionState = () =>
  useQuery<SessionStateInfo>({
    queryKey: ['faculty-current-session'],
    queryFn: async () => {
      const { data } = await apiClient.get<SessionStateInfo>('/api/v1/session/current-state')
      return data
    },
    refetchInterval: (query) => {
      if (query.state.data?.state === 'idle' || query.state.data?.state === 'closed') return false
      return 3000
    },
    retry: false,
    throwOnError: false,
  })

export const useTerminateSession = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (sessionId: string) => {
      const { data } = await apiClient.post('/api/v1/session/terminate', { session_id: sessionId })
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['faculty-current-session'] })
    },
  })
}
