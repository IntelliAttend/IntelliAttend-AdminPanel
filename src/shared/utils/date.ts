/**
 * Safe date parsing utilities.
 *
 * Handles ISO strings, Unix timestamps (seconds or ms), and null/undefined
 * without throwing or producing "Invalid Date" on screen.
 */

export function parseDateSafe(val: string | number | null | undefined): Date | null {
  if (val === null || val === undefined || val === '') return null;

  let d: Date;
  if (typeof val === 'number') {
    // Distinguish seconds vs milliseconds (epoch before year 3000 in ms > 1e12)
    d = new Date(val > 1e12 ? val : val * 1000);
  } else {
    const trimmed = String(val).trim();
    if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return null;
    d = new Date(trimmed);
  }
  return isNaN(d.getTime()) ? null : d;
}

/** Format as DD/MM/YYYY (Indian locale). Returns 'N/A' if unparseable. */
export function formatDateIN(val: string | number | null | undefined): string {
  const d = parseDateSafe(val);
  return d
    ? d.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' })
    : 'N/A';
}

/** Format as HH:MM (24h, Indian locale). Returns '--:--' if unparseable. */
export function formatTimeIN(val: string | number | null | undefined): string {
  const d = parseDateSafe(val);
  return d
    ? d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: false })
    : '--:--';
}

/** Format as "Mon D, YYYY" (US locale). Returns '' if unparseable. */
export function formatDateUS(val: string | number | null | undefined): string {
  const d = parseDateSafe(val);
  return d
    ? d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : '';
}

/** Format as "h:MM AM/PM" (US locale). Returns '' if unparseable. */
export function formatTimeUS(val: string | number | null | undefined): string {
  const d = parseDateSafe(val);
  return d
    ? d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })
    : '';
}

/** Format as full locale string. Returns '-' if unparseable. */
export function formatDateTime(val: string | number | null | undefined): string {
  const d = parseDateSafe(val);
  return d ? d.toLocaleString() : '-';
}

/** Format as "Wed, Sep 10" (Indian locale). Returns '' if unparseable. */
export function formatDateShortIN(val: string | number | null | undefined): string {
  const d = parseDateSafe(val);
  return d
    ? d.toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric' })
    : '';
}
