/** Messaging types. */

export interface DndNumber {
  phone: string
}

export interface CampaignReport {
  campaign_id: string
  total: number
  sent: number
  failed: number
  skipped_dnd: number
  by_status: Record<string, number>
}

export interface SmsResult {
  id: string | null
  status: string
  phone: string
}
