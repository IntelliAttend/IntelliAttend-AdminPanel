/**
 * Route guarding driven by the server-provided navigation list.
 *
 * `/api/v1/me/context` is the single source of truth: it already filtered the
 * navigation by module, capability, resolved axis and permissions. A direct
 * URL is allowed only when some entry in that list covers it. Prefix matching
 * lets nested detail pages (e.g. `/vouchers/123`) inherit the list page's
 * entitlement without enumerating every possible id.
 */

export interface NavRoute {
  route: string
}

/** Canonical feature routes → axis-scoped navigation entries that grant the same feature. */
const CANONICAL_ALIASES: Record<string, readonly string[]> = {
  '/dashboard/infrastructure/smartboards': [
    '/dashboard/academic/smartboards',
    '/dashboard/hod/smartboards',
    '/dashboard/oversight/smartboards',
  ],
}

/** Map a canonical path back to the caller's permitted axis-scoped nav route. */
export function resolveNavPath(
  pathname: string,
  navigation: readonly NavRoute[] | undefined | null,
): string {
  const aliases = CANONICAL_ALIASES[pathname.replace(/\/+$/, '')]
  if (!aliases?.length || !navigation?.length) return pathname
  return aliases.find((alias) => navigation.some((n) => n.route === alias)) ?? pathname
}

/**
 * True when `pathname` is covered by at least one navigation route.
 * An empty/undefined list fails closed; the layout handles the unresolved
 * context via its own `loading` gate before reaching this check.
 */
export function isRouteAllowedByNavigation(
  pathname: string,
  navigation: readonly NavRoute[] | undefined | null,
  layoutRoutes: readonly string[] = [],
): boolean {
  if (!navigation || navigation.length === 0) return false
  const path = pathname.replace(/\/+$/, '') || '/'
  return navigation.some((n) => {
    const route = (n.route || '').replace(/\/+$/, '')
    if (!route) return false
    if (path === route) return true
    // A layout root must not authorise arbitrary child feature URLs: each
    // feature has its own navigation entry and must be checked on its own.
    if (layoutRoutes.includes(route)) return false
    return path.startsWith(`${route}/`)
  })
}

/** Longest-prefix match of a URL against the server's `route → module` map. */
export function findRouteModule(
  pathname: string,
  routeModules: Record<string, string> | undefined | null,
): string | null {
  if (!routeModules) return null
  const path = pathname.replace(/\/+$/, '') || '/'
  let bestModule: string | null = null
  let bestLength = -1
  for (const [route, module] of Object.entries(routeModules)) {
    const prefix = route.replace(/\/+$/, '')
    if (!prefix || !module) continue
    if ((path === prefix || path.startsWith(`${prefix}/`)) && prefix.length > bestLength) {
      bestModule = module
      bestLength = prefix.length
    }
  }
  return bestModule
}
