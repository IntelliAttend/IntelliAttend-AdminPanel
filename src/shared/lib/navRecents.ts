/** Recently viewed sidebar entries, persisted per signed-in user. */

export interface RecentEntry {
  path: string
  label: string
  group?: string
}

const MAX_RECENTS = 5
const keyFor = (userId: string) => `ia.nav.recents.${userId}`
const EXCLUDED = ['/login', '/dashboard/infrastructure/platform/legacy']

export function readRecents(userId: string): RecentEntry[] {
  if (!userId) return []
  try {
    const raw = window.localStorage.getItem(keyFor(userId))
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.slice(0, MAX_RECENTS) : []
  } catch {
    return []
  }
}

/** Keep only entries the user can still reach; drop stale/duplicate paths. */
export function filterRecents(entries: RecentEntry[], allowedPaths: Set<string>): RecentEntry[] {
  const seen = new Set<string>()
  return entries.filter((e) => {
    if (!e?.path || !allowedPaths.has(e.path) || seen.has(e.path)) return false
    seen.add(e.path)
    return true
  }).slice(0, MAX_RECENTS)
}

export function pushRecent(
  userId: string,
  entry: RecentEntry,
  allowedPaths: Set<string>,
): RecentEntry[] {
  if (!userId || !entry.path || EXCLUDED.some((p) => entry.path.startsWith(p))) {
    return readRecents(userId)
  }
  const next = [
    entry,
    ...filterRecents(readRecents(userId), allowedPaths).filter((e) => e.path !== entry.path),
  ].slice(0, MAX_RECENTS)
  try {
    window.localStorage.setItem(keyFor(userId), JSON.stringify(next))
  } catch {
    // storage unavailable — in-memory state still works for this session
  }
  return next
}

export function clearRecents(userId: string): void {
  try {
    window.localStorage.removeItem(keyFor(userId))
  } catch {
    // ignore
  }
}

const SECTION_KEY = 'ia.nav.sections.'

export function readOpenSections(userId: string): Record<string, boolean> {
  if (!userId) return {}
  try {
    const raw = window.localStorage.getItem(SECTION_KEY + userId)
    const parsed = raw ? JSON.parse(raw) : {}
    return parsed && typeof parsed === 'object' ? parsed : {}
  } catch {
    return {}
  }
}

export function persistOpenSections(userId: string, state: Record<string, boolean>): void {
  if (!userId) return
  try {
    window.localStorage.setItem(SECTION_KEY + userId, JSON.stringify(state))
  } catch {
    // ignore
  }
}
