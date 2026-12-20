/** Server-defined axis is the only source of truth for a person's UI axis. */

/** Server-defined axis → Firebase claim → neutral default.
 *
 * The platform operator is always infra; platform screens switch to the
 * `platform` axis by URL, independently of the role axis.
 */
export function resolveAxis(
  role: string | null,
  claims: Record<string, unknown> | undefined,
  serverAxis?: string | null,
): string {
  if (role === 'super_admin') return 'infra'
  return (serverAxis as string) || (claims?.clearance_axis as string) || 'academic'
}
