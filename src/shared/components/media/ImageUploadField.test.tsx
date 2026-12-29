/**
 * SSR smoke + contract checks for the reusable media crop/upload components.
 * Matches repo convention (no jsdom / Testing Library configured; MUI Dialog
 * portals are client-only, so dialog controls are verified through presets).
 */
import React from 'react'
import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import ImageCropDialog from './ImageCropDialog'
import ImageUploadField from './ImageUploadField'
import { MEDIA_PRESETS } from './presets'

describe('ImageUploadField & ImageCropDialog', () => {
  it('renders drop-in upload controls with preset hint and Adjust/Remove', () => {
    const html = renderToString(
      <ImageUploadField preset="logo" value="/api/v1/public/branding/x/logo?v=abc"
        onUpload={() => {}} onRemove={() => {}} />,
    )
    expect(html).toContain('Replace institution logo')
    expect(html).toContain('Adjust')
    expect(html).toContain('Remove')
    expect(html).toContain('512×512')
    expect(html).toContain('crossorigin="anonymous"')
  })

  it('gates Fit and guides by preset and renders the dialog shell without crashing', () => {
    const html = renderToString(
      <ImageCropDialog open preset="logo" source="data:," onCancel={() => {}} onConfirm={() => {}} />,
    )
    expect(typeof html).toBe('string')
    expect(MEDIA_PRESETS.logo.allowFitPadding).toBe(true)
    expect(MEDIA_PRESETS.watermark_seal.allowFitPadding).toBe(true)
    expect(MEDIA_PRESETS.signature.allowFitPadding).toBe(true)
    expect(MEDIA_PRESETS.banner.allowFitPadding).toBe(false)
    expect(MEDIA_PRESETS.avatar.allowFitPadding).toBe(false)
    expect(MEDIA_PRESETS.passport_photo.allowFitPadding).toBe(false)
  })
})
