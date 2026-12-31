export const PERSONAS = [
  'admin',
  'principal',
  'hod',
  'faculty',
  'student',
  'registrar',
  'accounts',
  'exam_cell',
  'watchman',
  'warden',
  'hostel_admin',
  'kitchen_manager',
  'store_keeper',
  'accountant',
  'viewer',
] as const

export type Persona = (typeof PERSONAS)[number]

export interface RoleAssignment {
  id: string
  institution_id: string
  user_id: string
  user_email: string
  user_name: string
  persona: string
  hostel_id: string | null
  hostel_name: string | null
  stock_location_id: string | null
  stock_location_name: string | null
  campus_ids: string[]
  is_active: boolean
  granted_by: string | null
  created_at: string
}

export interface ScopeOption {
  id: string
  name: string
  code: string
  location_type?: 'STORE' | 'KITCHEN'
}

export interface AssignableUser {
  id: string
  email: string
  name: string
  role: string
}

export interface MyAccess {
  tenant_id: string
  user_id: string
  persona: string | null
  hostel_id: string | null
  stock_location_id: string | null
  modules: string[]
  capabilities: string[]
}

export interface CreateRoleAssignmentPayload {
  user_id: string
  persona: Persona
  hostel_id?: string | null
  stock_location_id?: string | null
  campus_ids?: string[]
}

export interface UpdateRoleAssignmentPayload {
  persona?: Persona
  hostel_id?: string | null
  stock_location_id?: string | null
  campus_ids?: string[]
}

export interface PermissionCatalogItem {
  permission: string
  module: string
  action: string
  label: string
  capabilities: string[]
  grantable_by_actor: boolean
}

export interface PermissionCatalogModule {
  module_key: string
  label: string
  matrix: Record<string, PermissionCatalogItem[]>
  domain_actions: PermissionCatalogItem[]
}

export interface PermissionCatalogResponse {
  standard_actions: string[]
  modules: PermissionCatalogModule[]
}

export interface RoleTemplate {
  template_key: string
  name: string
  description: string
  category: string
  axis: string
  scope_class: string
  rank: number
  permissions: string[]
  grantable_permissions: string[]
  non_grantable_count: number
  capabilities: string[]
  already_exists: boolean
  can_create_directly: boolean
}

export interface RoleTemplateListResponse {
  templates: RoleTemplate[]
}

export interface InstitutionRole {
  role_key: string
  name: string
  description?: string
  axis?: string
  scope_class: string
  rank: number
  is_system: boolean
  use_static_floor: boolean
  holders?: number
}

export interface EffectiveAccess {
  user_id: string
  roles: string[]
  permissions: string[]
  capabilities: string[]
  scopes: string[]
}

export interface AuditLogEntry {
  id: string
  timestamp: string
  actor: string
  action: string
  target: string
  metadata?: Record<string, unknown>
}
