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
  is_active?: boolean
  use_static_floor: boolean
  permissions?: Record<string, boolean>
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


export interface SaveRoleRequest {
  role_key: string
  name: string
  description?: string | null
  axis?: string | null
  scope_class: string
  rank: number
  use_static_floor: boolean
  permissions: Record<string, boolean>
}

export interface CreateAccessAssignmentRequest {
  user_id: string
  role_key: string
  scope_type: string | null
  scope_id: string | null
  campus_ids: string[]
}

export interface ProvisionStaffResponse {
  user_id: string
  email: string
  role_key: string
  temp_password: string
  campus_ids: string[]
}

export interface ResetPasswordResponse {
  user_id: string
  email: string
  temporary_password: string
}

export interface EffectiveAccessResponse {
  user_id: string
  permissions: string[]
  roles: string[]
  from_static_map: boolean
  evidence: Record<string, unknown>
  permission_scopes?: Record<string, Array<{ scope_type: string; scope_id: string | null }>>
}

export interface AuditLogResponseItem {
  id: number | string
  actor_email: string
  action: string
  detail: Record<string, unknown> | null
  created_at: string | null
}

export interface AccessUser {
  id: string
  email: string
  name: string
  role: string
  is_active?: boolean
}

export interface AccessAssignment {
  id: string
  institution_id: string
  user_id: string
  user_email: string
  user_name: string
  persona: string
  role_key?: string
  scope_type?: string | null
  scope_id?: string | null
  hostel_id: string | null
  hostel_name: string | null
  stock_location_id: string | null
  stock_location_name: string | null
  campus_ids: string[]
  is_active: boolean
  granted_by: string | null
  created_at: string
}


export interface StaffInvitation {
  id: string
  institution_id: string
  email: string
  name: string | null
  role_key: string
  scope_type: string | null
  scope_id: string | null
  campus_ids: string[]
  expires_at: string
  accepted_at: string | null
  revoked_at: string | null
  created_at: string
}

export interface CreateInvitationRequest {
  email: string
  name?: string | null
  role_key: string
  scope_type?: string | null
  scope_id?: string | null
  campus_ids?: string[]
  confirm_high_privilege?: boolean
  expires_in_hours?: number
}

export interface AcceptInvitationRequest {
  token: string
}
