import { useQuery } from '@tanstack/react-query';
import apiClient from '@config/apiClient';

export interface MyCapabilities {
  tenant_id: string | null;
  organization?: { id: string; name: string; slug: string; org_role: string | null } | null;
  active_institution_id?: string | null;
  active_unit_type?: 'academic' | 'central' | null;
  accessible_institutions?: Array<{
    id: string; name: string; code: string | null; slug: string;
    unit_type: 'academic' | 'central' | null; institution_type: string | null; role: string | null;
  }>;
  persona: string;
  modules: string[];
  capabilities: string[];
  template: string;
}

/** What this signed-in person may do — the platform's toggles, resolved. */
export function useCapabilities(enabled = true) {
  return useQuery<MyCapabilities>({
    queryKey: ['me', 'capabilities'],
    queryFn: async () => (await apiClient.get('/api/v1/me/capabilities')).data,
    enabled,
    staleTime: 5 * 60_000,
    retry: false,
  });
}

/**
 * Map a legacy `requiredPermissions` string to a capability, when one exists.
 * Unmapped permissions stay visible (fail-open) so we never hide a feature
 * just because the registry doesn't know its name yet.
 */
const PERMISSION_TO_CAPABILITY: Record<string, string> = {
  'session:create': 'session.create',
  'attendance:view': 'attendance.view',
  'attendance:override': 'attendance.mark',
  'report:view': 'report.view',
  'report:export': 'report.export',
  'leave:approve': 'leave.approve',
  'smartboard:view': 'board.display',
  'smartboard:manage': 'board.update',
  'notification:send': 'notify.send',
};

export function capabilityAllowed(permission: string, capabilities: Set<string>): boolean {
  const cap = PERMISSION_TO_CAPABILITY[permission];
  if (!cap) return true;
  return capabilities.has(cap);
}
