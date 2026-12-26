import { describe, expect, it } from 'vitest'
import {
  computeGuides,
  screenPxToMm,
  type AlignElement,
  type Box,
  type PageGeometry,
} from './alignment'

const PAGE: PageGeometry = {
  width: 210,
  height: 297,
  margins: { top: 20, right: 20, bottom: 20, left: 20 },
}

const PX_PER_MM = 3.7795

function el(key: string, box: Box, kind: AlignElement['kind'] = 'canvas'): AlignElement {
  return { key, label: key, box, kind, target: { key }, locked: false }
}

describe('yellow alignment guides', () => {
  it('reports a vertical guide on the left margin', () => {
    const guides = computeGuides(
      { left: 21, top: 60, right: 70, bottom: 74 },
      [],
      PAGE,
      screenPxToMm(6, 1, PX_PER_MM),
    )
    const vertical = guides.filter((guide) => guide.axis === 'x')
    expect(vertical).toHaveLength(1)
    expect(vertical[0].position).toBe(20)
    expect(vertical[0].variant).toBe('page')
  })

  it('reports a guide against a congruent sibling edge', () => {
    const sibling = el('sib', { left: 80, top: 58, right: 120, bottom: 76 })
    const guides = computeGuides(
      { left: 39.2, top: 60, right: 79.4, bottom: 74 },
      [sibling],
      PAGE,
      screenPxToMm(6, 1, PX_PER_MM),
    )
    const vertical = guides.filter((guide) => guide.axis === 'x')
    expect(vertical).toHaveLength(1)
    expect(vertical[0].position).toBe(80)
    expect(vertical[0].variant).toBe('element')
  })

  it('ignores siblings that do not share a band', () => {
    const farAway = el('far', { left: 40, top: 220, right: 90, bottom: 240 })
    const guides = computeGuides(
      { left: 40.2, top: 60, right: 70, bottom: 74 },
      [farAway],
      PAGE,
      screenPxToMm(6, 1, PX_PER_MM),
    )
    expect(guides.some((guide) => guide.variant === 'element')).toBe(false)
  })

  it('returns no guides when the element is out of range of every axis', () => {
    const guides = computeGuides(
      { left: 75, top: 100, right: 125, bottom: 114 },
      [],
      PAGE,
      screenPxToMm(6, 1, PX_PER_MM),
    )
    expect(guides).toHaveLength(0)
  })

  it('never mutates the box it is given', () => {
    const box: Box = { left: 21, top: 60, right: 70, bottom: 74 }
    const snapshot = { ...box }
    computeGuides(box, [], PAGE, screenPxToMm(6, 1, PX_PER_MM))
    expect(box).toEqual(snapshot)
  })
})
