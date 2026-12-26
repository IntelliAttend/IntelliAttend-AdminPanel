/**
 * Template assets (logos and images) for one template.
 *
 * Uploads go through the Phase 3 endpoint, which hands the bytes to the
 * existing ArtifactService — there is no second storage mechanism here.
 */
import { useRef, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  IconButton,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material'
import { Eye, ImagePlus, Trash2 } from 'lucide-react'
import {
  fetchArtifactUrl,
  useDeleteTemplateAsset,
  useExamTemplateAssets,
  useUploadTemplateAsset,
} from '../hooks/useExamTemplates'
import { apiErrorMessage } from '../types'
import type { ExamTemplateAsset, TemplateAssetKind } from '../types'

const ASSET_KINDS: { value: TemplateAssetKind; label: string }[] = [
  { value: 'college_logo', label: 'College logo' },
  { value: 'intelliattend_logo', label: 'IntelliAttend logo' },
  { value: 'image', label: 'Image' },
  { value: 'other', label: 'Other' },
]

const kindLabel = (kind: string) => ASSET_KINDS.find((k) => k.value === kind)?.label ?? kind

export default function TemplateAssetsPanel({
  templateId,
  canManage,
  onNotify,
}: {
  templateId: string
  canManage: boolean
  onNotify: (message: string, severity: 'success' | 'error') => void
}) {
  const assetsQuery = useExamTemplateAssets(templateId)
  const upload = useUploadTemplateAsset()
  const remove = useDeleteTemplateAsset()
  const fileRef = useRef<HTMLInputElement>(null)

  const [file, setFile] = useState<File | null>(null)
  const [kind, setKind] = useState<TemplateAssetKind>('college_logo')
  const [label, setLabel] = useState('')
  const [uploadError, setUploadError] = useState<string | null>(null)

  const [previewOpen, setPreviewOpen] = useState(false)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)

  const [deleteTarget, setDeleteTarget] = useState<ExamTemplateAsset | null>(null)

  const assets = assetsQuery.data ?? []

  const doUpload = async () => {
    if (!file) return
    setUploadError(null)
    try {
      await upload.mutateAsync({ templateId, file, assetKind: kind, label: label.trim() || undefined })
      setFile(null)
      setLabel('')
      if (fileRef.current) fileRef.current.value = ''
      onNotify('Asset uploaded.', 'success')
    } catch (error) {
      const message = apiErrorMessage(error, 'Upload refused.')
      setUploadError(message)
      onNotify(message, 'error')
    }
  }

  const doPreview = async (asset: ExamTemplateAsset) => {
    if (!asset.artifact_id) return
    setPreviewOpen(true)
    setPreviewLoading(true)
    setPreviewUrl(null)
    try {
      setPreviewUrl(await fetchArtifactUrl(asset.artifact_id))
    } catch (error) {
      onNotify(apiErrorMessage(error, 'Could not open the asset.'), 'error')
      setPreviewOpen(false)
    } finally {
      setPreviewLoading(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget) return
    try {
      await remove.mutateAsync({ templateId, assetId: deleteTarget.id })
      onNotify('Asset removed.', 'success')
      setDeleteTarget(null)
    } catch (error) {
      onNotify(apiErrorMessage(error, 'Could not remove the asset.'), 'error')
      setDeleteTarget(null)
    }
  }

  return (
    <Box>
      <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5 }}>
        Assets
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Logos and images for this template. Stored through the platform artifact service.
      </Typography>

      {canManage && (
        <Box
          sx={{
            p: 2,
            mb: 2,
            borderRadius: 2,
            border: '1px dashed',
            borderColor: 'divider',
          }}
        >
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} alignItems={{ sm: 'center' }}>
            <Button
              variant="outlined"
              size="small"
              startIcon={<ImagePlus size={16} />}
              onClick={() => fileRef.current?.click()}
              sx={{ textTransform: 'none' }}
            >
              {file ? file.name : 'Choose file'}
            </Button>
            <input
              ref={fileRef}
              type="file"
              hidden
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            <FormControl size="small" sx={{ minWidth: 170 }}>
              <InputLabel id="asset-kind-label">Kind</InputLabel>
              <Select
                labelId="asset-kind-label"
                label="Kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as TemplateAssetKind)}
              >
                {ASSET_KINDS.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <TextField
              size="small"
              label="Label (optional)"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              sx={{ flex: 1, minWidth: 140 }}
            />
            <Button
              variant="contained"
              size="small"
              disabled={!file || upload.isPending}
              onClick={doUpload}
              sx={{ textTransform: 'none' }}
            >
              {upload.isPending ? 'Uploading…' : 'Upload'}
            </Button>
          </Stack>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
            Images (jpg, png, webp) or PDF, up to 10 MB.
          </Typography>
          {uploadError && (
            <Alert severity="error" sx={{ mt: 1.5 }}>
              {uploadError}
            </Alert>
          )}
        </Box>
      )}

      {assetsQuery.isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', py: 3 }}>
          <CircularProgress size={24} />
        </Box>
      ) : assets.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          No assets yet.
        </Typography>
      ) : (
        <Stack spacing={1}>
          {assets.map((asset) => (
            <Box
              key={asset.id}
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1.5,
                p: 1.25,
                borderRadius: 2,
                border: '1px solid',
                borderColor: 'divider',
              }}
            >
              <Chip size="small" label={kindLabel(asset.asset_kind)} variant="outlined" />
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
                  {asset.label || asset.asset_kind}
                </Typography>
                <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
                  {asset.artifact_id ? `Artifact ${asset.artifact_id.slice(0, 8)}…` : 'No stored file'}
                </Typography>
              </Box>
              <Tooltip title="Preview">
                <span>
                  <IconButton
                    size="small"
                    aria-label="Preview asset"
                    disabled={!asset.artifact_id}
                    onClick={() => doPreview(asset)}
                  >
                    <Eye size={17} />
                  </IconButton>
                </span>
              </Tooltip>
              {canManage && (
                <Tooltip title="Remove">
                  <IconButton
                    size="small"
                    aria-label="Remove asset"
                    color="error"
                    onClick={() => setDeleteTarget(asset)}
                  >
                    <Trash2 size={17} />
                  </IconButton>
                </Tooltip>
              )}
            </Box>
          ))}
        </Stack>
      )}

      {/* Preview */}
      <Dialog open={previewOpen} onClose={() => setPreviewOpen(false)} maxWidth="md" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Asset preview</DialogTitle>
        <DialogContent dividers sx={{ textAlign: 'center' }}>
          {previewLoading ? (
            <CircularProgress size={28} sx={{ my: 4 }} />
          ) : previewUrl ? (
            <Box
              component="img"
              src={previewUrl}
              alt="Template asset"
              sx={{ maxWidth: '100%', maxHeight: '60vh', borderRadius: 1 }}
            />
          ) : (
            <Typography variant="body2" color="text.secondary" sx={{ py: 4 }}>
              No preview available.
            </Typography>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setPreviewOpen(false)} sx={{ textTransform: 'none' }}>
            Close
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete confirm */}
      <Dialog open={Boolean(deleteTarget)} onClose={() => setDeleteTarget(null)} maxWidth="xs" fullWidth>
        <DialogTitle sx={{ fontWeight: 700 }}>Remove asset</DialogTitle>
        <DialogContent dividers>
          <Typography variant="body2">
            Remove <strong>{deleteTarget?.label || deleteTarget?.asset_kind}</strong> from this
            template? The stored file is retained by the artifact service.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, py: 2 }}>
          <Button onClick={() => setDeleteTarget(null)} disabled={remove.isPending} sx={{ textTransform: 'none' }}>
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={confirmDelete}
            disabled={remove.isPending}
            sx={{ textTransform: 'none' }}
          >
            {remove.isPending ? 'Removing…' : 'Remove'}
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  )
}
