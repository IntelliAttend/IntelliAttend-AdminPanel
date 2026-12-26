import type { LogicalCardMock } from '../id-cards/types'

export const ELIGIBLE_CARD_STATUSES = ['ISSUED', 'ACTIVE'] as const

export function isEligibleCard(card: LogicalCardMock, personId: string): boolean {
  return Boolean(
    personId
    && card.personId === personId
    && (ELIGIBLE_CARD_STATUSES as readonly string[]).includes(card.status),
  )
}

export function eligibleCardsForPerson(cards: LogicalCardMock[], personId: string): LogicalCardMock[] {
  if (!personId) return []
  return cards.filter((card) => isEligibleCard(card, personId))
}
