export interface StudentTimetableSlot {
  id: number
  course_code: string
  subject_name: string
  faculty_id: string
  faculty_name?: string
  faculty_email?: string
  section_id: string
  room_id: string | null
  day_of_week: number
  start_time: string
  end_time: string
  slot_type: string
}

export interface AttendanceSummary {
  course_code: string
  section_id: string
  total_sessions: number
  attended_sessions: number
  attendance_percentage: number
  academic_year: string
  semester: string
}

export interface AttendanceDetail {
  session_id: string
  course_code: string
  section_id: string
  status: string
  scanned_at: string | null
}

export interface StudentResourceItem {
  id: string
  faculty_id: string
  file_name: string
  file_size: number
  mime_type: string
  scope: string
  security_status: string
  created_at: string | null
}

export interface StudentLeaveRequest {
  id: string
  leave_type: string
  from_date: string
  to_date: string
  days: number
  reason: string
  status: 'pending' | 'approved' | 'rejected' | 'cancelled'
  review_comment?: string | null
  created_at?: string | null
}

export interface StudentLeaveBalance {
  total: number
  used: number
  remaining: number
}

export interface StudentProfile {
  id: string
  email: string
  name: string
  institution_id: string
  enrollments: { course_code: string; section_id: string; academic_year: string; semester: string }[]
}
