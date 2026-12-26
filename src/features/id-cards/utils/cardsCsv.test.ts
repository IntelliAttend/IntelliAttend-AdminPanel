import assert from 'node:assert/strict'
import { test } from 'vitest'
import { buildCardsCsv } from './cardsCsv.ts'
import type { CardTemplateMock, LogicalCardMock, PersonMock } from '../types.ts'

const person = (id: string, name: string): PersonMock => ({ id, name, type: 'student' })
const template = (id: string, code: string): CardTemplateMock => ({
  id, code, name: code, audience: 'student_hero', description: '', fields: [],
  frontStyle: 'hero', backStyle: 'hero', accent: '#0d9488', enabled: true, version: 1,
})
const card = (id: string, status: string, personId = 'p1'): LogicalCardMock => ({
  id, orderId: `o-${id}`, personId, personType: 'student', templateId: 't1',
  verificationRef: `IC-${id}`, status: status as LogicalCardMock['status'],
  generatedAt: '2026-11-27T00:00:00Z', artworkVersion: 1,
})

test('Cards Directory CSV exposes the five table columns', () => {
  const csv = buildCardsCsv([card('c1', 'ISSUED')], [person('p1', 'Ada')], [template('t1', 'HERO-01')])
  const lines = csv.split('\r\n')
  assert.equal(lines[0], 'Card ID,Cardholder,Template,Verification Code,Status')
  assert.equal(lines[1], 'c1,Ada,HERO-01,IC-c1,ISSUED')
})

test('CSV reflects only the cards passed in (status/search filtering by caller)', () => {
  const all = [card('c1', 'ISSUED'), card('c2', 'ACTIVE'), card('c3', 'BLOCKED')]
  const active = all.filter((item) => item.status === 'ACTIVE')
  const csv = buildCardsCsv(active, [], [])
  assert.equal(csv.split('\r\n').length, 2)
  assert.match(csv, /c2,.*ACTIVE/)
  assert.doesNotMatch(csv, /c1|IC-c3/)
})

test('CSV falls back to ids when directory data is missing', () => {
  const csv = buildCardsCsv([card('c9', 'BLOCKED', 'unknown')], [], [])
  assert.equal(csv.split('\r\n')[1], 'c9,unknown,—,IC-c9,BLOCKED')
})

test('CSV escaping quotes names with commas', () => {
  const csv = buildCardsCsv([card('c1', 'ACTIVE')], [person('p1', 'Smith, John')], [])
  assert.equal(csv.split('\r\n')[1], 'c1,"Smith, John",—,IC-c1,ACTIVE')
})

test('empty list still produces the header', () => {
  assert.equal(buildCardsCsv([], [], []), 'Card ID,Cardholder,Template,Verification Code,Status')
})
