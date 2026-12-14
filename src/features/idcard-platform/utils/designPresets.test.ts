import assert from 'node:assert/strict'
import { test } from 'vitest'
import {
  ADVENTURE_DESIGN, ADVENTURE_LANDSCAPE_DESIGN, BLANK_DESIGN, DESIGN_PRESETS,
  SPORTS_CHAMPION_CLEAN_DESIGN, SPORTS_CHAMPION_CLEAN_LANDSCAPE_DESIGN,
  SPORTS_CHAMPION_DESIGN, SPORTS_CHAMPION_LANDSCAPE_DESIGN,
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

test('Sports Champion swaps orientation and passes validation', () => {
  assert.deepEqual(SPORTS_CHAMPION_DESIGN.canvas, { width: 540, height: 860, unit: 'px' })
  assert.deepEqual(SPORTS_CHAMPION_LANDSCAPE_DESIGN.canvas, { width: 860, height: 540, unit: 'px' })

  const landscape = designForOrientation(SPORTS_CHAMPION_DESIGN, 'LANDSCAPE')
  assert.equal(landscape.orientation, 'LANDSCAPE')
  assert.equal(landscape.sides.front.background, SPORTS_CHAMPION_LANDSCAPE_DESIGN.sides.front.background)

  const portrait = designForOrientation(landscape, 'PORTRAIT')
  assert.equal(portrait.orientation, 'PORTRAIT')
  assert.equal(portrait.sides.front.background, SPORTS_CHAMPION_DESIGN.sides.front.background)

  assert.deepEqual(validateDesign(SPORTS_CHAMPION_DESIGN, 'SPORTS-01', 'Sports Champion').errors, [])
  assert.deepEqual(validateDesign(SPORTS_CHAMPION_LANDSCAPE_DESIGN, 'SPORTS-L-01', 'Sports Champion Landscape').errors, [])
})

test('Sports Champion Clean swaps to its own variant, not the original', () => {
  assert.deepEqual(SPORTS_CHAMPION_CLEAN_DESIGN.canvas, { width: 540, height: 860, unit: 'px' })
  assert.deepEqual(SPORTS_CHAMPION_CLEAN_LANDSCAPE_DESIGN.canvas, { width: 860, height: 540, unit: 'px' })

  const landscape = designForOrientation(SPORTS_CHAMPION_CLEAN_DESIGN, 'LANDSCAPE')
  assert.equal(landscape.orientation, 'LANDSCAPE')
  assert.equal(landscape.meta.tags.includes('Sports Champion Clean'), true)
  assert.equal(
    landscape.sides.front.elements.some((element) => element.id === 'header-plate'),
    true,
  )
  assert.equal(
    SPORTS_CHAMPION_LANDSCAPE_DESIGN.sides.front.elements.some((element) => element.id === 'header-plate'),
    false,
  )

  const portrait = designForOrientation(landscape, 'PORTRAIT')
  assert.equal(portrait.orientation, 'PORTRAIT')
  assert.equal(portrait.canvas.width, 540)

  assert.deepEqual(validateDesign(SPORTS_CHAMPION_CLEAN_DESIGN, 'SPORTS-CLEAN-01', 'Sports Champion Clean').errors, [])
  assert.deepEqual(validateDesign(SPORTS_CHAMPION_CLEAN_LANDSCAPE_DESIGN, 'SPORTS-CLEAN-L-01', 'Sports Champion Clean Landscape').errors, [])
})

test('Sports Champion Clean is offered as a portrait preset only', () => {
  const preset = DESIGN_PRESETS.find((item) => item.id === 'sports-champion-clean')
  assert.ok(preset)
  assert.equal(preset.code, 'SPORTS-CLEAN-01')
  assert.equal(preset.design.orientation, 'PORTRAIT')
  assert.equal(DESIGN_PRESETS.find((item) => item.id === 'sports-champion-clean-landscape')?.code, 'SPORTS-CLEAN-L-01')
})
