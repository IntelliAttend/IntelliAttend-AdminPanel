/**
 * Official PDF panel for the Exam Branch review workspace (Phase 11).
 *
 * Generation is available only for submitted, immutable versions. A version
 * may have several revisions; regeneration is always explicit and never
 * replaces an earlier file. Downloads go through the authenticated API.
 */
import { useMemo, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Divider,
  IconButton,
  LinearProgress,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material'
import {
  Download,
  FileText,
  Printer,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react'
import type { PaperPdf } from '../../types'
import { apiErrorMessage, apiErrorStatus } from '../../types'
import {
  downloadPaperPdf,
  printPaperPdf,
  useGeneratePaperPdf,
  usePaperPdfs,
} from '../../hooks/usePaperPdfs'
import {
  formatPdfSize,
  pdfBadge,
  pdfBadgeLabel,
  pdfsForVersion,
  pickCurrentPdf,
  pickLastFailed,
  sortPdfsNewestFirst,
} from '../../pdfPresentation'

interface PaperPdfPanelProps {
  paperId: string
  versionId: string
  versionNo: number
  submitted: boolean
  onNotify: (message: string, severity: 'success' | 'error') => void
}

function formatDateTime(value: string | null): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function statusChip(pdf: PaperPdf) {
  const badge = pdfBadge(pdf)
  return (
    <Chip
      size="small"
      color={badge === 'failed' ? 'error' : badge === 'current' ? 'success' : 'default'}
      variant={badge === 'current' ? 'filled' : 'outlined'}
      label={pdfBadgeLabel(badge)}
    />
  )
}

export default function PaperPdfPanel({
  paperId,
  versionId,
  versionNo,
  submitted,
  onNotify,
}: PaperPdfPanelProps) {
  const pdfsQuery = usePaperPdfs(paperId)
  const generate = useGeneratePaperPdf(paperId)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [confirmRegenerate, setConfirmRegenerate] = useState(false)

  const all = useMemo(() => pdfsQuery.data?.items ?? [], [pdfsQuery.data])
  const listed = useMemo(() => sortPdfsNewestFirst(all), [all])
  const versionPdfs = useMemo(
    () => pdfsForVersion(all, versionId),
    [all, versionId],
  )
  const current = pickCurrentPdf(versionPdfs)
  const lastFailed = pickLastFailed(versionPdfs)
  const generating = generate.isPending

  const runGenerate = async (regenerate: boolean) => {
    setError(null)
    try {
      const row = await generate.mutateAsync({ version_id: versionId, regenerate })
      onNotify(
        regenerate
          ? `Regenerated v${row.version_no} as revision ${row.revision}. The previous file is preserved.`
          : `Official PDF generated for v${row.version_no} (${row.page_count ?? '—'} pages).`,
        'success',
      )
      setConfirmRegenerate(false)
    } catch (err) {
      const message = apiErrorMessage(err, 'Could not generate the official PDF.')
      setError(message)
      onNotify(message, 'error')
    }
  }

  const runDownload = async (pdf: PaperPdf) => {
    setBusyId(pdf.id)
    setError(null)
    try {
      await downloadPaperPdf(paperId, pdf)
    } catch (err) {
      const message = apiErrorMessage(err, 'Could not download the PDF.')
      setError(message)
      onNotify(message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  const runPrint = async (pdf: PaperPdf) => {
    setBusyId(pdf.id)
    setError(null)
    try {
      await printPaperPdf(paperId, pdf)
    } catch (err) {
      const message = apiErrorMessage(err, 'Could not open the print dialog.')
      setError(message)
      onNotify(message, 'error')
    } finally {
      setBusyId(null)
    }
  }

  const canGenerate = submitted && Boolean(versionId) && !generating
  const storageDown = apiErrorStatus(error) === 503

  return (
    <Stack spacing={2}>
      <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={2}
          alignItems={{ md: 'center' }}
        >
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack direction="row" spacing={1} alignItems="center">
              <ShieldCheck size={16} />
              <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                Official PDF · Version {versionNo}
              </Typography>
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
              Generated server-side from the immutable submitted snapshot. The Paper ID and
              version are preserved, and earlier PDFs are never overwritten.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            {current && (
              <Button
                size="small"
                variant="outlined"
                startIcon={<Printer size={15} />}
                onClick={() => void runPrint(current)}
                disabled={busyId === current.id}
                sx={{ textTransform: 'none' }}
              >
                Print
              </Button>
            )}
            {current && (
              <Button
                size="small"
                variant="outlined"
                startIcon={<Download size={15} />}
                onClick={() => void runDownload(current)}
                disabled={busyId === current.id}
                sx={{ textTransform: 'none' }}
              >
                Download
              </Button>
            )}
            <Button
              size="small"
              variant="contained"
              startIcon={generating ? <CircularProgress size={14} color="inherit" /> : <FileText size={15} />}
              disabled={!canGenerate}
              onClick={() => (current ? setConfirmRegenerate(true) : void runGenerate(false))}
              sx={{ textTransform: 'none' }}
            >
              {generating ? 'Generating…' : current ? 'Regenerate PDF' : 'Generate PDF'}
            </Button>
          </Stack>
        </Stack>

        {!submitted && (
          <Alert severity="info" sx={{ mt: 1.5 }}>
            Only submitted, immutable versions can produce an official PDF. Save and submit this
            version first.
          </Alert>
        )}

        {(generating || pdfsQuery.isLoading) && (
          <Box sx={{ mt: 1.5 }}>
            <LinearProgress />
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.75 }}>
              Rendering the paper in a headless browser, rasterising equations and embedding
              images. This can take a few seconds.
            </Typography>
          </Box>
        )}

        {error && (
          <Alert severity="error" sx={{ mt: 1.5 }} onClose={() => setError(null)}>
            {error}
            {storageDown
              ? ' Object storage is unavailable in this environment; check the storage configuration.'
              : ''}
          </Alert>
        )}
        {!error && lastFailed && (
          <Alert severity="warning" icon={<AlertTriangle size={18} />} sx={{ mt: 1.5 }}>
            The last generation attempt failed
            {lastFailed.error_code ? ` (${lastFailed.error_code})` : ''}. You can try again.
          </Alert>
        )}
      </Paper>

      <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 700, mb: 1 }}>
          Generated PDFs across versions
        </Typography>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.5 }}>
          Every submitted version keeps its own PDFs. Use this list to download or print a
          previous version.
        </Typography>

        {pdfsQuery.isError ? (
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={() => void pdfsQuery.refetch()}>
                Retry
              </Button>
            }
          >
            {apiErrorMessage(pdfsQuery.error, 'Could not load generated PDFs.')}
          </Alert>
        ) : listed.length === 0 ? (
          <Alert severity="info">No official PDF has been generated for this paper yet.</Alert>
        ) : (
          <Stack divider={<Divider flexItem />} spacing={1}>
            {listed.map((pdf) => (
              <Stack
                key={pdf.id}
                direction={{ xs: 'column', sm: 'row' }}
                spacing={1}
                alignItems={{ sm: 'center' }}
                justifyContent="space-between"
              >
                <Box sx={{ minWidth: 0 }}>
                  <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                    <Typography variant="body2" sx={{ fontWeight: 600 }}>
                      Version {pdf.version_no}
                    </Typography>
                    <Chip size="small" variant="outlined" label={`Revision ${pdf.revision}`} />
                    {statusChip(pdf)}
                    {pdf.version_id === versionId && (
                      <Chip size="small" color="primary" variant="outlined" label="Selected" />
                    )}
                  </Stack>
                  <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.25 }}>
                    {pdf.status === 'failed'
                      ? `${pdf.error_message ?? 'Generation failed'}${pdf.error_code ? ` (${pdf.error_code})` : ''}`
                      : `${pdf.page_count ?? '—'} pages · ${formatPdfSize(pdf.size_bytes)} · ${formatDateTime(pdf.generated_at)}`}
                  </Typography>
                </Box>
                {pdf.status === 'completed' ? (
                  <Stack direction="row" spacing={0.5}>
                    <Tooltip title="Print">
                      <span>
                        <IconButton
                          size="small"
                          aria-label={`Print version ${pdf.version_no} revision ${pdf.revision}`}
                          onClick={() => void runPrint(pdf)}
                          disabled={busyId === pdf.id}
                        >
                          <Printer size={16} />
                        </IconButton>
                      </span>
                    </Tooltip>
                    <Tooltip title="Download">
                      <span>
                        <IconButton
                          size="small"
                          aria-label={`Download version ${pdf.version_no} revision ${pdf.revision}`}
                          onClick={() => void runDownload(pdf)}
                          disabled={busyId === pdf.id}
                        >
                          {busyId === pdf.id ? <CircularProgress size={16} /> : <Download size={16} />}
                        </IconButton>
                      </span>
                    </Tooltip>
                  </Stack>
                ) : (
                  <Stack direction="row" alignItems="center" spacing={1}>
                    <Typography variant="caption" color="text.disabled">
                      No file
                    </Typography>
                    {pdf.version_id === versionId && (
                      <Button
                        size="small"
                        startIcon={<RefreshCw size={14} />}
                        onClick={() => void runGenerate(false)}
                        disabled={!canGenerate}
                        sx={{ textTransform: 'none' }}
                      >
                        Retry
                      </Button>
                    )}
                  </Stack>
                )}
              </Stack>
            ))}
          </Stack>
        )}
      </Paper>

      <Dialog open={confirmRegenerate} onClose={() => setConfirmRegenerate(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Regenerate the official PDF?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            This creates a new revision for version {versionNo}. The current PDF is kept and
            remains downloadable, and the action is recorded in the audit log.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmRegenerate(false)} sx={{ textTransform: 'none' }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={() => void runGenerate(true)}
            disabled={generating}
            sx={{ textTransform: 'none' }}
          >
            Regenerate
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  )
}