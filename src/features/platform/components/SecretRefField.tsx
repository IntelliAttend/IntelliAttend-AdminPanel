import { MenuItem, Stack, TextField } from '@mui/material'

export interface VaultRefValue {
  provider: string
  ref: string
  public_meta: Record<string, string>
}

export default function SecretRefField({ label, value, onChange }: {
  label: string
  value: VaultRefValue | null | undefined
  onChange: (next: VaultRefValue) => void
}) {
  const current = value ?? { provider: 'env_local', ref: '', public_meta: {} }
  return (
    <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
      <TextField select label={`${label} provider`} value={current.provider}
        onChange={(e) => onChange({ ...current, provider: e.target.value })} sx={{ minWidth: 190 }}>
        <MenuItem value="env_local">env_local</MenuItem>
        <MenuItem value="gcp_secret_manager">gcp_secret_manager</MenuItem>
        <MenuItem value="aws_secrets_manager">aws_secrets_manager</MenuItem>
        <MenuItem value="vault">vault</MenuItem>
      </TextField>
      <TextField fullWidth label={`${label} vault ref`} value={current.ref}
        placeholder="env://SECRET_NAME"
        onChange={(e) => onChange({ ...current, ref: e.target.value })}
        helperText="Only vault references — raw keys are rejected" />
    </Stack>
  )
}
