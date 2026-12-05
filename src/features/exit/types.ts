/** Transfer certificate and exit types. */

export interface ExitRequest {
  id: string
  student_id: string
  status: string
  reason: string | null
  destination: string | null
  last_day: string | null
  requested_at: string | null
}

export interface ExitClearance {
  kind: string
  is_cleared: boolean
  is_blocking: boolean
  detail: string | null
  cleared_by: string | null
  cleared_at: string | null
}

export interface ExitDocument {
  kind: string
  number: string | null
  issued_at: string | null
  revoked_at: string | null
}

export interface ExitDetail {
  id: string
  student_id: string
  status: string
  reason: string | null
  destination: string | null
  last_day: string | null
  requested_at: string | null
  clearances: ExitClearance[]
  outstanding: string[]
  documents: ExitDocument[]
}
