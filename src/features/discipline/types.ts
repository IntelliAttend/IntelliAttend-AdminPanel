/** Discipline types. */

export interface DisciplineRecord {
  id: string
  type_code: string
  type_name: string
  severity: string
  status: string
  details: string | null
  occurred_on: string | null
  resolved_at: string | null
}
