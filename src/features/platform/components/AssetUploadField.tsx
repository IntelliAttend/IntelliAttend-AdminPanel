import { Button, Stack, Typography } from '@mui/material'
import { useUploadOnboardingAsset } from '../api/useSetup'

export interface AssetRefValue {
  storage_key: string
  sha256: string
}

export default function AssetUploadField({ institutionId, label, kind, docSubtype, value, onChange }: {
  institutionId: string
  label: string
  kind: string
  docSubtype?: string
  value: AssetRefValue | null | undefined
  onChange: (next: AssetRefValue) => void
}) {
  const upload = useUploadOnboardingAsset()
  return (
    <Stack spacing={0.5} sx={{ mb: 1.5 }}>
      <Typography variant="caption">{label}</Typography>
      <Stack direction="row" spacing={1} alignItems="center">
        <Button variant="outlined" size="small" component="label" disabled={!institutionId || upload.isPending}>
          {upload.isPending ? 'Uploading…' : (value?.sha256 ? 'Replace file' : 'Upload file')}
          <input hidden type="file" onChange={(e) => {
            const file = e.target.files?.[0]
            if (!file) return
            void upload.mutateAsync({ institution_id: institutionId, kind, doc_subtype: docSubtype, file })
              .then((out) => onChange({ storage_key: out.storage_key, sha256: out.sha256 }))
            e.currentTarget.value = ''
          }} />
        </Button>
        <Typography variant="caption" color="text.secondary" noWrap>
          {value?.sha256 ? `sha256 ${value.sha256.slice(0, 12)}…` : 'Not uploaded'}
        </Typography>
      </Stack>
      {upload.isError && <Typography variant="caption" color="error">Upload failed — check file type and size.</Typography>}
    </Stack>
  )
}
