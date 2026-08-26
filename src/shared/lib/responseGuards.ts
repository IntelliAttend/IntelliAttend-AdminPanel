/**
 * Runtime response-shape guards.
 *
 * Axios hands back whatever the wire delivered — if a proxy or gateway
 * injects an HTML error page, `response.data` becomes a *string*: truthy,
 * slice-able, but missing every expected field. These helpers convert such
 * malformed payloads into thrown errors so React Query surfaces its error
 * state instead of crashing a `.map()` three components deep.
 */

function describe(data: unknown): string {
  if (typeof data === 'string') {
    const head = data.trimStart().slice(0, 40).replace(/\s+/g, ' ')
    return data.trimStart().startsWith('<')
      ? `an HTML page (gateway/proxy error?) starting "${head}"`
      : `text starting "${head}"`
  }
  if (typeof data === 'object' && data !== null) {
    return `an object with keys [${Object.keys(data).slice(0, 6).join(', ')}]`
  }
  return typeof data
}

export function assertArray<T = unknown>(data: unknown, endpoint: string): T[] {
  if (!Array.isArray(data)) {
    throw new Error(
      `${endpoint} returned ${describe(data)} instead of an array. ` +
        `If this persists you may be pointed at the wrong environment.`,
    )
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
    throw new Error(
      `${endpoint} returned ${describe(data)} — missing ${requiredKeys.join(', ')}`,
    )
  }
  return data as T
}
