import { Alert, Button, Stack, Typography } from '@mui/material'
import { useUploadOnboardingAsset } from '../api/useSetup'
import { apiErrorDetail } from '@shared/lib/apiErrors'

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
  const isContract = kind === 'onboarding_contract'
  const accept = isContract ? 'application/pdf,.pdf' : 'image/png,image/jpeg,image/webp'
  const formatHint = isContract ? 'PDF only' : 'PNG or JPG image'
  return (
    <Stack spacing={0.5} sx={{ mb: 1.5 }}>
      <Typography variant="caption">{label} <Typography component="span" variant="caption" color="text.secondary">({formatHint})</Typography></Typography>
      <Stack direction="row" spacing={1} alignItems="center">
        <Button variant="outlined" size="small" component="label" disabled={!institutionId || upload.isPending}>
          {upload.isPending ? 'Uploading…' : (value?.sha256 ? 'Replace file' : 'Upload file')}
          <input hidden type="file" accept={accept} onChange={(e) => {
            const file = e.target.files?.[0]
            if (!file) return
            void upload.mutateAsync({ institution_id: institutionId, kind, doc_subtype: docSubtype, file })
              .then((out) => onChange({ storage_key: out.storage_key, sha256: out.sha256 }))
              .catch(() => { /* surfaced via upload.isError below */ })
            e.currentTarget.value = ''
          }} />
        </Button>
        <Typography variant="caption" color="text.secondary" noWrap>
          {value?.sha256 ? `sha256 ${value.sha256.slice(0, 12)}…` : 'Not uploaded'}
        </Typography>
      </Stack>
      {!institutionId && (
        <Typography variant="caption" color="text.secondary">
          Save the draft first — uploads attach to the institution record it creates.
        </Typography>
      )}
      {upload.isError && (
        <Alert severity="error" sx={{ py: 0 }}>
          {apiErrorDetail(upload.error, `Upload failed. ${isContract ? 'Expected a PDF file.' : 'Expected a PNG or JPG image.'}`)}
        </Alert>
      )}
    </Stack>
  )
}
