/** Examination types. */

export interface ExamType {
  id: string
  code: string
  name: string
  weight: number
  is_public: boolean
}

export interface ExamCycle {
  id: string
  name: string
  status: string
  section_id: string | null
  programme_id: string | null
  academic_year: string | null
  exam_date: string | null
}

export interface ExamSubject {
  id: string
  subject_code: string
  name: string
  max_marks: number
  weight: number
  exam_date: string | null
}

export interface ExamCycleDetail {
  id: string
  name: string
  status: string
  section_id: string | null
  programme_id: string | null
  academic_year: string | null
  exam_date: string | null
  passing_percentage: number | null
  subjects: ExamSubject[]
  candidates: number
  seated: number
}

export interface ExamSeat {
  seat_number: string
  row_label: string | null
  seat_label: string | null
  student_id: string
  roll_number: string | null
}

export interface ExamSeatMap {
  exam_cycle_id: string
  room_id: string
  seats: ExamSeat[]
}

export interface ExamEvaluation {
  exam_cycle_id: string
  passing_percentage: number
  scale: string | null
  candidates: number
  passed: number
  failed: number
  results: ExamCandidateResult[]
}

export interface ExamCandidateResult {
  registration_id: string
  student_id: string
  roll_number: string | null
  is_absent: boolean
  obtained: number
  maximum: number
  percentage: number
  grade: string | null
  is_pass: boolean
  subjects_graded: number
}
