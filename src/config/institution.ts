/** Active organization institution for multi-unit users.

Stored in localStorage so the Axios interceptor can send X-Institution-ID
before React mounts. Never trust it as an authorization decision — the backend
re-verifies org membership and caps/permissions on every request.
 */
export const INSTITUTION_KEY = 'ia_active_institution_id'

export function getActiveInstitution(): string | null {
  try {
    return localStorage.getItem(INSTITUTION_KEY)
  } catch {
    return null
  }
}

export function setActiveInstitution(institutionId: string | null): void {
  try {
    if (institutionId) localStorage.setItem(INSTITUTION_KEY, institutionId)
    else localStorage.removeItem(INSTITUTION_KEY)
  } catch {
    /* storage unavailable — use backend default */
  }
  window.dispatchEvent(new Event('ia_institution_changed'))
}

export function clearActiveInstitution(): void {
  setActiveInstitution(null)
}
