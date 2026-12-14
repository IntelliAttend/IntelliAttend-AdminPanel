/** Maps RFID backend DTOs to the view model used by the existing RFID UI. */
import { useMemo } from 'react'
import { useIdCardsStore } from './viewModel'
import {
  useAssignments,
  useCredentials,
  usePolicies,
  useRfidEvents,
  useReaders,
  useTapEvents,
  useZones,
} from './hooks'
import type {
  AccessZoneMock,
  LifecycleEventMock,
  LifecycleEventType,
  MockStore,
  PersonType,
  RfidCredentialMock,
  RfidReaderMock,
} from '../types'
import type { AssignmentOut, PolicyOut, RfidEventOut, TapEventOut } from './types'

export const BACKEND_RFID_ROLES = new Set([
  'student', 'faculty', 'hod', 'principal', 'admin', 'registrar', 'watchman',
])

export function unsupportedPolicyRoles(policies: PolicyOut[]): string[] {
  return [...new Set(policies.flatMap((p) => p.allowed_roles ?? []).filter((role) => !BACKEND_RFID_ROLES.has(role)))]
}

function toUiType(role: string): PersonType {
  if (role === 'student') return 'student'
  if (role === 'faculty') return 'faculty'
  return 'staff'
}

function credentialState(state: string): RfidCredentialMock['status'] {
  if (state === 'ACTIVE') return 'ASSIGNED'
  if (state === 'IN_STOCK') return 'IN_STOCK'
  if (state === 'RETIRED' || state === 'DESTROYED') return 'RETIRED'
  if (state === 'BLOCKED' || state === 'LOST' || state === 'DAMAGED' || state === 'SUSPENDED') return 'BLOCKED'
  return 'IN_STOCK'
}

function latestPolicy(policies: PolicyOut[], zoneId: number): PolicyOut | undefined {
  return policies
    .filter((policy) => policy.zone_id === zoneId && policy.enabled)
    .sort((a, b) => b.version - a.version)[0]
}

function zoneView(
  zone: { id: number; name: string; zone_type: string; location: string | null; enabled: boolean },
  policy: PolicyOut | undefined,
): AccessZoneMock {
  return {
    id: String(zone.id),
    name: zone.name,
    type: zone.zone_type,
    enabled: zone.enabled,
    policy: {
      allowedPersonTypes: (policy?.allowed_roles ?? []).filter((role) => BACKEND_RFID_ROLES.has(role)),
      requireActiveCard: policy?.require_active_card ?? true,
      allowedFrom: policy?.allowed_from ?? undefined,
      allowedUntil: policy?.allowed_until ?? undefined,
      description: policy
        ? `${zone.location ?? zone.name}: ${policy.allowed_from ?? 'any'}–${policy.allowed_until ?? 'any'}`
        : zone.location ?? zone.name,
    },
  }
}

function eventView(
  event: RfidEventOut | TapEventOut,
  uidById: Map<number, string>,
  zoneNameById: Map<number, string>,
): LifecycleEventMock {
  if ('decision' in event) {
    return {
      id: `tap-${event.id}`,
      type: (event.decision === 'ALLOW' ? 'ACCESS_GRANTED' : 'ACCESS_DENIED') as LifecycleEventType,
      at: event.received_at,
      uid: event.uid,
      personId: event.person_id ?? undefined,
      cardId: event.card_id != null ? String(event.card_id) : undefined,
      zone: event.zone_id !== null ? zoneNameById.get(event.zone_id) : undefined,
      result: event.decision === 'ALLOW' ? 'SUCCESS' : 'DENIED',
      description: event.reason,
    }
  }
  return {
    id: `ev-${event.id}`,
    type: (event.action === 'REGISTERED' ? 'RFID_REGISTERED'
      : event.action === 'ASSIGNED' ? 'RFID_ASSIGNED'
        : event.action === 'BLOCKED' ? 'CARD_BLOCKED'
          : event.action === 'RETIRED' ? 'CARD_RETIRED'
            : event.action === 'RELEASED' ? 'CARD_REPLACED'
              : event.action) as LifecycleEventType,
    at: event.created_at,
    uid: event.physical_card_id !== null ? uidById.get(event.physical_card_id) : undefined,
    personId: event.person_id ?? undefined,
    cardId: undefined,
    result: 'SUCCESS',
    description: event.reason ?? event.action,
  }
}

