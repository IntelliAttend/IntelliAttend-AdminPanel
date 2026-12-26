/**
 * Secure-context-safe ID generation.
 *
 * `crypto.randomUUID()` is only available in secure contexts (HTTPS or
 * localhost). The LAN dev server is served over plain HTTP, so entry forms
 * that called it directly crashed with "crypto.randomUUID is not a function".
 * Fall back to `crypto.getRandomValues()`, which is available in non-secure
 * contexts, while preserving the UUID v4 shape used by React keys and
 * idempotency keys.
 */
export function newId(): string {
  const cryptoObj = globalThis.crypto

  if (typeof cryptoObj?.randomUUID === 'function') {
    return cryptoObj.randomUUID()
  }

  if (typeof cryptoObj?.getRandomValues !== 'function') {
    throw new Error('Secure random number generation is unavailable in this browser.')
  }

  const bytes = new Uint8Array(16)
  cryptoObj.getRandomValues(bytes)
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80

  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`
}
