import type { CardTemplateMock } from '../types'

export interface TemplateSpec {
  audience: string
  orientation: 'Portrait' | 'Landscape'
  sides: 'Front & back' | 'Front only'
  cardSize: string
  version: string
  status: 'Active' | 'Retired'
}

/** Human label for a template audience, e.g. `student_vehicles` → `Student`. */
export function audienceLabel(audience: string): string {
  if (audience === 'professional') return 'Staff'
  if (audience === 'visitor') return 'Visitor'
  if (audience.startsWith('student')) return 'Student'
  return audience.replace(/[_-]+/g, ' ').replace(/\b\w/g, (character) => character.toUpperCase())
}

/** Drop a trailing version suffix such as ` (v1)` so the title does not repeat it. */
export function templateDisplayName(name: string): string {
  return name.replace(/\s*\(v\d+\)\s*$/i, '').trim()
}

/** Hide a redundant trailing version in template codes (`BP-ADVENTURE-L-01-v1` → `BP-ADVENTURE-L-01`). */
export function templateCodeLabel(code: string): string {
  return code.replace(/-v\d+$/i, '').trim()
}

/**
 * Trustworthy characteristics for the template preview.
 *
 * Data-driven templates read `design` directly; legacy themes have no design, so
 * orientation falls back to the name/code and both sides are assumed (the modal
 * renders front and back for every legacy theme).
 */
export function templateSpec(template: CardTemplateMock): TemplateSpec {
  const design = template.design ?? null
  const looksLandscape = /landscape/i.test(`${template.name} ${template.code}`)

  const orientation: TemplateSpec['orientation'] =
    design?.orientation === 'LANDSCAPE' || (!design && looksLandscape) ? 'Landscape' : 'Portrait'

  const sides: TemplateSpec['sides'] = design
    ? design.meta?.card_style === 'FRONT' || (design.sides?.back?.elements?.length ?? 0) === 0
      ? 'Front only'
      : 'Front & back'
    : 'Front & back'

  return {
    audience: audienceLabel(template.audience),
    orientation,
    sides,
    cardSize: design?.meta?.card_size?.trim() || 'CR80',
    version: `v${Number.isFinite(template.version) ? template.version : 1}`,
    status: template.enabled ? 'Active' : 'Retired',
  }
}
