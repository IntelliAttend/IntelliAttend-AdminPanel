/** Grade scale, report card and transcript types. */

export interface GradeBand {
  code: string
  name: string
  min_percentage: number
  max_percentage: number
  grade_point: number | null
  is_passing: boolean
}

export interface GradeScale {
  id: string
  code: string
  name: string
  scope_type: string
  scope_id: string | null
  passing_percentage: number
  bands: GradeBand[]
}

export interface ReportCardSubject {
  subject_code: string
  subject_name: string
  max_marks: number
  marks_obtained: number | null
  percentage: number | null
  grade: string | null
  grade_name: string | null
  is_pass: boolean
  remark: string | null
}

export interface ReportCard {
  student_id: string
  roll_number: string | null
  exam_cycle_id: string
  exam_name: string
  academic_year: string | null
  is_absent: boolean
  subjects: ReportCardSubject[]
  total_obtained: number
  total_maximum: number
  percentage: number
  grade: string | null
  grade_name: string | null
  is_pass: boolean
  passing_percentage: number
  scale: string | null
  generated_at: string
}

export interface SectionReportCards {
  exam_cycle_id: string
  count: number
  cards: ReportCard[]
}

export interface TranscriptEntry {
  exam: string
  exam_date: string | null
  academic_year: string | null
  subject_code: string
  subject_name: string
  max_marks: number
  marks_obtained: number | null
  grade: string | null
  remark: string | null
}

export interface Transcript {
  student_id: string
  entries: TranscriptEntry[]
  count: number
  total_obtained: number
  total_maximum: number
  percentage: number
  generated_at: string
}
