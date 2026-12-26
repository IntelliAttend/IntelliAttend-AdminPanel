/**
 * React Query hooks for official question-paper PDFs (Phase 11).
 *
 * Generation is branch-only and the server is authoritative; these hooks are
 * only mounted for reviewers who hold `EXAM_PAPER_REVIEW`. The downloaded
 * bytes are fetched with the authenticated client (never a public URL) and
 * handed to the browser as an ephemeral object URL.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import apiClient from '@config/apiClient'
import type { GeneratePaperPdfInput, PaperPdf, PaperPdfList } from '../types'

const PAPERS = '/api/v1/exam-papers'

export const paperPdfKeys = {
  all: ['exam-management', 'paper-pdfs'] as const,
  list: (paperId: string | undefined) =>
    [...paperPdfKeys.all, paperId ?? ''] as const,
}

export function usePaperPdfs(paperId: string | undefined, enabled = true) {
  return useQuery<PaperPdfList>({
    queryKey: paperPdfKeys.list(paperId),
    queryFn: async () => {
      const { data } = await apiClient.get(`${PAPERS}/${paperId}/pdfs`)
      return data
    },
    enabled: Boolean(paperId) && enabled,
  })
}

export function useGeneratePaperPdf(paperId: string) {
  const qc = useQueryClient()
  return useMutation<PaperPdf, unknown, GeneratePaperPdfInput>({
    mutationFn: async ({ version_id, regenerate = false }) => {
      const { data } = await apiClient.post(`${PAPERS}/${paperId}/pdfs`, {
        version_id,
        regenerate,
      })
      return data
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: paperPdfKeys.list(paperId) })
    },
  })
}

async function fetchPdfBlob(paperId: string, pdfId: string): Promise<Blob> {
  const { data } = await apiClient.get(
    `${PAPERS}/${paperId}/pdfs/${pdfId}/download`,
    { responseType: 'blob' },
  )
  return data as Blob
}

/** Download the official PDF through the authenticated endpoint. */
export async function downloadPaperPdf(
  paperId: string,
  pdf: PaperPdf,
): Promise<void> {
  const blob = await fetchPdfBlob(paperId, pdf.id)
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = pdf.file_name || `paper-v${pdf.version_no}.pdf`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 2_000)
}

/** Open the official PDF in a hidden frame and hand it to the print dialog. */
export async function printPaperPdf(
  paperId: string,
  pdf: PaperPdf,
): Promise<void> {
  const blob = await fetchPdfBlob(paperId, pdf.id)
  const url = URL.createObjectURL(blob)
  const frame = document.createElement('iframe')
  frame.style.position = 'fixed'
  frame.style.right = '0'
  frame.style.bottom = '0'
  frame.style.width = '0'
  frame.style.height = '0'
  frame.style.border = '0'
  frame.src = url
  frame.onload = () => {
    try {
      frame.contentWindow?.focus()
      frame.contentWindow?.print()
    } finally {
      window.setTimeout(() => {
        frame.remove()
        URL.revokeObjectURL(url)
      }, 60_000)
    }
  }
  document.body.appendChild(frame)
}