export function useRfidStore() {
  const cards = useIdCardsStore()
  const credentialsQuery = useCredentials()
  const assignmentsQuery = useAssignments()
  const zonesQuery = useZones()
  const readersQuery = useReaders()
  const policiesQuery = usePolicies()
  const eventsQuery = useRfidEvents()
  const tapsQuery = useTapEvents()

  const store = useMemo<MockStore>(() => {
    const credentialRows = credentialsQuery.data ?? []
    const assignmentRows: AssignmentOut[] = assignmentsQuery.data ?? []
    const zoneRows = zonesQuery.data ?? []
    const readerRows = readersQuery.data ?? []
    const policyRows = policiesQuery.data ?? []
    const eventRows = eventsQuery.data ?? []
    const tapRows = tapsQuery.data ?? []

    const uidById = new Map(credentialRows.map((row) => [row.id, row.uid]))
    const zoneNameById = new Map(zoneRows.map((row) => [row.id, row.name]))
    const activeByUid = new Map(
      assignmentRows.filter((a) => a.state === 'ACTIVE').map((a) => [uidById.get(a.physical_card_id), a]),
    )

    const inventory: RfidCredentialMock[] = credentialRows.map((row) => {
      const assignment = activeByUid.get(row.uid)
      return {
        uid: row.uid,
        cardType: row.technology,
        registeredAt: row.created_at,
        status: credentialState(row.state),
        state: row.state,
        personId: assignment?.person_id,
        cardId: assignment?.card_id !== null && assignment?.card_id !== undefined
          ? String(assignment.card_id) : undefined,
        assignedAt: assignment?.assigned_at,
      }
    })

    const assignments = assignmentRows.map((row) => ({
      id: String(row.id),
      uid: uidById.get(row.physical_card_id) ?? '',
      cardId: row.card_id !== null ? String(row.card_id) : '',
      personId: row.person_id,
      personType: toUiType(row.person_role),
      status: (row.state === 'ACTIVE' ? 'ACTIVE' : 'RELEASED') as 'ACTIVE' | 'RELEASED',
      assignedAt: row.assigned_at,
    }))

    const zones: AccessZoneMock[] = zoneRows.map((zone) => zoneView(zone, latestPolicy(policyRows, zone.id)))
    const readers: RfidReaderMock[] = readerRows.map((reader) => ({
      id: String(reader.id),
      name: reader.label ?? reader.device_uid,
      zoneId: reader.zone_id !== null ? String(reader.zone_id) : '',
      status: reader.status as 'ACTIVE' | 'DISABLED',
    }))

    const events: LifecycleEventMock[] = [
      ...eventRows.map((event) => eventView(event, uidById, zoneNameById)),
      ...tapRows.map((event) => eventView(event, uidById, zoneNameById)),
    ].sort((a, b) => b.at.localeCompare(a.at))

    return {
      ...cards.store,
      inventory,
      assignments,
      zones,
      readers,
      events,
    }
  }, [
    cards.store, credentialsQuery.data, assignmentsQuery.data, zonesQuery.data,
    readersQuery.data, policiesQuery.data, eventsQuery.data, tapsQuery.data,
  ])

  return {
    store,
    loading: cards.loading
      || credentialsQuery.isPending || assignmentsQuery.isPending || zonesQuery.isPending
      || readersQuery.isPending || policiesQuery.isPending || eventsQuery.isPending || tapsQuery.isPending,
    error: cards.error ?? credentialsQuery.error ?? assignmentsQuery.error ?? zonesQuery.error,
  }
}

export function useUnsupportedPolicyRoles(): string[] {
  const policies = usePolicies()
  return useMemo(() => unsupportedPolicyRoles(policies.data ?? []), [policies.data])
}
