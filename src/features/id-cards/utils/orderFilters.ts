import type { CardOrderMock, LogicalCardMock } from '../types'

export type KpiFilter = 'all' | 'issued' | 'active' | 'pending'

export type KpiTarget = Exclude<KpiFilter, 'all'>

/** Single source of truth for which KPI card is highlighted at most one at a time. */
export type ActiveKpi = KpiTarget | 'templates' | null

/** Clicking the active KPI clears it; any other KPI becomes the new filter. */
export function nextKpiFilter(current: KpiFilter, clicked: KpiTarget): KpiFilter {
  return current === clicked ? 'all' : clicked
}

/** Selecting a card is exclusive: templates selects itself, an order KPI toggles on repeat. */
export function nextActiveKpi(current: ActiveKpi, clicked: KpiTarget | 'templates'): ActiveKpi {
  if (clicked === 'templates') return 'templates'
  return current === clicked ? null : clicked
}

/** Only the order KPIs filter orders; templates or no selection show everything. */
export function kpiFilterFor(active: ActiveKpi): KpiFilter {
  return active === 'issued' || active === 'active' || active === 'pending' ? active : 'all'
}

export function matchesKpiFilter(
  order: CardOrderMock,
  cards: LogicalCardMock[],
  filter: KpiFilter,
): boolean {
  if (filter === 'all') return true
  if (filter === 'pending') return order.status === 'PENDING'
  const card = cards.find((item) => item.orderId === order.id)
  if (filter === 'issued') return card?.status === 'ISSUED' || order.status === 'ISSUED'
  if (filter === 'active') return card?.status === 'ACTIVE'
  return true
}
