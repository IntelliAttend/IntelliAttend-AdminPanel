/** Active branch/campus for campus-scoped requests.

Stored in localStorage so it survives reloads and is available to the Axios
interceptor before React mounts. Never trust it as an authorization decision —
the backend re-verifies the campus belongs to the active institution on every
request (X-Campus-ID) and refuses unknown ids.
 */
export const CAMPUS_KEY = 'ia_active_campus_id'

export function getActiveCampus(): string | null {
  try {
    return localStorage.getItem(CAMPUS_KEY)
  } catch {
    return null
  }
}

export function setActiveCampus(campusId: string | null): void {
  try {
    if (campusId) localStorage.setItem(CAMPUS_KEY, campusId)
    else localStorage.removeItem(CAMPUS_KEY)
  } catch {
    /* storage unavailable — stay institution-wide */
  }
  window.dispatchEvent(new Event('ia_campus_changed'))
}

export function clearActiveCampus(): void {
  setActiveCampus(null)
}
