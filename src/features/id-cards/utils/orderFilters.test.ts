import assert from 'node:assert/strict'
import { test } from 'vitest'
import {
  kpiFilterFor, matchesKpiFilter, nextActiveKpi, nextKpiFilter,
} from './orderFilters.ts'
import type { ActiveKpi } from './orderFilters.ts'
import type { CardOrderMock, LogicalCardMock } from '../types.ts'

const order = (id: string, status: string): CardOrderMock => ({
  id, ref: `OC-${id}`, templateId: 't1', personId: 'p1',
  personType: 'student', status: status as CardOrderMock['status'],
  createdAt: '2026-11-27T00:00:00Z',
})

const card = (id: string, orderId: string, status: string): LogicalCardMock => ({
  id, orderId, personId: 'p1', personType: 'student', templateId: 't1',
  verificationRef: `IC-${id}`, status: status as LogicalCardMock['status'],
  generatedAt: '2026-11-27T00:00:00Z', artworkVersion: 1,
})

test('KPI toggle resets when clicked twice and switches otherwise', () => {
  assert.equal(nextKpiFilter('all', 'issued'), 'issued')
  assert.equal(nextKpiFilter('issued', 'issued'), 'all')
  assert.equal(nextKpiFilter('issued', 'active'), 'active')
})

test('pending KPI filters on order status only', () => {
  const pending = order('1', 'PENDING')
  assert.equal(matchesKpiFilter(pending, [], 'pending'), true)
  assert.equal(matchesKpiFilter(order('2', 'ISSUED'), [], 'pending'), false)
})

test('issued and active KPIs filter on the linked card status', () => {
  const issued = order('1', 'ISSUED')
  const active = order('2', 'GENERATED')
  const cards = [card('c1', '1', 'ISSUED'), card('c2', '2', 'ACTIVE')]
  assert.equal(matchesKpiFilter(issued, cards, 'issued'), true)
  assert.equal(matchesKpiFilter(active, cards, 'active'), true)
  assert.equal(matchesKpiFilter(issued, cards, 'active'), false)
  assert.equal(matchesKpiFilter(active, cards, 'issued'), false)
})

test('all KPI always shows every order', () => {
  assert.equal(matchesKpiFilter(order('3', 'CANCELLED'), [], 'all'), true)
})

test('selecting templates clears the previous order KPI highlight', () => {
  assert.equal(nextActiveKpi('issued', 'templates'), 'templates')
  assert.equal(nextActiveKpi('pending', 'templates'), 'templates')
  assert.equal(nextActiveKpi(null, 'templates'), 'templates')
})

test('clicking the selected order KPI again clears it; a different KPI replaces it', () => {
  assert.equal(nextActiveKpi('issued', 'issued'), null)
  assert.equal(nextActiveKpi('issued', 'active'), 'active')
  assert.equal(nextActiveKpi('templates', 'pending'), 'pending')
})

test('only order KPIs produce an order filter', () => {
  assert.equal(kpiFilterFor('issued'), 'issued')
  assert.equal(kpiFilterFor('active'), 'active')
  assert.equal(kpiFilterFor('pending'), 'pending')
  assert.equal(kpiFilterFor('templates'), 'all')
  assert.equal(kpiFilterFor(null), 'all')
})

test('no KPI is selected until a card is explicitly clicked', () => {
  const initial: ActiveKpi = null
  assert.equal(kpiFilterFor(initial), 'all')
  assert.equal(nextActiveKpi(initial, 'templates'), 'templates')
  assert.equal(nextActiveKpi(initial, 'issued'), 'issued')
})
