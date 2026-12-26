import type { QrConfigFormValues, WorkflowPresetFormValues } from '../types'

export const QR_EXPOSED_FIELDS = ['institution_name', 'status'] as const

export function emptyQrConfigForm(): QrConfigFormValues {
  return {
    config_key: 'DEFAULT',
    expiry_seconds: 300,
    exposed_fields: [...QR_EXPOSED_FIELDS],
    verification_url: '',
  }
}

export function validateQrConfigForm(form: QrConfigFormValues): string | null {
  if (!/^[A-Za-z0-9_-]{2,50}$/.test(form.config_key.trim())) {
    return 'Config key must be 2–50 letters, numbers, hyphens or underscores.'
  }
  if (form.expiry_seconds < 30 || form.expiry_seconds > 86400) {
    return 'QR expiry must be between 30 seconds and 24 hours.'
  }
  const allowed = [...QR_EXPOSED_FIELDS]
  if (form.exposed_fields.length === 0 || form.exposed_fields.some((field) => !allowed.includes(field as typeof allowed[number]))) {
    return 'Exposed fields are limited to institution name and card status.'
  }
  return null
}

export function emptyPresetForm(): WorkflowPresetFormValues {
  return {
    code: '',
    name: '',
    description: '',
    approval_required: true,
    generate_before_issue: true,
    allowed_transitions: 'PENDING->APPROVED, APPROVED->GENERATED, GENERATED->ISSUED',
  }
}

export function validatePresetForm(form: WorkflowPresetFormValues): string | null {
  if (!/^[A-Za-z0-9_-]{2,50}$/.test(form.code.trim())) return 'Preset code is invalid.'
  if (form.name.trim().length < 2) return 'Preset name is required.'
  if (!form.allowed_transitions.trim()) return 'At least one transition is required.'
  return null
}

export function presetToPayload(
  form: WorkflowPresetFormValues,
): Omit<WorkflowPresetFormValues, 'allowed_transitions'> & { allowed_transitions: string[] } {
  return {
    ...form,
    code: form.code.trim(),
    name: form.name.trim(),
    description: form.description.trim(),
    allowed_transitions: form.allowed_transitions
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean),
  }
}
