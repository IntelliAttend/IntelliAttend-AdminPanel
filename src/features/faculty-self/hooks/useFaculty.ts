import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { assertArray } from '@shared/lib/responseGuards';
import { useAuthStore } from '@store/authStore';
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

const useCurrentFacultyKey = (): string => {
  const user = useAuthStore((s) => s.user)
  return user?.uid || user?.email || ''
}

export const useFacultyProfile = () => {
  const facultyKey = useCurrentFacultyKey()
  return useQuery({
    queryKey: ['faculty-profile', facultyKey],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/sync')
      return data
    },
    enabled: !!facultyKey,
  })
}

export const useFacultyCohorts = () => {
  const facultyKey = useCurrentFacultyKey()
  return useQuery<FacultyCohort[]>({
    queryKey: ['faculty-cohorts', facultyKey],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/cohorts')
      return asList<FacultyCohort>(data, 'cohorts')
    },
    enabled: !!facultyKey,
  })
}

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

export const useFacultyTimetable = (weekStart?: string) => {
  const facultyKey = useCurrentFacultyKey()
  return useQuery<TimetableSlot[]>({
    queryKey: ['faculty-timetable', facultyKey, weekStart],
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
    enabled: !!facultyKey,
  })
}

export const useFacultyResources = (scope: string = 'faculty_private') => {
  const facultyKey = useCurrentFacultyKey()
  return useQuery<ResourceItem[]>({
    queryKey: ['faculty-resources', facultyKey, scope],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/resources', { params: { scope } })
      return assertArray<ResourceItem>(data, 'src/features/faculty-self/hooks/useFaculty.ts');
    },
    enabled: !!facultyKey,
  })
}

export const useFacultyCollegeResources = () => {
  const facultyKey = useCurrentFacultyKey()
  return useQuery<ResourceItem[]>({
    queryKey: ['faculty-college-resources', facultyKey],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/college-resources')
      return assertArray<ResourceItem>(data, 'src/features/faculty-self/hooks/useFaculty.ts');
    },
    enabled: !!facultyKey,
  })
}

export const useFacultyUploadResource = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ file, scope, subjectCode, allowedSections, onProgress }: { file: File; scope: string; subjectCode?: string; allowedSections?: string; onProgress?: (pct: number) => void }) => {
      // Some browsers/reporters (e.g. files picked from a Downloads/WhatsApp
      // folder) give PDFs a generic `application/octet-stream` MIME type, which
      // backends that validate on content-type reject. Normalise known
      // extensions to their canonical MIME type before sending.
      const ext = (file.name.split('.').pop() || '').toLowerCase()
      const mimeByExt: Record<string, string> = {
        pdf: 'application/pdf',
        pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        ppt: 'application/vnd.ms-powerpoint',
        docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        doc: 'application/msword',
      }
      let uploadFile = file
      if (mimeByExt[ext] && file.type !== mimeByExt[ext]) {
        try {
          uploadFile = new File([file], file.name, { type: mimeByExt[ext], lastModified: file.lastModified })
        } catch { /* keep original file if wrapping fails */ }
      }
      const form = new FormData()
      form.append('file', uploadFile, uploadFile.name)
      form.append('scope', scope)
      if (subjectCode) form.append('subject_code', subjectCode)
      if (allowedSections) form.append('allowed_sections', allowedSections)
      // Uploads can legitimately take far longer than a normal API call — the
      // global 15s axios timeout would abort mid-transfer for larger PDFs and
      // surface as a generic failure. Give uploads their own generous budget.
      const { data } = await apiClient.post('/api/v1/faculty/resources/upload', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
        timeout: 180_000,
        onUploadProgress: onProgress
          ? (e) => { if (e.total) onProgress(Math.round((e.loaded / e.total) * 100)) }
          : undefined,
      })
      // Some backends return HTTP 200 with a logical failure envelope — surface
      // it as a real rejection so the caller does not report a false success.
      if (data && typeof data === 'object' && (data as { success?: boolean }).success === false) {
        throw new Error((data as { message?: string; error?: string }).message || (data as { error?: string }).error || 'Upload rejected by server')
      }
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

export const useFacultySetBoardVisibility = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ resourceId, enabled }: { resourceId: string; enabled: boolean }) => {
      const { data } = await apiClient.patch(
        `/api/v1/faculty/resources/${resourceId}/board-visibility`,
        { enabled },
      )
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

export const useFacultySessionHistory = (limit = 50, offset = 0) => {
  const facultyKey = useCurrentFacultyKey()
  return useQuery({
    queryKey: ['faculty-sessions', facultyKey, limit, offset],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/sessions/history', { params: { limit, offset } })
      return data
    },
    enabled: !!facultyKey,
  })
}

