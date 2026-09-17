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

const IST_TIME_ZONE = 'Asia/Kolkata';

/**
 * IST calendar date (YYYY-MM-DD) of an absolute instant. Timezone-safe: always
 * evaluates in Asia/Kolkata regardless of the browser's timezone.
 */
export function toISTDate(d: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: IST_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/**
 * IST calendar date of a session/entity timestamp. Naive datetimes with no zone
 * are taken as the date as written (the backend writes IST wall-clock dates);
 * timezone-qualified ISO timestamps are converted to their IST calendar date.
 * Returns '' for empty/unparseable input.
 */
export function sessionISTDate(iso?: string | null): string {
  if (!iso) return '';
  const datePart = iso.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return '';
  const hasZone = /(?:Z|[+-]\d{2}:?\d{2})$/.test(iso);
  if (!hasZone) return datePart;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? datePart : toISTDate(d);
}

/**
 * Session calendar date as DD/MM/YYYY using the IST wall-clock convention:
 * naive timestamps keep the date as written; timezone-qualified timestamps are
 * converted to their IST calendar date. Never moves a session to the previous
 * day because of the browser's local timezone. Returns 'N/A' when unparseable.
 */
export function formatSessionDateIN(iso?: string | null): string {
  const d = sessionISTDate(iso ?? undefined);
  if (!d) return 'N/A';
  const [y, m, day] = d.split('-');
  return `${day}/${m}/${y}`;
}

/**
 * "HH:MM" (24h wall-clock) → "9:30 AM". Returns '' when invalid. Used for
 * scheduled timetable times (slot_start_time / slot_end_time).
 */
export function formatClockTime(hhmm?: string | null): string {
  if (!hhmm) return '';
  const match = /^(\d{1,2}):(\d{2})/.exec(String(hhmm).trim());
  if (!match) return '';
  let hr = parseInt(match[1], 10);
  const min = match[2];
  const ampm = hr >= 12 ? 'PM' : 'AM';
  hr = hr % 12 || 12;
  return `${hr}:${min} ${ampm}`;
}
