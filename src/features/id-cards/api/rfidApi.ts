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
  LookupOut,
  PhysicalCardOut,
  PolicyOut,
  ReaderOut,
  RegisterUidInput,
  RfidEventOut,
  SimulateScanInput,
  TapEventOut,
  ZoneOut,
} from './types'

const BASE = '/api/v1/rfid'
const id = (value: string | number): number => Number(value)

export async function fetchCredentials(state?: string): Promise<PhysicalCardOut[]> {
  return (await apiClient.get(`${BASE}/cards`, { params: state ? { state } : {} })).data
}

export async function registerUid(payload: RegisterUidInput): Promise<PhysicalCardOut> {
  return (await apiClient.post(`${BASE}/cards`, payload)).data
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
