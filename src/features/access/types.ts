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
