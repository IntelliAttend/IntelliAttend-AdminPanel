export interface FacultyCohort {
  course_code: string
  section_id: string
  subject_name?: string
}

export interface TimetableSlot {
  id: number
  course_code: string
  subject_name: string
  section_id: string
  room_id: string | null
  faculty_id?: string
  faculty_name?: string
  day_of_week: number
  start_time: string
  end_time: string
  slot_type: string
  is_break: boolean
  period_number: number | null
  period_name: string | null
}

export interface SessionRecord {
  id: string
  course_code: string
  section_id: string
  status: string
  session_type: string
  started_at: string | null
  ended_at: string | null
  created_at: string | null
}

export interface AttendanceRecord {
  student_id: string
  student_name?: string
  name?: string
  roll_number?: string
  roll?: string
  status: string
  scanned_at: string | null
}

export interface AttendanceSummaryData {
  session_id: string
  course_code: string
  section_id: string
  total_students: number
  present: number
  absent: number
  records: AttendanceRecord[]
}

export interface ResourceItem {
  id: string
  faculty_id: string
  file_name: string
  file_size: number
  mime_type: string
  scope: string
  security_status: string
  created_at: string | null
  can_delete?: boolean
  can_toggle?: boolean
  board_visible?: boolean
  board_render_kind?: string
}

export interface CourseReport {
  course_code: string
  section_id: string
  total_sessions: number
  avg_attendance_pct: number
}

export interface FacultyReportOverview {
  total_sessions: number
  total_students: number
  avg_attendance_pct: number
  courses: CourseReport[]
}

export interface AtRiskStudent {
  student_id: string
  name: string
  course_code: string
  section_id: string
  attendance_pct: number
  absent_streak: number
}

export interface TopStudent {
  student_id: string
  name: string
  course_code: string
  section_id: string
  attendance_pct: number
}

export interface FacultyStudent {
  student_id: string
  name: string
  email: string
  roll_number: string
  roll?: string
  section_id: string
  course_code: string
  subject_name?: string
  attendance_pct?: number
  phone?: string
  father_name?: string
  father_phone?: string
}

export interface AbsentStreak {
  student_id: string
  name: string
  course_code: string
  section_id: string
  streak: number
  last_session_date: string
}

// ─── Session / OTP Types ──────────────────────────────────────────────

export interface SessionStartResponse {
  session_id: string
  state: string
  version: number
  server_time: string
  otp: string
  expires_at: string
  seconds_remaining: number
  websocket_url: string
}

export interface SessionStateInfo {
  state: 'idle' | 'preparing' | 'igniting' | 'active' | 'closed'
  session_id: string | null
  present_count: number
  absent_count: number
  version: number
  state_timestamp_ms: number
  subject_name: string | null
  subject_code: string | null
  room_number: string | null
  section_id: string | null
}

export type OtpDisplayState = 'idle' | 'loading' | 'active' | 'expired' | 'verified' | 'failed'
