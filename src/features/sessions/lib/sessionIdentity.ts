// Canonical session identity shared by Admin Sessions, Faculty Sessions, and
// Faculty Timetable "Slot Details".
//
// Both the admin list (/api/v2/admin/sessions) and the faculty history
// (/api/v1/faculty/sessions/history) reference the rows of the SAME sessions
// table. The admin payload exposes that row's primary key as `id`; the faculty
// endpoints (start session, attendance-summary, push-to-session) carry the same
// UUID as `session_id`. The mappings below normalize either so every surface
// ends up with the exact same real session ID and the same real backend fields.

export interface SessionRecordLike {
  id?: string
  session_id?: string
  course_code?: string
  subject_code?: string
  subject_name?: string
  section_id?: string
  room_id?: string
  status?: string
  session_type?: string
  started_at?: string | null
  ended_at?: string | null
  created_at?: string | null
  slot_start_time?: string | null
  slot_end_time?: string | null
  present?: number | null
  present_count?: number | null
  absent?: number | null
  absent_count?: number | null
  total?: number | null
  total_count?: number | null
  total_enrolled?: number | null
  total_students?: number | null
  summary?: { present?: number | null; absent?: number | null; total_students?: number | null }
}

export interface CanonicalSession {
  id: string
  started_at: string | null
  ended_at: string | null
  created_at: string | null
  course_code: string | null
  subject_name: string | null
  section_id: string | null
  room_id: string | null
  session_type: string | null
  status: string
  present: number
  absent: number
  total: number
  slot_start_time: string | null
  slot_end_time: string | null
}

const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() ? v : null)

const num = (v: unknown): number => {
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v)
  return 0
}

// Real backend primary key: faculty endpoints use `session_id`, the admin list
// uses `id`. Both identify the same sessions-table row.
export const getSessionId = (s: SessionRecordLike): string => {
  if (!s) return ''
  return str(s.session_id) ?? str(s.id) ?? ''
}

// Map a raw session payload (faculty or admin) to the canonical fields used
// everywhere, so date/start/end/course/section/room/type/status/attendance are
// always derived from the real backend fields, never from array index or label.
export const toCanonicalSession = (s: SessionRecordLike): CanonicalSession => {
  const canonical = {
    id: getSessionId(s),
    started_at: str(s.started_at) ?? str(s.created_at),
    ended_at: str(s.ended_at) ?? str(s.slot_end_time),
    created_at: str(s.created_at),
    course_code: str(s.course_code) ?? str(s.subject_code),
    subject_name: str(s.subject_name) ?? str(s.course_code),
    section_id: str(s.section_id),
    room_id: str(s.room_id),
    session_type: str(s.session_type),
    status: str(s.status) ?? 'UNKNOWN',
    present: num(s.present) ?? num(s.present_count),
    absent: num(s.absent) ?? num(s.absent_count),
    total: num(s.total) ?? num(s.total_count),
    slot_start_time: str(s.slot_start_time),
    slot_end_time: str(s.slot_end_time),
  }
  if (!canonical.present) canonical.present = num(s.summary?.present)
  if (!canonical.absent) canonical.absent = num(s.summary?.absent)
  if (!canonical.total) canonical.total = num(s.total_enrolled) ?? num(s.total_students) ?? num(s.summary?.total_students)
  return canonical
}