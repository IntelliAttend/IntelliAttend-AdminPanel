import assert from 'node:assert/strict'
import { test } from 'vitest'
import {
  ADVENTURE_DESIGN, ADVENTURE_LANDSCAPE_DESIGN, BLANK_DESIGN, DESIGN_PRESETS,
  designForOrientation,
} from './designPresets.ts'
import { validateDesign } from './designValidation.ts'

test('Adventure presets use real CR80 canvas proportions', () => {
  assert.deepEqual(ADVENTURE_DESIGN.canvas, { width: 540, height: 860, unit: 'px' })
  assert.deepEqual(ADVENTURE_LANDSCAPE_DESIGN.canvas, { width: 860, height: 540, unit: 'px' })
  assert.equal(ADVENTURE_DESIGN.orientation, 'PORTRAIT')
  assert.equal(ADVENTURE_LANDSCAPE_DESIGN.orientation, 'LANDSCAPE')
  assert.equal(ADVENTURE_DESIGN.canvas.width / ADVENTURE_DESIGN.canvas.height < 1, true)
  assert.equal(ADVENTURE_LANDSCAPE_DESIGN.canvas.width / ADVENTURE_LANDSCAPE_DESIGN.canvas.height > 1, true)
})

test('designForOrientation swaps the Adventure variant', () => {
  const landscape = designForOrientation(ADVENTURE_DESIGN, 'LANDSCAPE')
  assert.equal(landscape.orientation, 'LANDSCAPE')
  assert.equal(landscape.canvas.width, 860)
  assert.equal(landscape.canvas.height, 540)
  assert.equal(landscape.sides.front.background, ADVENTURE_LANDSCAPE_DESIGN.sides.front.background)

  const portrait = designForOrientation(landscape, 'PORTRAIT')
  assert.equal(portrait.orientation, 'PORTRAIT')
  assert.equal(portrait.canvas.width, 540)
  assert.equal(portrait.sides.front.background, ADVENTURE_DESIGN.sides.front.background)
})

test('designForOrientation scales a generic design onto the new canvas', () => {
  const blank = designForOrientation(BLANK_DESIGN, 'LANDSCAPE')
  assert.equal(blank.canvas.width, 860)
  assert.equal(blank.canvas.height, 540)
  assert.equal(blank.sides.front.elements.length, BLANK_DESIGN.sides.front.elements.length)
  assert.equal(blank.sides.front.elements[0].fontSize !== BLANK_DESIGN.sides.front.elements[0].fontSize, true)
})

test('landscape Adventure design passes validation', () => {
  const result = validateDesign(ADVENTURE_LANDSCAPE_DESIGN, 'ADVENTURE-L-01', 'Adventure Landscape')
  assert.deepEqual(result.errors, [])
  assert.equal(result.ready, true)
})

test('landscape Adventure is available as a preset', () => {
  const preset = DESIGN_PRESETS.find((item) => item.id === 'adventure-landscape')
  assert.ok(preset)
  assert.equal(preset.code, 'ADVENTURE-L-01')
  assert.equal(preset.design.orientation, 'LANDSCAPE')
})
