/**
 * Callers historically passed millisecond-style delays (40, 80, 140…) to
 * Reveal's seconds-based API, leaving whole sections invisible for minutes
 * (opacity stays 0 until the delay elapses). Anything over 2s is treated
 * as milliseconds — no legitimate entrance stagger is longer than that.
 */
export function normalizeRevealDelay(delay: number): number {
  return delay > 2 ? delay / 1000 : delay
}
