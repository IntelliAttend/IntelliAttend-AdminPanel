/** Active organizational node for scoped requests.

Stored in localStorage so it survives reloads and is available to the Axios
interceptor before React mounts. Never trust it as an authorization decision —
the backend re-verifies membership and capabilities on every request.
 */
export const SCOPE_KEY = 'ia_active_org_unit'

export function getActiveScope(): string | null {
  try {
    return localStorage.getItem(SCOPE_KEY)
  } catch {
    return null
  }
}

/** Clear the active scope (e.g. on logout, so a stale org-unit never
 *  bleeds into the next account on the same browser — QE-001c). */
export function clearActiveScope(): void {
  try {
    localStorage.removeItem(SCOPE_KEY)
  } catch {
    /* storage unavailable */
  }
  window.dispatchEvent(new Event('ia_scope_changed'))
}

export function setActiveScope(unitId: string | null): void {
  try {
    if (unitId) localStorage.setItem(SCOPE_KEY, unitId)
    else localStorage.removeItem(SCOPE_KEY)
  } catch {
    /* storage unavailable — stay unscoped */
  }
  window.dispatchEvent(new Event('ia_scope_changed'))
}
