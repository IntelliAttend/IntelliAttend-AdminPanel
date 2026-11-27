/** Backend DTOs for the ID Cards + RFID APIs. */
/** Numeric IDs arrive from the API and are converted to strings at the boundary. */

export interface TemplateOut {
  id: number
  code: string
  name: string
  audience: string
  preview_url: string | null
  palette: Record<string, unknown> | null
  field_layout: unknown[] | null
  animation_preset: string | null
  enabled: boolean
  version: number
}

export interface CreateTemplateInput {
  code: string
  name: string
  audience: string
  preview_url?: string | null
  palette?: Record<string, unknown> | null
  field_layout?: unknown[] | null
  animation_preset?: string | null
  enabled?: boolean
}

export interface IdCardConfigOut {
  id_code_prefix: string
  enabled_audiences: string[]
  allow_student_theme_choice: boolean
  allow_animation_choice: boolean
  require_photo: boolean
  branding_name: string | null
}

export interface OrderOut {
  id: number
  id_code: string
  template_id: number
  person_id: string
  person_role: string
  status: string
  source: string
  customisation: Record<string, unknown> | null
  animation_id: string | null
  created_at: string
}

export interface CardOut {
  id: number
  order_id: number
  person_id: string
  person_role: string
  card_number: string
  status: string
  version: number
  valid_from: string | null
  valid_until: string | null
  artifact_url: string | null
  data_snapshot: Record<string, unknown> | null
}

export interface BookOrderInput {
  template_id: number
  person_id: string
  person_role: string
  customisation?: Record<string, unknown> | null
  animation_id?: string | null
  source?: string
  created_by?: string | null
}

export interface LifecycleInput {
  reason: string
}

export interface BulkIssueInput {
  person_ids: string[]
  person_role: string
  audience?: string | null
  source?: string
  created_by?: string | null
}

export interface PhysicalCardOut {
  id: number
  uid: string
  technology: string
  printed_serial: string | null
  batch: string | null
  vendor: string | null
  state: string
  created_at: string
}

export interface RegisterUidInput {
  uid: string
  technology?: string
  printed_serial?: string | null
  batch?: string | null
  vendor?: string | null
  acquired_at?: string | null
}

export interface AssignmentOut {
  id: number
  physical_card_id: number
  card_id: number | null
  person_id: string
  person_role: string
  state: string
  assigned_at: string
  assigned_by: string | null
}

export interface AssignUidInput {
  uid: string
  person_id: string
  person_role: string
  card_id: number | null
}

export interface ZoneOut {
  id: number
  code: string
  name: string
  zone_type: string
  location: string | null
  enabled: boolean
}

export interface ReaderOut {
  id: number
  device_uid: string
  label: string | null
  zone_id: number | null
  status: string
  last_seen_at: string | null
}

export interface PolicyOut {
  id: number
  zone_id: number
  version: number
  allowed_roles: string[] | null
  allowed_person_ids: string[] | null
  days_of_week: number[] | null
  allowed_from: string | null
  allowed_until: string | null
  require_active_card: boolean
  priority: number
  enabled: boolean
}

export interface RfidEventOut {
  id: number
  action: string
  person_id: string | null
  physical_card_id: number | null
  assignment_id: number | null
  before_state: string | null
  after_state: string | null
  reason: string | null
  actor: string | null
  created_at: string
}

export interface TapEventOut {
  id: number
  reader_id: number | null
  zone_id: number | null
  uid: string
  person_id: string | null
  card_id?: number | null
  decision: string
  reason: string
  source: string
  received_at: string
}

export interface DecisionOut {
  decision: 'ALLOW' | 'DENY'
  reason: string
  person_id: string | null
  card_id: number | null
  zone_id: number | null
  zone_type: string | null
  reader_id: number | null
  reader_label?: string | null
  reader_device_uid?: string | null
  context: Record<string, unknown> | null
  evaluated_at: string
  source: string
}

export interface LookupOut {
  active: boolean
  reason: string
  person_id?: string
  person_role?: string
  card_id?: number
  assignment_id?: number
  physical_card_id?: number
  uid?: string
}

export interface CreateZoneInput {
  code: string
  name: string
  zone_type: string
  location?: string | null
  enabled?: boolean
}

export interface CreateReaderInput {
  device_uid: string
  pairing_secret: string
  label?: string | null
  zone_id?: number | null
}

export interface CreatePolicyInput {
  zone_id: number
  allowed_roles?: string[] | null
  allowed_person_ids?: string[] | null
  days_of_week?: number[] | null
  allowed_from?: string | null
  allowed_until?: string | null
  require_active_card?: boolean
  priority?: number
  enabled?: boolean
  effective_from?: string | null
  effective_until?: string | null
}

export interface CredentialLifecycleInput {
  reason: string
  blacklist?: boolean
  target_state?: string
}

export interface SimulateScanInput {
  zone_id: number
  reader_id?: number | null
  uid: string
  dedupe_key?: string | null
  context?: Record<string, unknown> | null
  occurred_at?: string | null
  at?: string | null
}

export interface ApiErrorDetail {
  error_code?: string
  message?: string
}

export function errorMessage(error: unknown): string {
  const detail = (error as { response?: { data?: { detail?: ApiErrorDetail | string } } })
    ?.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (detail?.message) return detail.message
  if (detail?.error_code) return detail.error_code
  return 'Request failed. Please try again.'
}

export function errorCode(error: unknown): string | undefined {
  const detail = (error as { response?: { data?: { detail?: ApiErrorDetail } } })
    ?.response?.data?.detail
  return typeof detail === 'object' && detail ? detail.error_code : undefined
}
