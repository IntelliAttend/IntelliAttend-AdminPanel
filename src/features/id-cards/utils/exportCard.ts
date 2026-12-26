import html2canvas from 'html2canvas'
import QRCode from 'qrcode'
import jsPDF from 'jspdf'

/** Physical credit-card size in inches (ISO/IEC 7810 ID-1). */
export const CARD_WIDTH_IN = 2.125
export const CARD_HEIGHT_IN = 3.375

type ExportOptions = { qrValue?: string }

/**
 * Wait for every image in the card (QR data URLs, remote photos and the
 * institution logo) before rasterising. Remote images are rendered with
 * crossOrigin="anonymous" by the card components, so useCORS can read them.
 */
async function waitForQrImages(element: HTMLElement, timeoutMs = 2500): Promise<void> {
  const images = Array.from(element.querySelectorAll<HTMLImageElement>('img'))
  if (images.length === 0) return
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    if (images.every((img) => img.complete && img.naturalWidth > 0)) return
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
}

async function loadImage(src: string): Promise<HTMLImageElement> {
  const image = new Image()
  image.src = src
  if (typeof image.decode === 'function') {
    try {
      await image.decode()
      return image
    } catch {
      // Fall through to the load event handlers below.
    }
  }
  await new Promise<void>((resolve, reject) => {
    image.onload = () => resolve()
    image.onerror = () => reject(new Error('QR image failed to load'))
  })
  return image
}

/**
 * Stamp the QR onto the raster at the QR box's actual position. This makes the
 * QR independent of html2canvas's image handling/cqw support: even if the
 * captured copy lost it, the printed card still carries a scannable code.
 */
export async function stampQr(
  element: HTMLElement,
  canvas: HTMLCanvasElement,
  value: string,
): Promise<void> {
  const box = element.querySelector<HTMLElement>('[data-card-qr]')
  if (!box) return
  const elementRect = element.getBoundingClientRect()
  const boxRect = box.getBoundingClientRect()
  if (elementRect.width <= 0 || boxRect.width <= 0) return

  const src = await QRCode.toDataURL(value, {
    margin: 1,
    width: 800,
    errorCorrectionLevel: 'M',
    color: { dark: '#0f172a', light: '#ffffff' },
  })
  const image = await loadImage(src)
  const context = canvas.getContext('2d')
  if (!context) return
  // html2canvas leaves its device scale on the context. Draw in raw canvas
  // pixels so our coordinates are not scaled a second time.
  context.setTransform(1, 0, 0, 1, 0, 0)

  const scale = canvas.width / elementRect.width
  const padding = 4 * scale
  context.drawImage(
    image,
    (boxRect.left - elementRect.left) * scale + padding,
    (boxRect.top - elementRect.top) * scale + padding,
    boxRect.width * scale - padding * 2,
    boxRect.height * scale - padding * 2,
  )
}

/**
 * Export the front and back of a card on ONE page, each at the real physical
 * size. The images are never stretched to fill the sheet: jsPDF uses inch
 * units and each artwork is placed at exactly 2.125 x 3.375 in.
 */
export async function exportCardPdf(
  elements: HTMLElement[],
  fileName: string,
  options: ExportOptions = {},
): Promise<void> {
  if (elements.length === 0) return

  const images: string[] = []
  for (const element of elements) {
    await waitForQrImages(element)
    const canvas = await html2canvas(element, {
      scale: 3,
      backgroundColor: '#ffffff',
      useCORS: true,
      logging: false,
      width: element.scrollWidth,
      height: element.scrollHeight,
    })
    if (options.qrValue) {
      try {
        await stampQr(element, canvas, options.qrValue)
      } catch {
        // Keep the html2canvas result if stamping fails.
      }
    }
    images.push(canvas.toDataURL('image/png'))
  }

  const pdf = new jsPDF({ orientation: 'landscape', unit: 'in', format: 'a4' })
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()

  const gap = 0.25
  const rowWidth = images.length * CARD_WIDTH_IN + (images.length - 1) * gap
  const startX = Math.max(0.2, (pageWidth - rowWidth) / 2)
  const y = Math.max(0.2, (pageHeight - CARD_HEIGHT_IN) / 2)

  images.forEach((image, index) => {
    pdf.addImage(
      image,
      'PNG',
      startX + index * (CARD_WIDTH_IN + gap),
      y,
      CARD_WIDTH_IN,
      CARD_HEIGHT_IN,
      undefined,
      'FAST',
    )
  })

  pdf.save(fileName)
}

export function printCardElement(): void {
  const style = document.createElement('style')
  style.id = 'ia-idcard-print-style'
  style.textContent = `
    @media print {
      body * { visibility: hidden !important; }
      .ia-idcard-print, .ia-idcard-print * { visibility: visible !important; }
      .ia-idcard-print { position: fixed; left: 0; top: 0; width: 100%; box-shadow: none !important; }
      @page { size: A4 portrait; margin: 12mm; }
    }
  `
  document.head.appendChild(style)
  window.print()
  window.setTimeout(() => document.getElementById('ia-idcard-print-style')?.remove(), 1000)
}
