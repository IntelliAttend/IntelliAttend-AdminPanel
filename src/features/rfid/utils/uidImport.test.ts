import assert from 'node:assert/strict'
import { test } from 'vitest'
import { isValidUidFormat, parseUidList } from './uidImport.ts'

test('parseUidList splits newlines, commas, spaces and semicolons', () => {
  assert.deepEqual(parseUidList('b0bb36b6\n4E470C25, 29c259b6; 052a5e27'), [
    'B0BB36B6', '4E470C25', '29C259B6', '052A5E27',
  ])
})

test('parseUidList removes duplicates and respects the limit', () => {
  assert.deepEqual(parseUidList('AAAA AAAA BBBB', 1), ['AAAA'])
  assert.deepEqual(parseUidList('  , ; \n'), [])
})

test('isValidUidFormat enforces 4-32 hex characters', () => {
  assert.equal(isValidUidFormat('B0BB36B6'), true)
  assert.equal(isValidUidFormat('ABC'), false)
  assert.equal(isValidUidFormat('ZZZZ'), false)
})
