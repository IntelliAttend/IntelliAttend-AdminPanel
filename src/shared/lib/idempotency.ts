/**
 * Idempotency keys for mutating financial and enrolment writes.
 *
 * The backend requires an `Idempotency-Key` header on:
 *   POST /api/v1/fees/receipts
 *   POST /api/v1/fees/refunds
 *   POST /api/v1/admissions/{id}/enrol
 *
 * A key must identify ONE user action. Generate it inside the mutation function
 * and pass it on that request only. Never generate it in a global interceptor:
 * a retry would mint a fresh key and defeat the server's replay protection.
 */
export const newIdempotencyKey = (): string => {
  const c = globalThis.crypto
  // randomUUID is only exposed in secure contexts. The LAN demo URL is plain
  // http://<ip>:5173, so it is undefined there — every enrolled student and
  // fee receipt would fail with "crypto.randomUUID is not a function".
  if (c && typeof c.randomUUID === 'function') return c.randomUUID()
  // getRandomValues IS available on insecure origins and is cryptographically
  // strong; use it for the same 128-bit key when randomUUID is missing.
  if (c && typeof c.getRandomValues === 'function') {
    const bytes = new Uint8Array(16)
    c.getRandomValues(bytes)
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
  }
  // Very old browser without Web Crypto: uniqueness for one action is enough;
  // replay protection remains the server's job.
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`
}
