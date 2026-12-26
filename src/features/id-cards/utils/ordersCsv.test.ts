import assert from 'node:assert/strict'
import { test } from 'vitest'
import { buildOrdersCsv, escapeCsv } from './ordersCsv.ts'
import type { CardOrderMock, CardTemplateMock, PersonMock } from '../types.ts'

const person = (id: string, name: string): PersonMock => ({ id, name, type: 'student' })
const template = (id: string, code: string): CardTemplateMock => ({
  id, code, name: code, audience: 'student_hero', description: '', fields: [],
  frontStyle: 'hero', backStyle: 'hero', accent: '#0d9488', enabled: true, version: 1,
})
const order = (id: string, ref: string, status: string): CardOrderMock => ({
  id, ref, templateId: 't1', personId: 'p1', personType: 'student',
  status: status as CardOrderMock['status'], createdAt: '2026-11-27T00:00:00Z',
})

test('CSV escaping handles commas, quotes and newlines', () => {
  assert.equal(escapeCsv('plain'), 'plain')
  assert.equal(escapeCsv('Smith, John'), '"Smith, John"')
  assert.equal(escapeCsv('He said "hi"'), '"He said ""hi"""')
  assert.equal(escapeCsv('line1\nline2'), '"line1\nline2"')
  assert.equal(escapeCsv(null), '')
})

test('CSV contains exactly the four required columns', () => {
  const csv = buildOrdersCsv([order('1', 'OC-1', 'ISSUED')], [person('p1', 'Ada')], [template('t1', 'HERO-01')])
  const lines = csv.split('\r\n')
  assert.equal(lines[0], 'Order Ref,Recipient Person,Template,Status')
  assert.equal(lines[1], 'OC-1,Ada,HERO-01,ISSUED')
})

test('CSV falls back to ids when directory data is missing', () => {
  const csv = buildOrdersCsv([order('2', 'OC-2', 'PENDING')], [], [])
  assert.equal(csv.split('\r\n')[1], 'OC-2,p1,—,PENDING')
})

test('empty order list still produces the header', () => {
  assert.equal(buildOrdersCsv([], [], []), 'Order Ref,Recipient Person,Template,Status')
})
