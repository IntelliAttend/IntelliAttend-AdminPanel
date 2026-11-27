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
