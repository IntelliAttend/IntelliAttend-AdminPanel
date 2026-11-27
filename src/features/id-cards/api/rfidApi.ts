/** RFID API calls. No pairing secrets are ever sent from the admin browser. */
import apiClient from '@config/apiClient'
import type {
  AssignUidInput,
  AssignmentOut,
  CreatePolicyInput,
  CreateReaderInput,
  CreateZoneInput,
  CredentialLifecycleInput,
  DecisionOut,
  ImportCredentialsInput,
  ImportCredentialsResult,
  LookupOut,
  PhysicalCardOut,
  PolicyOut,
  ReaderOut,
  ReaderScan,
  ReaderSecretOut,
  RegisterUidInput,
  RfidEventOut,
  RfidSettingsOut,
  SimulateScanInput,
  TapEventOut,
  ZoneOut,
} from './types'

const BASE = '/api/v1/rfid'
const id = (value: string | number): number => Number(value)

export async function fetchRfidSettings(): Promise<RfidSettingsOut> {
  return (await apiClient.get(`${BASE}/settings`)).data
}

export async function updateRfidSettings(payload: {
  rfid_enabled?: boolean
  zone_settings?: Record<string, boolean>
  reason: string
}): Promise<RfidSettingsOut> {
  return (await apiClient.put(`${BASE}/settings`, payload)).data
}

export async function updateZoneEnabled(
  zoneId: string | number, enabled: boolean, reason: string,
): Promise<ZoneOut> {
  return (await apiClient.put(`${BASE}/zones/${id(zoneId)}`, { enabled, reason })).data
}

export async function updatePolicy(
  policyId: string | number,
  payload: CreatePolicyInput & { reason: string },
): Promise<PolicyOut> {
  return (await apiClient.put(`${BASE}/policies/${id(policyId)}`, payload)).data
}

export async function disablePolicy(policyId: string | number, reason: string): Promise<PolicyOut> {
  return (await apiClient.post(`${BASE}/policies/${id(policyId)}/disable`, { enabled: false, reason })).data
}

export async function fetchCredentials(state?: string): Promise<PhysicalCardOut[]> {
  return (await apiClient.get(`${BASE}/cards`, { params: state ? { state } : {} })).data
}

export async function registerUid(payload: RegisterUidInput): Promise<PhysicalCardOut> {
  return (await apiClient.post(`${BASE}/cards`, payload)).data
}

export async function importCredentials(
  payload: ImportCredentialsInput,
): Promise<ImportCredentialsResult> {
  return (await apiClient.post(`${BASE}/import`, payload)).data
}

export async function fetchAssignments(personId?: string): Promise<AssignmentOut[]> {
  return (await apiClient.get(`${BASE}/assignments`, {
    params: personId ? { person_id: personId } : {},
  })).data
}

export async function assignUid(payload: AssignUidInput): Promise<AssignmentOut> {
  return (await apiClient.post(`${BASE}/assign`, payload)).data
}

export async function releaseAssignment(
  assignmentId: string | number, reason: string,
): Promise<AssignmentOut> {
  return (await apiClient.post(`${BASE}/assignments/${id(assignmentId)}/release`, { reason })).data
}

export async function setCredentialLifecycle(
  uid: string, payload: CredentialLifecycleInput,
): Promise<PhysicalCardOut> {
  return (await apiClient.post(`${BASE}/cards/${encodeURIComponent(uid)}/lifecycle`, payload)).data
}

export async function lookupUid(uid: string): Promise<LookupOut> {
  return (await apiClient.get(`${BASE}/lookup`, { params: { uid } })).data
}

export async function fetchRfidEvents(limit = 500): Promise<RfidEventOut[]> {
  return (await apiClient.get(`${BASE}/events`, { params: { limit } })).data
}

export async function fetchZones(): Promise<ZoneOut[]> {
  return (await apiClient.get(`${BASE}/zones`)).data
}

export async function createZone(payload: CreateZoneInput): Promise<ZoneOut> {
  return (await apiClient.post(`${BASE}/zones`, payload)).data
}

export async function fetchReaders(): Promise<ReaderOut[]> {
  return (await apiClient.get(`${BASE}/readers`)).data
}

export async function createReader(payload: CreateReaderInput): Promise<ReaderOut> {
  return (await apiClient.post(`${BASE}/readers`, payload)).data
}

export async function setReaderStatus(
  readerId: string | number, status: 'ACTIVE' | 'DISABLED',
): Promise<ReaderOut> {
  return (await apiClient.post(`${BASE}/readers/${id(readerId)}/status`, null, {
    params: { status_value: status },
  })).data
}

/** Rotate a reader's pairing secret; the plaintext is returned exactly once. */
export async function rotateReaderSecret(
  readerId: string | number,
): Promise<ReaderSecretOut> {
  return (await apiClient.post(`${BASE}/readers/${id(readerId)}/rotate-secret`)).data
}

/** Latest scan from a physical reader, polled by the assignment station. */
export async function fetchLatestReaderScan(
  deviceUid: string,
): Promise<{ scan: ReaderScan | null }> {
  return (await apiClient.get(`${BASE}/reader-events/latest`, {
    params: { device_uid: deviceUid },
  })).data
}

export async function fetchPolicies(zoneId?: string | number): Promise<PolicyOut[]> {
  return (await apiClient.get(`${BASE}/policies`, {
    params: zoneId !== undefined ? { zone_id: id(zoneId) } : {},
  })).data
}

export async function createPolicy(payload: CreatePolicyInput): Promise<PolicyOut> {
  return (await apiClient.post(`${BASE}/policies`, payload)).data
}

export async function fetchTapEvents(limit = 500): Promise<TapEventOut[]> {
  return (await apiClient.get(`${BASE}/tap-events`, { params: { limit } })).data
}

export async function simulateScan(payload: SimulateScanInput): Promise<DecisionOut> {
  return (await apiClient.post(`${BASE}/simulate`, payload)).data
}
