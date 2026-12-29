import { describe, expect, it } from 'vitest'
import { MAX_UPLOAD_BYTES, MEDIA_PRESETS, MEDIA_PRESET_KEYS } from './presets'

describe('media presets', () => {
  it('defines all 7 canonical presets', () => {
    expect(MEDIA_PRESET_KEYS).toEqual([
      'logo', 'banner', 'watermark_seal', 'avatar', 'passport_photo', 'signature', 'media_16_9',
    ])
    expect(MAX_UPLOAD_BYTES).toBe(5 * 1024 * 1024)
  })

  it('locks exact aspect, output size, format and fit rules', () => {
    expect(MEDIA_PRESETS.logo).toMatchObject({
      aspect: 1, outputWidth: 512, outputHeight: 512, mimeType: 'image/png',
      transparentBg: true, allowFitPadding: true, minZoom: 0.5,
      restrictPosition: false, visualGuide: 'circle-safe-zone',
    })
    expect(MEDIA_PRESETS.banner).toMatchObject({
      aspect: 4, outputWidth: 1600, outputHeight: 400, mimeType: 'image/webp',
      transparentBg: false, allowFitPadding: false, minZoom: 1, restrictPosition: true,
    })
    expect(MEDIA_PRESETS.watermark_seal).toMatchObject({
      aspect: 1, outputWidth: 512, outputHeight: 512, transparentBg: true,
      allowFitPadding: true, minZoom: 0.5, visualGuide: 'circle-safe-zone',
    })
    expect(MEDIA_PRESETS.avatar).toMatchObject({ cropShape: 'round', outputWidth: 400, minZoom: 1 })
    expect(MEDIA_PRESETS.passport_photo).toMatchObject({
      aspect: 3 / 4, outputWidth: 450, outputHeight: 600, mimeType: 'image/jpeg', visualGuide: 'head-shoulders',
    })
    expect(MEDIA_PRESETS.signature).toMatchObject({
      aspect: 3, outputWidth: 600, outputHeight: 200, mimeType: 'image/png',
      transparentBg: true, allowFitPadding: true, visualGuide: 'baseline',
    })
    expect(MEDIA_PRESETS.media_16_9).toMatchObject({ aspect: 16 / 9, outputWidth: 1280, outputHeight: 720 })
    for (const preset of Object.values(MEDIA_PRESETS)) {
      expect(preset.aspect).toBeCloseTo(preset.outputWidth / preset.outputHeight, 5)
    }
  })
})
