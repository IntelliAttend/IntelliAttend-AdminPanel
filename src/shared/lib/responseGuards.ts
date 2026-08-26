/**
 * Runtime response-shape guards.
 *
 * Axios hands back whatever the wire delivered — if a proxy or gateway
 * injects an HTML error page, `response.data` becomes a *string*: truthy,
 * slice-able, but missing every expected field. These helpers convert such
 * malformed payloads into thrown errors so React Query surfaces its error
 * state instead of crashing a `.map()` three components deep.
 */

export function assertArray<T = unknown>(data: unknown, endpoint: string): T[] {
  if (!Array.isArray(data)) {
    throw new Error(`Malformed response from ${endpoint}: expected array`)
  }
  return data as T[]
}

export function assertShape<T extends object>(
  data: unknown,
  requiredKeys: readonly (keyof T & string)[],
  endpoint: string,
): T {
  const ok =
    typeof data === 'object' &&
    data !== null &&
    !Array.isArray(data) &&
    requiredKeys.every((k) => k in (data as Record<string, unknown>))

  if (!ok) {
    throw new Error(`Malformed response from ${endpoint}: missing ${requiredKeys.join(', ')}`)
  }
  return data as T
}
