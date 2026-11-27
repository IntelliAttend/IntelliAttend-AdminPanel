import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'

/** Local-only export: rasterises a card element and writes a landscape PDF. */
export async function exportCardPdf(element: HTMLElement, fileName: string): Promise<void> {
  const canvas = await html2canvas(element, {
    scale: 2,
    backgroundColor: null,
    useCORS: true,
    logging: false,
  })
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' })
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const margin = 24
  const width = pageWidth - margin * 2
  const height = Math.min((canvas.height * width) / canvas.width, pageHeight - margin * 2)
  pdf.addImage(canvas.toDataURL('image/png'), 'PNG', margin, margin, width, height)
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
