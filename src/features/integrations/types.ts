/** Integration types. */

export interface WebhookEndpoint {
  id: string
  name: string
  url: string
  events: string[]
  created_at: string | null
}

export interface ApiKeySummary {
  id: string
  name: string
  key_prefix: string
  scopes: string[]
  is_active: boolean
  expires_at: string | null
  request_count: number
  last_used_at: string | null
}
