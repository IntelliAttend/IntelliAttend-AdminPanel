/**
 * The single source of truth for what this tenant bought and what this person
 * may do. The server decides modules, capabilities, permissions and dashboards;
 * the UI only renders that decision. Never hard-code a module/role gate again.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import { resolveAxis } from '@shared/lib/axis'
import { useAuthStore } from '@store/authStore'

export interface DashboardDeclaration {
  id: string
  label: string
  module: string
  route: string
}

export interface InstitutionIdentity {
  id: string
  name: string
  legal_name: string
  display_name: string
  code: string | null
  slug: string
  institution_type: string
  archetype?: string
  working_days?: string[]
  affiliation_board: string | null
  affiliation_code: string | null
  logo_url?: string | null
  banner_url?: string | null
  watermark_url?: string | null
  motto?: string | null
  managing_trust_name?: string | null
  established_year?: number | null
  website_url?: string | null
  district?: string | null
  admissions_phone?: string | null
  whatsapp_number?: string | null
  official_codes?: Record<string, string>
  branding?: {
    primary_color: string | null
    watermark_mode: 'auto' | 'custom' | 'text' | 'off'
    watermark_opacity: number
    watermark_placement: 'center' | 'tiled'
    watermark_apply_to: Record<string, boolean>
  }
  address_line1: string | null
  address_line2: string | null
  city: string | null
  state: string | null
  postal_code: string | null
  country: string
  contact_email: string | null
  contact_phone: string | null
  fiscal_year_start_month: number
  progression_rule: string
  address: {
    line1: string | null
    line2: string | null
    city: string | null
    state: string | null
    postal_code: string | null
    country: string
  }
  contact: { email: string | null; phone: string | null }
  status: string
}

export interface SurfaceFunction {
  code: string
  label: string
  module: string
  enabled: boolean
}

export interface Surface {
  code: string
  name: string
  enabled: boolean
  priority: number
  functions: SurfaceFunction[]
}

/** A navigation entry as returned by /api/v1/me/context. */
export interface NavItem {
  group: string
  label: string
  route: string
  icon: string
  module: string | null
  capability: string | null
  axes: string[]
  perms: string[]
  any_of_perms?: string[]
}

export interface AccessibleInstitution {
  id: string
  name: string
  code: string | null
  slug: string
  unit_type: 'academic' | 'central' | null
  institution_type: string | null
  role: string | null
}

export interface MeContext {
  tenant_id: string | null
  organization: { id: string; name: string; slug: string; org_role: string | null } | null
  active_institution_id: string | null
  active_unit_type: 'academic' | 'central' | null
  accessible_institutions: AccessibleInstitution[]
  institution: InstitutionIdentity | null
  role: string
  persona: string | null
  plan: string
  modules: string[]
  surfaces: Surface[]
  capabilities: string[]
  /** Commercial feature flags from the tenant's editable plan definition. */
  feature_flags: Record<string, boolean>
  /** Capability codes the platform operator explicitly switched OFF for this persona. */
  capability_denied: string[]
  permissions: string[]
  template: string
  dashboards: DashboardDeclaration[]
  navigation: NavItem[]
  /** Route prefix → owning module code, used to distinguish module gates from permission gates. */
  route_modules?: Record<string, string>
  /** Role the super admin defined for this person (key, label, axis, scope). */
  role_definition: {
    role_key: string
    name: string
    axis: string | null
    scope_class: string
    use_static_floor: boolean
  } | null
  /** UI partition chosen by the super admin. Preferred over the hardcoded map. */
  role_axis: string | null
  first_login_completed?: boolean
  must_change_password?: boolean
}

/** The effective UI axis: server-defined role → Firebase claim → legacy map. */
export function useEffectiveAxis(): string {
  const { data } = useMeContext()
  const role = useAuthStore((s) => s.role)
  const claims = useAuthStore((s) => s.claims)
  return resolveAxis(role, claims, data?.role_axis)
}

export function useMyOrgUnits() {
  const token = useAuthStore((s) => s.token)
  return useQuery<{ units: Array<{ id: string; code: string; name: string; kind: string; parent_id: string | null; bound: boolean }> }>({
    queryKey: ['me', 'org-units'],
    queryFn: async () => (await apiClient.get('/api/v1/me/org-units')).data,
    enabled: !!token,
    staleTime: 60_000,
  })
}

export function useUpdateInstitutionProfile() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (values: Record<string, unknown>) => {
      const { data } = await apiClient.put('/api/v1/institution/profile', values)
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['me', 'context'] })
      void qc.invalidateQueries({ queryKey: ['institution', 'profile'] })
    },
  })
}

export function useMeContext() {
  // Never fire this anonymously. A 401 would reach the global interceptor,
  // which signs out, which re-triggers this query — a render loop on /login.
  const token = useAuthStore((s) => s.token)
  return useQuery<MeContext>({
    queryKey: ['me', 'context'],
    queryFn: async () => {
      const { data } = await apiClient.get<MeContext>('/api/v1/me/context')
      return data
    },
    enabled: !!token,
    staleTime: 5 * 60_000,
    retry: 1,
    refetchOnWindowFocus: false,
  })
}

/** Module that owns a sidebar path. Used to hide nav for unbought modules. */


// Route-level function switches. If a path is not listed here, the module
// gate alone decides (the backend enforces the same rule on its API).

/**
 * Routes owned by a persona capability. Only explicit OFF switches are
 * enforced: an empty deny list changes nothing, so an institution that never
 * touched the capability matrix keeps its current behaviour.
 */

/**
 * Routes behind a plan feature flag. The backend enforces the same flag with
 * gated_feature_flag; this keeps the UI honest so a page is not offered for a
 * feature the tenant did not buy.
 */
// Feature flags gate actions, not whole pages: basic exams remain available
// on the core plan while seating automation / auto-grading need the add-on.



/**
 * True when the tenant owns the module that owns this route. An empty module
 * list means the context endpoint has not loaded yet — fail open so the app
 * stays usable, matching the sidebar's behaviour.
 */

/** True when the route is allowed, or has no explicit function switch. */