// Fetch EVERY page of the Faculty Sessions history (the endpoint caps `limit` per
// request, so a single offset=0 call only returns the tail of the list and the
// most recent sessions are silently missing). Pages forward via `offset` until the
// whole history has been collected; the caller's own filtering/sorting then runs
// over the complete set, so no conducted session is ever cut off.
export const useFacultyAllSessionHistory = () => {
  const facultyKey = useCurrentFacultyKey()
  return useQuery({
    queryKey: ['faculty-sessions-all', facultyKey],
    queryFn: async () => {
      const pageSize = 200
      const sessions: unknown[] = []
      const seen = new Set<string>()
      const page = async (offset: number): Promise<unknown[]> => {
        const { data } = await apiClient.get('/api/v1/faculty/sessions/history', { params: { limit: pageSize, offset } })
        const rows = Array.isArray(data?.sessions) ? data.sessions : []
        return rows
      }
      let offset = 0
      for (let guard = 0; guard < 500; guard++) {
        const rows = await page(offset)
        if (rows.length === 0) break
        let newCount = 0
        for (const raw of rows) {
          const s = raw as Record<string, unknown> | null | undefined
          const id = (s && typeof s === 'object' ? s.session_id || s.id : '') as string
          const key = id || `${s?.course_code}-${s?.section_id}-${s?.started_at}-${s?.created_at}`
          if (!seen.has(key)) {
            seen.add(key)
            sessions.push(s)
            newCount++
          }
        }
        // Stop only when the endpoint returns an empty page (offset past the
        // end) or a repeat of pages already seen. Do NOT trust a `total` field
        // or assume a short page is the last one — either assumption would
        // truncate the newer sessions.
        if (newCount === 0) break
        offset += rows.length
      }
      return { sessions }
    },
    enabled: !!facultyKey,
  })
}

export const useFacultyAttendanceSummary = (sessionId: string) => {
  const facultyKey = useCurrentFacultyKey()
  return useQuery<AttendanceSummaryData>({
    queryKey: ['faculty-attendance-summary', facultyKey, sessionId],
    queryFn: async () => {
      const { data } = await apiClient.get(`/api/v1/faculty/attendance-summary/${sessionId}`)
      return data
    },
    enabled: !!sessionId && !!facultyKey,
  })
}

// ─── Reports Hooks ─────────────────────────────────────────────────────

export const useFacultyReportOverview = (academicYear?: string, semester?: string) => {
  const facultyKey = useCurrentFacultyKey()
  return useQuery<FacultyReportOverview>({
    queryKey: ['faculty-report-overview', facultyKey, academicYear, semester],
    queryFn: async () => {
      const params: Record<string, string> = {}
      if (academicYear) params.academic_year = academicYear
      if (semester) params.semester = semester
      const { data } = await apiClient.get('/api/v1/faculty/reports/overview', { params })
      return data
    },
    enabled: !!facultyKey,
  })
}

export const useFacultyCourseReport = (courseCode: string, sectionId?: string) => {
  const facultyKey = useCurrentFacultyKey()
  return useQuery<{
    course_code: string
    section_id?: string | null
    sessions: Array<Record<string, unknown>>
    students?: Array<Record<string, unknown>>
    day_distribution: Array<Record<string, unknown>>
  }>({
    queryKey: ['faculty-course-report', facultyKey, courseCode, sectionId],
    queryFn: async () => {
      const params = sectionId ? { section_id: sectionId } : {}
      const { data } = await apiClient.get(`/api/v1/faculty/reports/course/${courseCode}`, { params })
      return data
    },
    enabled: !!courseCode && !!facultyKey,
  })
}

export const useFacultyAtRiskStudents = (academicYear?: string, semester?: string) => {
  const facultyKey = useCurrentFacultyKey()
  return useQuery<AtRiskStudent[]>({
    queryKey: ['faculty-at-risk', facultyKey, academicYear, semester],
    queryFn: async () => {
      const params: Record<string, string> = {}
      if (academicYear) params.academic_year = academicYear
      if (semester) params.semester = semester
      const { data } = await apiClient.get('/api/v1/faculty/reports/students/at-risk', { params })
      return asList<AtRiskStudent>(data, 'students')
    },
    enabled: !!facultyKey,
  })
}

