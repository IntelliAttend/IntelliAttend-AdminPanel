import assert from 'node:assert/strict'
import { test } from 'vitest'
import { eligibleCardsForPerson, isEligibleCard } from './cardEligibility.ts'

const card = (id: string, personId: string, status: string) =>
  ({ id, personId, status }) as never

const cards = [
  card('CARD-1', 'student-a', 'ISSUED'),
  card('CARD-2', 'student-a', 'ACTIVE'),
  card('CARD-3', 'student-b', 'ISSUED'),
  card('CARD-4', 'student-a', 'BLOCKED'),
  card('CARD-5', 'student-a', 'GENERATED'),
]

test('only issued or active cards of the selected person are eligible', () => {
  const eligible = eligibleCardsForPerson(cards, 'student-a')
  assert.deepEqual(eligible.map((item) => item.id), ['CARD-1', 'CARD-2'])
})

test('no person means no eligible cards', () => {
  assert.deepEqual(eligibleCardsForPerson(cards, ''), [])
})

test('a card owned by another person is never eligible', () => {
  assert.equal(isEligibleCard(cards[2], 'student-a'), false)
  assert.equal(isEligibleCard(cards[2], 'student-b'), true)
})

test('blocked and generated cards are not eligible', () => {
  assert.equal(isEligibleCard(cards[3], 'student-a'), false)
  assert.equal(isEligibleCard(cards[4], 'student-a'), false)
})
