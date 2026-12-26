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
  /** Data-driven design document; null on legacy hardcoded themes. */
  design: Record<string, unknown> | null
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
  design?: Record<string, unknown> | null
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

export interface InstitutionSettingsOut {
  id_code_prefix: string
  enabled_audiences: string[]
  qr_settings: Record<string, unknown>
  inherited: boolean
}

export interface WorkflowOut {
  approval_required: boolean
  approver_roles: string[]
  generator_roles: string[]
  issuer_roles: string[]
  replacement_requires_approval: boolean
  customized: boolean
  adopted_preset_id: string | null
  inherited: boolean
}

export interface RfidSettingsOut {
  rfid_enabled: boolean
  zone_settings: Record<string, boolean>
  inherited: boolean
}

export interface TenantFeatureOut {
  code: string
  name: string
  category: string
  enabled: boolean
  platform_enabled: boolean
  configurable: boolean
}

export interface InstitutionAuditEntry {
  id: number
  actor_id: string
  actor_email: string | null
  action: string
  reason: string
  detail: Record<string, unknown>
  created_at: string
}

export interface WorkflowPresetSummary {
  id: string
  code: string
  name: string
  version: number
  config: Record<string, unknown>
  status: string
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
  /** person_id -> template_id, so one batch can print different designs. */
  template_assignments?: Record<string, number>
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

/** Pairing secret returned once when a reader is created or rotated. */
export interface ReaderSecretOut {
  reader_id: number
  device_uid: string
  pairing_secret: string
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

export interface ImportCredentialsInput {
  uids: string[]
  technology?: string
  batch?: string | null
  vendor?: string | null
}

export interface ImportCredentialsResult {
  created: string[]
  conflicts: string[]
  invalid: string[]
}

/** Latest scan handed off by a physical reader (30-second bridge TTL). */
export interface ReaderScan {
  uid: string
  device_uid: string
  scanned_at: string
}

/** Institution-scoped persona × capability delegation matrix. */
export interface AccessMatrixOut {
  institution_id: string
  template: string
  personas: string[]
  matrix: Record<string, Record<string, boolean>>
}

export interface CapabilityToggleInput {
  persona: string
  capability: string
  allowed: boolean
  reason?: string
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

type ApiErrorPayload = ApiErrorDetail | string | unknown[]

/** Some API errors arrive as {detail:{...}}, others are flattened by the
 *  global handler as {error_code, message, success:false}. Handle both. */
function apiErrorPayload(error: unknown): ApiErrorPayload | undefined {
  const data = (error as {
    response?: { data?: ({ detail?: ApiErrorPayload } & Partial<ApiErrorDetail>) }
  })?.response?.data
  if (!data) return undefined
  return (data.detail ?? data) as ApiErrorPayload
}

export function errorMessage(error: unknown): string {
  const payload = apiErrorPayload(error)
  if (typeof payload === 'string') return payload
  if (payload && !Array.isArray(payload)) {
    if (payload.message) return payload.message
    if (payload.error_code) return payload.error_code
  }
  // FastAPI validation errors return an array of { msg, ... } objects.
  if (Array.isArray(payload)) {
    const first = payload[0] as { msg?: string } | undefined
    if (first?.msg) return first.msg
  }
  return 'Request failed. Please try again.'
}

export function errorCode(error: unknown): string | undefined {
  const payload = apiErrorPayload(error)
  return payload && !Array.isArray(payload) && typeof payload !== 'string'
    ? payload.error_code
    : undefined
}
