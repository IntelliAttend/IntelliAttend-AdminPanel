/** Typed discriminated-union contract for /api/v1/me/dashboard. */
export type DashboardZone = 'alerts' | 'actions' | 'kpis' | 'worklists' | 'charts'

export interface DashboardAlert {
  id: string
  severity: 'info' | 'warning' | 'error'
  count: number
  label: string
  route: string
}

export interface QuickAction {
  id: string
  label: string
  route: string
  perm: string
}

export type DashboardWidget =
  | { id: string; module: string; zone: DashboardZone; status: 'ok'; scope: string; data: Record<string, unknown> }
  | { id: string; module: string; zone: DashboardZone; status: 'error'; scope: string; data: null }

export interface DashboardManifest {
  domains: string[]
  alerts: DashboardAlert[]
  quick_actions: QuickAction[]
  widgets: DashboardWidget[]
}

export interface WidgetDefinition {
  id: string
  module: string
  zone: DashboardZone
  requiredPerms?: readonly string[]
  anyOfPerms?: readonly string[]
  defaultSpan: 3 | 4 | 6 | 12
  priority: number
  scopeAware: boolean
  label: string
}
