// ─── TRAILING-PAGE SPACING (flow-based, no hardcoded positions) ──────────────
// Balances the vertical whitespace between the last content block, the end-of-
// report trailer (summary/attention/signatures), and the always bottom-anchored
// footer, so short pages look intentionally designed instead of leaving a dead
// gap between the signature block and the footer.

export const MIN_DISTRIBUTABLE_GAP = 8 // mm — below this, leave natural flow
export const MAX_INTERNAL_GAP = 14 // mm — per inter-section gap cap in even mode
export const FOOT_GAP = 12 // mm — signature block ends this far above the footer hairline

/**
 * Given the cursor position after content, the heights of each trailing segment
 * (summary, attention, signatures, ...) and the footer hairline Y, returns the
 * gap (mm) to add *before* each segment. The last gap in the returned array is
 * the space consumed between the final segment and the footer (not drawn).
 *
 * - Little room: no gaps (natural flow).
 * - Moderate room: whitespace is distributed evenly across all section gaps so
 *   the page fills gracefully and the signature block never floats far from the
 *   footer.
 * - Very empty page: only the final segment is anchored so it ends FOOT_GAP
 *   above the footer hairline; leading segments keep their natural flow.
 */
export function distributeTrailingGaps(
  startY: number,
  segmentHeights: number[],
  footerTop: number,
): number[] {
  const needed = segmentHeights.reduce((a, b) => a + b, 0)
  const unused = footerTop - (startY + needed)
  const gapCount = segmentHeights.length + 1
  const gaps = new Array<number>(gapCount).fill(0)

  if (unused <= MIN_DISTRIBUTABLE_GAP) {
    return gaps
  }

  const perGap = unused / gapCount

  if (perGap <= MAX_INTERNAL_GAP) {
    // Comfortable fill: spread the whitespace evenly across all section gaps.
    for (let i = 0; i < gapCount; i++) {
      gaps[i] = perGap
    }
    return gaps
  }

  // Very empty page: anchor the final segment so it ends FOOT_GAP above the
  // footer hairline; leading segments stay in natural flow after the content.
  const lastSegH = segmentHeights[segmentHeights.length - 1]
  const finalSegStart = startY + needed - lastSegH
  const targetFinalStart = footerTop - lastSegH - FOOT_GAP
  gaps[gapCount - 2] = Math.max(0, targetFinalStart - finalSegStart)
  gaps[gapCount - 1] = FOOT_GAP
  return gaps
}