/** Display helpers for the platform dashboard audit feed: raw codes/ids are for the API, not the page. */

export type ActionTone = 'success' | 'warning' | 'error' | 'info' | 'neutral'

const ACTION_LABELS: Record<string, string> = {
  ID_CARD_BLUEPRINT_CREATED: 'Blueprint created',
  ID_CARD_BLUEPRINT_ARCHIVED: 'Blueprint archived',
  ID_CARD_BLUEPRINT_UNARCHIVED: 'Blueprint restored',
  ID_CARD_BLUEPRINT_PUBLISHED: 'Blueprint published',
  ID_CARD_TEMPLATE_CREATED: 'Template created',
  ID_CARD_QR_CONFIG_CREATED: 'QR config created',
  ID_CARD_QR_CONFIG_PUBLISHED: 'QR config published',
  ID_CARD_QR_CONFIG_ARCHIVED: 'QR config archived',
  ID_CARD_QR_CONFIG_UNARCHIVED: 'QR config restored',
  ID_CARD_WORKFLOW_PRESET_CREATED: 'Workflow preset created',
  ID_CARD_WORKFLOW_PRESET_PUBLISHED: 'Workflow preset published',
  ID_CARD_WORKFLOW_PRESET_ARCHIVED: 'Workflow preset archived',
  ID_CARD_WORKFLOW_PRESET_UNARCHIVED: 'Workflow preset restored',
}

export function actionLabel(action: string): string {
  const known = ACTION_LABELS[action]
  if (known) return known
  return action
    .replace(/^ID_CARD_/, '')
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

export function actionTone(action: string): ActionTone {
  if (action.endsWith('_UNARCHIVED') || action.endsWith('_CREATED') || action.endsWith('_PUBLISHED')) return 'success'
  if (action.endsWith('_ARCHIVED')) return 'warning'
  if (action.includes('DELETED') || action.includes('REVOKED') || action.includes('DISABLED')) return 'error'
  if (action.endsWith('_UPDATED') || action.endsWith('_CHANGED')) return 'info'
  return 'neutral'
}

const TARGET_LABELS: Record<string, string> = {
  idcard_template_blueprint: 'Blueprint',
  idcard_template_version: 'Template version',
  idcard_qr_configuration: 'QR config',
  idcard_workflow_preset: 'Workflow preset',
  idcard_institution_template: 'Institution template',
}

/** `idcard_template_blueprint: bp_766c…` → `Blueprint · bp_766c3e20…` */
export function targetLabel(targetType: string, targetId?: string | null): string {
  const kind = TARGET_LABELS[targetType] ?? targetType.replace(/_/g, ' ')
  if (!targetId) return kind
  return `${kind} · ${shortId(targetId)}`
}

export function shortId(id: string): string {
  return id.length > 14 ? `${id.slice(0, 11)}…` : id
}

/** Emails read better as the person part; the full address stays in the tooltip. */
export function actorLabel(actorEmail?: string | null, actorId?: string | null): string {
  const raw = actorEmail || actorId || '—'
  return raw.includes('@') ? raw.split('@')[0] : raw
}

export function actorTitle(actorEmail?: string | null, actorId?: string | null): string {
  return actorEmail || actorId || ''
}

/** `9 Dec 2026, 4:56 pm` — no seconds, no `9/12/2026` ambiguity. */
export function formatWhen(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).replace(',', '')
}
