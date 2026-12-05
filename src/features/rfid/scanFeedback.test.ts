import assert from 'node:assert/strict'
import { test } from 'vitest'
import type { DecisionOut } from '../id-cards/api/types.ts'
import { buildAssignScanRequest, scanErrorView, scanResultView, toAccessDecision } from './scanFeedback.ts'

const baseResult = {
  decision: 'ALLOW',
  reason: 'ACTIVE',
  person_id: 'student-a',
  card_id: 7,
  zone_id: 1,
  zone_type: 'GATE',
  reader_id: 3,
  reader_label: 'Main Gate Reader',
  reader_device_uid: 'demo-gate',
  context: { simulated: true },
  evaluated_at: '2026-11-27T00:00:00.000Z',
  source: 'SIMULATED',
} as DecisionOut

test('builds a scan request from zone, reader and UID', () => {
  assert.deepEqual(buildAssignScanRequest('1', '3', ' a1b2c301 '), {
    zone_id: 1,
    reader_id: 3,
    uid: 'a1b2c301',
  })
})

test('omits reader when none selected and rejects incomplete input', () => {
  assert.deepEqual(buildAssignScanRequest('1', '', 'A1B2C301'), {
    zone_id: 1,
    reader_id: null,
    uid: 'A1B2C301',
  })
  assert.equal(buildAssignScanRequest('', '', 'A1B2C301'), null)
  assert.equal(buildAssignScanRequest('1', '', '   '), null)
})

test('successful scan maps to an ALLOW view with reader details', () => {
  const view = scanResultView(baseResult)
  assert.equal(view.title, 'ALLOW · ACTIVE')
  assert.match(view.detail, /Main Gate Reader \(demo-gate\)/)
  const decision = toAccessDecision(baseResult, 'Main Gate')
  assert.equal(decision.decision, 'ALLOW')
  assert.equal(decision.readerLabel, 'Main Gate Reader')
  assert.equal(decision.cardId, '7')
})

test('denied scan maps to a DENY view with the reason', () => {
  const denied: DecisionOut = { ...baseResult, decision: 'DENY', reason: 'READER_DISABLED' }
  const view = scanResultView(denied)
  assert.equal(view.title, 'DENY · READER_DISABLED')
  assert.match(view.detail, /READER_DISABLED/)
  assert.equal(toAccessDecision(denied).decision, 'DENY')
})

test('API error becomes a clear notification', () => {
  const error = { response: { data: { detail: { message: 'No enabled reader is assigned to this zone' } } } }
  assert.equal(scanErrorView(error), 'Scan failed: No enabled reader is assigned to this zone')
  assert.equal(scanErrorView(new Error('offline')), 'Scan failed. Check the API connection and try again.')
})
