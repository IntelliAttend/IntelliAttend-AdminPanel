export interface HodProfile {
  id: string
  name: string
  email: string
  department_id: string
  department_name: string
  designation: string
}

export interface DepartmentStudent {
  id: string
  student_id: string
  name: string
  email: string
  roll_number?: string
  section_id?: string
  year?: number
  status?: string
  attendance_pct?: number
}

export interface DepartmentFaculty {
  id: string
  name: string
  email: string
  employee_id?: string
  designation?: string
  status?: string
  courses_assigned?: number
}

export interface DepartmentAllocation {
  id: string
  faculty_id: string
  faculty_name?: string
  course_code: string
  course_name?: string
  section_id: string
  academic_year: string
  semester: number
  is_primary: boolean
  is_active: boolean
}

export interface DepartmentSession {
  id: string
  course_code?: string
  subject_name?: string
  faculty_id?: string
  faculty_name?: string
  section_id?: string
  status: string
  session_type?: string
  started_at?: string
  created_at?: string
  present_count?: number
  total_students?: number
}

export interface DepartmentStats {
  total_students: number
  total_faculty: number
  active_sessions: number
  avg_attendance: number
  defaulters_count: number
  today_sessions: number
  total_sections: number
}

export interface AttendanceTrend {
  date: string
  avg_pct: number
}

export interface DepartmentTimetableSlot {
  id: number
  course_code: string
  subject_name: string
  faculty_id: string
  faculty_name?: string
  section_id: string
  room_id: string | null
  day_of_week: number
  start_time: string
  end_time: string
  slot_type: string
}
