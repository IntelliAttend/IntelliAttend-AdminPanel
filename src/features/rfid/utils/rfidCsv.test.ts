import assert from 'node:assert/strict'
import { test } from 'vitest'
import { buildRfidInventoryCsv, buildRfidLogCsv } from './rfidCsv.ts'
import type { LifecycleEventMock, RfidCredentialMock } from '../../id-cards/types.ts'

const people = [
  { id: 's1', name: 'K AJAY KUMAR', type: 'student' as const },
]

const credentials: RfidCredentialMock[] = [
  {
    uid: 'B0BB36B6', cardType: 'MIFARE', registeredAt: '2026-11-24T07:30:05Z',
    status: 'ASSIGNED', personId: 's1', cardId: '1',
  },
  { uid: '052A5E27', cardType: 'MIFARE', registeredAt: '2026-11-24T07:30:05Z', status: 'BLOCKED' },
]

test('inventory CSV has the six table columns and reflects only rows passed in', () => {
  const csv = buildRfidInventoryCsv(credentials, people)
  const lines = csv.split('\r\n')
  assert.equal(lines[0], 'UID,Card Type,Registered,Assigned Person,Linked Card,Status')
  assert.equal(lines.length, 3)
  assert.match(lines[1], /B0BB36B6,MIFARE,2026-11-24,K AJAY KUMAR,1,ASSIGNED/)
  assert.match(lines[2], /^052A5E27,MIFARE,2026-11-24,—,—,BLOCKED$/)
})

test('inventory CSV escapes names containing commas', () => {
  const csv = buildRfidInventoryCsv(
    [{ ...credentials[0], personId: 's2' }],
    [{ id: 's2', name: 'Doe, John', type: 'student' }],
  )
  assert.match(csv, /"Doe, John"/)
})

test('log CSV has the eight table columns and escapes descriptions', () => {
  const events: LifecycleEventMock[] = [
    {
      id: 'tap-4', type: 'ACCESS_GRANTED', at: '2026-11-26T19:52:49Z',
      uid: 'B0BB36B6', personId: 's1', cardId: '1', zone: 'Main Gate',
      result: 'SUCCESS', description: 'ACTIVE',
    },
    {
      id: 'tap-1', type: 'ACCESS_DENIED', at: '2026-11-26T18:56:18Z',
      uid: 'FFFFFFFF', result: 'DENIED', description: 'Unknown, UID',
    },
  ]
  const lines = buildRfidLogCsv(events).split('\r\n')
  assert.equal(lines[0], 'Event,Date & time,UID,Person,Card ID,Zone,Result,Description')
  assert.equal(lines.length, 3)
  assert.match(lines[1], /ACCESS_GRANTED,.*B0BB36B6,s1,1,Main Gate,SUCCESS,ACTIVE/)
  assert.match(lines[2], /"Unknown, UID"$/)
})

test('empty lists still produce the header', () => {
  assert.equal(
    buildRfidInventoryCsv([], people).split('\r\n').length,
    1,
  )
  assert.equal(buildRfidLogCsv([]).split('\r\n').length, 1)
})