export const useFacultyTopStudents = (academicYear?: string, semester?: string) => {
  const facultyKey = useCurrentFacultyKey()
  return useQuery<TopStudent[]>({
    queryKey: ['faculty-top-students', facultyKey, academicYear, semester],
    queryFn: async () => {
      const params: Record<string, string> = {}
      if (academicYear) params.academic_year = academicYear
      if (semester) params.semester = semester
      const { data } = await apiClient.get('/api/v1/faculty/reports/students/top', { params })
      return asList<TopStudent>(data, 'students')
    },
    enabled: !!facultyKey,
  })
}

export const useFacultyAbsentStreak = (minStreak = 3) => {
  const facultyKey = useCurrentFacultyKey()
  return useQuery<AbsentStreak[]>({
    queryKey: ['faculty-absent-streak', facultyKey, minStreak],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/reports/streak', { params: { min_streak: minStreak } })
      return asList<AbsentStreak>(data, 'students')
    },
    enabled: !!facultyKey,
  })
}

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

export const useFacultyAssignedSections = () =>
  useQuery<string[]>({
    queryKey: ['faculty-assigned-sections'],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/sync')
      const sections = new Set<string>()

      const cohortList: any[] = Array.isArray(data?.cohorts) ? data.cohorts : Array.isArray(data?.assigned_cohorts) ? data.assigned_cohorts : []
      for (const c of cohortList) {
        if (c.section_id) sections.add(String(c.section_id).trim())
      }

      const timetableList: any[] = Array.isArray(data?.timetable) ? data.timetable : Array.isArray(data?.slots) ? data.slots : []
      for (const t of timetableList) {
        if (t.section_id) sections.add(String(t.section_id).trim())
      }

      if (Array.isArray(data?.assigned_sections)) {
        for (const s of data.assigned_sections) {
          if (s) sections.add(String(s).trim())
        }
      }
      if (Array.isArray(data?.sections)) {
        for (const s of data.sections) {
          const secId = typeof s === 'string' ? s : s?.id || s?.section_id
          if (secId) sections.add(String(secId).trim())
        }
      }

      return Array.from(sections).sort()
    },
  })

