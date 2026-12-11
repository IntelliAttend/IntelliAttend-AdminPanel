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

export interface ChannelConfig {
  id: string
  event: string
  channel: string
  scope_type: string
  scope_id: string | null
  is_enabled: boolean
}

export interface WhatsappStatus {
  enabled: boolean
  session_status?: string
  connected_number?: string | null
  expected_sender?: string | null
  sender_number_match?: boolean | null
  message?: string
}

export interface WhatsappResult {
  status: string
  phone?: string
}
