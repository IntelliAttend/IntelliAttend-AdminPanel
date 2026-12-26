/**
 * Logo slot editor: upload a replacement, reuse an existing template asset, or
 * clear the slot. Uploads go through the Phase 3 asset endpoint, which stores
 * bytes in the existing artifact service — the designer adds no storage.
 */
import { useRef, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material'
import { ImagePlus, Trash2 } from 'lucide-react'
import { useUploadTemplateAsset } from '../../hooks/useExamTemplates'
import { useArtifactUrl } from '../../hooks/useArtifactUrl'
import { apiErrorMessage } from '../../types'
import type { ExamTemplateAsset, TemplateAssetKind } from '../../types'
import type { LogoBlock } from '../../design/designSchema'
import { D } from './designerTheme'

export default function LogoAssetControl({
  templateId,
  assetKind,
  logo,
  assets,
  fallbackUrl,
  fallbackLabel,
  onChange,
  onNotify,
  disabled,
  locked = false,
}: {
  templateId: string
  assetKind: TemplateAssetKind
  logo: LogoBlock
  assets: ExamTemplateAsset[]
  fallbackUrl: string
  fallbackLabel: string
  onChange: (patch: Partial<LogoBlock>) => void
  onNotify: (message: string, severity: 'success' | 'error') => void
  disabled?: boolean
  /** Fixed brand logo: the image cannot be uploaded, replaced or cleared. */
  locked?: boolean
}) {
  const upload = useUploadTemplateAsset()
  const fileRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)

  const choices = locked
    ? []
    : assets.filter((asset) => asset.asset_kind === assetKind && asset.artifact_id)
  const urlQuery = useArtifactUrl(locked ? null : logo.artifact_id)
  const previewUrl = locked ? fallbackUrl : logo.artifact_id ? urlQuery.data : fallbackUrl

  const handleFile = async (file: File | null) => {
    if (!file) return
    setError(null)
    try {
      const asset = await upload.mutateAsync({
        templateId,
        file,
        assetKind,
        label: assetKind === 'college_logo' ? 'College logo' : 'IntelliAttend logo',
      })
      if (!asset.artifact_id) {
        throw new Error('The uploaded file has no stored artifact.')
      }
      onChange({ artifact_id: asset.artifact_id, enabled: true })
      onNotify('Logo uploaded.', 'success')
    } catch (uploadError) {
      const message = apiErrorMessage(uploadError, 'Could not upload the logo.')
      setError(message)
      onNotify(message, 'error')
    } finally {
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  return (
    <Stack spacing={1.5}>
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Box
          sx={{
            width: 72,
            height: 56,
            borderRadius: '10px',
            border: `1px solid ${D.border}`,
            bgcolor: D.surfaceMuted,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            overflow: 'hidden',
            flexShrink: 0,
          }}
        >
          {!locked && urlQuery.isLoading && logo.artifact_id ? (
            <CircularProgress size={18} />
          ) : previewUrl ? (
            <Box
              component="img"
              src={previewUrl}
              alt={!locked && logo.artifact_id ? 'Uploaded logo' : fallbackLabel}
              sx={{ maxWidth: '90%', maxHeight: '90%', objectFit: 'contain' }}
            />
          ) : (
            <Typography variant="caption" color="text.secondary" sx={{ px: 0.5, textAlign: 'center' }}>
              {logo.artifact_id ? 'Preview unavailable' : 'No logo'}
            </Typography>
          )}
        </Box>
        <Box sx={{ minWidth: 0, flex: 1 }}>
          <Typography sx={{ fontSize: '0.8rem', fontWeight: 600, color: D.text }}>
            {locked
              ? `${fallbackLabel} (fixed)`
              : logo.artifact_id
                ? 'Uploaded logo'
                : `${fallbackLabel} (default)`}
          </Typography>
          <Typography sx={{ display: 'block', fontSize: '0.7rem', color: D.textMuted, mt: 0.2 }}>
            {locked ? 'Default brand logo — only its size can be adjusted.' : 'PNG, JPG, JPEG or WEBP'}
          </Typography>
        </Box>
      </Stack>

      {!locked && (
        <>
          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Button
              size="small"
              variant="outlined"
              startIcon={<ImagePlus size={16} />}
              disabled={disabled || upload.isPending}
              onClick={() => fileRef.current?.click()}
              sx={{ textTransform: 'none' }}
            >
              {upload.isPending ? 'Uploading…' : logo.artifact_id ? 'Replace logo' : 'Upload logo'}
            </Button>
            <input
              ref={fileRef}
              type="file"
              hidden
              accept=".png,.jpg,.jpeg,.webp"
              onChange={(event) => void handleFile(event.target.files?.[0] ?? null)}
            />
            {logo.artifact_id && (
              <Tooltip title="Use the default logo instead">
                <span>
                  <Button
                    size="small"
                    color="inherit"
                    startIcon={<Trash2 size={16} />}
                    disabled={disabled}
                    onClick={() => onChange({ artifact_id: null })}
                    sx={{ textTransform: 'none' }}
                  >
                    Clear
                  </Button>
                </span>
              </Tooltip>
            )}
          </Stack>

          {choices.length > 0 && (
            <FormControl size="small" fullWidth disabled={disabled}>
              <InputLabel id={`existing-${assetKind}-label`}>Use an existing asset</InputLabel>
              <Select
                labelId={`existing-${assetKind}-label`}
                label="Use an existing asset"
                value={logo.artifact_id ?? ''}
                onChange={(event) => onChange({ artifact_id: event.target.value || null })}
              >
                <MenuItem value="">Default logo</MenuItem>
                {choices.map((asset) => (
                  <MenuItem key={asset.id} value={asset.artifact_id as string}>
                    {asset.label || `Asset ${asset.id.slice(0, 8)}`}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          )}
        </>
      )}

      {error && <Alert severity="error">{error}</Alert>}
    </Stack>
  )
}