export const useFacultyStudents = () => {
  const facultyKey = useCurrentFacultyKey()
  return useQuery<FacultyStudent[]>({
    queryKey: ['faculty-students', facultyKey],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/sync')
      const rosters = data?.rosters || {}
      const statsByCohort = data?.attendance_stats || {}

      // Identify the currently authenticated faculty's assigned sections and cohorts
      const assignedSections = new Set<string>()
      const assignedCohortPairs = new Set<string>()

      const cohortList: any[] = Array.isArray(data?.cohorts)
        ? data.cohorts
        : Array.isArray(data?.assigned_cohorts)
          ? data.assigned_cohorts
          : []

      for (const c of cohortList) {
        if (c.section_id) assignedSections.add(String(c.section_id).trim())
        if (c.section_id && c.course_code) {
          const sId = String(c.section_id).trim()
          const cCode = String(c.course_code).trim().toUpperCase()
          assignedCohortPairs.add(`${cCode}__${sId}`)
          assignedCohortPairs.add(`${sId}__${cCode}`)
        }
      }

      const timetableList: any[] = Array.isArray(data?.timetable)
        ? data.timetable
        : Array.isArray(data?.slots)
          ? data.slots
          : []

      for (const t of timetableList) {
        if (t.section_id) assignedSections.add(String(t.section_id).trim())
        if (t.section_id && t.course_code) {
          const sId = String(t.section_id).trim()
          const cCode = String(t.course_code).trim().toUpperCase()
          assignedCohortPairs.add(`${cCode}__${sId}`)
          assignedCohortPairs.add(`${sId}__${cCode}`)
        }
      }

      if (Array.isArray(data?.assigned_sections)) {
        for (const s of data.assigned_sections) {
          if (s) assignedSections.add(String(s).trim())
        }
      }
      if (Array.isArray(data?.sections)) {
        for (const s of data.sections) {
          const secId = typeof s === 'string' ? s : s?.id || s?.section_id
          if (secId) assignedSections.add(String(secId).trim())
        }
      }

      const hasSpecificAssignments = assignedSections.size > 0 || assignedCohortPairs.size > 0

      // Map to ensure each student appears only once
      // Key: unique student identifier per section or globally (rosterId || roll)
      const studentMap = new Map<string, { student: FacultyStudent; attPcts: number[] }>()

      for (const [key, roster] of Object.entries(rosters)) {
        const { sectionId, courseCode } = parseRosterKey(key)

        // If faculty has specific cohort/section assignments, filter out unrelated rosters
        if (hasSpecificAssignments) {
          const normSec = sectionId.trim()
          const normCourse = courseCode.trim().toUpperCase()
          const isSectionAssigned = assignedSections.has(normSec)
          const isPairAssigned = assignedCohortPairs.has(`${normCourse}__${normSec}`) || assignedCohortPairs.has(`${normSec}__${normCourse}`)

          if (!isSectionAssigned && !isPairAssigned) {
            continue
          }
        }

        const statsMap: Record<string, any> = (statsByCohort as any)?.[key] || {}
        const studentList = roster as Array<Record<string, unknown>>
        if (!Array.isArray(studentList)) continue

        for (const s of studentList) {
          const rosterId = String(s.student_id || s.id || '').trim()
          const roll = String(s.roll_number || s.roll || s.roll_no || '').trim()
          const name = String(s.name || s.full_name || s.student_name || '').trim()
          const email = String(s.email || '').trim()
          const finalSectionId = String(s.section_id || sectionId || '').trim()
          const finalCourseCode = String(s.course_code || courseCode || '').trim()

          // Unique key to prevent duplicates
          const studentKey = (rosterId || roll || email || name).toLowerCase()
          if (!studentKey) continue

          const stat = statsMap[rosterId]
          const rawPct =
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

          const existing = studentMap.get(studentKey)
          if (existing) {
            // Already tracked this student — do not duplicate record
            if (typeof rawPct === 'number' && !isNaN(rawPct)) {
              existing.attPcts.push(rawPct)
              const sum = existing.attPcts.reduce((a, b) => a + b, 0)
              existing.student.attendance_pct = Math.round((sum / existing.attPcts.length) * 10) / 10
            }
            if (!existing.student.father_name && s.father_name) {
              existing.student.father_name = String(s.father_name)
            }
            if (!existing.student.father_phone && s.father_phone) {
              existing.student.father_phone = String(s.father_phone)
            }
            if (!existing.student.phone && (s.phone || s.mobile || s.student_phone)) {
              existing.student.phone = String(s.phone || s.mobile || s.student_phone)
            }
            if (!existing.student.roll_number && roll) {
              existing.student.roll_number = roll
            }
            if (!existing.student.section_id && finalSectionId) {
              existing.student.section_id = finalSectionId
            }
          } else {
            const attPcts = typeof rawPct === 'number' && !isNaN(rawPct) ? [rawPct] : []
            studentMap.set(studentKey, {
              student: {
                student_id: rosterId || roll,
                name: name || roll || 'Student',
                email,
                roll_number: roll,
                section_id: finalSectionId,
                course_code: finalCourseCode,
                subject_name: String(s.subject_name || ''),
                attendance_pct: attPcts.length > 0 ? attPcts[0] : undefined,
                phone: (s.phone || s.mobile || s.student_phone) ? String(s.phone || s.mobile || s.student_phone) : undefined,
                father_name: s.father_name ? String(s.father_name) : undefined,
                father_phone: s.father_phone ? String(s.father_phone) : undefined,
              } as FacultyStudent,
              attPcts,
            })
          }
        }
      }

      return Array.from(studentMap.values()).map((v) => v.student)
    },
    enabled: !!facultyKey,
  })
}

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

export const useMyLeaves = () => {
  const facultyKey = useCurrentFacultyKey()
  return useQuery<{ requests: LeaveRequestItem[]; balances: Record<string, { used: number; total: number; remaining: number }> }>({
    queryKey: ['faculty-leaves', facultyKey],
    queryFn: async () => {
      const { data } = await apiClient.get('/api/v1/faculty/leaves/mine')
      return data
    },
    enabled: !!facultyKey,
  })
}

