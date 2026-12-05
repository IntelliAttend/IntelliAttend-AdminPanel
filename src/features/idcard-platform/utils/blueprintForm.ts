import type { CardTemplateMock } from '../../id-cards/types'
import { isCardDesign } from '../../id-cards/design/types.ts'
import type { BlueprintDetail, BlueprintFormValues } from '../types'

export const BLUEPRINT_AUDIENCES = [
  { value: 'student_hero', label: 'Student — Hero' },
  { value: 'student_floral', label: 'Student — Floral' },
  { value: 'student_vehicles', label: 'Student — Vehicles' },
  { value: 'professional', label: 'Faculty / Staff' },
  { value: 'visitor', label: 'Visitor' },
] as const

export const BLUEPRINT_FIELDS = [
  'name', 'rollNumber', 'className', 'section', 'photo', 'qr', 'department',
  // flower_new_one registry additions (available to any template).
  'admissionNo', 'fatherName', 'village', 'phone', 'category',
] as const

/** Theme keys selectable in the template editor. */
export const BLUEPRINT_THEMES = [
  { value: 'CARS-01', label: 'Cars & Bikes' },
  { value: 'FLOWER-01', label: 'Modern Flower' },
  { value: 'flower_new_one', label: 'Flower New One' },
  { value: 'HERO-01', label: 'Superhero' },
  { value: 'PRO-01', label: 'Professional' },
] as const

export function emptyBlueprintForm(): BlueprintFormValues {
  return {
    template_code: '',
    name: '',
    audience: 'student_hero',
    orientation: 'PORTRAIT',
    description: '',
    front_layout: { title: 'front', logoPosition: 'top-left' },
    back_layout: { title: 'back', qrPosition: 'bottom-right' },
    palette: { header: '#0f766e', body: '#ffffff', ink: '#0f172a', accent: '#0d9488' },
    field_layout: ['name', 'rollNumber', 'photo', 'qr'],
    animation_preset: '',
    design: null,
  }
}

export function formToPayload(form: BlueprintFormValues): BlueprintFormValues {
  return {
    ...form,
    template_code: form.template_code.trim(),
    name: form.name.trim(),
    audience: form.audience.trim().toLowerCase(),
    description: form.description.trim(),
  }
}

export function validateBlueprintForm(form: BlueprintFormValues): string | null {
  if (!/^[A-Za-z0-9_-]{2,50}$/.test(form.template_code.trim())) {
    return 'Template code must be 2–50 letters, numbers, hyphens or underscores.'
  }
  if (form.name.trim().length < 2) return 'Template name must be at least 2 characters.'
  if (!BLUEPRINT_AUDIENCES.some((item) => item.value === form.audience)) {
    return 'Select a supported audience.'
  }
  if (form.field_layout.length === 0) return 'Select at least one visible field.'
  return null
}

export function formToPreviewTemplate(form: BlueprintFormValues): CardTemplateMock {
  const rawCode = form.template_code.trim()
  const code = rawCode.toUpperCase() || 'DRAFT'
  // Check the isolated theme first; 'FLOWER_NEW_ONE' also contains 'FLOWER'.
  const style = rawCode.toLowerCase() === 'flower_new_one'
    ? 'flower_new_one'
    : code.includes('HERO')
      ? 'hero'
      : code.includes('FLOWER')
        ? 'floral'
        : code.includes('CARS')
          ? 'speed'
          : 'executive'
  return {
    id: 'BLUEPRINT-PREVIEW',
    code,
    name: form.name.trim() || 'Untitled template',
    audience: form.audience as CardTemplateMock['audience'],
    description: form.description,
    fields: form.field_layout,
    frontStyle: style,
    backStyle: style,
    accent: String(form.palette.accent || '#0d9488'),
    enabled: true,
    version: 1,
    design: form.design,
  }
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

export function detailToForm(detail: BlueprintDetail): BlueprintFormValues {
  const draft = detail.versions.find((version) => version.status === 'DRAFT')
  const published = detail.versions.find((version) => version.status === 'PUBLISHED')
  const snapshot = (draft ?? published)?.snapshot ?? {}
  return {
    template_code: detail.template_code,
    name: detail.name,
    audience: detail.audience,
    orientation: detail.orientation === 'LANDSCAPE' ? 'LANDSCAPE' : 'PORTRAIT',
    description: detail.description ?? '',
    front_layout: asRecord(snapshot.front_layout),
    back_layout: asRecord(snapshot.back_layout),
    palette: asRecord(snapshot.palette),
    field_layout: asStringArray(snapshot.field_layout),
    animation_preset: typeof snapshot.animation_preset === 'string' ? snapshot.animation_preset : '',
    design: isCardDesign(snapshot.design) ? snapshot.design : null,
  }
}
