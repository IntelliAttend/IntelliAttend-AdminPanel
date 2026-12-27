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

/** Known module-owned route prefixes, used to render the "Module not enabled" gate. */
const MODULE_ROUTE_PREFIXES: readonly (readonly [string, string])[] = [
  ['/dashboard/hostel', 'hostel_seats'],
  ['/dashboard/kitchen', 'kitchen_inventory'],
  ['/dashboard/accounts', 'accounts'],
  ['/dashboard/academic/accounts', 'accounts'],
  ['/dashboard/stores', 'stores'],
  ['/dashboard/academic/stores', 'stores'],
  ['/dashboard/academic/transport', 'transport'],
  ['/dashboard/transport', 'transport'],
  ['/dashboard/academic/employees', 'employees'],
  ['/dashboard/academic/admissions', 'admissions'],
  ['/dashboard/academic/exam-sessions', 'examinations'],
  ['/dashboard/academic/exam-series', 'examinations'],
  ['/dashboard/academic/authority-documents', 'examinations'],
  ['/dashboard/academic/id-cards', 'id_cards'],
  ['/dashboard/academic/rfid', 'rfid_access'],
  ['/dashboard/academic/curriculum', 'syllabus'],
  ['/dashboard/infrastructure/smartboards', 'smartboard'],
  ['/dashboard/academic/smartboards', 'smartboard'],
  ['/dashboard/student-expenses', 'student_expenses'],
]

/** Module key required by a known feature path, or null for core paths. */
export function moduleForPath(pathname: string): string | null {
  const path = pathname.replace(/\/+$/, '') || '/'
  for (const [prefix, module] of MODULE_ROUTE_PREFIXES) {
    if (path === prefix || path.startsWith(`${prefix}/`)) return module
  }
  return null
}

/**
 * True when `pathname` is covered by at least one navigation route.
 * Fails CLOSED on an empty/undefined navigation list: only the loading state
 * is allowed to bypass the gate (handled by the caller).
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