export const useApplyLeave = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: {
      leave_type: string
      from_date: string
      to_date: string
      reason: string
      substitute_faculty_id?: string
      attachment_ids?: string[]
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
      // A session becoming active/finished changes the conducted/total figures shown on the
      // admin Academic Dashboard (key ['admin','sessions',...]) — revalidate it so the
      // "Conducted / Total Sessions" pill and Today list reflect the change immediately.
      qc.invalidateQueries({ queryKey: ['admin', 'sessions'] })
      // The Faculty Attendance "Sessions Conducted" KPI and Sections Overview read the
      // full faculty session history and per-session attendance summaries — revalidate
      // them (existing invalidation mechanism, no polling) so a session conducted today
      // updates the KPI without a manual page refresh.
      qc.invalidateQueries({ queryKey: ['faculty-sessions-all'] })
      qc.invalidateQueries({ queryKey: ['faculty-attendance-summary'] })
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

export const useCurrentSessionState = () => {
  const facultyKey = useCurrentFacultyKey()
  return useQuery<SessionStateInfo>({
    queryKey: ['faculty-current-session', facultyKey],
    queryFn: async () => {
      const { data } = await apiClient.get<SessionStateInfo>('/api/v1/session/current-state')
      return data
    },
    enabled: !!facultyKey,
    refetchInterval: (query) => {
      if (query.state.data?.state === 'idle' || query.state.data?.state === 'closed') return false
      return 3000
    },
    retry: false,
    throwOnError: false,
  })
}

export const useTerminateSession = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (sessionId: string) => {
      const { data } = await apiClient.post('/api/v1/session/terminate', { session_id: sessionId })
      return data
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['faculty-current-session'] })
      // Session terminated -> conducted/completed. Revalidate the admin session data the
      // Academic Dashboard reads (['admin','sessions',...]) so the Conducted/Total pill and
      // Today list update immediately, without a page refresh.
      qc.invalidateQueries({ queryKey: ['admin', 'sessions'] })
      // Same for the Faculty Attendance "Sessions Conducted" KPI / Sections Overview: a
      // session finishing today makes it conducted, so refresh the faculty session
      // history + per-session attendance summaries via the existing invalidation
      // mechanism (no polling).
      qc.invalidateQueries({ queryKey: ['faculty-sessions-all'] })
      qc.invalidateQueries({ queryKey: ['faculty-attendance-summary'] })
    },
  })
}

// ─── SmartBoard PIN ───────────────────────────────────────────────────

export interface FacultyPinStatus {
  has_pin: boolean
  pin: string | null
  expires_at: string | null
  ttl_hours: number | null
  ttl_seconds: number | null
  is_expired: boolean
  created_at: string | null
  updated_at: string | null
  whatsapp_delivery?: string
  message?: string
}

export const useFacultyPinStatus = () => {
  const facultyKey = useCurrentFacultyKey()
  return useQuery<FacultyPinStatus>({
    queryKey: ['faculty-pin-status', facultyKey],
    queryFn: async () => {
      const { data } = await apiClient.get<FacultyPinStatus>('/api/v1/faculty/pin')
      return data
    },
    enabled: !!facultyKey,
  })
}

export const useSetFacultyPin = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (payload: { pin: string; confirm_pin: string }) => {
      try {
        const { data } = await apiClient.put<FacultyPinStatus>('/api/v1/faculty/pin', payload)
        return data
      } catch (err: any) {
        // Legacy/staging backends only expose the regenerate endpoint. Fall back
        // so the user is never blocked, but prefer the user-chosen PIN when PUT
        // is available.
        if (err?.response?.status === 405) {
          const { data } = await apiClient.post<FacultyPinStatus>('/api/v1/faculty/pin/regenerate')
          return data
        }
        throw err
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['faculty-pin-status'] }),
  })
}

export const useDeleteFacultyPin = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.delete<{ has_pin: boolean; deleted: boolean; message: string }>('/api/v1/faculty/pin')
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['faculty-pin-status'] }),
  })
}

export const useRegenerateFacultyPin = () => {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async () => {
      const { data } = await apiClient.post<FacultyPinStatus>('/api/v1/faculty/pin/regenerate')
      return data
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['faculty-pin-status'] }),
  })
}


// ─── Faculty SmartBoard notifications ────────────────────────────────

export interface FacultySmartBoard {
  board_id: string
  device_name: string | null
  room_id: string | null
  room_number: string | null
  building: string | null
  floor: number | null
  status: string
  section_ids: string[]
  course_codes: string[]
}

export interface FacultySmartBoardsResponse {
  boards: FacultySmartBoard[]
  count: number
}

export interface FacultyNotifyRequest {
  title: string
  body: string
  priority: 'P1' | 'P2' | 'P3'
  target_board_ids: string[]
  duration_seconds?: number | null
}

export interface FacultyNotifyResponse {
  success: boolean
  targeted_count: number
  sent_count: number
  ws_delivered_count: number
  rest_fallback_count: number
  results: Array<{ notification_id: string; ws_delivered: boolean }>
}

export const useFacultySmartBoards = () => {
  const facultyKey = useCurrentFacultyKey()
  return useQuery<FacultySmartBoardsResponse>({
    queryKey: ['faculty-smartboards', facultyKey],
    queryFn: async () => {
      const { data } = await apiClient.get<FacultySmartBoardsResponse>('/api/v1/faculty/smartboards')
      return data
    },
    enabled: !!facultyKey,
  })
}

export const useSendFacultySmartBoardNotification = () => {
  return useMutation({
    mutationFn: async (payload: FacultyNotifyRequest) => {
      const { data } = await apiClient.post<FacultyNotifyResponse>('/api/v1/faculty/smartboards/notify', payload)
      return data
    },
  })
}
