import type { DecisionOut, SimulateScanInput } from '../id-cards/api/types'
import type { AccessDecision } from '../id-cards/types'

export function buildAssignScanRequest(
  zoneId: string,
  readerId: string,
  uid: string,
): SimulateScanInput | null {
  const trimmed = uid.trim()
  if (!zoneId || !trimmed) return null
  return {
    zone_id: Number(zoneId),
    reader_id: readerId ? Number(readerId) : null,
    uid: trimmed,
  }
}

export function toAccessDecision(result: DecisionOut, zone?: string): AccessDecision {
  return {
    decision: result.decision,
    reason: result.reason,
    detail: result.reason,
    readerLabel: result.reader_label ?? undefined,
    readerDeviceUid: result.reader_device_uid ?? undefined,
    zone,
    personId: result.person_id ?? undefined,
    cardId: result.card_id !== null ? String(result.card_id) : undefined,
  }
}

export function scanResultView(result: DecisionOut): { title: string; detail: string } {
  const reader = result.reader_label
    ? `${result.reader_label}${result.reader_device_uid ? ` (${result.reader_device_uid})` : ''}`
    : 'Reader not reported'
  return {
    title: `${result.decision} · ${result.reason}`,
    detail: `Reason: ${result.reason}. Reader: ${reader}.`,
  }
}

export function scanErrorView(error: unknown): string {
  const detail = (error as { response?: { data?: { detail?: { message?: string } | string } } })
    ?.response?.data?.detail
  if (typeof detail === 'string' && detail) return `Scan failed: ${detail}`
  if (detail && typeof detail === 'object' && detail.message) return `Scan failed: ${detail.message}`
  return 'Scan failed. Check the API connection and try again.'
}
