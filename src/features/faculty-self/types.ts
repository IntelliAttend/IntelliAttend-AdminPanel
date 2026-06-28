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
  day_of_week: number
  start_time: string
  end_time: string
  slot_type: string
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
}
