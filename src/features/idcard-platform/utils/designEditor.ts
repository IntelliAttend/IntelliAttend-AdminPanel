import type {
  CardDesign, DesignElement, DesignElementType, DesignFieldKey,
} from '../../id-cards/design/types'
import { DESIGN_FIELD_LABELS } from '../../id-cards/design/types'

let counter = 0

export function newElementId(prefix: string): string {
  counter += 1
  return `${prefix}_${Date.now().toString(36)}_${counter}`
}

export function createElement(type: DesignElementType, design: CardDesign): DesignElement {
  const base = { id: newElementId(type), type, z: 5 }
  switch (type) {
    case 'text':
      return {
        ...base, x: 60, y: 60, w: 300, h: 40,
        text: 'New text', fontSize: 24, fontWeight: 600,
        color: design.palette.ink, align: 'left',
      }
    case 'field':
      return {
        ...base, x: 60, y: 120, w: 300, h: 32,
        field: 'name', fontSize: 22, fontWeight: 600,
        color: design.palette.ink, align: 'left',
      }
    case 'photo':
      return {
        ...base, x: 190, y: 180, w: 160, h: 190,
        fit: 'cover', radius: 12, borderColor: '#FFFFFF', borderWidth: 2,
      }
    case 'qr':
      return { ...base, x: 200, y: 430, w: 120, h: 120, field: 'qr' }
    case 'image':
      return { ...base, x: 60, y: 60, w: 120, h: 120, fit: 'contain' }
    case 'logo':
      return { ...base, x: 40, y: 40, w: 120, h: 120, fit: 'contain' }
    case 'shape':
    default:
      return {
        ...base, shape: 'roundedRect', x: 60, y: 60, w: 240, h: 120,
        fill: design.palette.panel, stroke: design.palette.accent,
        strokeWidth: 1, radius: 16,
      }
  }
}

export function createFieldElement(field: DesignFieldKey, design: CardDesign): DesignElement {
  const element = createElement('field', design)
  element.field = field
  element.id = newElementId(`field_${field}`)
  if (field !== 'name' && field !== 'address') {
    element.label = DESIGN_FIELD_LABELS[field]
    element.labelWidth = 110
  }
  if (field === 'address') {
    element.wrap = true
    element.h = 64
  }
  if (field === 'institutionName') {
    element.fontSize = 26
    element.fontWeight = 800
  }
  if (field === 'institutionTagline') {
    element.fontSize = 12
    element.fontWeight = 500
    element.uppercase = true
  }
  return element
}

/**
 * Bottom-to-top paint order. Higher z draws later, but elements that share a
 * z keep their array order (the canvas renders later array entries on top).
 * Taking the array index as the tie-breaker keeps the Layers panel, the canvas
 * and reordering in agreement instead of treating equal-z elements as tied.
 */
export function stackOrder(elements: DesignElement[]): DesignElement[] {
  return elements
    .map((element, index) => ({ element, index }))
    .sort((a, b) => {
      const za = a.element.z ?? 0
      const zb = b.element.z ?? 0
      if (za !== zb) return za - zb
      return a.index - b.index
    })
    .map(({ element }) => element)
}

/**
 * Move an element one step up/down the paint stack. Every element gets a
 * distinct z (its new position) so a move between equal-z siblings is a real
 * change rather than a silent swap of identical values.
 */
export function reorderStack(
  elements: DesignElement[], id: string, direction: 'up' | 'down',
): DesignElement[] {
  const ordered = stackOrder(elements)
  const index = ordered.findIndex((element) => element.id === id)
  const swapIndex = direction === 'up' ? index + 1 : index - 1
  if (index < 0 || swapIndex < 0 || swapIndex >= ordered.length) return elements
  const next = [...ordered]
  const moved = next[index]
  next[index] = next[swapIndex]
  next[swapIndex] = moved
  const zById = new Map(next.map((element, position) => [element.id, position]))
  return elements.map((element) => ({
    ...element,
    z: zById.get(element.id) ?? element.z ?? 0,
  }))
}

export function clampElement(element: DesignElement, design: CardDesign): DesignElement {
  const maxX = Math.max(design.canvas.width - 8, 0)
  const maxY = Math.max(design.canvas.height - 8, 0)
  const w = Math.min(Math.max(element.w, 8), design.canvas.width)
  const h = Math.min(Math.max(element.h, 8), design.canvas.height)
  return {
    ...element,
    w,
    h,
    x: Math.min(Math.max(element.x, 0), Math.max(maxX - w + 8, 0)),
    y: Math.min(Math.max(element.y, 0), Math.max(maxY - h + 8, 0)),
  }
}

export function snapValue(value: number, grid: number, enabled: boolean): number {
  if (!enabled) return Math.round(value)
  return Math.round(value / grid) * grid
}

export function moveElement(
  element: DesignElement, dx: number, dy: number, design: CardDesign, grid: number, snap: boolean,
): DesignElement {
  return clampElement({
    ...element,
    x: snapValue(element.x + dx, grid, snap),
    y: snapValue(element.y + dy, grid, snap),
  }, design)
}

export function resizeElement(
  element: DesignElement, dw: number, dh: number, design: CardDesign, grid: number, snap: boolean,
): DesignElement {
  return clampElement({
    ...element,
    w: Math.max(8, snapValue(element.w + dw, grid, snap)),
    h: Math.max(8, snapValue(element.h + dh, grid, snap)),
  }, design)
}
