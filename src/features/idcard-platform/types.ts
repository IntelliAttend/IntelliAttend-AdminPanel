export interface ConfigurationAudit {
  id: string
  actor_id: string
  actor_email?: string | null
  action: string
  target_type: string
  target_id?: string | null
  reason?: string | null
  detail: Record<string, unknown>
  created_at: string
}

export interface PlatformDashboard {
  institutions_using_id_cards: number
  active_institutions: number
  disabled_institutions: number
  active_platform_admins: number
  recent_changes: ConfigurationAudit[]
}

export interface AdminRole {
  id: string
  platform_admin_id: string
  platform_admin_email?: string | null
  platform_admin_name?: string | null
  scope: string
  status: 'ACTIVE' | 'REVOKED'
  granted_by?: string | null
  created_at: string
  updated_at: string
}

export interface CapabilityItem {
  code: string
  module: string | null
}

import type { CardDesign } from '../id-cards/design/types'

export interface BlueprintFormValues {
  template_code: string
  name: string
  audience: string
  orientation: 'PORTRAIT' | 'LANDSCAPE'
  description: string
  front_layout: Record<string, unknown>
  back_layout: Record<string, unknown>
  palette: Record<string, unknown>
  field_layout: string[]
  animation_preset: string
  /** Data-driven design document. Null for legacy blueprint drafts. */
  design: CardDesign | null
}

export interface TemplateVersion {
  id: string
  blueprint_id: string
  version: number
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
  snapshot: Record<string, unknown>
  published_at?: string | null
  published_by?: string | null
  created_at: string
}

export interface Blueprint {
  id: string
  template_code: string
  name: string
  audience: string
  orientation: string
  description?: string | null
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
  latest_version: number
  created_by: string
  created_at: string
  updated_at: string
}

export interface BlueprintDetail extends Blueprint {
  versions: TemplateVersion[]
}

export interface PublishedVersion {
  version_id: string
  blueprint_id: string
  template_code: string
  name: string
  audience: string
  orientation: string
  version: number
  snapshot: Record<string, unknown>
}

export interface PlatformFeature {
  code: string
  name: string
  category: string
  description?: string | null
  enabled: boolean
  configurable: boolean
}

export interface InstitutionFeature {
  code: string
  enabled: boolean
  platform_enabled: boolean
  configurable: boolean
}

export interface QrConfig {
  id: string
  config_key: string
  version: number
  config: Record<string, unknown>
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
  published_at?: string | null
  published_by?: string | null
  created_at: string
}

export interface WorkflowPreset {
  id: string
  code: string
  name: string
  description?: string | null
  version: number
  config: Record<string, unknown>
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED'
  published_at?: string | null
  published_by?: string | null
  created_at: string
}

export interface QrConfigFormValues {
  config_key: string
  expiry_seconds: number
  exposed_fields: string[]
  verification_url: string
}

export interface WorkflowPresetFormValues {
  code: string
  name: string
  description: string
  approval_required: boolean
  generate_before_issue: boolean
  allowed_transitions: string
}

export interface InstitutionTemplateAssignment {
  id: number
  institution_id: string
  blueprint_version_id: string
  tenant_template_id?: number | null
  status: string
  selected_by?: string | null
  selected_at: string
}
