import type { CardDesign, DesignElement, DesignFieldKey, DesignSide } from '../../id-cards/design/types.ts'
import { DESIGN_FIELD_KEYS } from '../../id-cards/design/types.ts'

export interface DesignValidationResult {
  errors: string[]
  warnings: string[]
  ready: boolean
}

const isFieldKey = (value: string): value is DesignFieldKey =>
  (DESIGN_FIELD_KEYS as string[]).includes(value)

export function designFields(design: CardDesign): string[] {
  const fields = new Set<string>()
  for (const side of ['front', 'back'] as DesignSide[]) {
    for (const element of design.sides[side].elements) {
      if (element.type === 'field' && element.field) fields.add(element.field)
      if (element.type === 'photo') fields.add('photo')
      if (element.type === 'qr') fields.add('qr')
    }
  }
  return [...fields]
}

export function validateDesign(design: CardDesign, templateCode: string, templateName: string): DesignValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  if (!/^[A-Za-z0-9_-]{2,50}$/.test(templateCode.trim())) {
    errors.push('Template code must be 2–50 letters, numbers, hyphens or underscores.')
  }
  if (templateName.trim().length < 2) {
    errors.push('Template name must be at least 2 characters.')
  }
  if (design.canvas.width <= 0 || design.canvas.height <= 0) {
    errors.push('Canvas dimensions must be greater than zero.')
  }

  const allIds = new Set<string>()
  for (const side of ['front', 'back'] as DesignSide[]) {
    const doc = design.sides[side]
    if (side === 'front' && !doc.background && doc.elements.length === 0) {
      errors.push('The front side needs a background or at least one element.')
    }
    for (const element of doc.elements) {
      if (allIds.has(element.id)) {
        errors.push(`Duplicate element id "${element.id}".`)
      }
      allIds.add(element.id)
      if (element.w <= 0 || element.h <= 0) {
        errors.push(`"${element.id}" has an invalid size.`)
      }
      if (element.x < 0 || element.y < 0
        || element.x + element.w > design.canvas.width + 0.5
        || element.y + element.h > design.canvas.height + 0.5) {
        warnings.push(`"${element.id}" extends outside the safe canvas.`)
      }
      if (element.type === 'field') {
        if (!element.field) {
          errors.push(`"${element.id}" is a field element without a bound field.`)
        } else if (!isFieldKey(element.field)) {
          errors.push(`"${element.id}" uses an unknown field "${element.field}".`)
        }
      }
      if (element.type === 'image' && !element.asset) {
        warnings.push(`"${element.id}" is an image element without an asset.`)
      }
      if (element.type === 'logo' && !element.asset && !design.meta.branding?.logo) {
        warnings.push(`"${element.id}" will use each institution's uploaded logo.`)
      }
      if (element.type === 'field' && element.fontSize !== undefined && element.fontSize <= 0) {
        errors.push(`"${element.id}" has an invalid font size.`)
      }
    }
  }

  const frontFields = new Set(
    design.sides.front.elements
      .filter((element) => element.type === 'field' && element.field)
      .map((element) => element.field as string),
  )
  for (const [field, policy] of Object.entries(design.field_policy)) {
    if (policy?.required && !frontFields.has(field)) {
      errors.push(`Required field "${field}" is not placed on the front side.`)
    }
  }

  const hasPhoto = design.sides.front.elements.some((element) => element.type === 'photo')
  const hasQr = design.sides.front.elements.some((element) => element.type === 'qr')
  if (!hasPhoto) warnings.push('No photo element on the front side.')
  if (!hasQr) warnings.push('No QR element on the front side.')

  return { errors, warnings, ready: errors.length === 0 }
}

export function elementLabel(element: DesignElement): string {
  if (element.type === 'field') return element.label || element.field || 'Field'
  if (element.type === 'text') return element.text?.slice(0, 28) || 'Text'
  if (element.type === 'photo') return 'Photo'
  if (element.type === 'qr') return 'QR code'
  if (element.type === 'image') return 'Image'
  if (element.type === 'logo') return 'Logo'
  if (element.type === 'shape') return element.shape === 'ellipse' ? 'Ellipse' : 'Shape'
  return element.type
}
