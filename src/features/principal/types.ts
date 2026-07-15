export interface PrincipalProfile {
  id: string
  name: string
  email: string
  institution_name: string
  designation: string
}

export interface DepartmentOverview {
  id: string
  name: string
  code: string
  total_students: number
  total_faculty: number
  avg_attendance: number
  defaulters_count: number
}

export interface CollegeStats {
  total_students: number
  total_faculty: number
  total_departments: number
  active_sessions: number
  avg_attendance: number
  defaulters_count: number
  today_sessions: number
  total_sections: number
}

export interface CollegeStudent {
  id: string
  student_id: string
  name: string
  email: string
  roll_number?: string
  department_id?: string
  department?: string
  section_id?: string
  year?: number
  status?: string
}

export interface CollegeFaculty {
  id: string
  name: string
  email: string
  employee_id?: string
  designation?: string
  department_id?: string
  department?: string
  status?: string
}

export interface CollegeSession {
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
  department?: string
}

export interface AttendanceTrend {
  date: string
  avg_pct: number
}

export interface SecurityEvent {
  event_id: string
  id?: string
  actor_id: string
  action_type: string
  resource: string
  description?: string
  created_at?: string
  resolved?: boolean
}
