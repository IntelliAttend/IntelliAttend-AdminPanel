/**
 * Alignment geometry for the interactive paper designer.
 *
 * Pure helpers kept out of the React layer so the guides can be reasoned about
 * (and tested) without a DOM. Everything works in page millimetres: callers
 * convert measured screen rectangles to millimetres before calling in.
 *
 * The yellow guides are purely visual: while an element moves or resizes, its
 * edges and centres are compared against the page box (margins + centre) and
 * congruent sibling elements. When one is close, a yellow rule is reported for
 * the preview to draw. Nothing here ever changes the element's position.
 */

export interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

export interface PageGeometry {
  width: number
  height: number
  margins: { top: number; right: number; bottom: number; left: number }
}

export type AlignKind = 'canvas' | 'flow'

export interface AlignElement {
  /** Stable identity (used for sibling exclusion). */
  key: string
  label: string
  box: Box
  kind: AlignKind
  /** Opaque target payload the editor can use to identify the element. */
  target: unknown | null
  /** Branding/template elements that must not be nudged by alignment fixes. */
  locked?: boolean
}

export type GuideVariant = 'page' | 'element'

export interface GuideLine {
  axis: 'x' | 'y'
  /** Page-relative millimetres. */
  position: number
  variant: GuideVariant
}

export const GUIDE_COLOR = '#EAB308'

/** Convert an on-screen pixel distance to page millimetres. */
export function screenPxToMm(screenPx: number, zoom: number, pxPerMm: number): number {
  if (zoom <= 0 || pxPerMm <= 0) return screenPx / 3.7795
  return screenPx / zoom / pxPerMm
}

function centreX(box: Box): number {
  return (box.left + box.right) / 2
}

function centreY(box: Box): number {
  return (box.top + box.bottom) / 2
}

/** Edges of a box on the horizontal axis, in the order left → centre → right. */
export function xEdges(box: Box): number[] {
  return [box.left, centreX(box), box.right]
}

/** Edges of a box on the vertical axis, in the order top → centre → bottom. */
export function yEdges(box: Box): number[] {
  return [box.top, centreY(box), box.bottom]
}

interface Candidate {
  axis: 'x' | 'y'
  position: number
  variant: GuideVariant
}

/**
 * Structural axes for one direction: the page margins/centre plus any sibling
 * that shares a perpendicular band. Siblings only contribute while they overlap
 * the target, so unrelated blocks never produce stray guides.
 */
function axisCandidates(
  others: AlignElement[],
  target: Box,
  page: PageGeometry,
  axis: 'x' | 'y',
): Candidate[] {
  const right = page.width - page.margins.right
  const bottom = page.height - page.margins.bottom
  const out: Candidate[] =
    axis === 'x'
      ? [
          { axis: 'x', position: page.margins.left, variant: 'page' },
          { axis: 'x', position: page.width / 2, variant: 'page' },
          { axis: 'x', position: right, variant: 'page' },
        ]
      : [
          { axis: 'y', position: page.margins.top, variant: 'page' },
          { axis: 'y', position: page.height / 2, variant: 'page' },
          { axis: 'y', position: bottom, variant: 'page' },
        ]

  for (const other of others) {
    if (axis === 'x') {
      const verticalOverlap =
        Math.min(target.bottom, other.box.bottom) - Math.max(target.top, other.box.top)
      if (verticalOverlap <= 1) continue
      out.push(
        { axis: 'x', position: other.box.left, variant: 'element' },
        { axis: 'x', position: centreX(other.box), variant: 'element' },
        { axis: 'x', position: other.box.right, variant: 'element' },
      )
    } else {
      const horizontalOverlap =
        Math.min(target.right, other.box.right) - Math.max(target.left, other.box.left)
      if (horizontalOverlap <= 1) continue
      out.push(
        { axis: 'y', position: other.box.top, variant: 'element' },
        { axis: 'y', position: centreY(other.box), variant: 'element' },
        { axis: 'y', position: other.box.bottom, variant: 'element' },
      )
    }
  }
  return out
}

/**
 * Return the guide lines to draw for a moving/resizing box.
 *
 * At most one line per axis is reported (the nearest match), which keeps the
 * overlay crisp and avoids stacks of near-duplicate rules. The returned lines
 * are advisory only — the caller never applies them as a position change.
 */
export function computeGuides(
  target: Box,
  others: AlignElement[],
  page: PageGeometry,
  thresholdMm: number,
): GuideLine[] {
  const guides: GuideLine[] = []

  for (const axis of ['x', 'y'] as const) {
    const edgeValues = axis === 'x' ? xEdges(target) : yEdges(target)
    let best: { distance: number; candidate: Candidate } | null = null
    for (const candidate of axisCandidates(others, target, page, axis)) {
      for (const edge of edgeValues) {
        const distance = Math.abs(edge - candidate.position)
        if (distance > thresholdMm) continue
        if (!best || distance < best.distance) best = { distance, candidate }
      }
    }
    if (best) {
      guides.push({
        axis,
        position: best.candidate.position,
        variant: best.candidate.variant,
      })
    }
  }

  return guides
}
