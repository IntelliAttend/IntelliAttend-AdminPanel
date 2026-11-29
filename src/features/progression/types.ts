/** Promotion, transfer and alumni types. */

export interface ProgressionRecord {
  id: string
  student_id: string
  status: string
  reason: string | null
  requested_at: string | null
  applied_at: string | null
  from_section_id?: string | null
  to_section_id?: string | null
  to_academic_year?: string | null
  new_roll_number?: string | null
  kind?: string
  effective_from?: string | null
}

export interface BulkPromotionResult {
  from_section_id: string
  to_section_id: string
  students: number
  proposed: { id: string; student_id: string }[]
  skipped: { student_id: string; reason: string }[]
}

export interface AlumniRecord {
  id: string
  student_id: string
  full_name: string
  roll_number: string | null
  programme_id: string | null
  batch_year: number | null
  left_on: string | null
  destination: string | null
}
