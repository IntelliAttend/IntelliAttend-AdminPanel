/** Campus, academic term and admission batch — the structure of an institution. */

export interface CampusItem {
  id: string
  code: string
  name: string
  is_active: boolean
  institution_id: string
}

export interface TermItem {
  id: string
  code: string
  name: string
  academic_year: string
  semester: string
  term_scheme: string
  term_no: number | null
  starts_on: string | null
  ends_on: string | null
  source: 'confirmed' | 'observed' | 'convention' | string
  status?: 'draft' | 'active' | 'closing' | 'archived' | string
}

export interface BatchItem {
  id: number
  code: string
  name: string
  admission_year: number
  program_id: string | null
  regulation_id: string | null
  starts_on: string | null
  ends_on: string | null
  is_active: boolean
  source: string
}
