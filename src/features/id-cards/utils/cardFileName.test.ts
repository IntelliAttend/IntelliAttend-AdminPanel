import assert from 'node:assert/strict'
import { test } from 'vitest'
import { cardPdfFileName } from './cardFileName.ts'

test('uses name and card reference for the filename', () => {
  assert.equal(cardPdfFileName('K AJAY KUMAR', 'IC-A30F8E'), 'K_AJAY_KUMAR_IC-A30F8E.pdf')
})

test('strips characters that are unsafe in Windows filenames', () => {
  assert.equal(cardPdfFileName('A. Bichamma', 'IC:FBBAB2'), 'A_Bichamma_IC_FBBAB2.pdf')
})

test('falls back when data is missing', () => {
  assert.equal(cardPdfFileName('', undefined), 'CARDHOLDER_CARD.pdf')
  assert.equal(cardPdfFileName(undefined, ''), 'CARDHOLDER_CARD.pdf')
})
