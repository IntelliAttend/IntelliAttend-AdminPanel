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
export const newIdempotencyKey = (): string => crypto.randomUUID()
