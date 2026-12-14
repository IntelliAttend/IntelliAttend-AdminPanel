import assert from 'node:assert/strict'
import { test } from 'vitest'
import type { DesignElement } from '../../id-cards/design/types.ts'
import { reorderStack, stackOrder } from './designEditor.ts'

const element = (id: string, z?: number): DesignElement => ({
  id, type: 'shape', x: 0, y: 0, w: 10, h: 10, z,
})

test('stackOrder sorts by z and breaks ties with array order', () => {
  const input = [element('a', 2), element('b', 1), element('c', 2), element('d')]
  assert.deepEqual(
    stackOrder(input).map((item) => item.id),
    ['d', 'b', 'a', 'c'],
  )
})

test('reorderStack raises an element above equal-z siblings', () => {
  // All three share z=5, which the old implementation treated as a tie that
  // swapped identical values, so "Bring forward" did nothing.
  const input = [element('back', 5), element('middle', 5), element('front', 5)]
  const next = reorderStack(input, 'middle', 'up')
  assert.notEqual(next, input)
  assert.deepEqual(
    stackOrder(next).map((item) => item.id),
    ['back', 'front', 'middle'],
  )
  assert.deepEqual(next.map((item) => item.z), [0, 2, 1])
})

test('reorderStack sends an element below equal-z siblings', () => {
  const input = [element('back', 5), element('middle', 5), element('front', 5)]
  const next = reorderStack(input, 'middle', 'down')
  assert.deepEqual(
    stackOrder(next).map((item) => item.id),
    ['middle', 'back', 'front'],
  )
})

test('reorderStack leaves the stack untouched at the edges', () => {
  const input = [element('back', 1), element('front', 2)]
  assert.equal(reorderStack(input, 'front', 'up'), input)
  assert.equal(reorderStack(input, 'back', 'down'), input)
  assert.equal(reorderStack(input, 'missing', 'up'), input)
})
