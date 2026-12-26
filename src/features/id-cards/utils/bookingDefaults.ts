import type { CardTemplateMock, PersonType } from '../types'

/**
 * Faculty/staff get the professional template preselected. Students must choose
 * their template explicitly, so their dropdown stays on "Select template".
 */
export function defaultTemplateIdForRole(
  templates: CardTemplateMock[],
  role: PersonType,
): string {
  const professional = role === 'faculty' || role === 'staff'
  if (!professional) return ''
  const match = templates.find((template) =>
    template.enabled && template.audience === 'professional',
  )
  return match?.id ?? ''
}

/**
 * Keep an already-chosen template when it still fits the person type. Only fall
 * back to the automatic professional template when nothing valid is selected.
 * Students are never auto-assigned a template.
 */
export function resolveTemplateForRole(
  templates: CardTemplateMock[],
  role: PersonType,
  currentId: string,
): string {
  if (!currentId) return defaultTemplateIdForRole(templates, role)
  const current = templates.find(
    (template) => template.id === currentId && template.enabled,
  )
  if (!current) return defaultTemplateIdForRole(templates, role)
  const fits =
    role === 'student'
      ? current.audience.startsWith('student_')
      : current.audience === 'professional'
  return fits ? currentId : defaultTemplateIdForRole(templates, role)
}
