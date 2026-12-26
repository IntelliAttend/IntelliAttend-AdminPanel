/**
 * WebSocket URL helpers (QE-002) — pure, unit-tested.
 *
 * Ticket mode: the URL carries only a short-lived (120s) single-use ticket;
 * the long-lived Firebase bearer token never appears in a URL.
 */
export function buildTicketWsUrl(base: string, ticket: string, sessionId?: string | null): string {
  const params = new URLSearchParams({ ticket })
  if (sessionId) params.set('session_id', sessionId)
  return `${base}?${params.toString()}`
}

/**
 * Ticket mode is the DEFAULT (RC-01a): the backend issues role-preserving,
 * purpose-bound tickets (`purpose: "web"`) and never accepts bearer tokens
 * in WS URLs. The legacy `?token=` path is kept ONLY as a local-dev opt-in
 * (`VITE_WS_AUTH=token` on a dev server) so a release build can never
 * select it — `import.meta.env.DEV` is replaced with `false` by Vite in
 * production builds, eliminating the legacy branch. There is NO
 * bearer-token fallback in ticket mode (by design).
 */
export function legacyTokenAllowed(dev: boolean, authMode: string | undefined): boolean {
  return dev && authMode === 'token'
}

export function isLegacyTokenMode(): boolean {
  return legacyTokenAllowed(!!import.meta.env.DEV, import.meta.env.VITE_WS_AUTH)
}

export function isWsTicketMode(): boolean {
  return !isLegacyTokenMode()
}
