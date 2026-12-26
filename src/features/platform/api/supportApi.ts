/** Institution Admin view of platform support requests — own tenant only. */
import apiClient from '@config/apiClient'

const BASE = '/api/v1/support-sessions'

export interface TenantSupportRequest {
  id: string
  status: string
  reason: string
  requested_by: string
  requested_by_email: string | null
  expires_at: string | null
  created_at: string | null
}

export const listSupportRequests = async (): Promise<TenantSupportRequest[]> =>
  (await apiClient.get(BASE)).data

export const approveSupportRequest = async (
  id: string, minutes: number, reason: string,
): Promise<{ session_id: string; status: string; expires_at: string }> =>
  (await apiClient.post(`${BASE}/${encodeURIComponent(id)}/approve`, { minutes, reason })).data

export const denySupportRequest = async (id: string, reason: string): Promise<{ status: string }> =>
  (await apiClient.post(`${BASE}/${encodeURIComponent(id)}/deny`, { reason })).data
