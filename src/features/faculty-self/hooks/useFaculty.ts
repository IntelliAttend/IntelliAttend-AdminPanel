import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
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
      return data.cohorts || data || []
    },
  })

const DAY_NAMES = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']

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
      return data
    },
  })

export const useFacultyCollegeResources = () =>
  useQuery<ResourceItem[]>({
    queryKey: ['faculty-college-resources'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/college-resources')
      return data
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

export const useFacultyCourseReport = (courseCode: string) =>
  useQuery({
    queryKey: ['faculty-course-report', courseCode],
    queryFn: async () => {
      const { data } = await apiClient.get(`/api/v1/faculty/reports/course/${courseCode}`)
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
      return data.students || data || []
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
      return data.students || data || []
    },
  })

export const useFacultyAbsentStreak = (minStreak = 3) =>
  useQuery<AbsentStreak[]>({
    queryKey: ['faculty-absent-streak', minStreak],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/reports/streak', { params: { min_streak: minStreak } })
      return data.students || data || []
    },
  })

// ─── Students from Roster (derived from sync) ─────────────────────────

export const useFacultyStudents = () =>
  useQuery<FacultyStudent[]>({
    queryKey: ['faculty-students'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/sync')
      const rosters = data.rosters || {}
      const students: FacultyStudent[] = []
      for (const [key, roster] of Object.entries(rosters)) {
        const [sectionId, courseCode] = key.split('_')
        const studentList = roster as Array<Record<string, unknown>>
        for (const s of studentList) {
          students.push({
            student_id: String(s.student_id || s.id || ''),
            name: String(s.name || s.full_name || ''),
            email: String(s.email || ''),
            roll_number: String(s.roll_number || ''),
            section_id: sectionId || '',
            course_code: courseCode || '',
            subject_name: String(s.subject_name || ''),
            attendance_pct: typeof s.attendance_pct === 'number' ? s.attendance_pct : undefined,
          })
        }
      }
      return students
    },
  })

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
