/** Canonical image crop/layout presets shared across every IntelliAttend upload surface. */
export type MediaPresetKey =
  | 'logo'
  | 'banner'
  | 'watermark_seal'
  | 'avatar'
  | 'passport_photo'
  | 'signature'
  | 'media_16_9'

export type MediaVisualGuide = 'none' | 'circle-safe-zone' | 'head-shoulders' | 'baseline'

export interface MediaPresetConfig {
  key: MediaPresetKey
  label: string
  aspect: number
  aspectLabel: string
  cropShape: 'rect' | 'round'
  visualGuide: MediaVisualGuide
  /** Allow zooming out below 1 with clean transparent/white padding (logos, seals, signatures). */
  allowFitPadding: boolean
  minZoom: number
  restrictPosition: boolean
  outputWidth: number
  outputHeight: number
  mimeType: string
  transparentBg: boolean
  quality: number
  fileName: string
  accept: string
}

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024

export const MEDIA_PRESETS: Record<MediaPresetKey, MediaPresetConfig> = {
  logo: {
    key: 'logo', label: 'Institution Logo', aspect: 1, aspectLabel: 'Square · 1:1',
    cropShape: 'rect', visualGuide: 'circle-safe-zone',
    allowFitPadding: true, minZoom: 0.5, restrictPosition: false,
    outputWidth: 512, outputHeight: 512, mimeType: 'image/png',
    transparentBg: true, quality: 0.92, fileName: 'institution-logo.png',
    accept: 'image/png,image/jpeg,image/webp',
  },
  banner: {
    key: 'banner', label: 'Portal Banner', aspect: 4, aspectLabel: 'Banner · 4:1',
    cropShape: 'rect', visualGuide: 'none',
    allowFitPadding: false, minZoom: 1, restrictPosition: true,
    outputWidth: 1600, outputHeight: 400, mimeType: 'image/webp',
    transparentBg: false, quality: 0.9, fileName: 'portal-banner.webp',
    accept: 'image/png,image/jpeg,image/webp',
  },
  watermark_seal: {
    key: 'watermark_seal', label: 'Watermark / Seal', aspect: 1, aspectLabel: 'Square · 1:1',
    cropShape: 'rect', visualGuide: 'circle-safe-zone',
    allowFitPadding: true, minZoom: 0.5, restrictPosition: false,
    outputWidth: 512, outputHeight: 512, mimeType: 'image/png',
    transparentBg: true, quality: 0.92, fileName: 'watermark-seal.png',
    accept: 'image/png,image/jpeg,image/webp',
  },
  avatar: {
    key: 'avatar', label: 'Profile Avatar', aspect: 1, aspectLabel: 'Square · 1:1',
    cropShape: 'round', visualGuide: 'none',
    allowFitPadding: false, minZoom: 1, restrictPosition: true,
    outputWidth: 400, outputHeight: 400, mimeType: 'image/webp',
    transparentBg: false, quality: 0.9, fileName: 'profile-avatar.webp',
    accept: 'image/png,image/jpeg,image/webp',
  },
  passport_photo: {
    key: 'passport_photo', label: 'Passport Photo', aspect: 3 / 4, aspectLabel: 'Portrait · 3:4',
    cropShape: 'rect', visualGuide: 'head-shoulders',
    allowFitPadding: false, minZoom: 1, restrictPosition: true,
    outputWidth: 450, outputHeight: 600, mimeType: 'image/jpeg',
    transparentBg: false, quality: 0.9, fileName: 'passport-photo.jpg',
    accept: 'image/png,image/jpeg,image/webp',
  },
  signature: {
    key: 'signature', label: 'Authorized Signature', aspect: 3, aspectLabel: 'Wide · 3:1',
    cropShape: 'rect', visualGuide: 'baseline',
    allowFitPadding: true, minZoom: 0.5, restrictPosition: false,
    outputWidth: 600, outputHeight: 200, mimeType: 'image/png',
    transparentBg: true, quality: 0.92, fileName: 'authorized-signature.png',
    accept: 'image/png,image/jpeg,image/webp',
  },
  media_16_9: {
    key: 'media_16_9', label: 'Widescreen Media', aspect: 16 / 9, aspectLabel: 'Widescreen · 16:9',
    cropShape: 'rect', visualGuide: 'none',
    allowFitPadding: false, minZoom: 1, restrictPosition: true,
    outputWidth: 1280, outputHeight: 720, mimeType: 'image/webp',
    transparentBg: false, quality: 0.9, fileName: 'widescreen-media.webp',
    accept: 'image/png,image/jpeg,image/webp',
  },
}

export const MEDIA_PRESET_KEYS = Object.keys(MEDIA_PRESETS) as MediaPresetKey[]
