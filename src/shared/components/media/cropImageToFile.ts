/** Pure HTML5 Canvas crop/rotate/export utility for media presets. */
import { MAX_UPLOAD_BYTES, type MediaPresetConfig } from './presets'

export interface CropAreaPixels {
  x: number
  y: number
  width: number
  height: number
}

export interface CropToFileOptions {
  preset: MediaPresetConfig
  crop: CropAreaPixels
  rotation?: number
  fileName?: string
  maxBytes?: number
}

/** Loads an image from a local object URL or a CORS-enabled remote URL. */
export function loadImage(src: string, crossOrigin = true): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    if (crossOrigin && !src.startsWith('blob:') && !src.startsWith('data:')) {
      img.crossOrigin = 'anonymous'
    }
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('Could not load image'))
    img.src = src
  })
}

/** Returns a canvas holding the source image rotated by a multiple of 90 degrees. */
export function rotateToCanvas(img: HTMLImageElement, rotation: number): HTMLCanvasElement {
  const deg = ((rotation % 360) + 360) % 360
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is unavailable')
  const swap = deg === 90 || deg === 270
  canvas.width = swap ? img.naturalHeight : img.naturalWidth
  canvas.height = swap ? img.naturalWidth : img.naturalHeight
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.rotate((deg * Math.PI) / 180)
  ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2)
  return canvas
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, mimeType, quality))
}

function supportsWebp(canvas: HTMLCanvasElement): boolean {
  return canvas.toDataURL('image/webp').startsWith('data:image/webp')
}

export function drawCrop(
  canvas: HTMLCanvasElement,
  source: HTMLImageElement | HTMLCanvasElement,
  crop: CropAreaPixels,
  preset: MediaPresetConfig,
): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas is unavailable')
  const sw = 'naturalWidth' in source ? source.naturalWidth : source.width
  const sh = 'naturalHeight' in source ? source.naturalHeight : source.height
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  if (!preset.transparentBg) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  if (crop.width <= 0 || crop.height <= 0) return

  // Intersect crop rect with source bounds so negative x/y (Fit padding mode)
  // leaves genuine transparent/white margins instead of stretching or clipping.
  const sLeft = Math.max(0, crop.x)
  const sTop = Math.max(0, crop.y)
  const sRight = Math.min(sw, crop.x + crop.width)
  const sBottom = Math.min(sh, crop.y + crop.height)
  if (sRight <= sLeft || sBottom <= sTop) return

  const scaleX = canvas.width / crop.width
  const scaleY = canvas.height / crop.height
  ctx.drawImage(
    source,
    sLeft, sTop, sRight - sLeft, sBottom - sTop,
    (sLeft - crop.x) * scaleX, (sTop - crop.y) * scaleY,
    (sRight - sLeft) * scaleX, (sBottom - sTop) * scaleY,
  )
}

/** Crops a File or CORS-enabled URL into the exact preset dimensions and returns a File. */
export async function cropImageToFile(
  source: string | File,
  options: CropToFileOptions,
): Promise<File> {
  const { preset, crop, rotation = 0, fileName, maxBytes = MAX_UPLOAD_BYTES } = options
  const objectUrl = source instanceof File ? URL.createObjectURL(source) : null
  try {
    const img = await loadImage(objectUrl ?? (source as string), true)
    const rotated = rotation % 360 !== 0 ? rotateToCanvas(img, rotation) : img
    const canvas = document.createElement('canvas')
    canvas.width = preset.outputWidth
    canvas.height = preset.outputHeight
    drawCrop(canvas, rotated, crop, preset)

    const mime = preset.mimeType === 'image/webp' && !supportsWebp(canvas)
      ? 'image/jpeg'
      : preset.mimeType
    let quality = preset.quality
    let blob = await canvasToBlob(canvas, mime, quality)
    for (const q of [0.82, 0.72]) {
      if (!blob || blob.size <= maxBytes) break
      quality = q
      blob = await canvasToBlob(canvas, mime, quality)
    }
    if (!blob) throw new Error('Could not export cropped image')
    const name = fileName ?? (preset.mimeType === 'image/webp' && mime === 'image/jpeg'
      ? preset.fileName.replace(/\.webp$/i, '.jpg')
      : preset.fileName)
    return new File([blob], name, { type: mime })
  } finally {
    if (objectUrl) URL.revokeObjectURL(objectUrl)
  }
}
