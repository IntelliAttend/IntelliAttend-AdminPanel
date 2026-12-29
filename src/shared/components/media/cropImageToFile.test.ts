import { describe, expect, it, vi } from 'vitest'
import { drawCrop, rotateToCanvas } from './cropImageToFile'
import { MEDIA_PRESETS } from './presets'

function mockCanvas() {
  const ctx = {
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    drawImage: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    fillStyle: '',
  }
  const canvas = {
    width: 0, height: 0,
    getContext: () => ctx,
  } as unknown as HTMLCanvasElement
  return { canvas, ctx }
}

describe('cropImageToFile canvas export', () => {
  it('preserves transparency for logo/watermark/signature presets', () => {
    const { canvas, ctx } = mockCanvas()
    canvas.width = 512; canvas.height = 512
    drawCrop(canvas, { naturalWidth: 1000, naturalHeight: 1000 } as HTMLImageElement,
      { x: 0, y: 0, width: 1000, height: 1000 }, MEDIA_PRESETS.logo)
    expect(ctx.clearRect).toHaveBeenCalledWith(0, 0, 512, 512)
    expect(ctx.fillRect).not.toHaveBeenCalled()
    expect(ctx.drawImage).toHaveBeenCalledTimes(1)
  })

  it('fills white for banner/avatar/passport presets', () => {
    const { canvas, ctx } = mockCanvas()
    canvas.width = 1600; canvas.height = 400
    drawCrop(canvas, { naturalWidth: 1000, naturalHeight: 1000 } as HTMLImageElement,
      { x: 0, y: 0, width: 1000, height: 250 }, MEDIA_PRESETS.banner)
    expect(ctx.fillStyle).toBe('#ffffff')
    expect(ctx.fillRect).toHaveBeenCalledWith(0, 0, 1600, 400)
  })

  it('keeps transparent/white padding when Fit zooms below 1 (negative crop x/y)', () => {
    const { canvas, ctx } = mockCanvas()
    canvas.width = 512; canvas.height = 512
    drawCrop(canvas, { naturalWidth: 1000, naturalHeight: 600 } as HTMLImageElement,
      { x: -100, y: -100, width: 1200, height: 1200 }, MEDIA_PRESETS.logo)
    expect(ctx.drawImage).toHaveBeenCalledWith(
      expect.anything(), 0, 0, 1000, 600,
      expect.closeTo(512 / 1200 * 100, 2), expect.closeTo(512 / 1200 * 100, 2),
      expect.closeTo(512 / 1200 * 1000, 2), expect.closeTo(512 / 1200 * 600, 2),
    )
  })

  it('swaps canvas dimensions for 90 degree rotation', () => {
    const created: HTMLCanvasElement[] = []
    vi.stubGlobal('document', {
      createElement: () => {
        const c = mockCanvas().canvas
        created.push(c)
        return c
      },
    })
    rotateToCanvas({ naturalWidth: 800, naturalHeight: 400 } as HTMLImageElement, 90)
    expect(created[0].width).toBe(400)
    expect(created[0].height).toBe(800)
    vi.unstubAllGlobals()
  })
})
